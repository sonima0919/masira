import {AppError} from './workspace.mjs';
import {speakingPartPolicy} from '../public/speaking-timing.mjs';

export function publicSpeakingClock(attempt,bank,section){
 if(section?.skill!=='speaking')return null;const saved=attempt.drafts?.__speaking?.[section.id]||{},parts={};
 for(const q of section.questions){const policy=speakingPartPolicy(bank.exam,section,q.id);if(!policy||Object.hasOwn(parts,policy.id))continue;const clock=saved[policy.id];
  if(clock&&['preparation','response'].includes(clock.phase))parts[policy.id]={phase:clock.phase,deadline:Number(clock.deadline)||0,paused:clock.paused===true,remainingMs:Math.max(0,Number(clock.remainingMs)||0)};
 }
 return {parts};
}

export function beginSpeakingClock(attempt,bank,section,questionId,step,now=Date.now()){
 const policy=speakingPartPolicy(bank.exam,section,questionId);if(!policy)throw new AppError(400,'زمان‌بندی این سؤال از منبع آزمون مشخص می‌شود.');
 if(attempt.drafts?.__pause?.paused)throw new AppError(409,'ابتدا آزمون را از حالت توقف خارج کن.');
 if(attempt.deadline_at>0&&now>=attempt.deadline_at)throw new AppError(409,'زمان این بخش تمام شده است.','practice_expired');
 const all=attempt.drafts?.__speaking||{},parts=all[section.id]||{},previous=parts[policy.id];let clock=previous;
 const deadline=seconds=>Math.min(now+seconds*1000,attempt.deadline_at>0?attempt.deadline_at:Infinity);
 if(previous?.phase==='response'){
  if(previous.deadline<=now)throw new AppError(409,'زمان پاسخ‌گویی این Part تمام شده است.','speaking_part_expired');
 }else if(policy.preparationSeconds){
  if(!previous){if(step!=='prepare')throw new AppError(409,'اول یک دقیقهٔ آمادگی را شروع کن.','speaking_preparation_required');clock={phase:'preparation',deadline:deadline(policy.preparationSeconds)};}
  else if(step==='response'){if(previous.deadline>now)throw new AppError(409,'یک دقیقهٔ آمادگی هنوز تمام نشده است.','speaking_preparation_active');clock={phase:'response',deadline:deadline(policy.responseSeconds)};}
 }else clock={phase:'response',deadline:deadline(policy.partSeconds)};
 return {...attempt.drafts,__speaking:{...all,[section.id]:{...parts,[policy.id]:clock}}};
}

// Pausing the overall test freezes the part and preparation clocks as well.
export function pauseSpeakingClocks(drafts,sectionId,pause,now=Date.now()){
 const all=drafts.__speaking,parts=all?.[sectionId];if(!parts)return drafts;
 return {...drafts,__speaking:{...all,[sectionId]:Object.fromEntries(Object.entries(parts).map(([id,entry])=>{
  if(pause&&entry.paused||!pause&&!entry.paused)return [id,entry];
  return [id,pause?{...entry,paused:true,remainingMs:Math.max(0,entry.deadline-now)}:{phase:entry.phase,deadline:now+Math.max(0,entry.remainingMs||0)}];
 }))}};
}
