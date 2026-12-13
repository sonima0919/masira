import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,normalizeProfile,validateImport} from '../public/core.mjs';
import {signupPanels,panelError} from '../public/flow.mjs';
import {makeSourcePlan,normalizeSources} from '../public/source-plan.mjs';
import {readSignupMultipart,readResume} from '../lib/resumes.mjs';
import {requestPayload,parseReport,runModel} from '../lib/ai.mjs';

const profile={...freshState().profile,name:'Sample User',service:'both',degree:'master',field:'Computer science',research:'Machine learning research',country:'Italy',countryCode:'IT',budget:'10000',visaFunds:'20000',budgetCurrency:'EUR',cv:'Relevant educational and work background. '.repeat(6)};
const source=(change={})=>({id:'book-1',title:'Provided Cambridge book · Reading',exam:'IELTS Academic',skill:'reading',from:11,to:20,minutesPerPage:10,...change});

test('registration panels follow each goal and separately require tuition, embassy funds and a resume',()=>{
 assert.deepEqual(signupPanels({...profile,service:''}),['identity','credentials','goal']);
 assert.equal(signupPanels({...profile,service:'language'}).includes('resume'),false);
 assert.equal(signupPanels({...profile,service:'migration'}).includes('exam'),false);
 assert.match(panelError('finances',{...profile,visaFunds:''}),/تمکن/);
 assert.match(panelError('resume',{...profile,cv:''}),/رزومه/);
 assert.equal(panelError('resume',{...profile,cv:''},{},true),'');
 assert.equal(panelError('resume',profile),'');
});
test('resource plans require selected exam resources and preserve exact time budgets through reload',()=>{
 assert.throws(()=>makeSourcePlan(profile,[]),/منابع/);
 assert.throws(()=>makeSourcePlan(profile,[source({exam:'TOEFL iBT'})]),/منابع/);
 for(const dailyMinutes of [15,60,600]){
  const p={...profile,dailyMinutes,studyDays:[0,1,2,3,4,5,6]},state=freshState();state.profile=p;state.studySources=[source()];state.plan=makeSourcePlan(p,state.studySources,'2026-10-24');
  const restored=validateImport(state);assert.equal(restored.studySources[0].from,11);assert.equal(restored.plan.days.length,7);
  for(const day of restored.plan.days){assert.equal(day.tasks.reduce((sum,t)=>sum+t.minutes,0),dailyMinutes);assert.ok(day.tasks.length<=5);assert.ok(day.tasks.every(t=>t.sourceId==='book-1'&&t.pageFrom>=11&&t.pageTo<=20));}
 }
});
test('source page ranges advance sequentially without inventing chapter or page counts',()=>{
 const plan=makeSourcePlan({...profile,dailyMinutes:20,studyDays:[0,1,2,3,4,5,6]},[source({to:30,minutesPerPage:5})],'2026-10-24');
 const tasks=plan.days.flatMap(day=>day.tasks).filter(t=>!t.id.endsWith(':review'));
 assert.equal(tasks[0].pageFrom,11);assert.equal(tasks.at(-1).pageTo,30);
 assert.ok(tasks.every(t=>t.pageFrom>=11&&t.pageTo<=30));
 assert.equal(normalizeSources([source({from:0})]).length,0);assert.equal(normalizeSources([source({to:10.5})]).length,0);
});
test('signup multipart verifies real PDF/TXT files and extracts TXT text before account creation',async()=>{
 const text='Education and relevant professional experience. '.repeat(5),form=new FormData();form.set('data',JSON.stringify({action:'signup',profile:{...profile,cv:''},username:'sample',password:'test-only-password'}));form.set('resume',new File([text],'cv.txt',{type:'text/plain'}));
 const parsed=await readSignupMultipart(new Request('https://app.test/api/auth',{method:'POST',body:form}));assert.equal(parsed.resume.contentType,'text/plain');assert.equal(parsed.body.profile.cv,text);
 const fake=new FormData();fake.set('data',JSON.stringify({action:'signup'}));fake.set('resume',new File(['not PDF'],'fake.pdf',{type:'application/pdf'}));await assert.rejects(readSignupMultipart(new Request('https://app.test/api/auth',{method:'POST',body:fake})),e=>e.status===400);
 await assert.rejects(readResume(new Request('https://app.test/api/resume',{method:'PUT',headers:{'content-type':'text/plain','x-file-name':'cv.txt'},body:'short'})),e=>e.status===400);
});
test('automatic dashboard preparation uses the private resume and demands source-backed fields',()=>{
 const payload=requestPayload('dashboard',profile,'','gpt-5-mini',{filename:'cv.pdf',data:'data:application/pdf;base64,dGVzdA=='});
 assert.equal(payload.store,false);assert.equal(payload.tool_choice,'required');assert.equal(payload.input[0].content[1].type,'input_file');assert.equal(payload.input[0].content[1].filename,'cv.pdf');
 const schema=payload.text.format.schema.properties.items.items.properties;
 for(const key of ['email','emailSource','applicationFee','tuition','curriculum','admissionFit','fundingFit'])assert.ok(schema[key]);
});
test('report emails without a retrieved supporting source are removed',()=>{
 const result={status:'completed',output:[{type:'web_search_call',status:'completed',action:{sources:[{url:'https://university.test/program',title:'University'}]}},{type:'message',content:[{type:'output_text',text:JSON.stringify({summary:'Report',strengths:[],gaps:[],nextSteps:[],items:[{title:'Program',url:'https://university.test/program',email:'invented@example.com',emailSource:'https://unretrieved.test'}]})}]}]};
 const report=parseReport(result,'dashboard');assert.equal(report.items[0].email,'');assert.equal(report.items[0].emailSource,'');
});
test('exhausted API credits produce an actionable error without fabricated analysis',async()=>{
 await assert.rejects(runModel({key:'test-only',task:'dashboard',profile,fetcher:async()=>Response.json({error:{code:'credit_balance_exhausted'}},{status:429})}),error=>error.code==='api_credit_exhausted');
});
test('automatic research summarizes a private PDF without search before sending an anonymous search brief',async()=>{
 const calls=[];const fetcher=async(url,options)=>{const body=JSON.parse(options.body);calls.push(body);if(calls.length===1)return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({summary:'Sample User has relevant academic evidence. contact@example.com',strengths:['Research background'],gaps:[],nextSteps:[],items:[]})}]}]});return Response.json({status:'completed',output:[{type:'web_search_call',status:'completed',action:{sources:[]}},{type:'message',content:[{type:'output_text',text:JSON.stringify({summary:'No verified matches',strengths:[],gaps:[],nextSteps:[],items:[]})}]}]});};
 await runModel({key:'test-only',task:'dashboard',profile,resumeFile:{filename:'cv.pdf',data:'data:application/pdf;base64,dGVzdA=='},fetcher});
 assert.equal(calls.length,2);assert.equal(calls[0].tools,undefined);assert.equal(calls[0].input[0].content[1].type,'input_file');assert.equal(calls[1].tools[0].type,'web_search');assert.equal(typeof calls[1].input,'string');assert.equal(calls[1].input.includes('Sample User'),false);assert.equal(calls[1].input.includes('contact@example.com'),false);assert.equal(calls[1].input.includes('base64'),false);
});
