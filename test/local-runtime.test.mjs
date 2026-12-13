import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {existsSync} from 'node:fs';
import {mkdtemp,rm,readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {freshState} from '../public/core.mjs';
register(new URL('../scripts/local-runtime/loader.mjs',import.meta.url));
const {startServer,byteRange}=await import('../scripts/local-runtime/server.mjs');
const root=fileURLToPath(new URL('../',import.meta.url));

test('byte ranges handle suffixes and reject invalid audio offsets',()=>{assert.deepEqual(byteRange('bytes=3-8',20),{start:3,end:8,length:6});assert.deepEqual(byteRange('bytes=-4',20),{start:16,end:19,length:4});assert.equal(byteRange('bytes=21-',20),false);});

test('local signup, login and logout work independently of the exam bank',async t=>{
 const scratch=path.join(root,'.sites-runtime');
 await mkdir(scratch,{recursive:true});
 const data=await mkdtemp(path.join(scratch,'auth-'));
 let app;
 t.after(async()=>{await app?.close();await rm(data,{recursive:true,force:true});});
 app=await startServer({dataDirectory:data,port:0,quiet:true});
 if(!existsSync(path.join(root,'content/cambridge21-academic.mjs'))){
  for(const endpoint of ['/api/health','/api/practice']){
   const response=await fetch(app.url+endpoint);
   assert.equal(response.status,503);
   assert.equal((await response.json()).code,'study_content_unavailable');
  }
 }
 const credentials={username:'test.local',password:'local-test-password-123'};
 const profile={...freshState().profile,name:'Test Learner',phone:'+12025550123',service:'language'};
 const auth=(body,cookie='',origin=app.url)=>fetch(app.url+'/api/auth',{
  method:'POST',headers:{'content-type':'application/json',origin,cookie},body:JSON.stringify(body)
 });
 const session=async cookie=>(await fetch(app.url+'/api/session?account=1',{headers:{cookie}})).json();
 const signup={action:'signup',...credentials,profile};
 assert.equal((await auth(signup,'','https://other.invalid')).status,403);
 const created=await auth(signup);
 assert.equal(created.status,201);
 const cookie=created.headers.getSetCookie()[0].split(';')[0];
 assert.equal((await session(cookie)).workspace.state.profile.name,profile.name);
 assert.equal((await auth({action:'logout'},cookie)).status,200);
 assert.equal((await session(cookie)).user,null);
 const login=await auth({action:'login',...credentials});
 assert.equal(login.status,200);
 const restored=await session(login.headers.getSetCookie()[0].split(';')[0]);
 assert.equal(restored.user.username,credentials.username);
});

test('real HTTP backend persists accounts, uploads, answers and recordings with owner isolation',async()=>{
 const scratch=path.join(root,'.sites-runtime');await mkdir(scratch,{recursive:true});const data=await mkdtemp(path.join(scratch,'e2e-'));let app;
 const jars={a:'',b:'',admin:'',guest:'',otherGuest:''};
 async function call(pathname,{who='a',method='GET',body,headers={}}={}){const h={...headers,...(jars[who]?{cookie:jars[who]}:{}),...(body!==undefined?{origin:app.url}:{}),...(body!==undefined&&!(body instanceof FormData)&&!(body instanceof Uint8Array)?{'content-type':'application/json'}:{})};const response=await fetch(app.url+pathname,{method,headers:h,...(body!==undefined?{body:body instanceof FormData||body instanceof Uint8Array?body:JSON.stringify(body)}:{})});const cookies=response.headers.getSetCookie();if(cookies.length){const old=new Map(jars[who].split('; ').filter(Boolean).map(v=>v.split(/=(.*)/s).slice(0,2)));for(const c of cookies){const [k,v]=c.split(';')[0].split(/=(.*)/s);old.set(k,v);}jars[who]=[...old].map(([k,v])=>k+'='+v).join('; ');}const type=response.headers.get('content-type')||'';return {status:response.status,data:type.includes('json')?await response.json():new Uint8Array(await response.arrayBuffer()),headers:response.headers};}
 try{
  app=await startServer({dataDirectory:data,port:0,quiet:true,environment:{AI_PROVIDER:'openai',AI_TRIAL_ENABLED:'true',OPENAI_API_KEY:'',GEMINI_API_KEY:'',ADMIN_SETUP_TOKEN_SHA256:''}});
  assert.equal((await call('/api/health')).data.status,'ready');assert.equal((await call('/api/session')).data.user,null);
  assert.equal((await call('/api/session',{headers:{'oai-authenticated-user-id':'forged','oai-authenticated-user-email':'forged@example.com'}})).data.user,null);
  const profile={...freshState().profile,name:'Test Learner',phone:'+12025550123',service:'language',levelMethod:'known',selfLevel:'B1'};
  const password='local-test-password-123';
  for(const who of ['a','b'])assert.equal((await call('/api/auth',{who,method:'POST',body:{action:'signup',username:'test.'+who,password,profile}})).status,201);
  const guest=await call('/api/auth',{who:'guest',method:'POST',body:{action:'guest'}});
  const otherGuest=await call('/api/auth',{who:'otherGuest',method:'POST',body:{action:'guest'}});
  assert.equal(guest.status,201);
  assert.equal(guest.data.user.provider,'guest');
  assert.equal(guest.data.user.username,'');
  assert.notEqual(guest.data.user.userId,otherGuest.data.user.userId);
  assert.match(guest.headers.get('set-cookie'),/masira_guest=.*HttpOnly/);
  assert.equal((await call('/api/auth',{who:'guest',method:'POST',body:{action:'guest'}})).data.user.userId,guest.data.user.userId);
  assert.equal((await call('/api/session?account=1',{who:'guest'})).data.user,null);
  assert.equal((await call('/api/admin/auth',{who:'guest'})).data.authenticated,false);
  assert.equal((await call('/api/admin/resources',{who:'guest'})).status,401);
  const checked=await call('/api/resources/foundation',{who:'guest',method:'POST',body:{id:'mindset-foundation:17:e116:i1',answer:'USA'}});
  assert.equal(checked.data.correct,true);
  const transcript=await call('/api/resources/foundation?page=17&track=02',{who:'guest'});
  assert.ok(transcript.data.paragraphs.flat().some(part=>part.highlight&&part.text.includes('USA')));
  guest.data.workspace.state.bookAnswers={'mindset-foundation:17:e116:i1':'USA'};
  const guestDraft={method:'PUT',body:guest.data.workspace};
  assert.equal((await call('/api/workspace',{who:'guest',...guestDraft})).status,200);
  assert.equal((await call('/api/workspace',{who:'otherGuest',...guestDraft,headers:{'X-Masira-Workspace':guest.data.user.userId}})).data.code,'session_changed');
  assert.deepEqual((await call('/api/session',{who:'otherGuest'})).data.workspace.state.bookAnswers||{},{});
  assert.equal((await call('/api/auth',{who:'guest',method:'POST',body:{action:'login',username:'test.a',password}})).data.user.provider,'password');
  assert.equal((await call('/api/workspace',{who:'guest',...guestDraft,headers:{'X-Masira-Workspace':guest.data.user.userId}})).data.code,'session_changed');
  await call('/api/auth',{who:'guest',method:'POST',body:{action:'logout'}});
  const resumedGuest=await call('/api/auth',{who:'guest',method:'POST',body:{action:'guest'}});
  assert.equal(resumedGuest.data.user.userId,guest.data.user.userId);
  assert.deepEqual(resumedGuest.data.workspace.state.bookAnswers,guest.data.workspace.state.bookAnswers);
  assert.equal((await call('/api/auth',{method:'POST',body:null})).status,400);
  assert.equal((await call('/api/ai/trial',{method:'POST',body:{}})).data.report.simulated,true);
  assert.equal((await app.db.prepare('SELECT count(*) AS count FROM ai_reports').first()).count,0);
  const catalog=(await call('/api/practice')).data.exams,paper=catalog.find(p=>p.id==='cambridge-21-academic-test-3');assert.ok(paper);assert.equal(catalog.length,84);
  const listeningState=paper.sections.find(s=>s.skill==='listening');assert.equal(typeof listeningState.available,'boolean');
  const listening=await call('/api/practice',{method:'POST',body:{action:'create',examId:paper.id,skill:'listening'}});
  if(listeningState.available){
   assert.equal(listening.status,200,JSON.stringify(listening.data));const audioURL=listening.data.section.materials.find(m=>m.audio)?.audio;assert.match(audioURL,/^\/exam-assets\/.*\.mp3$/);
   const ranged=await call(audioURL,{headers:{range:'bytes=0-31'}}),source=await readFile(new URL('../public'+audioURL,import.meta.url));
   assert.equal(ranged.status,206);assert.equal(ranged.headers.get('content-range'),`bytes 0-31/${source.length}`);assert.match(ranged.headers.get('content-type'),/^audio\/mpeg/);assert.deepEqual(ranged.data,new Uint8Array(source.subarray(0,32)));
  }else{assert.equal(listening.status,503);assert.equal(listening.data.code,'source_media_unavailable');}
  let read=await call('/api/practice',{method:'POST',body:{action:'create',examId:paper.id,skill:'reading',mode:'practice'}});assert.equal(read.status,200,JSON.stringify(read.data));
  const question=read.data.section.questions[0].id;let attempt=read.data;
  assert.equal((await call('/api/practice?id='+attempt.id,{who:'b'})).status,404);
  let saved=await call('/api/practice',{method:'POST',body:{action:'save',id:attempt.id,revision:attempt.revision,draft:{answers:{[question]:'fixture answer'},notes:'Persistent note',flags:{}}}});assert.equal(saved.status,200,JSON.stringify(saved.data));
  let workspace=(await call('/api/session')).data.workspace;
  workspace.state.bookAnswers={'mindset-1:11:e1:i2':'Persistent textbook answer'};
  workspace.state.studySources=[{id:'source-fixture',title:'My actual book',exam:'IELTS Academic',skill:'reading',from:1,to:20,minutesPerPage:10}];
  workspace.state.opportunities=[
   {id:'application-fixture',kind:'program',title:'Application follow-up',stage:'preparing',url:'https://example.edu/admissions'},
   {id:'funding-fixture',kind:'funding',title:'Funding follow-up',stage:'saved',url:'https://example.edu/award'},
   {id:'embassy-fixture',kind:'embassy',title:'Embassy appointment',stage:'submitted',deadline:'2027-01-18',notes:'Bring the original documents'}
  ];
  assert.equal((await call('/api/workspace',{method:'PUT',body:{state:workspace.state,revision:workspace.revision}})).status,200);
  assert.equal((await call('/api/study-plan',{method:'POST',body:{}})).data.plan.provider,'deterministic-scheduler');
  const speaking=(await call('/api/practice',{method:'POST',body:{action:'create',examId:paper.id,skill:'speaking',mode:'practice'}})).data;
  const sound=new Uint8Array(120);sound.set(new TextEncoder().encode('RIFF'));sound.set(new TextEncoder().encode('WAVE'),8);const form=new FormData();form.set('sectionId',speaking.section.id);form.set('questionId',speaking.section.questions[0].id);form.set('audio',new File([sound],'fixture.wav',{type:'audio/wav'}));
  const upload=await call('/api/practice/recordings/'+speaking.id,{method:'POST',body:form});assert.equal(upload.status,200,JSON.stringify(upload.data));const voiceURL=upload.data.recordings[0].url;
  assert.equal((await call(voiceURL)).data.length,sound.length);assert.equal((await call(voiceURL,{who:'b'})).status,404);
  const foundationPath='/api/resources/recordings?exercise=mindset-foundation%3A11%3Ae102';
  const markedBookVoice=await call(foundationPath,{method:'PUT',body:sound,headers:{'content-type':'application/octet-stream'}});
  assert.equal(markedBookVoice.status,200,JSON.stringify(markedBookVoice.data));
  assert.equal((await call(foundationPath,{who:'b'})).status,404);
  assert.equal((await call('/api/resources/recordings?page=11')).data.recordings.length,1);
  assert.equal((await call('/api/resources/recordings?page=11',{who:'b'})).data.recordings.length,0);
  const voiceRange=await call(foundationPath,{headers:{range:'bytes=0-19'}});
  assert.equal(voiceRange.status,206);
  assert.deepEqual(voiceRange.data,sound.slice(0,20));
  assert.equal((await call(foundationPath.replace('e102','e101'),{method:'PUT',body:sound,headers:{'content-type':'application/octet-stream'}})).status,404);
 const foundationPeer='mindset-foundation:12:e104',levelOnePeer='mindset-1:12:e111',levelTwoPeer='mindset-2:9:e3';
  const bookVoicePath=key=>'/api/resources/recordings?exercise='+encodeURIComponent(key);
 for(const key of [foundationPeer,levelOnePeer,levelTwoPeer]){
   assert.equal((await call(bookVoicePath(key),{method:'PUT',body:sound,headers:{'content-type':'application/octet-stream'}})).status,200);
  }
  assert.deepEqual((await call('/api/resources/recordings?page=12')).data.recordings.map(row=>row.key),[foundationPeer]);
  assert.deepEqual((await call('/api/resources/recordings?book=mindset-1&page=12')).data.recordings.map(row=>row.key),[levelOnePeer]);
  assert.deepEqual((await call('/api/resources/recordings?book=mindset-1&page=12',{who:'b'})).data.recordings,[]);
 assert.deepEqual((await call('/api/resources/recordings?book=mindset-2&page=9')).data.recordings.map(row=>row.key),[levelTwoPeer]);
 assert.equal((await call(bookVoicePath(levelTwoPeer),{who:'b'})).status,404);
  const {data:levelTwoClips}=await call('/api/resources/recordings?book=mindset-2&page=9');
  const version=new URL(levelTwoClips.recordings[0].url,app.url).searchParams.get('v');
  const voiceCheck=(who,version)=>call(bookVoicePath(levelTwoPeer),{method:'POST',who,body:{version}});
  assert.equal((await voiceCheck('b',version)).status,404);
  assert.equal((await voiceCheck('a','stale')).data.code,'recording_version_conflict');
  assert.equal((await voiceCheck('a',version)).data.code,'ai_not_configured');
  assert.equal((await call(bookVoicePath(levelOnePeer),{who:'b'})).status,404);
  const tooLarge=new Uint8Array(8*1048576);tooLarge.set(sound);const extra=new FormData();extra.set('sectionId',speaking.section.id);extra.set('questionId',speaking.section.questions[1].id);extra.set('audio',new File([tooLarge],'large.wav',{type:'audio/wav'}));assert.equal((await call('/api/practice/recordings/'+speaking.id,{method:'POST',body:extra})).status,413);assert.equal((await call(voiceURL)).data.length,sound.length);
  const finished=await call('/api/practice',{method:'POST',body:{action:'finish',id:speaking.id,revision:speaking.revision,draft:speaking.draft}});assert.equal(finished.status,200,JSON.stringify(finished.data));
  const owner=(await call('/api/session')).data.user.userId,now=new Date().toISOString();
  const languageReports={overall:{cefr:'B2',summary:'Private assessment text'},writing:{assessable:true,score:6.5,cefr:'B2',transcript:'Private transcript'}};
  await app.db.prepare('INSERT INTO language_attempts (id,user_id,exam,pack_json,reports_json,revision,created_at,updated_at) VALUES (?,?,?,?,?,1,?,?)').bind('dashboard-assessment',owner,profile.exam,'{}',JSON.stringify(languageReports),now,now).run();
  const overviewPath='/api/dashboard?exam='+encodeURIComponent(profile.exam),overview=await call(overviewPath);
  assert.equal(overview.status,200);assert.deepEqual(overview.data.attempts,{total:listeningState.available?3:2,completed:1,inProgress:listeningState.available?2:1});
  assert.equal(overview.data.assessment.level,'B2');assert.equal(overview.data.assessment.skills[0].score,6.5);assert.doesNotMatch(JSON.stringify(overview.data),/Private assessment|Private transcript/);
  assert.deepEqual((await call(overviewPath,{who:'b'})).data,{attempts:{total:0,completed:0,inProgress:0},assessment:null});
  assert.equal((await call('/api/practice',{method:'POST',body:{action:'grade',id:speaking.id,sectionId:speaking.section.id}})).status,503);
  assert.equal((await app.db.prepare('SELECT count(*) AS count FROM ai_reports').first()).count,0);
  const activation=JSON.parse(await readFile(app.activationPath,'utf8'));
  assert.equal((await call('/api/admin/auth',{who:'admin',method:'POST',body:{action:'setup',username:'owner.test',password:'admin-test-password-123',activationKey:activation.token}})).status,200);
  const draft={title:'Uploaded test resource',exams:['IELTS Academic'],skill:'reading',pageCount:2,minutesPerPage:10};let resource=(await call('/api/admin/resources',{who:'admin',method:'POST',body:{action:'create',draft}})).data;
  const text=new TextEncoder().encode('Source text for testing the actual upload and storage route.');let uploaded=await call(`/api/admin/resource-files?id=${resource.id}&revision=${resource.revision}&kind=text`,{who:'admin',method:'PUT',body:text,headers:{'content-type':'text/plain','x-file-name':'fixture.txt'}});assert.equal(uploaded.status,200,JSON.stringify(uploaded.data));resource=uploaded.data;
  assert.equal((await call('/api/admin/resources',{who:'admin',method:'POST',body:{action:'publish',id:resource.id,revision:resource.revision}})).status,200);
  assert.ok((await call('/api/resources')).data.resources?.length||(await call('/api/resources')).data.entries?.length);
  assert.equal((await call('/.private/local/masira.sqlite')).status,404);assert.equal((await call('/content/exam-bank.mjs')).status,404);
  await app.close();app=await startServer({dataDirectory:data,port:0,quiet:true,environment:{AI_PROVIDER:'openai',AI_TRIAL_ENABLED:'true',OPENAI_API_KEY:'',GEMINI_API_KEY:'',ADMIN_SETUP_TOKEN_SHA256:''}});
  const restored=(await call('/api/session')).data;
  assert.equal(restored.user.username,'test.a');
  assert.deepEqual(restored.workspace.state.bookAnswers,{'mindset-1:11:e1:i2':'Persistent textbook answer'});
  assert.deepEqual(restored.workspace.state.opportunities.map(item=>item.kind),['program','funding','embassy']);
  const embassy=restored.workspace.state.opportunities.find(item=>item.id==='embassy-fixture');
  assert.equal(embassy.stage,'submitted');
  assert.equal(embassy.deadline,'2027-01-18');
  assert.equal(embassy.notes,'Bring the original documents');
  assert.deepEqual((await call('/api/session',{who:'b'})).data.workspace.state.opportunities,[]);
  assert.deepEqual((await call('/api/session',{who:'b'})).data.workspace.state.bookAnswers||{},{});
  assert.equal((await call('/api/practice?id='+attempt.id)).data.draft.answers[question],'fixture answer');assert.equal((await call(voiceURL)).data.length,sound.length);
  assert.deepEqual((await call(foundationPath)).data,sound);
  assert.deepEqual((await call(bookVoicePath(levelOnePeer))).data,sound);
  await call('/api/auth',{method:'POST',body:{action:'logout'}});assert.equal((await call('/api/session')).data.user,null);
  assert.equal((await call('/api/auth',{method:'POST',body:{action:'login',username:'test.a',password}})).status,200);
 }finally{if(app)await app.close();if(!path.resolve(data).startsWith(path.resolve(scratch)+path.sep))throw new Error('Unsafe test cleanup path');await rm(data,{recursive:true,force:true});}
});
