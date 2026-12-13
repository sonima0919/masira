import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync,readdirSync} from 'node:fs';
import {PDFDocument} from 'pdf-lib';
import EXAM_BANK from '../content/cambridge21-academic.mjs';
import {validateExam,publicSection,markPractice,examMetadata} from '../lib/practice.mjs';
import {cleanNativePaper} from '../lib/exam-import.mjs';
import {practiceAssessmentMedia} from '../lib/practice-media.mjs';
const pathFor=url=>new URL('../public'+url,import.meta.url);
function correctAnswers(section){const groups=new Map();return Object.fromEntries(section.questions.map(q=>{let answer=q.acceptedAnswers[0];if(q.answerGroup){const used=groups.get(q.answerGroup)||0;answer=q.acceptedAnswers[used];groups.set(q.answerGroup,used+1);}return [q.id,answer];}));}
test('Cambridge 21 has four actual source tests with 320 reviewed objective slots, eight writing tasks and four complete speaking interviews',()=>{
 assert.equal(EXAM_BANK.length,4);let total=0;
 for(const [i,paper] of EXAM_BANK.entries()){
  validateExam(paper);assert.equal(paper.id,'cambridge-21-academic-test-'+(i+1));assert.equal(paper.exam,'IELTS Academic');assert.equal(paper.permissionConfirmed,true);assert.deepEqual(paper.sections.map(s=>s.skill),['listening','reading','writing','speaking']);assert.deepEqual(paper.sections.map(s=>s.questions.length),[40,40,2,11]);
  assert.equal(paper.sections[1].materials.length,3);assert.ok(paper.sections[1].materials.every(m=>m.text.split(/\s+/).length>450));assert.deepEqual(paper.sections[2].questions.map(q=>q.minimumWords),[150,250]);assert.equal(paper.sections[3].seconds,840);assert.match(paper.sections[3].materials[0].text,/You should say/);
  for(const s of paper.sections.slice(0,2)){assert.equal(markPractice(s,{answers:correctAnswers(s)}).correct,40);total+=s.questions.length;const visible=JSON.stringify(publicSection(s));assert.doesNotMatch(visible,/"(?:acceptedAnswers|sourcePdfSha256|permission|answerGroup)"\s*:/);}
  const metadata=JSON.stringify(examMetadata(paper));assert.doesNotMatch(metadata,/"(?:questions|acceptedAnswers|provenance)"\s*:/);assert.ok(JSON.stringify(paper).length<900000);assert.equal(paper.provenance.sourcePdfSha256,'b326f23607ef7745e79dfff65522c11e37422c5a46a353da04fac75f282fd24b');
 }
 assert.equal(total,320);
});
test('choose-two source answers accept either order, award partial credit and cannot score duplicate letters twice',()=>{
 for(const paper of EXAM_BANK)for(const section of paper.sections.slice(0,2)){
  const groups=new Set(section.questions.map(q=>q.answerGroup).filter(Boolean));
  for(const id of groups){const [a,b]=section.questions.filter(q=>q.answerGroup===id),[first,second]=a.acceptedAnswers;
   let marked=markPractice(section,{answers:{[a.id]:second,[b.id]:first}});assert.equal(marked.correct,2);
   marked=markPractice(section,{answers:{[a.id]:first,[b.id]:first}});assert.equal(marked.correct,1);
   marked=markPractice(section,{answers:{[a.id]:second}});assert.equal(marked.correct,1);
  }
 }
 const paper=structuredClone(EXAM_BANK[0]),q=paper.sections[0].questions.find(q=>q.answerGroup);q.answerGroup='__proto__';assert.throws(()=>validateExam(paper));
});
test('native paper edits retain the shared task context and grouped printed key semantics',()=>{
 const source=EXAM_BANK[0],native=cleanNativePaper({sections:source.sections});const q=native.sections[0].questions.find(q=>q.answerGroup);assert.ok(q.answerGroup);assert.equal(native.sections[0].questions[0].promptGroup.text,source.sections[0].questions[0].promptGroup.text);assert.equal(markPractice(native.sections[0],{answers:correctAnswers(native.sections[0])}).correct,40);
});
test('all source media files exist below the platform asset limit and question PDFs contain only the selected test pages',async()=>{
 for(const paper of EXAM_BANK){
  const source=await PDFDocument.load(readFileSync(pathFor(paper.sourceUrl)));assert.equal(source.getPageCount(),paper.provenance.questionPdfPages[1]-paper.provenance.questionPdfPages[0]+1);
  for(const section of paper.sections){for(const m of section.materials){for(const key of ['image','audio'])if(m[key]){const size=statSync(pathFor(m[key])).size;assert.ok(size>1000&&size<25*1024*1024,m[key]);}}for(const q of section.questions)if(q.promptGroup?.image)assert.ok(statSync(pathFor(q.promptGroup.image)).size>1000);}
 }
 const files=readdirSync(new URL('../public/exam-assets/cambridge21',import.meta.url));assert.doesNotMatch(files.join(' '),/key|answer|script|zip/i);assert.equal(files.filter(f=>f.endsWith('.mp3')).length,4);
});
test('writing assessment receives the real source chart image instead of inferring an unseen graph',async()=>{
 const material=EXAM_BANK[0].sections[2].materials[0],bytes=Buffer.from(material.assessmentImage.data,'base64');let requested=[];
 const docs=await practiceAssessmentMedia({section:{materials:[material,material]},userId:'owner',readStatic:async path=>{requested.push(path);return new Response(bytes,{headers:{'Content-Type':'image/jpeg'}});}});
 assert.deepEqual(requested,[]);assert.doesNotMatch(JSON.stringify(publicSection(EXAM_BANK[0].sections[2])),/assessmentImage|mimeType/);assert.equal(docs[0].mimeType,'image/jpeg');assert.deepEqual(Buffer.from(docs[0].data,'base64'),bytes);
 await assert.rejects(practiceAssessmentMedia({section:{materials:[{image:'/exam-assets/too-large.jpg'}]},readStatic:async()=>new Response('oversized',{headers:{'Content-Length':String(11*1048576)}})}),e=>e.status===413);
 await assert.rejects(practiceAssessmentMedia({section:{materials:[{image:'https://outside.test/secret.jpg'}]},readStatic:async()=>{throw Error('An external URL must not be requested');}}),e=>e.status===404);
});
