import {sectionParts} from './practice-core.mjs';

// IELTS publishes part durations, not a fixed answer time for every Part 1/3 question.
// Five minutes is the upper end of each interview/discussion part's official range.
export function speakingPartPolicy(exam,section,questionId){
 if(!/^IELTS (Academic|General Training)$/.test(exam||'')||section?.skill!=='speaking'||!section.parts?.length)return null;
 const part=sectionParts(section).find(p=>p.questionIds.includes(questionId));
 if(!part)return null;const number=Number(part.title?.match(/^Part\s+([123])(?:\b|$)/i)?.[1]);
 if(!number)return null;
 // Keep the deadline of an already-opened legacy two-minute attempt unchanged.
 // Newly created Part 2 practices include the separate preparation minute (180s).
 if(number===2&&section.questions.length===1&&section.seconds<180)return null;
 return {id:part.id,number,title:part.title,preparationSeconds:number===2?60:0,responseSeconds:number===2?120:null,partSeconds:number===2?180:300};
}

export function speakingPartClock(exam,section,questionId,saved,now=Date.now()){
 const policy=speakingPartPolicy(exam,section,questionId);if(!policy)return null;
 const entry=saved?.parts?.[policy.id],phase=['preparation','response'].includes(entry?.phase)?entry.phase:'idle';
 const remainingMs=phase==='idle'?policy.partSeconds*1000:entry.paused?Math.max(0,entry.remainingMs||0):Math.max(0,(entry.deadline||0)-now);
 return {...policy,phase,remainingMs,ready:phase==='preparation'&&remainingMs===0,expired:phase==='response'&&remainingMs===0};
}
