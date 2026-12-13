import test from 'node:test';
import assert from 'node:assert/strict';
import EXAM_BANK from '../content/cambridge21-academic.mjs';
import {examMetadata,practiceAttemptSummary,publicSection,markPractice} from '../lib/practice.mjs';
import {attemptsForExam,skillState,filterExamCatalog,selectedExamSections,preflightSteps,personalExamStatistics,examReviewRows,reviewBreakdown} from '../public/exam-center.mjs';
import {renderExamDetail,renderExamPreflight,renderExamCatalog} from '../public/exam-center-ui.mjs';

const bank=EXAM_BANK[0],paper=examMetadata(bank);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const helpers={esc:escape,I:()=>'',tag:escape,num:String,fmt:String,btn:(title,action,icon,style,attrs='')=>`<button data-action="${action}" ${attrs}>${escape(title)}</button>`};

test('catalogue summaries never return private snapshots, drafts, keys or transcript text',()=>{
 const section=bank.sections[0],q=section.questions[0];
 const row={id:'attempt',current_section:1,created_at:'2026-10-26',sections_json:JSON.stringify(bank.sections.map(s=>s.id)),
  drafts_json:JSON.stringify({[section.id]:{answers:{[q.id]:'PRIVATE USER ANSWER'},notes:'PRIVATE NOTE'}}),
  results_json:JSON.stringify({[section.id]:{total:40,correct:1,details:[{acceptedAnswers:['PRIVATE KEY']}]}}),
  reports_json:JSON.stringify({[section.id]:{score:6.5,scale:'0–9',transcript:'PRIVATE SPEECH',summary:'PRIVATE REPORT'}})};
 const summary=practiceAttemptSummary(row,bank),output=JSON.stringify(summary);
 assert.equal(summary.examId,bank.id);assert.equal(summary.skills[0].answered,1);assert.equal(summary.skills[0].finished,true);
 assert.equal(summary.skills[2].started,false);assert.equal(summary.skills[0].score,6.5);
 assert.doesNotMatch(output,/PRIVATE|acceptedAnswers|snapshot|transcript|notes/);
 assert.doesNotMatch(JSON.stringify(paper),/"(?:acceptedAnswers|transcripts|questions|assessmentMedia)"\s*:/);
});

test('attempt matching uses immutable exam IDs even when two books reuse a title',()=>{
 const attempts=[{id:'foreign',examId:'different-book',title:paper.title,updatedAt:'2026-10-27'},{id:'own',examId:paper.id,title:'Renamed title',updatedAt:'2026-10-26'}];
 assert.deepEqual(attemptsForExam(paper,attempts).map(a=>a.id),['own']);
});

test('unreached skills stay new and completed earlier single-skill attempts remain visible',()=>{
 const attempts=[{id:'full',examId:paper.id,updatedAt:'2026-10-26',skills:[{skill:'writing',count:2,answered:0,started:false,finished:false}]},
  {id:'writing',examId:paper.id,updatedAt:'2026-10-25',skills:[{skill:'writing',count:2,answered:2,started:true,finished:true}]}];
 assert.equal(skillState(paper,'writing',attempts).attemptId,'writing');
 assert.equal(skillState(paper,'writing',attempts.slice(0,1)).status,'new');
 assert.equal(skillState(paper,'writing',attempts).percent,100);
});

test('filters combine book, skill and progress and accept Persian-number searches',()=>{
 const exams=EXAM_BANK.map(examMetadata),attempts=[{id:'active',examId:exams[1].id,current:0,total:4}];
 assert.equal(filterExamCatalog(exams,attempts,{query:'۲۱',collection:exams[0].collection,skill:'reading'}).length,4);
 assert.deepEqual(filterExamCatalog(exams,attempts,{status:'active'}).map(p=>p.id),[exams[1].id]);
 assert.equal(filterExamCatalog(exams,attempts,{query:'missing'}).length,0);
});

test('preflight selects sound checks only for relevant skills and preserves standard speaking clocks',()=>{
 assert.deepEqual(preflightSteps(paper,'reading'),['identity','instructions']);
 assert.deepEqual(preflightSteps(paper,'listening'),['identity','sound','instructions']);
 assert.deepEqual(preflightSteps(paper,'speaking-short'),['identity','sound','instructions']);
 for(const bank of EXAM_BANK){const meta=examMetadata(bank),standard=meta.sections.find(s=>s.skill==='speaking').seconds;
  assert.equal(selectedExamSections(meta,'speaking',10)[0].seconds,standard);
  assert.equal(selectedExamSections(meta,'speaking-short',-10)[0].seconds,180);
  assert.equal(selectedExamSections(meta,'reading',5)[0].seconds,3900);
  assert.equal(selectedExamSections(meta,'reading',123)[0].seconds,3600);
 }
});

test('personal statistics do not manufacture AI scores or population comparisons',()=>{
 const attempts=[{id:'one',examId:paper.id,current:1,total:1,skills:[{skill:'reading',finished:true,total:40,correct:30,score:null}]},
  {id:'two',examId:paper.id,current:1,total:1,skills:[{skill:'speaking',finished:true,count:11,score:6.5,scale:'0–9'}]}];
 const stats=personalExamStatistics(paper,attempts);
 assert.equal(stats.completed,2);assert.equal(stats.skills.find(s=>s.skill==='reading').latestScore,null);
 assert.equal(stats.skills.find(s=>s.skill==='speaking').latestScore,6.5);
 assert.equal(stats.skills.find(s=>s.skill==='reading').correct,30);
});

test('a completed cue-card practice never becomes a completed full speaking interview',()=>{
 const attempts=[{id:'short',examId:paper.id,current:1,total:1,skills:[{skill:'speaking',count:1,answered:1,finished:true,score:7,scale:'0–9'}]}];
 const status=skillState(paper,'speaking',attempts);
 assert.equal(status.partial,true);assert.equal(status.status,'active');assert.equal(status.count,11);assert.equal(status.answered,1);
 assert.equal(personalExamStatistics(paper,attempts).skills.find(s=>s.skill==='speaking').latestScore,null);
});

test('review rows retain real part assignments, question types and objective marks',()=>{
 for(const bank of EXAM_BANK){for(const skill of ['reading','listening']){
  const section=bank.sections.find(s=>s.skill===skill),draft={answers:{[section.questions[0].id]:section.questions[0].acceptedAnswers[0]}};
  const result=markPractice(section,draft),rows=examReviewRows(publicSection(section),result),parts=reviewBreakdown(rows);
  assert.equal(rows.length,40);assert.equal(rows.filter(q=>q.answered).length,1);
  assert.equal(parts.reduce((n,p)=>n+p.total,0),40);assert.ok(rows.every(q=>q.part&&q.type));
  assert.equal(rows[0].correct,true);
 }}
});

test('detail and preflight use real metadata, escape untrusted content and offer no premature API action',()=>{
 const unsafe={...paper,title:'<img src=x onerror=bad()>',collection:'<script>bad()</script>'};
 const html=renderExamDetail(unsafe,[],{tab:'test'},helpers);
 assert.match(html,/&lt;img/);assert.doesNotMatch(html,/<img src=x|<script>/);
 assert.match(html,/exam-tab-statistics/);assert.match(html,/data-mode="practice"/);assert.match(html,/data-mode="exam"/);
 const before=renderExamPreflight(paper,{mode:'exam',skill:'writing',step:'identity'}, {name:'<script>name</script>'},helpers);
 assert.doesNotMatch(before,/data-action="practice-launch"|<script>/);
 const ready=renderExamPreflight(paper,{mode:'exam',skill:'writing',step:'instructions'}, {name:'Member'},helpers);
 assert.match(ready,/data-action="practice-launch"/);assert.doesNotMatch(ready,/40 questions|۴۰ سؤال/);
 assert.doesNotMatch(renderExamCatalog([unsafe],[],{},helpers),/<script>|<img src=x/);
});
