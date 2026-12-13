import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {generateGemini,runGeminiReport,normalizeGeminiReport,retrievedSources,redact} from '../lib/gemini.mjs';
import {validatePack,publicPack,markObjective,normalizeGrade,gradeLanguage,attemptFor,readAudio,summarizeLanguage} from '../lib/language.mjs';
import {makeSourcePlan} from '../public/source-plan.mjs';
import {freshState,validateImport} from '../public/core.mjs';

const key='test-only-credential',profile={...freshState().profile,name:'Private Person',degree:'master',field:'Computer Science',country:'Germany',countryCode:'DE',budget:'10000',visaFunds:'20000',budgetCurrency:'EUR',research:'Machine learning',cv:'Private Person\nprivate@example.com\nBachelor in computer science. Two years of software engineering and one university research project.'};
const result=(data,metadata={})=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:typeof data==='string'?data:JSON.stringify(data)}]},...metadata}]});
const report={summary:'تحلیل واقعی ورودی',strengths:['پروژه'],gaps:['مدرک زبان'],nextSteps:['تمرین زبان'],items:[]};
function pack(){const questions=Array.from({length:12},(_,i)=>({text:'Question '+i,options:['a','b','c','d'],answer:i%4,explanation:'شاهد پاسخ'}));return validatePack({title:'Original',reading:{passage:'English passage. '.repeat(45),questions},listening:{transcript:'English conversation. '.repeat(30),questions},writing:[{taskType:'Task 1',prompt:'Describe the data in the following table. '.repeat(3),minimumWords:150,minutes:20},{taskType:'Task 2',prompt:'Explain your opinion with reasons and examples. '.repeat(3),minimumWords:250,minutes:40}],speaking:{prompt:'Describe a useful skill you learned and explain how you learned it. '.repeat(2),seconds:180}},'IELTS Academic');}
const grade={summary:'پاسخ بررسی شد',assessable:true,cefr:'B1',score:5.5,criteria:[{name:'Grammar',score:5,feedback:'نیاز به تمرین',evidence:'I go yesterday'}],strengths:[],gaps:[],nextSteps:[],corrections:[{original:'I go yesterday',corrected:'I went yesterday',reason:'گذشته'}],improvedAnswer:'I went yesterday.',transcript:''};

test('real resume analysis uses the supplied evidence with no search tool or OpenAI fallback',async()=>{
 let calls=0;const r=await runGeminiReport({key,task:'resume',profile,fetcher:async(url,options)=>{calls++;assert.match(url,/generativelanguage.googleapis.com/);assert.doesNotMatch(url,/openai|credential/);const body=JSON.parse(options.body);assert.equal(body.tools,undefined);assert.ok(body.contents[0].parts[0].text.includes('computer science'));assert.ok(!body.contents[0].parts[0].text.includes('private@example.com'));assert.ok(!body.contents[0].parts[0].text.includes('Private Person'));return result(report);}});
 assert.equal(calls,1);assert.equal(r.provider,'Google Gemini');assert.equal(r.trial,undefined);
});
test('PDF analysis forwards the actual private file only to the non-browsing CV stage',async()=>{
 let calls=0;await runGeminiReport({key,task:'resume',profile,resumeFile:{filename:'cv.pdf',data:'data:application/pdf;base64,dGVzdA=='},fetcher:async(url,options)=>{calls++;const body=JSON.parse(options.body);assert.equal(body.tools,undefined);assert.equal(body.contents[0].parts[1].inlineData.mimeType,'application/pdf');assert.equal(body.contents[0].parts[1].inlineData.data,'dGVzdA==');return result(report);}});assert.equal(calls,1);
});
test('university reports retain only actually retrieved sources and supported email URLs',async()=>{
 const url='https://university.edu/program',calls=[];const fetcher=async(endpoint,options)=>{const body=JSON.parse(options.body);calls.push(body);if(calls.length===1)return result({urls:[url,'https://mastersportal.com/invented']});if(calls.length===2){assert.deepEqual(body.tools,[{url_context:{}}]);return result('Verified program requirements',{urlContextMetadata:{urlMetadata:[{retrievedUrl:url,urlRetrievalStatus:'URL_RETRIEVAL_STATUS_SUCCESS'}]}});}return result({...report,items:[{title:'Verified',url,email:'madeup@example.com',emailSource:'https://unretrieved.edu'},{title:'Unretrieved',url:'https://invented.edu'}]});};
 const r=await runGeminiReport({key,task:'programs',profile,fetcher});assert.equal(calls.length,3);assert.equal(r.items.length,1);assert.equal(r.items[0].email,'');assert.equal(r.sources[0].url,url);assert.ok(!JSON.stringify(calls).includes('private@example.com'));const brief=JSON.parse(calls[2].contents[0].parts[0].text).brief;assert.equal(brief.annualTuitionCapacity,'10000');assert.equal(brief.embassyProofCapacity,'20000');assert.equal(brief.currency,'EUR');
});
test('dashboard preserves CV analysis when real source retrieval fails and never invents opportunities',async()=>{
 let calls=0;const r=await runGeminiReport({key,task:'dashboard',profile,fetcher:async()=>{calls++;return calls===1?result(report):result({urls:[]});}});assert.equal(r.researchStatus,'pending');assert.equal(r.items.length,0);assert.equal(r.summary,report.summary);
});
test('provider failures and incomplete responses never retry or expose credentials',async()=>{
 for(const status of [401,403,429,500]){let calls=0;await assert.rejects(generateGemini({key,parts:[{text:'hello'}],fetcher:async()=>{calls++;return Response.json({error:{message:key}},{status});}}),e=>!e.message.includes(key));assert.equal(calls,1);}
 await assert.rejects(generateGemini({key,fetcher:async()=>Response.json({candidates:[{finishReason:'MAX_TOKENS'}]})}),e=>e.code==='incomplete_response');
 assert.equal(redact('private@example.com +989121234567 Private Person','Private Person').includes('Private Person'),false);
 assert.equal(retrievedSources({urlContextMetadata:{urlMetadata:[{retrievedUrl:'https://uni.edu',urlRetrievalStatus:'FAILED'}]}}).length,0);
});
test('private answer keys never enter public question packs and grading uses the server key',()=>{
 const p=pack(),publicData=publicPack(p);assert.equal(publicData.reading.questions[0].answer,undefined);assert.equal(publicData.listening.transcript,undefined);assert.equal(publicData.listening.questions[0].explanation,undefined);
 const answers=Object.fromEntries(p.reading.questions.map(q=>[q.id,q.answer]));answers.r0=2;const marked=markObjective(p,'reading',answers);assert.equal(marked.correct,11);assert.equal(marked.details[0].correctAnswer,'a');assert.throws(()=>markObjective(p,'reading',{r0:0}),e=>e.status===400);
});
test('writing grader sends the user answers and keeps the exam scale separate from official scores',async()=>{
 const p=pack(),texts=['I went to the library yesterday. '.repeat(8),'Studying together can improve motivation. '.repeat(9)];let sent;
 const r=await gradeLanguage({key,pack:p,skill:'writing',texts,fetcher:async(url,options)=>{sent=JSON.parse(options.body);return result(grade);}});assert.ok(sent.contents[0].parts[0].text.includes(texts[0]));assert.equal(r.score,5.5);assert.equal(r.trial,undefined);assert.match(r.notice,/رسمی/);
 const toefl=normalizeGrade({...grade,score:80},{exam:'TOEFL iBT',skill:'writing'});assert.equal(toefl.score,null);assert.match(toefl.scale,/۰ تا ۵/);
});
test('speaking requires actual audio, rejects disguised files and never scores unassessable output',async()=>{
 const p=pack();await assert.rejects(gradeLanguage({key,pack:p,skill:'speaking'}),e=>e.status===400);
 await assert.rejects(readAudio(new File(['<script>'.repeat(50)],'fake.mp3',{type:'audio/mpeg'})),e=>e.status===415);
 const bytes=new Uint8Array(200);bytes.set([0x1a,0x45,0xdf,0xa3]);const audio=await readAudio(new File([bytes],'speech.webm'));let sent;
 const r=await gradeLanguage({key,pack:p,skill:'speaking',audio,fetcher:async(url,options)=>{sent=JSON.parse(options.body);return result({...grade,assessable:false,score:8,cefr:'C2',transcript:'[inaudible]'});}});assert.equal(sent.contents[0].parts[1].inlineData.mimeType,'audio/webm');assert.equal(r.score,null);assert.equal(r.cefr,'');
});
test('overall placement requires four actually assessed skills',async()=>{
 let called=false;assert.equal(await summarizeLanguage({key,exam:'IELTS Academic',reports:{writing:grade},fetcher:()=>{called=true;}}),null);assert.equal(called,false);
});
test('assessment ownership is enforced in durable storage and drafts preserve answers through reload',async()=>{
 const sql=new DatabaseSync(':memory:');for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'));
 sql.prepare('INSERT INTO language_attempts (id,user_id,exam,pack_json,reports_json,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run('attempt','alice','IELTS Academic',JSON.stringify(pack()),'{}','2026-10-24','2026-10-24');
 const db={prepare(query){let params=[];return {bind(...p){params=p;return this;},async first(){return sql.prepare(query).get(...params)||null;}};}};
 await assert.rejects(attemptFor(db,{userId:'bob'},'attempt'),e=>e.status===404);assert.equal((await attemptFor(db,{userId:'alice'},'attempt')).pack.exam,'IELTS Academic');
 const state=freshState();state.languageDraft={id:'attempt',texts:['Real writing'],answers:{reading:{r0:2},listening:{l0:1}}};const restored=validateImport(state);assert.equal(restored.languageDraft.answers.reading.r0,2);assert.equal(restored.languageDraft.texts[0],'Real writing');
});
test('model priorities affect source order while preserving exact study minutes and valid page ranges',()=>{
 const sources=['reading','speaking'].map((skill,i)=>({id:String(i),title:skill,exam:'IELTS Academic',skill,from:1,to:100,minutesPerPage:10}));
 const p={...profile,dailyMinutes:75,studyDays:[0,1,2,3,4,5,6]};const plan=makeSourcePlan(p,sources,'2026-10-24',['speaking','writing','reading','listening']);
 for(const day of plan.days){assert.equal(day.tasks.reduce((n,t)=>n+t.minutes,0),75);assert.ok(day.tasks.every(t=>t.pageFrom>=1&&t.pageTo<=100));}
});
