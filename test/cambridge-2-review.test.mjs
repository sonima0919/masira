import test from 'node:test';
import assert from 'node:assert/strict';
import {EXAM_BANK,LEGACY_CAMBRIDGE_TWO} from '../content/exam-bank.mjs';
import {validateExam,publicSection,practicePublic,markPractice} from '../lib/practice.mjs';
import {refreshSourcePresentation} from '../lib/practice-library.mjs';
import {practiceOptionValue,practiceTextSegments} from '../public/practice-core.mjs';
import {practiceEvidence} from '../lib/practice-evidence.mjs';

const papers=EXAM_BANK.filter(p=>p.id.startsWith('cambridge-2-'));
test('Cambridge 2 has a linked passage or transcript excerpt for each practice key',()=>{
 let count=0;
 for(const p of papers)for(const s of p.sections.filter(s=>s.sourceKeyReview)){
  const form=JSON.stringify(publicSection(s));
  assert.doesNotMatch(form,/"evidence"\s*:|"ranges"\s*:|"transcripts"\s*:/);
  for(const q of s.questions){
   const e=practiceEvidence(p,s,q.id);
   assert.equal(e?.kind,s.skill,q.id);
   const source=e.text??s.materials.find(m=>m.id===e.materialId).text;
   assert.ok(e.ranges.length);
   for(const {start,end} of e.ranges){
    assert.ok(start>=0&&end<=source.length&&source.slice(start,end).trim().length>4,q.id);
   }
   if(e.kind==='listening')assert.doesNotMatch(e.text,/\bQ\d+\b/);
   if(q.acceptedAnswers.includes('NOT GIVEN'))assert.equal(e.contextOnly,true);
   count++;
  }
 }
 assert.equal(count,400);
});
const skill=(test,skill)=>papers.find(p=>p.id.endsWith('-'+test)).sections.find(s=>s.skill===skill);
test('Cambridge 2 preserves all 400 numbered answers, source parts and private evidence',()=>{
 assert.equal(papers.length,6);
 let total=0,previouslyMissing=0;
 for(const p of papers){
  validateExam(p);
  const old=LEGACY_CAMBRIDGE_TWO.find(before=>before.id===p.id);
  for(const s of p.sections){
   const packet=publicSection(s);
   assert.doesNotMatch(JSON.stringify(packet),/answerAliases|reviewNotes|sourceKeyReview|acceptedAnswers|answerGroup|INTERVIEWER.S NOTES|Model answer|www.zandienglish/i);
   const original=old.sections.find(v=>s.id===v.id);
   if(original)assert.deepEqual(s.questions.map(q=>q.id),original.questions.map(q=>q.id));
   if(!s.sourceKeyReview)continue;
   assert.equal(s.keyStatus,undefined);
   assert.deepEqual(s.parts.flatMap(p=>p.questionIds),s.questions.map(q=>q.id));
   assert.ok(s.sourceKeyReview.pages.every(n=>p.provenance.sourceKeyPages.includes(n)));
   const groups=new Map(),answers={};
   for(const [i,q] of s.questions.entries()){
    if(!original?.questions[i].acceptedAnswers)previouslyMissing++;
    assert.equal(q.sourceAnchor.number,i+1);
    assert.ok(q.acceptedAnswers.length);
    assert.ok(q.acceptedAnswers.every(v=>Array.isArray(v)?v.length===2:v.trim().length>0));
    if(q.options){
     const choices=q.options.map(practiceOptionValue);
     assert.equal(new Set(choices).size,choices.length);
     for(const a of q.acceptedAnswers.flat())assert.ok(choices.includes(a),q.id);
    }
    const idx=groups.get(q.answerGroup)||0;
    answers[q.id]=q.acceptedAnswers[idx];
    if(q.answerGroup)groups.set(q.answerGroup,idx+1);
    total++;
   }
   assert.equal(markPractice(s,{answers}).correct,s.questions.length);
   assert.equal(markPractice(s,{answers:{}}).correct,0);
   for(const q of s.questions.filter(q=>q.type==='text')){
    for(const answer of q.acceptedAnswers)assert.ok(markPractice(s,{answers:{[q.id]:answer}}).details.find(x=>x.id===q.id).correct,q.id+' '+answer);
   }
  }
 }
 assert.equal(total,400);
 assert.equal(previouslyMissing,360);
});

test('Cambridge 2 printed conditions, alternatives, paired choices and linked blanks',()=>{
 const score=(n,skillName,values)=>{
  const s=skill(n,skillName);
  return markPractice(s,{answers:Object.fromEntries(Object.entries(values).map(([k,v])=>[s.questions[k-1].id,v]))}).correct;
 };
 assert.equal(score(1,'listening',{6:'F',7:'D',8:'B',12:'900',13:'Africa'}),3);
 assert.equal(score(2,'listening',{15:['8 pm','7 am'],31:'A',34:['wet','cool'],35:['wool',''],38:['warm','wet']}),4);
 assert.equal(score(3,'listening',{5:['E','A'],6:['C'],7:['C','E'],22:['18','20,000'],26:['May','March']}),3);
 assert.equal(score(4,'listening',{10:['1','5'],16:'socks',17:'walking boots',18:'long trousers',19:'poisonous snakes',20:'snakes'}),5);
 assert.equal(score(2,'reading',{21:'technical glossaries',22:'part-time language courses',23:'translation services',24:'industrial training schemes'}),4);
 assert.equal(score('a','reading',{6:'I',7:'D',8:'G',9:'G'}),3);
 assert.equal(score('b','reading',{33:'sent',34:'photographic negatives'}),1);
 const item=skill(2,'listening').questions[30];
 assert.equal(item.options[0].text,'3%');
 assert.match(practiceEvidence(papers[1],skill(2,'listening'),item.id).text,/3% by the middle/);
 assert.equal(skill(4,'reading').questions[33].acceptedAnswers[0],'C');
 for(const bank of papers){
  const sections=bank.sections.map(s=>s.id);
  const state={id:'review',sections,current_section:1,drafts:{},results:{[sections[0]]:{correct:40,total:40}},reports:{},deadline_at:123456,revision:0};
  assert.deepEqual(practicePublic(state,bank).results,{});
  assert.equal(practicePublic({...state,deadline_at:0},bank).results[sections[0]].correct,40);
 }
});

test('Only completed sessions include source writing models and role-play notes',()=>{
 for(const bank of papers){
  const sections=bank.sections.map(s=>s.id);
  const state={id:'review',sections,drafts:{},results:{},reports:{},deadline_at:0,revision:0};
  for(let i=0;i<sections.length;i++)assert.equal(practicePublic({...state,current_section:i},bank).review,undefined);
  const {review}=practicePublic({...state,current_section:sections.length},bank);
  const notes=review.find(r=>r.section.skill==='writing').reviewNotes;
  assert.equal(notes?.length||0,2);
  for(const note of notes||[])assert.ok(note.text.length>500&&!note.text.includes('www.'));
  if(sections.includes('speaking'))assert.equal(review.find(r=>r.section.skill==='speaking').reviewNotes.length,1);
 }
 for(const p of LEGACY_CAMBRIDGE_TWO)assert.deepEqual(refreshSourcePresentation(p).sections.flatMap(s=>s.questions.map(q=>q.acceptedAnswers)),p.sections.flatMap(s=>s.questions.map(q=>q.acceptedAnswers)));
});
