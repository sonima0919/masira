import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,normalizeProfile,makeWeeklyPlan,planStats,opportunityFit,readiness,safeUrl,validateImport,analyzeAssessment,daysUntil} from '../public/core.mjs';
import {QUESTIONS} from '../public/data.mjs';
import {EXAMS,examInfo,scoreInfo,examScoreError} from '../public/exams.mjs';

test('weekly plans respect selected days and exact daily time budgets',()=>{
 for(const minutes of [15,20,30,45,60,90,120,240,480,600]){
  const p={...freshState().profile,dailyMinutes:minutes,studyDays:[6,0,1,2,3]};
  const plan=makeWeeklyPlan(p,{weakest:'grammar'},'2026-10-22');
  assert.equal(plan.days.length,7);
  for(const day of plan.days){const enabled=p.studyDays.includes(new Date(day.date+'T12:00:00').getDay());assert.equal(day.tasks.reduce((s,t)=>s+t.minutes,0),enabled?minutes:0);assert.ok(day.tasks.every(t=>t.minutes>0));}
 }
});
test('short study sessions still cover all four skills over the week',()=>{
 const plan=makeWeeklyPlan({...freshState().profile,dailyMinutes:15,studyDays:[0,1,2,3,4,5,6]},{weakest:'grammar'},'2026-10-22');
 assert.deepEqual(new Set(plan.days.flatMap(d=>d.tasks.map(t=>t.skill))),new Set(['reading','listening','writing','speaking']));
});
test('no-day plans fail visibly instead of creating an empty plan',()=>{
 assert.throws(()=>makeWeeklyPlan({...freshState().profile,studyDays:[]},null),/روز/);
});
test('completion is preserved when regenerating the same dates',()=>{
 const p=freshState().profile,a=makeWeeklyPlan(p,null,'2026-10-22'),first=a.days.flatMap(d=>d.tasks)[0];
 const completed={[first.id]:'2026-10-22T10:00:00Z'};
 const b=makeWeeklyPlan({...p,dailyMinutes:90},null,'2026-10-22');
 assert.equal(planStats(b,completed).done,1);assert.ok(planStats(b,completed).doneMinutes>0);
});
test('Persian numeric profile inputs are normalized for comparison',()=>{
 const p=normalizeProfile({gpa:'۱۸٫۲',currentScore:'۶.۵'});assert.equal(p.gpa,'18.2');assert.equal(p.currentScore,'6.5');
});
test('incomplete information never produces a passing fit result',()=>{
 assert.equal(opportunityFit(freshState().profile,{}).status,'unknown');
 assert.equal(opportunityFit(freshState().profile,{exam:'IELTS Academic',minScore:'6.5'}).status,'unknown');
 assert.equal(opportunityFit({...freshState().profile,gpa:'18',gpaScale:'20'},{minGpa:'3.2',gpaScale:'4'}).status,'unknown');
});
test('fit checks compare matching scales and report a real gap',()=>{
 const p={...freshState().profile,currentScore:'6.5',gpa:'18'};
 assert.equal(opportunityFit(p,{exam:'IELTS Academic',minScore:'7'}).status,'gap');
 assert.equal(opportunityFit(p,{exam:'IELTS Academic',minScore:'6',minGpa:'16',gpaScale:'20'}).status,'pass');
 assert.equal(readiness(freshState().profile).filter(c=>c.ok).length,0);
});
test('unanswered questions are not counted as correct',()=>{
 const result=analyzeAssessment({},QUESTIONS);assert.equal(result.correct,0);assert.equal(result.answered,0);
 const answers=Object.fromEntries(QUESTIONS.map(q=>[q.id,q.answer]));assert.equal(analyzeAssessment(answers,QUESTIONS).correct,20);
});
test('backup validation rejects foreign data, unsafe URLs and invalid nested reports',()=>{
 assert.throws(()=>validateImport({schemaVersion:99}),/پشتیبان/);
 const s=freshState();s.assessment={answers:{q1:4,script:0},result:{level:null}};s.opportunities=[{title:'Test',url:'javascript:alert(1)'}];
 const restored=validateImport(s,QUESTIONS);assert.equal(restored.assessment.result,null);assert.deepEqual(restored.assessment.answers,{});assert.equal(restored.opportunities[0].url,'');
 assert.equal(safeUrl('data:text/html,<script>'),'');assert.ok(safeUrl('https://ielts.org'));
});
test('active timed practice resumes only when explicitly restoring the same session',()=>{
 const s=freshState();s.mock.active={kind:'reading',index:3,answers:{m0:2},endsAt:Date.now()+60000,startedAt:Date.now()};
 assert.equal(validateImport(s,QUESTIONS).mock.active,null);assert.equal(validateImport(s,QUESTIONS,{restoreActive:true}).mock.active.index,3);
 assert.equal(daysUntil('2026-10-23','2026-10-22'),1);
});
test('exam variants retain their own required skills and exact study time budgets',()=>{
 for(const exam of EXAMS){
  const p=normalizeProfile({...freshState().profile,exam,studyDays:[0,1,2,3,4,5,6],dailyMinutes:60});
  const plan=makeWeeklyPlan(p,null,'2026-10-22'),skills=new Set(plan.days.flatMap(d=>d.tasks.map(t=>t.skill)));
  assert.deepEqual(skills,new Set(examInfo(exam).skills));
  for(const day of plan.days)assert.equal(day.tasks.reduce((s,t)=>s+t.minutes,0),60);
 }
 assert.deepEqual(EXAMS,['IELTS Academic','IELTS General Training','TOEFL iBT']);
});
test('Academic, General and 2026 TOEFL plans use different writing practice',()=>{
 const tasks=exam=>makeWeeklyPlan({...freshState().profile,exam,studyDays:[0,1,2,3,4,5,6]},null,'2026-10-22').days.flatMap(d=>d.tasks).filter(t=>t.skill==='writing').map(t=>t.title).join(' ');
 assert.match(tasks('IELTS Academic'),/نمودار|گزارش/);assert.match(tasks('IELTS General Training'),/نامه/);
 assert.match(tasks('TOEFL iBT'),/ایمیل|بحث دانشگاهی/);
 assert.notEqual(tasks('IELTS Academic'),tasks('IELTS General Training'));
});
test('changing the exam does not mark its new exercises as already completed',()=>{
 const base={...freshState().profile,studyDays:[0,1,2,3,4,5,6]},academic=makeWeeklyPlan(base,null,'2026-10-22');
 const completed=Object.fromEntries(academic.days.flatMap(d=>d.tasks).map(t=>[t.id,'2026-10-22T10:00:00Z']));
 const general=makeWeeklyPlan({...base,exam:'IELTS General Training'},null,'2026-10-22');
 assert.equal(planStats(general,completed).done,0);
});
test('legacy TOEFL scores keep the old scale without being converted to new bands',()=>{
 const old=normalizeProfile({...freshState().profile,exam:'TOEFL',target:'100',currentScore:'90'});
 assert.equal(old.exam,'TOEFL iBT');assert.equal(old.scoreScale,'0-120');assert.equal(old.currentScore,'90');
 assert.equal(opportunityFit(old,{exam:'TOEFL iBT',scoreScale:'1-6',minScore:'5'}).status,'unknown');
 assert.equal(opportunityFit(old,{exam:'TOEFL',minScore:'95'}).status,'gap');
 const state=freshState();state.profile=old;state.opportunities=[{exam:'TOEFL',minScore:'95',title:'Legacy'}];
 const restored=validateImport(state,QUESTIONS);assert.equal(restored.opportunities[0].scoreScale,'0-120');
});
test('supported score scales are validated without relabeling unsupported historical data',()=>{
 const ibt=normalizeProfile({...freshState().profile,exam:'TOEFL iBT',target:'5'});assert.equal(ibt.scoreScale,'1-6');assert.equal(examScoreError(ibt),'');
 assert.match(examScoreError({...ibt,target:'100'}),/1 تا 6/);
 const previous=normalizeProfile({...ibt,exam:'PTE',target:'70',currentScore:'65'});assert.equal(previous.exam,'PTE');assert.equal(previous.currentScore,'65');assert.throws(()=>makeWeeklyPlan(previous,null),/سه آزمون/);
 assert.equal(normalizeProfile({...ibt,exam:'IELTS General'}).exam,'IELTS General Training');
});
