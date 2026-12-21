import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync} from 'node:fs';
import {EXAM_BANK,LEGACY_CAMBRIDGE_ONE,LEGACY_CAMBRIDGE_TWO} from '../content/exam-bank.mjs';
import repairs from '../content/cambridge-picture-repairs.json' with {type:'json'};
import originalBank from '../content/cambridge-sources.mjs';
import sources from '../content/source-asset-manifest.mjs';
import {markPractice,publicSection,validateExam} from '../lib/practice.mjs';
import {refreshSourcePresentation} from '../lib/practice-library.mjs';

const result=paperId=>EXAM_BANK.find(p=>p.id===paperId);
const before=paperId=>originalBank.find(p=>p.id===paperId);
const skill=(paper,name)=>paper.sections.find(s=>s.skill===name);

test('reviewed picture options retain source order and real public figure files without exporting source evidence',()=>{
 const seen=new Set();
 const checkImage=path=>{
  assert.match(path,/^\/exam-assets\/native-figures\//);
  assert.ok(statSync(new URL('../public'+path,import.meta.url)).size>100);
  assert.ok(sources.present.includes(path),path);
  seen.add(path);
 };
 for(const patch of repairs){
  const paper=[...LEGACY_CAMBRIDGE_ONE,...LEGACY_CAMBRIDGE_TWO].find(p=>p.id===patch.examId)??result(patch.examId),section=skill(paper,patch.skill),original=skill(before(patch.examId),patch.skill),visible=publicSection(section);
  assert.equal(validateExam(paper),paper);
  assert.deepEqual(section.questions.map(q=>[q.id,q.acceptedAnswers,q.answerGroup]),original.questions.map(q=>[q.id,q.acceptedAnswers,q.answerGroup]));
  for(const record of patch.questions){
   const q=visible.questions.find(question=>question.id===record.id);
   if(record.image)checkImage(q.image);
   if(!record.options)continue;
   assert.deepEqual(q.options.map(o=>o.value),record.options.map(o=>o.value),q.id);
   if(paper.id.startsWith('cambridge-2-')){
    const updated=skill(result(paper.id),patch.skill).questions.find(item=>item.id===record.id);
    assert.deepEqual(updated.options.map(o=>[o.value,o.image]),q.options.map(o=>[o.value,o.image]));
   }
   for(const option of q.options)if(option.image)checkImage(option.image);
  }
  for(const group of patch.groups||[])if(group.image)checkImage(visible.questions.find(q=>q.id===group.questionId).promptGroup.image);
  assert.doesNotMatch(JSON.stringify(visible),/acceptedAnswers|sourcePage|sourceRect|presentationTypeRepair/);
 }
 assert.ok(seen.size>=49);
});

test('saved Cambridge attempts pick up picture repairs without replacing their marked answer keys',()=>{
 const old=before('cambridge-1-academic-test-1');
 const current=skill(refreshSourcePresentation(old),'listening');
 const q=current.questions[1];
 assert.deepEqual(q.acceptedAnswers,skill(old,'listening').questions[1].acceptedAnswers);
 assert.ok(q.options.every(option=>option.image));
 assert.equal(markPractice(current,{answers:{[q.id]:q.acceptedAnswers[0]}}).details[1].correct,true);

 const old4=skill(before('cambridge-1-academic-test-4'),'listening');
 const new4=skill(refreshSourcePresentation(before('cambridge-1-academic-test-4')),'listening');
 assert.equal(old4.questions[10].type,'text');
 assert.equal(new4.questions[10].type,'choice');
 assert.equal(markPractice(new4,{answers:{[new4.questions[10].id]:'A'}}).ungraded,true);
});

test('numbered completion accepts an amount without retyping the already printed currency symbol',()=>{
 const section=skill(result('cambridge-1-academic-test-1'),'listening');
 for(const i of [9,13]){
  const q=section.questions[i],answer=q.acceptedAnswers[0];
  for(const value of [answer,answer.slice(1).trim()])assert.equal(markPractice(section,{answers:{[q.id]:value}}).details[i].correct,true);
 }
});
