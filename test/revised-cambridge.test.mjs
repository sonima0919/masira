import test from 'node:test';
import assert from 'node:assert/strict';
import {EXAM_BANK} from '../content/exam-bank.mjs';
import {isSuppliedCambridge} from '../content/cambridge-selection.mjs';
import {publicSection,validateExam} from '../lib/practice.mjs';
const supplied=EXAM_BANK.filter(p=>isSuppliedCambridge(p)&&!p.id.startsWith('cambridge-21-academic-'));
const section=(id,skill)=>EXAM_BANK.find(p=>p.id===id).sections.find(s=>s.skill===skill);

test('revised searchable PDF import preserves all source papers and exposes no answer keys',()=>{
 assert.equal(supplied.length,95);
 for(const paper of supplied){
  assert.match(paper.provenance.revisedPdfSha256,/^[a-f0-9]{64}$/);
  assert.equal(paper.provenance.textRevision,'owner-revised-searchable-pdf-v29');
  assert.doesNotThrow(()=>validateExam(paper),paper.id);
  for(const s of paper.sections)assert.doesNotMatch(JSON.stringify(publicSection(s)),/acceptedAnswers|answerGroup|revisedPdfSha256/);
 }
});

test('revised completion offsets identify one exact printed marker for each interactive answer',()=>{
 let slotCount=0;
 for(const paper of supplied)for(const s of paper.sections){
  let group,groupQuestions=[];
  const inspect=()=>{
   if(!group?.answerSlots)return;
   const numbers=groupQuestions.map(q=>Number(q.id.match(/-q(\d+)$/)?.[1]));
   assert.deepEqual(group.answerSlots.map(v=>v.number).sort((a,b)=>a-b),numbers.sort((a,b)=>a-b),group.id);
   let end=-1;
   for(const slot of group.answerSlots){
    assert.ok(slot.start>=end&&slot.end>slot.start,group.id);
    assert.match(group.text.slice(slot.start,slot.end),new RegExp('^\\(?'+slot.number+'\\)?$'),group.id);
    end=slot.end;slotCount++;
   }
  };
  for(const q of s.questions){if(q.promptGroup){inspect();group=q.promptGroup;groupQuestions=[];}groupQuestions.push(q);}
  inspect();
 }
 assert.ok(slotCount>500);
 const notes=section('cambridge-18-academic-test-1','listening').questions[0].promptGroup;
 assert.deepEqual(notes.answerSlots.map(v=>v.number),[1,2,3,4,5,6,7,8,9,10]);
 assert.match(notes.text,/Postcode:\s+1/);
 assert.match(notes.text,/Doesn't own a bike because of a lack of 10/);
});

test('printed options and historical single-slot choose-two controls survive text import',()=>{
 const listening=section('cambridge-18-academic-test-1','listening');
 const q11=listening.questions.find(q=>q.id.endsWith('-q11'));
 assert.deepEqual(q11.options.map(o=>o.value),['A','B','C']);
 assert.equal(q11.options[0].text,'They are too small.');
 const historical=section('cambridge-3-academic-test-4','reading');
 assert.equal(historical.keyStatus,'unavailable');
 const q16=historical.questions.find(q=>q.id.endsWith('-q16'));
 assert.equal(q16.type,'multi');
 assert.equal(q16.acceptedAnswers,undefined);
});

test('reading articles are separated from answer groups and no image fallback is forced',()=>{
 const reading=section('cambridge-18-academic-test-1','reading');
 assert.doesNotMatch(reading.materials[0].text,/^\s*Questions?\s+1[–-]3/m);
 assert.match(reading.materials[0].text,/urban rooftop farm/);
 for(const p of supplied)for(const s of p.sections){
  for(const m of s.materials)assert.notEqual(m.sourceLayout,'original');
  for(const q of s.questions)assert.notEqual(q.promptGroup?.sourceLayout,'original');
 }
});
