import test from 'node:test';
import assert from 'node:assert/strict';
import {statSync,readFileSync} from 'node:fs';
import {EXAM_BANK} from '../content/exam-bank.mjs';
import {isSuppliedCambridge} from '../content/cambridge-selection.mjs';
import {validateExam,publicSection,practicePublic,markPractice,examMetadata,gradePractice} from '../lib/practice.mjs';

test('the supplied source collection contains 84 Academic and 59 real General papers, with no invented missing General modules',()=>{
 assert.equal(EXAM_BANK.length,143);
 assert.equal(new Set(EXAM_BANK.map(p=>p.id)).size,143);
 assert.equal(EXAM_BANK.filter(p=>p.exam==='IELTS Academic').length,84);
 assert.equal(EXAM_BANK.filter(p=>p.exam==='IELTS General Training').length,59);
 assert.ok(!EXAM_BANK.some(p=>/^cambridge-(4|6)-general-/.test(p.id)));
 assert.equal(EXAM_BANK.filter(p=>p.id.startsWith('cambridge-1-general-')).length,1);
 for(const variant of ['academic','general'])assert.deepEqual(EXAM_BANK.filter(p=>p.id.startsWith('cambridge-12-'+variant+'-')).map(p=>p.provenance.sourceTestLabel),['5','6','7','8']);
});

test('historic question counts and an actually missing source skill are preserved',()=>{
 const historic=EXAM_BANK.find(p=>p.id==='cambridge-1-academic-test-3');
 assert.equal(historic.sections.find(s=>s.skill==='listening').questions.length,42);
 assert.equal(historic.sections.find(s=>s.skill==='reading').questions.length,38);
 assert.equal(historic.sections.find(s=>s.skill==='speaking').parts[0].title,'Historic role-play');
 const partial=EXAM_BANK.find(p=>p.id==='cambridge-2-academic-test-2');
 assert.deepEqual(partial.sections.map(s=>s.skill),['reading','writing','speaking']);
 assert.deepEqual(partial.provenance.missingSourceSkills,['listening']);
});

test('every compiled paper validates and active packets omit all private keys, source evidence and transcripts',()=>{
 for(const paper of EXAM_BANK){
  validateExam(paper);
  assert.doesNotMatch(JSON.stringify(examMetadata(paper)),/acceptedAnswers|assessmentSource|sourcePdfSha256|"questions"/);
  for(const section of paper.sections){
   assert.doesNotMatch(JSON.stringify(publicSection(section)),/"(?:acceptedAnswers|assessmentImage|assessmentSource|answerGroup|transcripts)"\s*:/);
   assert.equal(section.parts.flatMap(p=>p.questionIds).length,section.questions.length);
   if(section.keyStatus==='unavailable')assert.ok(section.questions.every(q=>!q.acceptedAnswers&&!q.answerGroup));
  }
 }
});

test('unreviewed source keys save response counts and never fabricate marks or contact the model',async()=>{
 const paper=EXAM_BANK.find(p=>p.sections.some(s=>s.keyStatus==='unavailable'));
 const section=paper.sections.find(s=>s.keyStatus==='unavailable'),draft={answers:{[section.questions[0].id]:'my answer'}};
 const result=markPractice(section,draft);
 assert.equal(result.ungraded,true);assert.equal(result.total,0);assert.equal(result.responseCount,1);assert.deepEqual(result.details,[]);
 let called=false;
 await assert.rejects(gradePractice({bank:paper,section,draft,fetcher:async()=>{called=true;throw Error('must not run')}}),e=>e.code==='source_key_unavailable');
 assert.equal(called,false);
});

test('unordered completion keys preserve two numbered marks and do not double-score the same word',()=>{
 const section={id:'reading',skill:'reading',seconds:3600,materials:[{id:'source',text:'Complete the two gaps.'}],questions:[1,2].map(n=>({id:'q'+n,materialId:'source',type:'text',text:'Gap '+n,answerGroup:'completion-pair',acceptedAnswers:['traffic','crime']}))};
 validateExam({id:'source-pair',exam:'IELTS Academic',title:'Source pair',permissionConfirmed:true,sourceUrl:'https://example.test/source',sections:[section]});
 assert.equal(markPractice(section,{answers:{q1:'crime',q2:'traffic'}}).correct,2);
 assert.equal(markPractice(section,{answers:{q1:'traffic',q2:'traffic'}}).correct,1);
});

test('all assets referenced by the 99 supplied Cambridge papers are local, present and below the platform limit',()=>{
 const supplied=EXAM_BANK.filter(isSuppliedCambridge);assert.equal(supplied.length,99);
 const paths=new Set();
 for(const paper of supplied){paths.add(paper.sourceUrl);for(const section of paper.sections){
  for(const m of section.materials)for(const path of [m.audio,m.image,m.pdf,m.assessmentSource,...(m.referenceImages||[])])if(path)paths.add(path);
  for(const q of section.questions)for(const path of [q.promptGroup?.image,...(q.promptGroup?.referenceImages||[])])if(path)paths.add(path);
 }}
 for(const path of paths){assert.match(path,/^\/exam-assets\/[\w./-]+$/);assert.ok(!path.includes('..'));const bytes=statSync(new URL('../public'+path,import.meta.url)).size;assert.ok(bytes>100&&bytes<25*1048576,path);}
 assert.doesNotMatch(readFileSync(new URL('../public/app.mjs',import.meta.url),'utf8'),/import.*content\/cambridge/);
});

test('source transcripts follow attempt mode: hidden during a timed main exam, visible in active practice and in completed review',()=>{
 const now=1_000_000;
 for(const paper of EXAM_BANK){const section=paper.sections.find(s=>s.transcripts?.length);if(!section)continue;
  const base={id:'fixture',sections:[section.id],current_section:0,drafts:{},results:{},reports:{},revision:1};
  const practice=practicePublic({...base,deadline_at:0},paper,now),exam=practicePublic({...base,deadline_at:now+60000},paper,now);
  assert.equal(practice.mode,'practice');assert.equal(practice.review,undefined);
  assert.equal(practice.transcripts.length,section.transcripts.length);
  assert.equal(practice.transcripts[0].text,section.transcripts[0].text);
  assert.equal(exam.mode,'exam');assert.equal(exam.transcripts,undefined);assert.equal(exam.review,undefined);
  assert.doesNotMatch(JSON.stringify(exam),/"transcripts"\s*:/);
  assert.equal(practicePublic({...base,current_section:1},paper,now).review[0].transcripts.length,section.transcripts.length);
 }
});
