import test from 'node:test';
import assert from 'node:assert/strict';
import EXAM_BANK from '../content/cambridge21-academic.mjs';
import {speakingPartPolicy,speakingPartClock} from '../public/speaking-timing.mjs';
import {beginSpeakingClock,publicSpeakingClock} from '../lib/speaking-clock.mjs';
import {practicePauseTransition,practicePublic,shortSpeakingSection,cleanPracticeDraft} from '../lib/practice.mjs';
const bank=EXAM_BANK[0],section=bank.sections[3];
const fresh=(now=100000)=>({id:'attempt',sections:['speaking'],current_section:0,deadline_at:now+840000,drafts:{speaking:{answers:{},flags:{},notes:''}},results:{},reports:{},revision:1});
const begin=(attempt,q,step,now)=>({...attempt,drafts:beginSpeakingClock(attempt,bank,section,q.id,step,now)});

test('IELTS has shared five-minute interview/discussion limits and a distinct 60s preparation plus 120s cue-card answer',()=>{
 for(const paper of EXAM_BANK){const s=paper.sections[3];for(const index of[0,1,2,3,5,6,7,8,9,10]){const p=speakingPartPolicy(paper.exam,s,s.questions[index].id);assert.equal(p.preparationSeconds,0);assert.equal(p.responseSeconds,null);assert.equal(p.partSeconds,300);}const p=speakingPartPolicy(paper.exam,s,s.questions[4].id);assert.equal(p.preparationSeconds,60);assert.equal(p.responseSeconds,120);assert.equal(p.partSeconds,180);const short=shortSpeakingSection(s);assert.equal(short.seconds,180);assert.equal(speakingPartPolicy(paper.exam,short,short.questions[0].id).preparationSeconds,60);}
 assert.equal(speakingPartPolicy('TOEFL iBT',section,section.questions[0].id),null);
 assert.equal(speakingPartPolicy('IELTS Academic',{...section,parts:undefined},section.questions[0].id),null);
 assert.equal(speakingPartPolicy('IELTS Academic',section,'foreign-question'),null);
});
test('switching questions or restarting a recording cannot reset the shared Part 1 or Part 3 deadline',()=>{
 for(const [first,next]of[[section.questions[0],section.questions[1]],[section.questions[5],section.questions[6]]]){
  const a=begin(fresh(),first,'response',100000),b=begin(a,next,'response',145000),clock=speakingPartClock(bank.exam,section,next.id,publicSpeakingClock(b,bank,section),145000);assert.equal(clock.remainingMs,255000);assert.equal(clock.phase,'response');assert.equal(b.drafts.__speaking.speaking[clock.id].deadline,400000);
  assert.throws(()=>begin(b,first,'response',400000),e=>e.code==='speaking_part_expired');
 }
});
test('Part 2 requires its preparation minute and never grants another two-minute answer after re-recording',()=>{
 const q=section.questions[4];assert.throws(()=>begin(fresh(),q,'response',100000),e=>e.code==='speaking_preparation_required');
 const prepared=begin(fresh(),q,'prepare',100000);assert.throws(()=>begin(prepared,q,'response',159999),e=>e.code==='speaking_preparation_active');
 const repeatedPrep=begin(prepared,q,'prepare',130000);assert.equal(repeatedPrep.drafts.__speaking.speaking['speaking-part-2'].deadline,160000);
 const response=begin(prepared,q,'response',160000),again=begin(response,q,'response',190000);assert.equal(again.drafts.__speaking.speaking['speaking-part-2'].deadline,280000);assert.throws(()=>begin(again,q,'response',280000),e=>e.code==='speaking_part_expired');
});
test('server reload retains part clocks; stopping the test freezes preparation and response time without reviving expired parts',()=>{
 for(const[q,step]of[[section.questions[4],'prepare'],[section.questions[0],'response']]){
  const a=begin(fresh(),q,step,100000),pausedChange=practicePauseTransition(a,true,120000),paused={...a,drafts:pausedChange.drafts,deadline_at:pausedChange.deadline};
  const frozen=practicePublic(paused,bank,9999999),before=speakingPartClock(bank.exam,section,q.id,frozen.speakingClock,9999999),expected=step==='prepare'?40000:280000;assert.equal(before.remainingMs,expected);
  const resumedChange=practicePauseTransition(paused,false,9999999),resumed={...paused,drafts:resumedChange.drafts,deadline_at:resumedChange.deadline},view=practicePublic(resumed,bank,9999999);assert.equal(speakingPartClock(bank.exam,section,q.id,view.speakingClock,10009999).remainingMs,expected-10000);
 }
 const a=begin(fresh(),section.questions[0],'response',100000),change=practicePauseTransition(a,true,410000),paused={...a,drafts:change.drafts,deadline_at:change.deadline},resume=practicePauseTransition(paused,false,900000);assert.throws(()=>begin({...paused,drafts:resume.drafts,deadline_at:resume.deadline},section.questions[1],'response',900000),e=>e.code==='speaking_part_expired');
});
test('a response is capped by the original section deadline and client drafts cannot overwrite authoritative speaking clocks',()=>{
 const a={...fresh(),deadline_at:200000},first=begin(a,section.questions[0],'response',100000);assert.equal(first.drafts.__speaking.speaking['speaking-part-1'].deadline,200000);
 const clean=cleanPracticeDraft(section,{answers:{[section.questions[0].id]:'kept'},__speaking:{},speakingClock:{deadline:99999999}});assert.equal(clean.__speaking,undefined);assert.equal(clean.speakingClock,undefined);assert.equal(clean.answers[section.questions[0].id],'kept');
 assert.throws(()=>begin({...a,drafts:{__pause:{paused:true}}},section.questions[0],'response',100000));
});
