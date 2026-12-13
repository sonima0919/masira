import test from 'node:test';
import assert from 'node:assert/strict';
import foundation from '../public/study-books/mindset-foundation/index.json' with {type:'json'};
import level1 from '../public/study-books/mindset-1/index.json' with {type:'json'};
import level2 from '../public/study-books/mindset-2/index.json' with {type:'json'};
import {FOUNDATION_KEY} from '../content/foundation-answer-key.mjs';
import {STUDY_BOOKS} from '../public/study-books/catalog.mjs';
import {checkFoundationAnswer, foundationTranscript, gradeFoundationResponse} from '../lib/foundation-practice.mjs';
import {renderBookReader} from '../public/book-library.mjs';
import {bookTranscript,checkBookAnswer,gradeBookResponse,gradeBookVoice} from '../lib/book-practice.mjs';
import {aiSessionStatus,assessmentConfiguration} from '../lib/ai-provider.mjs';

const noModel = async () => assert.fail('Printed answers must never call the model');
const answer = (id,value,runOpen=noModel) => checkFoundationAnswer({id:'mindset-foundation:'+id,answer:value,runOpen});

test('printed rows address the original controls and all keyed select values can be entered', () => {
 for(const [page,rows] of Object.entries(FOUNDATION_KEY)){
  for(const [id,row] of Object.entries(rows)){
   const exercise=foundation.pages[Number(page)-1].exercises.find(item=>item.id===id);
   const answers=row.split('|');
   assert.equal(exercise.items.length,answers.length,`${page} ${id}`);
   exercise.items.forEach((item,index)=>{
    const key=answers[index];
    if(!key)return;
    if(item.check)assert.match(key,/^[01]$/);
    if(item.options)assert.ok((item.optionLabels??item.options).some(option=>key.toLowerCase().split('~').includes(option.toLowerCase())),`${page} ${id}:${index+1} ${key}`);
   });
  }
 }
});

test('checks the printed key per slot, accepting printed variants and rejecting different answers',async()=>{
 assert.deepEqual(await answer('17:e116:i1','USA'),{type:'key',correct:true,expected:['USA']});
 assert.equal((await answer('17:e116:i2','USA')).correct,false);
 assert.equal((await answer('15:e110:i16','falls')).correct,true);
 assert.equal((await answer('82:e105:i4','8:00')).correct,true);
 assert.equal((await answer('23:e107:i1','B')).correct,true);
 assert.deepEqual((await answer('23:e107:i1','A')).expected,['2']);
 assert.equal((await answer('36:e104:i9','0')).correct,true);
 await assert.rejects(answer('23:e108:i1',''),{code:'empty_or_invalid_book_answer'});
 await assert.rejects(answer('23:e108:i999','very comfortable'),{code:'book_answer_not_found'});
 await assert.rejects(answer('17:e120:i1','Yes'),{code:'book_peer_review'});
});

test('open feedback compares the accepted submission against a trusted exercise-specific sample',async()=>{
 const previous='I wakes up early.';
 const result=await answer('15:e111:i1',previous,async input=>{
  assert.equal(input.answer,previous);
  assert.match(input.task,/daily routine/);
  assert.match(input.sample,/I usually get up/);
  return gradeFoundationResponse(input,{key:'mock',model:'gpt-6-luna'},async(url,request)=>{
   const sent=JSON.parse(request.body);
   assert.match(url,/\/responses$/);
   assert.match(JSON.stringify(sent.input),/I wakes up early/);
   assert.match(JSON.stringify(sent.input),/I usually get up/);
   return Response.json({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify({feedback:'فعل را با فاعل هماهنگ کن.',revision:'I wake up early.'})}]}]});
  });
 });
 assert.equal(result.type,'open');
 assert.equal(result.revision,'I wake up early.');
 assert.match(result.sample,/daily|laundry/);
 await assert.rejects(answer('15:e111:i1',previous,input=>gradeFoundationResponse(input,{})),{code:'ai_not_configured'});
});

test('printed listening tracks show source text and evidence only on their matching book pages',()=>{
 const available=new Set();
 for(const page of foundation.pages)for(const track of page.tracks){
  if(track==='01')continue;
  const {paragraphs,referencePage}=foundationTranscript(page.number,track);
  assert.ok(referencePage>=131&&referencePage<=135);
  assert.ok(paragraphs.flat().some(part=>part.highlight));
  assert.ok(paragraphs.flat().every(part=>!part.text.includes('[[')&&!part.text.includes(']]')));
  available.add(track);
 }
 assert.equal(available.size,19);
 assert.ok(foundationTranscript(17,'02').paragraphs.flat().some(part=>part.highlight&&part.text.includes('USA')));
 assert.throws(()=>foundationTranscript(17,'01'),{code:'book_transcript_unavailable'});
 assert.throws(()=>foundationTranscript(23,'02'),{code:'book_track_not_found'});
});

test('renders a check control for each Foundation field and the transcript only with mapped audio',()=>{
 const render=(slug,index,page)=>renderBookReader({book:STUDY_BOOKS.find(book=>book.book===slug),index,page,answers:{}},{esc:String,num:String,I:()=>''});
 const page=foundation.pages[16];
 const html=render('mindset-foundation',foundation,page);
 assert.equal((html.match(/data-book-check(?=\s)/g)||[]).length,page.exercises.reduce((total,exercise)=>total+exercise.items.length,0));
 assert.match(html,/data-book-transcript="17" data-track-ids="01,02"/);
 assert.doesNotMatch(render('mindset-foundation',foundation,foundation.pages[14]),/data-book-transcript=/);
 for(const [slug,index,number] of [['mindset-1',level1,17],['mindset-2',level2,23]]){
  const page=index.pages[number-1],html=render(slug,index,page);
  assert.equal((html.match(/data-book-check(?=\s)/g)||[]).length,page.exercises.reduce((total,exercise)=>total+exercise.items.length,0));
  assert.match(html,new RegExp('data-book-transcript="'+number+'"'));
  assert.doesNotMatch(render(slug,index,index.pages[8]),/data-book-transcript=/);
 }
});

test('each Mindset lesson displays the instruction and example without teacher references',()=>{
 for(const [slug,index] of [['mindset-foundation',foundation],['mindset-1',level1],['mindset-2',level2]]){
  const page=index.pages.find(page=>page.exercises.some(exercise=>exercise.lesson?.example));
  const html=renderBookReader({book:STUDY_BOOKS.find(book=>book.book===slug),index,page,answers:{}},{esc:String,num:String,I:()=>''});
  const lessons=[...html.matchAll(/<details class="book-lesson"[\s\S]*?<\/details>/g)].map(match=>match[0]);
  assert.ok(lessons.length);
  assert.ok(lessons.every(lesson=>!/<a\b|<blockquote\b|راهنمای مدرس|teacherPage/.test(lesson)));
  assert.ok(lessons.some(lesson=>/class="book-lesson-example"/.test(lesson)));
 }
});

test('both levels check source keys, and an open Level 2 field passes the same exercise’s sample to the model',async()=>{
 const check=(id,answer,runOpen=noModel)=>checkBookAnswer({id,answer,runOpen});
 assert.equal((await check('mindset-1:10:e103:i1','h')).correct,true);
 assert.equal((await check('mindset-1:10:e103:i1','a')).correct,false);
 assert.equal((await check('mindset-2:23:e1:i1','Churchill Road')).correct,true);
 assert.equal((await check('mindset-2:23:e1:i1','Church Mill Road')).correct,false);
 assert.equal((await check('mindset-2:23:e1:i9','07863 905073')).correct,true);
 const response=await check('mindset-2:9:e3:i1','I would lives in a flat.',async input=>{
  assert.match(input.sample,/My dream house would be/);
  assert.match(input.prompt,/dream home/);
  assert.equal(input.bookTitle,'Mindset for IELTS Level 2');
  return {feedback:'پس از would از شکل سادهٔ فعل استفاده کن.',revision:'I would live in a flat.'};
 });
 assert.equal(response.type,'open');
 assert.equal(response.revision,'I would live in a flat.');
 assert.equal((await check('mindset-2:11:e106:i1','something')).type,'source');
 assert.match((await gradeBookResponse({task:'Describe your town.',prompt:'',field:'',answer:'It has a park.',sample:''},{key:'test'},async()=>Response.json({
  candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({feedback:'مکان پارک را مشخص کن.',revision:'It has a park near the river.',sample:'My town has a park near the station.'})}]}}]
 }))).sample,/near the station/);
});

test('Level 1 and Level 2 transcripts are isolated by book and verify the evidence for the selected track',()=>{
 const levelOne=bookTranscript('mindset-1',18,'04');
 const levelTwo=bookTranscript('mindset-2',23,'03');
 assert.ok(levelOne.paragraphs.flat().some(part=>part.highlight&&part.text==='20 people'));
 assert.ok(levelTwo.paragraphs.flat().some(part=>part.highlight&&part.text==='Churchill Road'));
 assert.throws(()=>bookTranscript('mindset-2',22,'03'),{code:'book_track_not_found'});
 assert.throws(()=>bookTranscript('mindset-1',23,'04'),{code:'book_track_not_found'});
});

test('assessment-only Hydrogen sends book instructions and the original audio, with no advice for inaudible speech',async()=>{
 const env={AI_PROVIDER:'openai',GEMINI_ASSESSMENT_MODEL:'gemini-4-hydrogen',GEMINI_API_KEY:'fixture-only'};
 assert.deepEqual(aiSessionStatus(env),{aiConfigured:false,assessmentConfigured:true,aiTrial:false,aiProvider:'openai'});
 const grade=assessable=>gradeBookVoice('mindset-2:9:e3',{mimeType:'audio/mp4',data:'AA=='},assessmentConfiguration(env),async(url,request)=>{
  assert.match(url,/\/gemini-4-hydrogen:generateContent$/);
  const {contents,generationConfig}=JSON.parse(request.body);
  assert.match(contents[0].parts[0].text,/dream home/);
  assert.deepEqual(contents[0].parts[1].inlineData,{mimeType:'audio/m4a',data:'AA=='});
  assert.equal(generationConfig.thinkingConfig.thinkingLevel,'low');
  const data={assessable,summary:'جمله را با would کامل کن.',transcript:assessable?'I would live in a flat.':'[inaudible]',improvedAnswer:'I would live in a flat.',pronunciation:'تکیه در ۰۰:۰۳'};
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(data)}]}}]});
 });
 assert.equal((await grade(true)).pronunciation,'تکیه در ۰۰:۰۳');
 assert.equal((await grade(false)).pronunciation,'');
 assert.equal((await grade(false)).improvedAnswer,'');
});
