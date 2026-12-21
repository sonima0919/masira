import test from 'node:test';
import assert from 'node:assert/strict';
import {EXAM_BANK,LEGACY_CAMBRIDGE_ONE} from '../content/exam-bank.mjs';
import {validateExam,publicSection,practicePublic,markPractice} from '../lib/practice.mjs';
import {refreshSourcePresentation} from '../lib/practice-library.mjs';
import {practiceOptionValue,practiceTextSegments} from '../public/practice-core.mjs';
import {practiceEvidence} from '../lib/practice-evidence.mjs';

const papers=EXAM_BANK.filter(p=>p.id.startsWith('cambridge-1-'));
test('Cambridge 1 has a linked passage or transcript excerpt for each practice key',()=>{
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
 assert.equal(count,365);
 const s=papers[3].sections[0],e=practiceEvidence(papers[3],s,s.questions[30].id);
 assert.match(e.text.slice(e.ranges[0].start,e.ranges[0].end),/scored opening/);
});
const skill=(test,skill)=>papers.find(p=>p.id.endsWith('-'+test)).sections.find(s=>s.skill===skill);
test('Cambridge 1 preserves all 365 numbered answers, source parts and private evidence',()=>{
 assert.equal(papers.length,5);
 let total=0,previouslyMissing=0;
 for(const p of papers){
  validateExam(p);
  const old=LEGACY_CAMBRIDGE_ONE.find(before=>before.id===p.id);
  for(const s of p.sections){
   const packet=publicSection(s);
   assert.doesNotMatch(JSON.stringify(packet),/reviewNotes|sourceKeyReview|acceptedAnswers|answerGroup|INTERVIEWER.S NOTES|Model answer|www.zandienglish/i);
   const original=old.sections.find(v=>s.id===v.id);
   assert.deepEqual(s.questions.map(q=>q.id),original.questions.map(q=>q.id));
   if(!s.sourceKeyReview)continue;
   assert.equal(s.keyStatus,undefined);
   assert.deepEqual(s.parts.flatMap(p=>p.questionIds),s.questions.map(q=>q.id));
   assert.ok(s.sourceKeyReview.pages.every(n=>p.provenance.sourceKeyPages.includes(n)));
   const groups=new Map(),answers={};
   for(const [i,q] of s.questions.entries()){
    if(!original.questions[i].acceptedAnswers)previouslyMissing++;
    assert.equal(q.sourceAnchor.number,i+1);
    assert.ok(q.acceptedAnswers.length);
    assert.ok(q.acceptedAnswers.every(v=>Array.isArray(v)?v.length===2:v.trim().length>0));
    if(q.options){
     const choices=q.options.map(practiceOptionValue);
     assert.equal(new Set(choices).size,choices.length);
     for(const a of q.acceptedAnswers)assert.ok(choices.includes(a),q.id);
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
 assert.equal(total,365);
 assert.equal(previouslyMissing,207);
});

test('Cambridge 1 printed conditions, alternatives, paired choices and linked blanks',()=>{
 const score=(n,skillName,values)=>{
  const s=skill(n,skillName);
  return markPractice(s,{answers:Object.fromEntries(Object.entries(values).map(([k,v])=>[s.questions[k-1].id,v]))}).correct;
 };
 assert.equal(score(1,'listening',{6:'prescott',8:'fountain',19:'boats and',31:'preparing for',34:['history','']}),0);
 assert.equal(score(1,'listening',{6:'Prescott',8:'Fountain',19:'pleasure craft',31:'preparing for employment',34:['history','economics']}),5);
 assert.equal(score(2,'listening',{31:'D',32:'C'}),2);
 assert.equal(score(2,'listening',{31:'C',32:'C'}),1);
 assert.equal(score(4,'reading',{1:'viii',2:'i',3:'ix',4:'iii',5:'vi',32:'vi',33:'iii',34:'i',35:'ii',36:'may not survive',37:'distribution',38:'logging occurs'}),12);
 assert.equal(score('a','reading',{30:'sustainable',41:'refined'}),2);
 const g=skill(1,'listening').questions[33].promptGroup;
 assert.deepEqual(practiceTextSegments('source',g.text).filter(x=>x.number).map(x=>[x.number,x.part||1]),[[34,1],[34,2],[35,1],[36,1]]);
 assert.ok(skill('a','reading').materials[0].text.includes('CLASSIC TOURS'));
 assert.match(skill(3,'reading').materials[2].text,/FOR THE first[\s\S]+nature: increased production[\s\S]+more profitable for employers/);
 assert.equal(skill(2,'reading').questions[31].text,'Paragraph F');
 assert.equal(skill(3,'reading').questions[19].text,'Paragraph I');
 assert.ok(skill(4,'listening').questions[25].promptGroup.image.endsWith('can.png'));
});

test('Only completed sessions include source writing models and role-play notes',()=>{
 for(const bank of papers){
  const sections=bank.sections.map(s=>s.id);
  const state={id:'review',sections,drafts:{},results:{},reports:{},deadline_at:0,revision:0};
  for(let i=0;i<sections.length;i++)assert.equal(practicePublic({...state,current_section:i},bank).review,undefined);
  const {review}=practicePublic({...state,current_section:sections.length},bank);
  const notes=review.find(r=>r.section.skill==='writing').reviewNotes;
  assert.equal(notes?.length||0,/test-(3|a)$/.test(bank.id)?2:0);
  for(const note of notes||[])assert.ok(note.text.length>500&&!note.text.includes('www.'));
  if(sections.includes('speaking'))assert.equal(review.find(r=>r.section.skill==='speaking').reviewNotes.length,1);
 }
 for(const p of LEGACY_CAMBRIDGE_ONE)assert.deepEqual(refreshSourcePresentation(p).sections.flatMap(s=>s.questions.map(q=>q.acceptedAnswers)),p.sections.flatMap(s=>s.questions.map(q=>q.acceptedAnswers)));
});
