import test from 'node:test';
import assert from 'node:assert/strict';
import {beginVisualBuilder,editBuilder,moveBuilderBlocks,splitBuilderText,renderExamBuilder} from '../public/exam-builder.mjs';
import {cleanNativePaper,makeNativeExam} from '../lib/exam-import.mjs';
import {publicSection,markPractice} from '../lib/practice.mjs';
import {sectionParts} from '../public/practice-core.mjs';
import {EXAM_BANK} from '../content/exam-bank.mjs';
import {isSuppliedCambridge} from '../content/cambridge-selection.mjs';

const blank=()=>beginVisualBuilder({title:'Own paper',exam:'IELTS Academic',paperReviewed:false});
test('boxing words, placing cards side-by-side, and moving a group retain order after saving',()=>{
 const draft=blank(),paper=draft.nativePaper,s=paper.sections[0],p=s.parts[0],view={sectionId:s.id,partId:p.id};
 const m=s.materials[0];m.text='First sentence. Keep these words. Final sentence.';
 const start=m.text.indexOf('Keep'),end=start+'Keep these words.'.length;
 const boxed=splitBuilderText(paper,{...view,id:m.id,start,end}),tail=p.materialIds.at(-1);
 assert.equal(s.materials.find(item=>item.id===boxed).text,'Keep these words.');
 assert.ok(editBuilder(paper,{action:'group',kind:'material',ids:[boxed,tail]},view));
 assert.ok(moveBuilderBlocks(paper,{...view,kind:'material',ids:[boxed],targetId:m.id,edge:'left'}));
 assert.deepEqual(p.materialIds,[boxed,tail,m.id]);
 const saved=cleanNativePaper(paper,{allowIncomplete:true}),visible=publicSection(saved.sections[0]);
 assert.deepEqual(sectionParts(visible)[0].materials.map(item=>item.id),[boxed,tail,m.id]);
 assert.ok(visible.materials.find(item=>item.id===boxed).builder.boxed);
 assert.equal(visible.materials.find(item=>item.id===m.id).builder.width,'half');
 assert.equal(visible.materials.find(item=>item.id===boxed).builder.group,visible.materials.find(item=>item.id===tail).builder.group);
});

test('author can create and reorder question formats while invalid keys cannot be published',()=>{
 const d=blank(),s=d.nativePaper.sections[0],p=s.parts[0],view={sectionId:s.id,partId:p.id};
 const choiceId=editBuilder(d.nativePaper,{action:'add-question',type:'choice'},view),multiId=editBuilder(d.nativePaper,{action:'add-question',type:'multi'},view);
 const [gap,choice,multi]=s.questions;gap.text='Paris is the capital of [[blank]].';gap.acceptedAnswers=['France'];choice.text='Select a letter.';choice.acceptedAnswers=['A'];multi.text='Select two letters.';multi.acceptedAnswers=[['A','B']];
 assert.ok(moveBuilderBlocks(d.nativePaper,{...view,kind:'question',ids:[multiId],targetId:choiceId,edge:'before'}));
 const entry={id:'author-test',draft:d};
 assert.throws(()=>makeNativeExam(entry,[]),e=>e.code==='paper_review_required');
 d.paperReviewed=true;const exam=makeNativeExam(entry,[]),section=exam.sections[0];
 assert.equal(exam.visualBuilder,true);assert.deepEqual(section.questions.map(q=>q.type),['text','multi','choice']);
 assert.deepEqual(section.parts[0].questionIds,[gap.id,multi.id,choice.id]);
 assert.equal(markPractice(section,{answers:{[gap.id]:'France',[multiId]:['B','A']}}).correct,2);
 assert.doesNotMatch(JSON.stringify(publicSection(section)),/acceptedAnswers/);
 choice.acceptedAnswers=['Z'];assert.throws(()=>makeNativeExam(entry,[]),e=>e.code==='invalid_paper_key');
});

test('built-in papers can become editable drafts without losing options, answer keys or inline slots',()=>{
 const supplied=EXAM_BANK.filter(isSuppliedCambridge);
 for(const paper of supplied)assert.equal(cleanNativePaper({sections:paper.sections},{allowIncomplete:true}).sections.length,paper.sections.length,paper.id);
 const paper=supplied.find(p=>p.id==='cambridge-1-academic-test-1'),original=paper.sections[0],copied=cleanNativePaper({sections:paper.sections},{allowIncomplete:true}).sections[0];
 assert.deepEqual(copied.questions[1].options,original.questions[1].options);
 assert.deepEqual(copied.questions[1].acceptedAnswers,original.questions[1].acceptedAnswers);
 assert.deepEqual(copied.questions[5].promptGroup.answerSlots,original.questions[5].promptGroup.answerSlots);
});

test('layout preview uses the same widths and boxes and treats pasted HTML as text',()=>{
 const d=blank(),s=d.nativePaper.sections[0];s.materials[0].text='<script>alert(1)</script>';s.materials[0].builder={width:'half',boxed:true};
 const preview=renderExamBuilder(d.nativePaper,{preview:true});
 assert.match(preview,/data-builder-width="half"/);assert.match(preview,/is-boxed/);
 assert.match(preview,/&lt;script&gt;/);assert.doesNotMatch(preview,/<script>/);
});
