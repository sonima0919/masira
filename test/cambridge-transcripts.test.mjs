import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EXAM_BANK} from '../content/exam-bank.mjs';
import {applyCambridgeTranscripts} from '../content/cambridge-1-21-transcripts.mjs';
import {validateExam,publicSection,practicePublic,practicePauseState,practiceTranscriptVisibility,sectionTranscripts} from '../lib/practice.mjs';

const listening=paper=>paper.sections.find(section=>section.skill==='listening');
const NOW=5_000_000;
const attempt=(deadlineAt,current=0,extra={})=>({id:'fixture',sections:['listening','reading'],current_section:current,drafts:{},results:{},reports:{},deadline_at:deadlineAt,revision:1,...extra});

test('all listening sections that print Audioscripts now carry transcripts; only the books without printed scripts stay empty',()=>{
 for(const paper of EXAM_BANK)validateExam(paper);
 const sections=EXAM_BANK.map(listening).filter(Boolean);
 assert.equal(sections.length,127);
 const missing=EXAM_BANK.filter(paper=>{const section=listening(paper);return section&&!section.transcripts?.length;}).map(paper=>paper.id);
 assert.deepEqual(missing,['cambridge-4-academic-test-1','cambridge-4-academic-test-2','cambridge-4-academic-test-3','cambridge-4-academic-test-4','cambridge-6-academic-test-1','cambridge-6-academic-test-2','cambridge-6-academic-test-3','cambridge-6-academic-test-4']);
 assert.equal(EXAM_BANK.filter(paper=>listening(paper)?.transcripts?.length).length,119);
 for(const volume of [5,7,8,9,13,16])for(const paper of EXAM_BANK.filter(p=>p.id.startsWith(`cambridge-${volume}-`)&&listening(p))){
  const section=listening(paper);
  assert.ok(section.transcripts?.length>=3,paper.id);
 }
});

test('Cambridge 13 Test 3 Section 2 is not printed in the supplied book; that one part is left out instead of invented',()=>{
 for(const id of ['cambridge-13-academic-test-3','cambridge-13-general-test-3']){
  const section=listening(EXAM_BANK.find(paper=>paper.id===id));
  assert.deepEqual(section.transcripts.map(t=>t.partId),['listening-part-1','listening-part-3','listening-part-4']);
 }
 // Every other overlayed paper carries all four source parts.
 for(const volume of [5,7,8,9,13,16])for(const paper of EXAM_BANK.filter(p=>p.id.startsWith(`cambridge-${volume}-`)&&listening(p)&&!/cambridge-13-(academic|general)-test-3$/.test(p.id))){
  assert.deepEqual(listening(paper).transcripts.map(t=>t.partId),['listening-part-1','listening-part-2','listening-part-3','listening-part-4'],paper.id);
 }
});

test('overlay transcripts match their exam parts, use the section audio and keep academic/general copies aligned',()=>{
 for(const paper of EXAM_BANK){const section=listening(paper);if(!section?.transcripts)continue;
  const partIds=new Set(section.parts.map(part=>part.id)),audio=section.materials.find(m=>m.audio)?.audio;
  const seen=new Set();
  for(const transcript of section.transcripts){
   assert.ok(partIds.has(transcript.partId),`${paper.id} ${transcript.partId}`);
   assert.ok(!seen.has(transcript.partId),`${paper.id} duplicate ${transcript.partId}`);seen.add(transcript.partId);
   assert.equal(transcript.audio,audio,`${paper.id} audio`);
   assert.match(transcript.audio,/^\/exam-assets\/[\w./-]+$/);
   assert.ok(transcript.text.length>1500&&transcript.text.length<=50000,`${paper.id} length`);
   assert.equal(transcript.start,0);
   assert.match(transcript.title,/^Part [1-4]$/);
  }
 }
 for(const volume of [13,16])for(let test=1;test<=4;test++){
  const academic=listening(EXAM_BANK.find(paper=>paper.id===`cambridge-${volume}-academic-test-${test}`));
  const general=listening(EXAM_BANK.find(paper=>paper.id===`cambridge-${volume}-general-test-${test}`));
  assert.deepEqual(general.transcripts.map(t=>t.text),academic.transcripts.map(t=>t.text));
 }
});

test('transcripts that already existed in the source packs are preserved untouched',()=>{
 const cambridge21=listening(EXAM_BANK.find(paper=>paper.id==='cambridge-21-academic-test-1'));
 assert.equal(cambridge21.transcripts.length,4);
 assert.match(cambridge21.transcripts[0].text,/Oyster Bay Sailing Club/);
 assert.equal(EXAM_BANK.find(paper=>paper.id==='cambridge-15-academic-test-1').sections.find(s=>s.skill==='listening').transcripts[0].text.startsWith('AMBER: Hello William.'),true);
 assert.equal(EXAM_BANK.find(paper=>paper.id==='cambridge-1-academic-test-1').sections.find(s=>s.skill==='listening').transcripts[0].text.includes('City Police Station'),true);
});

test('overlay refuses to overwrite existing transcripts or to silently ignore a missing paper',()=>{
 const paper=structuredClone(EXAM_BANK.find(p=>p.id==='cambridge-21-academic-test-1'));
 assert.throws(()=>applyCambridgeTranscripts([paper],{papers:{[paper.id]:[{partId:'listening-part-1',title:'Part 1',text:'x'.repeat(600),audio:'/exam-assets/cambridge21/test-1-listening.mp3',start:0}]}}),/existing source transcripts/);
 const fresh=structuredClone(EXAM_BANK.find(p=>p.id==='cambridge-5-academic-test-1'));delete listening(fresh).transcripts;
 assert.throws(()=>applyCambridgeTranscripts([fresh],{papers:{'missing-paper':[{partId:'listening-part-1',title:'Part 1',text:'x'.repeat(600),audio:'/exam-assets/cambridge5/test-1-listening.mp3',start:0}]}}),/paper missing/);
});

test('visibility: active timed main exam hides transcripts; active practice/trial attempt and completed review show them',()=>{
 const paper=structuredClone(EXAM_BANK.find(p=>p.id==='cambridge-8-academic-test-1')),section=listening(paper),count=section.transcripts.length;
 const exam=practicePublic(attempt(NOW+60000),paper,NOW);
 assert.equal(practicePauseState(attempt(NOW+60000),NOW).mode,'exam');
 assert.equal(practiceTranscriptVisibility(attempt(NOW+60000),false,NOW),'hidden');
 assert.equal(exam.mode,'exam');assert.equal(exam.transcripts,undefined);assert.equal(exam.review,undefined);
 assert.doesNotMatch(JSON.stringify(exam),/"transcripts"\s*:/);
 // Even after the first section is submitted (second section in progress) a timed attempt stays hidden.
 const mid=practicePublic(attempt(NOW+60000,1),paper,NOW);
 assert.equal(mid.complete,false);assert.equal(mid.transcripts,undefined);assert.doesNotMatch(JSON.stringify(mid),/"transcripts"\s*:/);
 // Pausing a timed exam does not reveal transcripts either.
 const paused=practicePublic(attempt(NOW+60000,0,{drafts:{__pause:{paused:true,remainingMs:50000}}}),paper,NOW);
 assert.equal(paused.paused,true);assert.equal(paused.transcripts,undefined);
 // Practice/trial attempt (no deadline) shows the current section transcripts while in progress.
 const practice=practicePublic(attempt(0),paper,NOW);
 assert.equal(practice.mode,'practice');assert.equal(practice.review,undefined);
 assert.equal(practice.transcripts.length,count);
 assert.deepEqual(practice.transcripts,sectionTranscripts(section));
 assert.match(practice.transcripts[0].text,/NINA/);
 // Finishing the attempt exposes the review transcripts for every section incl. the timed main exam.
 const done=practicePublic(attempt(NOW+60000,2),paper,NOW);
 assert.equal(done.complete,true);assert.equal(done.transcripts,undefined);
 assert.equal(done.review[0].transcripts.length,count);
 assert.equal(practiceTranscriptVisibility(attempt(NOW+60000),true,NOW),'review');
});

test('the public source view still omits transcripts, and the exam player shows them only for practice sessions',()=>{
 const section=listening(EXAM_BANK.find(p=>p.id==='cambridge-13-academic-test-1'));
 assert.doesNotMatch(JSON.stringify(publicSection(section)),/"transcripts"\s*:/);
 const app=readFileSync(new URL('../public/app.mjs',import.meta.url),'utf8');
 assert.match(app,/function practiceTranscripts\(session,part\)/);
 assert.match(app,/session\?\.mode==='practice'\?\(session\.transcripts\|\|\[\]\):\[\]/);
 assert.match(app,/\$\{practiceTranscripts\(session,part\)\}/);
});
