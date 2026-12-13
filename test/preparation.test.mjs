import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {advancePreparation,preparationStatus,preparationKey} from '../lib/preparation.mjs';
import {withModelQuota,USER_DAILY_LIMIT} from '../lib/model-usage.mjs';
import {freshState} from '../public/core.mjs';
import {deleteWorkspace} from '../lib/workspace.mjs';
function database(){const sql=new DatabaseSync(':memory:');for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'));return {sql,prepare(query){const stmt=sql.prepare(query);let args=[];return {bind(...values){args=values;return this;},async first(){return stmt.get(...args)||null;},async run(){return stmt.run(...args);},async all(){return {results:stmt.all(...args)};}};},async batch(statements){sql.exec('BEGIN');try{const out=await Promise.all(statements.map(s=>s.run()));sql.exec('COMMIT');return out;}catch(error){sql.exec('ROLLBACK');throw error;}}};}
const user={userId:'alice'},other={userId:'bob'},url='https://university.edu/program';
const profile={...freshState().profile,degree:'master',field:'Computer Science',countryCode:'DE',country:'Germany',budget:'10000',visaFunds:'20000',budgetCurrency:'EUR',cv:'Computer science bachelor, research and software development. '.repeat(4)};
const report={summary:'Based on actual evidence',strengths:['Research'],gaps:['Language proof'],nextSteps:['Prepare documents'],items:[]};
const response=(data,metadata={})=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:typeof data==='string'?data:JSON.stringify(data)}]},...metadata}]});
function provider(){let calls=0;return {get calls(){return calls;},fetcher:async()=>{calls++;return calls===1?response(report):calls===2?response({urls:[url]}):calls===3?response('Verified official material',{urlContextMetadata:{urlMetadata:[{retrievedUrl:url,urlRetrievalStatus:'URL_RETRIEVAL_STATUS_SUCCESS'}]}}):response({...report,items:[{category:'program',title:'Relevant MSc',country:'Germany',url},{category:'professor',title:'Wrong country',country:'France',url},{category:'program',title:'Invented',country:'Germany',url:'https://invented.edu'}]});}};}
test('preparation checkpoints each real stage, survives reload and opens only a complete saved dossier',async()=>{
 const db=database(),profileKey=await preparationKey(profile),service=provider(),options={db,user,profileKey,profile,key:'test-only',fetcher:service.fetcher};
 assert.equal((await preparationStatus(db,user,profileKey)).status,'pending');
 for(let step=1;step<=4;step++){const r=await advancePreparation(options);assert.equal(r.step,step);assert.equal(r.status,step===4?'complete':'pending');if(step<4)assert.equal(r.record,undefined);}
 const completed=await preparationStatus(db,user,profileKey);assert.equal(completed.record.report.items.length,1);assert.equal(completed.record.report.coverage.program,1);assert.equal(service.calls,4);
 await advancePreparation(options);assert.equal(service.calls,4);assert.equal((await preparationStatus(db,other,profileKey)).status,'pending');
 assert.equal((await preparationStatus(db,user,await preparationKey({...profile,budget:'5000'}))).status,'pending');
 await deleteWorkspace(db,user);assert.equal(db.sql.prepare('SELECT count(*) n FROM dashboard_preparations').get().n,0);
});
test('failed preparation stays before the portal, refunds usage and retries only the failed checkpoint',async()=>{
 const db=database(),profileKey=await preparationKey(profile),service=provider(),options={db,user,profileKey,profile,key:'test-only',fetcher:service.fetcher};
 await advancePreparation(options);
 const failure=await advancePreparation({...options,fetcher:async()=>Response.json({error:{message:'test-only'}},{status:429,headers:{'Retry-After':'90'}})});
 assert.equal(failure.step,1);assert.equal(failure.status,'error');assert.equal(failure.error.code,'provider_quota');assert.ok(failure.error.retryAt>Date.now()+80000);assert.equal(failure.record,undefined);
 const used=db.sql.prepare("SELECT count FROM ai_usage WHERE scope LIKE '%:user:alice'").get().count;assert.equal(used,1);
 await advancePreparation({...options,retry:true});assert.equal(service.calls,1);
 db.sql.prepare('UPDATE dashboard_preparations SET error_json=?').run(JSON.stringify({...failure.error,retryAt:0}));
 const resumed=await advancePreparation({...options,retry:true});assert.equal(resumed.step,2);assert.equal(service.calls,2);
});
test('concurrent tabs reuse the active stage rather than creating duplicate model jobs',async()=>{
 const db=database(),profileKey=await preparationKey(profile);let unblock,calls=0;
 const pending=advancePreparation({db,user,profileKey,profile,key:'test-only',fetcher:async()=>{calls++;await new Promise(resolve=>{unblock=resolve;});return response(report);}});
 while(!unblock)await new Promise(resolve=>setImmediate(resolve));
 const duplicate=await advancePreparation({db,user,profileKey,profile,key:'test-only',fetcher:async()=>{throw new Error('must not call');}});assert.equal(duplicate.status,'processing');assert.equal(calls,1);unblock();assert.equal((await pending).step,1);
});
test('model failures refund daily counters and sequential skills have no cooldown',async()=>{
 const db=database();await assert.rejects(withModelQuota(db,user,'writing',async()=>{throw new Error('provider failure');}));
 assert.equal(db.sql.prepare("SELECT count FROM ai_usage WHERE scope LIKE '%:user:alice'").get().count,0);
 for(const op of ['preparation','create','reading','listening','writing','speaking','plan'])assert.equal(await withModelQuota(db,user,op,async()=>op),op);
 let unblock;const active=withModelQuota(db,user,'writing',async()=>new Promise(resolve=>{unblock=resolve;}));while(!unblock)await new Promise(resolve=>setImmediate(resolve));await assert.rejects(withModelQuota(db,user,'writing',async()=>{}),e=>e.code==='operation_in_progress');unblock('saved');await active;
 assert.equal(db.sql.prepare("SELECT count(*) n FROM ai_usage WHERE scope LIKE 'v2:active:%'").get().n,0);
});
