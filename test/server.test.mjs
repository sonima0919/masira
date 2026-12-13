import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {freshState} from '../public/core.mjs';
import {registerWorkspace,getWorkspace,putWorkspace,deleteWorkspace,assertSameOrigin,readBody,validateProfile} from '../lib/workspace.mjs';
import {aiInput,parseReport,requestPayload,runModel,reserveQuota} from '../lib/ai.mjs';

function database(){
 const sql=new DatabaseSync(':memory:');for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 return {prepare(query){let params=[];const statement=sql.prepare(query);return {bind(...p){params=p;return this;},async first(){return statement.get(...params)||null;},async run(){return statement.run(...params);},async all(){return {results:statement.all(...params)};}};},async batch(statements){sql.exec('BEGIN');try{const r=await Promise.all(statements.map(s=>s.run()));sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
}
const user={userId:'alice'},other={userId:'bob'};
const profile={...freshState().profile,name:'آزمایش',field:'Computer Science',country:'Italy',research:'Machine Learning',budget:'15000',visaFunds:'20000',cv:'Relevant education and research background. '.repeat(5)};
test('registration is authenticated, unique and cannot pick a different owner',async()=>{
 const db=database();await assert.rejects(registerWorkspace(db,null,profile),e=>e.status===401);
 const r=await registerWorkspace(db,user,{...profile,userId:'bob'});assert.equal(r.revision,1);assert.equal(await getWorkspace(db,other),null);
 await assert.rejects(registerWorkspace(db,user,profile),e=>e.code==='already_registered');
});
test('workspace updates reject stale writes and isolate each account',async()=>{
 const db=database();const a=await registerWorkspace(db,user,profile);const b=await registerWorkspace(db,other,{...profile,name:'حساب دوم'});
 a.state.profile.countryCode='DE';assert.equal((await putWorkspace(db,user,a.state,1)).revision,2);
 await assert.rejects(putWorkspace(db,user,b.state,1),e=>e.code==='revision_conflict');
 assert.equal((await getWorkspace(db,user)).state.profile.country,'Germany');assert.equal((await getWorkspace(db,other)).state.profile.name,'حساب دوم');
 await assert.rejects(putWorkspace(db,{userId:'missing'},a.state,2),e=>e.code==='revision_conflict');
});
test('account deletion removes only its workspace and AI reports',async()=>{
 const db=database();await registerWorkspace(db,user,profile);await registerWorkspace(db,other,profile);
 for(const id of ['alice','bob'])await db.prepare('INSERT INTO ai_reports (id,user_id,task,report_json,created_at) VALUES (?,?,?,?,?)').bind(id,id,'resume','{}','2026-01-01').run();
 await deleteWorkspace(db,user);assert.equal(await getWorkspace(db,user),null);assert.ok(await getWorkspace(db,other));
 assert.deepEqual((await db.prepare('SELECT user_id FROM ai_reports').all()).results.map(r=>r.user_id),['bob']);
});
test('profile checks handle Persian numbers and reject invalid GPA',()=>{
 assert.equal(validateProfile({...profile,gpa:'۱۸٫۲'}).gpa,'18.2');assert.throws(()=>validateProfile({...profile,gpa:'22'}));assert.throws(()=>validateProfile({...profile,studyDays:[]}));
});
test('write endpoints require same origin and bounded JSON bodies',async()=>{
 assert.throws(()=>assertSameOrigin(new Request('https://app.test/api/workspace',{method:'POST',headers:{origin:'https://evil.test','content-type':'application/json'}})),e=>e.status===403);
 const r=new Request('https://app.test/api/workspace',{method:'POST',headers:{origin:'https://app.test','content-type':'application/json'},body:'{"ok":true}'});assert.doesNotThrow(()=>assertSameOrigin(r));assert.deepEqual(await readBody(r),{ok:true});
 await assert.rejects(readBody(new Request('https://app.test',{method:'POST',body:'123456'}),3),e=>e.status===413);
});
test('discovery omits name, full CV, scores and contact details; resume uses no search tool',()=>{
 const p={...profile,name:'PRIVATE NAME',email:'private@example.com',cv:'PRIVATE CV '.repeat(30),research:'ML private@example.com +989121234567'};
 const input=JSON.stringify(aiInput('professors',p));assert.ok(!input.includes('PRIVATE'));assert.ok(!input.includes('private@example.com'));assert.ok(!input.includes('989121234567'));assert.ok(!input.includes('gpa'));
 const payload=requestPayload('funding',p);assert.equal(payload.store,false);assert.equal(payload.tool_choice,'required');assert.equal(payload.tools[0].type,'web_search');assert.equal(requestPayload('resume',p).tools,undefined);
});
function providerResponse(items){return {status:'completed',output:[{type:'web_search_call',status:'completed',action:{sources:[{url:'https://university.test/lab',title:'Official lab'}]}},{type:'message',content:[{type:'output_text',text:JSON.stringify({summary:'گزارش',strengths:[],gaps:['ظرفیت نامشخص'],nextSteps:['بررسی منبع'],items})}]}]};}
test('AI results retain only retrieved HTTPS sources and reject incomplete search',()=>{
 const report=parseReport(providerResponse([{title:'Real',url:'https://university.test/lab'},{title:'Fake',url:'https://invented.test'},{title:'Unsafe',url:'javascript:alert(1)'}]),'professors');assert.equal(report.items.length,1);assert.equal(report.items[0].title,'Real');
 const response=providerResponse([]);response.output.shift();assert.throws(()=>parseReport(response,'funding'),e=>e.code==='search_incomplete');
 response.status='incomplete';assert.throws(()=>parseReport(response,'resume'),e=>e.code==='incomplete_response');
});
test('missing provider credentials and provider failures never generate placeholder results',async()=>{
 let called=false;await assert.rejects(runModel({task:'funding',profile,key:'',fetcher:()=>{called=true;}}),e=>e.code==='ai_not_configured');assert.equal(called,false);
 await assert.rejects(runModel({task:'funding',profile,key:'test-only',fetcher:async()=>new Response('',{status:401})}),e=>e.code==='provider_error');
 const report=await runModel({task:'funding',profile,key:'test-only',fetcher:async(url,options)=>{assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(JSON.parse(options.body).store,false);return Response.json(providerResponse([]));}});assert.equal(report.items.length,0);
});
test('durable AI quotas allow immediate sequential requests and still enforce the daily budget',async()=>{
 const db=database(),now=Date.parse('2026-10-23T01:00:00Z');
 for(let i=0;i<60;i++)assert.equal((await reserveQuota(db,user,now+i)).used,i+1);
 await assert.rejects(reserveQuota(db,user,now+61),e=>e.code==='user_daily_limit');assert.equal((await reserveQuota(db,other,now)).used,1);
});

test('write endpoints reject non-object JSON before route handlers read fields',async()=>{
 for(const body of ['null','[]','"text"','123','true']){
  await assert.rejects(readBody(new Request('https://app.test/api/auth',{method:'POST',headers:{'content-type':'application/json'},body})),e=>e.status===400&&e.code==='invalid_json_object');
 }
 const object=await readBody(new Request('https://app.test/api/auth',{method:'POST',body:'{"action":"login"}'}));assert.equal(object.action,'login');
});
