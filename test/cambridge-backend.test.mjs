import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {EXAM_BANK} from '../content/exam-bank.mjs';
import {CAMBRIDGE_SOURCE_IDS,isSuppliedCambridge} from '../content/cambridge-selection.mjs';
import {MASIRA_FOR_NIMA} from '../public/cambridge-focus.mjs';
import {publicSection,cleanSourceAnchor,validateExam} from '../lib/practice.mjs';
import {freshState} from '../public/core.mjs';
register(new URL('../scripts/local-runtime/loader.mjs',import.meta.url));
const {startServer}=await import('../scripts/local-runtime/server.mjs');

test('the Cambridge collection contains exactly the 99 papers present in the supplied archive',()=>{
 assert.equal(CAMBRIDGE_SOURCE_IDS.length,99);assert.equal(new Set(CAMBRIDGE_SOURCE_IDS).size,99);
 const papers=EXAM_BANK.filter(isSuppliedCambridge);
 assert.equal(papers.length,99);assert.equal(papers.filter(p=>p.exam==='IELTS Academic').length,84);assert.equal(papers.filter(p=>p.exam==='IELTS General Training').length,15);
 assert.ok(!isSuppliedCambridge({id:'cambridge-21-general-test-1',exam:'IELTS General Training'}));
 assert.ok(!isSuppliedCambridge({id:'custom-upload',exam:'IELTS Academic'}));
});

test('public question anchors are a bounded whitelist and cannot carry answer keys',()=>{
 const anchor={kind:'numbered-text',number:1,groupId:'task-1',start:3,end:17,acceptedAnswers:['secret'],explanation:'private'};
 const question={id:'q1',type:'text',text:'Question',sourceAnchor:anchor,acceptedAnswers:['secret']};
 const visible=publicSection({id:'reading',skill:'reading',questions:[question]});
 assert.deepEqual(visible.questions[0].sourceAnchor,{kind:'numbered-text',number:1,groupId:'task-1',start:3,end:17});
 assert.ok(!JSON.stringify(visible).includes('secret'));assert.ok(!JSON.stringify(visible).includes('private'));
 assert.equal(cleanSourceAnchor({...anchor,number:101}),undefined);assert.equal(cleanSourceAnchor({...anchor,groupId:'__proto__'}),undefined);
 assert.deepEqual(cleanSourceAnchor({...anchor,start:-1,end:30000}),{kind:'numbered-text',number:1,groupId:'task-1'});
});

test('source-only controls need a real task context before an empty stem can be accepted',()=>{
 const question={id:'q1',type:'text',text:'',sourceAnchor:{kind:'context-only',number:1,groupId:'original-task'},promptGroup:{id:'original-task',text:'',referenceImages:['/exam-assets/original-page.jpg']}};
 const paper={id:'source-only',exam:'IELTS Academic',title:'Source fixture',permissionConfirmed:true,sourceUrl:'https://example.edu/source',sections:[{id:'reading',title:'Reading',skill:'reading',seconds:60,keyStatus:'unavailable',questions:[question]}]};
 assert.equal(validateExam(paper),paper);
 assert.throws(()=>validateExam({...paper,sections:[{...paper.sections[0],questions:[{...question,sourceAnchor:undefined}]}]}));
 assert.throws(()=>validateExam({...paper,sections:[{...paper.sections[0],questions:[{...question,promptGroup:{id:'original-task',text:''}}]}]}));
});

test('Cambridge catalog and practice answer checks use real HTTP ownership, scope and saved drafts',async()=>{
 const root=fileURLToPath(new URL('../',import.meta.url)),scratch=path.join(root,'.sites-runtime');await mkdir(scratch,{recursive:true});
 const directory=await mkdtemp(path.join(scratch,'cambridge-api-'));let app;const cookies={a:'',b:''};
 async function call(url,{who='a',body,method=body===undefined?'GET':'POST'}={}){
  const response=await fetch(app.url+url,{method,headers:{...(cookies[who]?{cookie:cookies[who]}:{}),...(body===undefined?{}:{origin:app.url,'content-type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(response.headers.getSetCookie().length)cookies[who]=response.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
  return {status:response.status,data:await response.json()};
 }
 try{
  app=await startServer({dataDirectory:directory,port:0,quiet:true,environment:{OPENAI_API_KEY:'',GEMINI_API_KEY:'',AI_TRIAL_ENABLED:'false',ADMIN_SETUP_TOKEN_SHA256:''}});
  assert.equal((await call('/api/practice?catalog=cambridge')).status,401);
  const profile={...freshState().profile,name:'Cambridge Learner',phone:'+12025550123',service:'language',exam:'TOEFL iBT',scoreScale:'1-6',target:'5',levelMethod:'known',selfLevel:'B1'};
  for(const who of ['a','b']){const signup=await call('/api/auth',{who,body:{action:'signup',username:'cambridge.'+who,password:'cambridge-test-password-123',profile}});assert.equal(signup.status,201,JSON.stringify(signup.data));}
  assert.equal((await call('/api/practice')).data.exams.length,0);
  const academic=await call('/api/practice?catalog=cambridge');
  assert.equal(academic.status,200);assert.equal(academic.data.catalog,'cambridge');assert.equal(academic.data.exams.length,84);assert.ok(academic.data.exams.every(isSuppliedCambridge));
  assert.ok(!JSON.stringify(academic.data).includes('acceptedAnswers'));
  const general=await call('/api/practice?catalog=cambridge&exam='+encodeURIComponent('IELTS General Training'));
  assert.equal(general.data.exams.length,15);assert.ok(general.data.exams.every(isSuppliedCambridge));
  assert.equal((await call('/api/practice?catalog=cambridge&exam=TOEFL')).status,400);
  const create={action:'create',catalog:'cambridge',exam:'IELTS Academic',examId:MASIRA_FOR_NIMA.referencePaperId,skill:'reading',mode:'practice'};
  assert.equal((await call('/api/practice',{body:{...create,catalog:undefined}})).status,404);
  assert.equal((await call('/api/practice',{body:{...create,exam:'IELTS General Training',examId:'cambridge-21-general-test-1'}})).status,404);
  const another=await call('/api/practice',{body:{...create,exam:'IELTS General Training',examId:'cambridge-5-general-test-a'}});
  assert.equal(another.status,200);assert.equal(another.data.examId,'cambridge-5-general-test-a');assert.equal(another.data.section.skill,'reading');assert.ok(another.data.section.parts.length>1);
  const made=await call('/api/practice',{body:create});assert.equal(made.status,200,JSON.stringify(made.data));let attempt=made.data;
  const privateSection=EXAM_BANK.find(p=>p.id===create.examId).sections.find(s=>s.id===attempt.section.id),question=privateSection.questions[0];
  const check={action:'check',id:attempt.id,revision:attempt.revision,sectionId:attempt.section.id,questionId:question.id};
  assert.equal((await call('/api/practice',{who:'b',body:check})).status,404);
  const before=await call('/api/practice',{body:{...check,draft:{answers:{[question.id]:question.acceptedAnswers[0]}}}});
  assert.equal(before.status,200);assert.equal(before.data.correct,false);assert.equal(before.data.selected,'');
  const saved=await call('/api/practice',{body:{action:'save',id:attempt.id,revision:attempt.revision,draft:{answers:{[question.id]:question.acceptedAnswers[0]}}}});assert.equal(saved.status,200);attempt=saved.data;
  assert.equal((await call('/api/practice',{body:check})).status,409);
  const checked=await call('/api/practice',{body:{...check,revision:attempt.revision}});
  assert.equal(checked.status,200);assert.equal(checked.data.correct,true);assert.deepEqual(checked.data.acceptedAnswers,question.acceptedAnswers);
  assert.equal(checked.data.revision,attempt.revision);assert.equal(checked.data.questionId,question.id);assert.equal(checked.data.details,undefined);
  assert.equal((await call('/api/practice',{body:{...check,revision:attempt.revision,sectionId:'writing'}})).status,400);
  assert.equal((await call('/api/practice',{body:{...check,revision:attempt.revision,questionId:'not-this-section'}})).status,404);
  const reopened=(await call('/api/practice?id='+attempt.id)).data;
  assert.deepEqual(reopened.results,{});assert.equal(reopened.revision,attempt.revision);assert.ok(!JSON.stringify(reopened).includes('acceptedAnswers'));
  const academicAttempts=(await call('/api/practice?catalog=cambridge&exam=IELTS%20Academic')).data.attempts;
  assert.ok(academicAttempts.some(a=>a.id===attempt.id));assert.ok(!academicAttempts.some(a=>a.id===another.data.id));
  assert.deepEqual((await call('/api/practice?catalog=cambridge&exam=IELTS%20General%20Training')).data.attempts.map(a=>a.id),[another.data.id]);
  const timed=await call('/api/practice',{body:{...create,mode:'exam'}});assert.equal(timed.status,200);
  const denied=await call('/api/practice',{body:{...check,id:timed.data.id,revision:timed.data.revision}});
  assert.equal(denied.status,403);assert.equal(denied.data.code,'practice_only');assert.ok(!JSON.stringify(denied.data).includes('acceptedAnswers'));
  const pairPaper=EXAM_BANK.find(p=>p.id===MASIRA_FOR_NIMA.referencePaperId),pairSection=pairPaper.sections.find(s=>s.skill==='listening'),first=pairSection.questions.find(q=>q.answerGroup),second=pairSection.questions.find(q=>q.answerGroup===first.answerGroup&&q.id!==first.id);
  let paired=(await call('/api/practice',{body:{...create,skill:'listening'}})).data;
  const savePair=async answers=>{const response=await call('/api/practice',{body:{action:'save',id:paired.id,revision:paired.revision,draft:{answers}}});assert.equal(response.status,200,JSON.stringify(response.data));paired=response.data;};
  const checkPair=async questionId=>{const response=await call('/api/practice',{body:{action:'check',id:paired.id,revision:paired.revision,sectionId:pairSection.id,questionId}});assert.equal(response.status,200,JSON.stringify(response.data));return response.data;};
  await savePair({[first.id]:first.acceptedAnswers[1],[second.id]:first.acceptedAnswers[0]});
  assert.equal((await checkPair(first.id)).correct,true);assert.equal((await checkPair(second.id)).correct,true);
  await savePair({[first.id]:first.acceptedAnswers[0],[second.id]:first.acceptedAnswers[0]});
  assert.equal((await checkPair(first.id)).correct,true);assert.equal((await checkPair(second.id)).correct,false);
  await savePair({[second.id]:first.acceptedAnswers[1]});assert.equal((await checkPair(second.id)).correct,true);
  assert.deepEqual((await call('/api/practice?id='+paired.id)).data.results,{});
  const snapshot=structuredClone(EXAM_BANK.find(p=>p.id===create.examId));const quarantined=snapshot.sections.find(s=>s.id===attempt.section.id);quarantined.keyStatus='unavailable';for(const q of quarantined.questions){delete q.acceptedAnswers;delete q.answerGroup;}
  await app.db.prepare('UPDATE practice_attempts SET exam_snapshot=? WHERE id=?').bind(JSON.stringify(snapshot),attempt.id).run();
  assert.equal((await call('/api/practice',{body:{...check,revision:attempt.revision}})).data.code,'source_key_unavailable');
  // The same reviewed paper must act differently in untimed practice and an exam.
  const c1={...create,examId:'cambridge-1-academic-test-1',skill:''};
  for(const skill of ['listening','reading']){
   const res=await call('/api/practice',{body:{...c1,skill}});
   assert.equal(res.status,200);
   const {id,section,revision}=res.data;
   const checked=await call('/api/practice',{body:{action:'check',id,revision,sectionId:section.id,questionId:section.questions[0].id}});
   assert.equal(checked.status,200);
   const e=checked.data.evidence;
   const text=e.text||section.materials.find(m=>m.id===e.materialId).text;
   assert.match(text.slice(e.ranges[0].start,e.ranges[0].end),skill==='listening'?/buckles/:/stored fire/);
  }
  const timedPaper=await call('/api/practice',{body:{...c1,mode:'exam'}});
  assert.equal(timedPaper.status,200);
  let live=timedPaper.data;
  const firstSection=live.section.id,firstQ=live.section.questions[0].id;
  assert.equal(live.sections.length,4);
  for(let i=0;i<4;i++){
   assert.equal(live.mode,'exam');
   assert.equal(live.gradeAtEnd,true);
   const request={id:live.id,revision:live.revision,sectionId:live.section.id,questionId:live.section.questions[0].id};
   assert.equal((await call('/api/practice',{body:{...request,action:'check'}})).status,403);
   if(i===1){
    assert.equal((await call('/api/practice',{body:{...request,sectionId:firstSection,action:'grade'}})).status,403);
    const stored=await app.db.prepare('SELECT results_json FROM practice_attempts WHERE id=?').bind(live.id).first();
    assert.doesNotMatch(stored.results_json,/acceptedAnswers|correct|details/);
    const history=(await call('/api/practice?catalog=cambridge')).data.attempts.find(a=>a.id===live.id);
    assert.equal(history.skills[0].correct,undefined);
   }
   const next=await call('/api/practice',{body:{...request,action:'finish',draft:{answers:i===0?{[firstQ]:'A'}:{}}}});
   assert.equal(next.status,200);
   live=next.data;
   if(i<3){
    for(const state of [live,(await call('/api/practice?id='+live.id)).data]){
     assert.deepEqual(state.results,{});assert.deepEqual(state.reports,{});
     assert.equal(state.review,undefined);
     assert.doesNotMatch(JSON.stringify(state),/acceptedAnswers|transcripts|reviewNotes/);
    }
   }
  }
  assert.equal(live.complete,true);
  assert.equal(live.results[firstSection].correct,1);
  assert.deepEqual(live.results[firstSection].details[0].acceptedAnswers,['A']);
  assert.equal(live.review.length,4);
  const single=(await call('/api/practice',{body:{...c1,mode:'exam',skill:'reading'}})).data;
  const done=await call('/api/practice',{body:{action:'finish',id:single.id,revision:single.revision,draft:{answers:{[single.section.questions[0].id]:'preserve'}}}});
  assert.equal(done.data.complete,true);assert.equal(done.data.results[single.section.id].correct,1);
 }finally{if(app)await app.close();if(!path.resolve(directory).startsWith(path.resolve(scratch)+path.sep))throw new Error('Unsafe fixture path');await rm(directory,{recursive:true,force:true});}
});
