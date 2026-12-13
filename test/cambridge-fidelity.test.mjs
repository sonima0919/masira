import test from 'node:test';
import assert from 'node:assert/strict';
import {EXAM_BANK} from '../content/exam-bank.mjs';
import {markPractice,publicSection} from '../lib/practice.mjs';
const supplied=EXAM_BANK.filter(p=>p.exam==='IELTS Academic'||Number(p.id.match(/^cambridge-(\d+)/)?.[1])<=10);
const section=(id,skill)=>EXAM_BANK.find(p=>p.id===id).sections.find(s=>s.skill===skill);

test('supplied Cambridge task anchors point only to original source context and contain no generic placeholder stems',()=>{
 assert.equal(supplied.length,99);
 for(const paper of supplied){
  if(paper.id.startsWith('cambridge-21-academic-'))continue;
  for(const s of paper.sections){
   if(!['reading','listening'].includes(s.skill))continue;
   let group;
   for(const q of s.questions){
    if(q.promptGroup)group=q.promptGroup;
    assert.doesNotMatch(q.text,/Enter the answer for this numbered item/);
    assert.equal(q.sourceAnchor?.groupId,group?.id,q.id);
    assert.equal(q.sourceAnchor.number,Number(q.id.match(/-q(\d+)$/)[1]));
    if(q.sourceAnchor.start!==undefined)assert.equal(group.text.slice(q.sourceAnchor.start,q.sourceAnchor.end),q.text,q.id);
    if(['tfng','ynng'].includes(q.type)&&q.acceptedAnswers){
     const options=q.options.map(o=>typeof o==='string'?o:o.value);
     for(const answer of q.acceptedAnswers)assert.ok(options.includes(answer),q.id+': '+answer);
    }
   }
  }
 }
});

test('printed MCQ letter range and complete multiline true/false statements survive the import',()=>{
 const c1=section('cambridge-1-academic-test-1','listening');
 for(const q of c1.questions.slice(0,5)){
  assert.equal(q.type,'choice');assert.deepEqual(q.options.map(o=>o.value),['A','B','C','D']);
 }
 const c19=section('cambridge-19-academic-test-4','reading');
 assert.match(c19.questions[2].text,/of a lifecycle event\./);
 assert.deepEqual(c19.questions[2].options.map(o=>typeof o==='string'?o:o.value),['TRUE','FALSE','NOT GIVEN']);
 const shared=section('cambridge-1-general-test-a','reading');
 assert.equal(shared.questions.find(q=>q.id.endsWith('-q22')).type,'tfng');
});

test('verified any-order source groups give each selected letter one mark and reveal no keys publicly',()=>{
 const s=section('cambridge-1-academic-test-1','reading');
 const answers=Object.fromEntries([26,27,28].map((n,i)=>[s.questions.find(q=>q.id.endsWith('-q'+n)).id,['E','A','D'][i]]));
 const result=markPractice(s,{answers});
 assert.equal(result.details.filter(x=>/-q(26|27|28)$/.test(x.id)&&x.correct).length,3);
 for(const k of Object.keys(answers))answers[k]='A';
 assert.equal(markPractice(s,{answers}).details.filter(x=>/-q(26|27|28)$/.test(x.id)&&x.correct).length,1);
 assert.doesNotMatch(JSON.stringify(publicSection(s)),/acceptedAnswers|answerGroup|sourcePdfSha256/);
});

test('verified source key annotations do not become answer strings',()=>{
 for(const paper of supplied)for(const s of paper.sections)for(const q of s.questions)for(const answer of q.acceptedAnswers||[]){
  if(typeof answer==='string')assert.doesNotMatch(answer,/Answer key with extra|MUST STATE ALL|MUST BE IN ORDER|[\uf8fc-\uf8ff]/,q.id);
 }
});

test('sections with control and key conflicts save answers without scoring a guessed key',()=>{
 for(const paper of supplied)for(const s of paper.sections.filter(s=>s.sourceKeyHold)){
  assert.equal(s.keyStatus,'unavailable');
  assert.ok(s.questions.every(q=>!q.acceptedAnswers&&!q.answerGroup));
  const marked=markPractice(s,{answers:{[s.questions[0].id]:'typed response'}});
  assert.equal(marked.ungraded,true);assert.equal(marked.responseCount,1);assert.deepEqual(marked.details,[]);
 }
});
