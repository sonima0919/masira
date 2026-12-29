import repairs from './cambridge-1-21-repairs.json' with {type:'json'};
import {cleanAnswerSlots} from '../public/practice-core.mjs';

// Cambridge 1–21 audit repairs (see reports/masira-cambridge-audit.md):
// verified printed-key fixes, prompt-text/table repairs and validated inline answer slots.
// Every patch is checked against the current source values; a stale patch fails loudly.
// Patches with `verifiedKey` (Cambridge 4) activate scoring after every question in the
// section receives a key checked against the printed answer-key page.
export function applyCambridge1to21Repairs(papers,patches=repairs.patches) {
 const byPaper=new Map();
 for(const patch of patches){
  if(!byPaper.has(patch.examId))byPaper.set(patch.examId,[]);
  byPaper.get(patch.examId).push(patch);
 }
 const foundPapers=new Set();
 const result=papers.map(paper=>{
  const paperPatches=byPaper.get(paper.id);
  if(!paperPatches)return paper;
  foundPapers.add(paper.id);
  const usedSections=new Set();
  const sections=paper.sections.map(section=>{
   const relevant=paperPatches.filter(patch=>patch.skill===section.skill);
   if(!relevant.length)return section;
   usedSections.add(section.skill);
   const verified=relevant.find(patch=>patch.verifiedKey)?.verifiedKey;
   const groupPatches=new Map(),questionPatches=new Map();
   for(const patch of relevant){
    for(const group of patch.groups||[]){
     if(!group.groupId||!group.questionId)throw new Error('Invalid Cambridge 1–21 group patch: '+patch.examId);
     if(groupPatches.has(group.groupId))throw new Error('Duplicate Cambridge 1–21 group fix: '+group.groupId);
     groupPatches.set(group.groupId,group);
    }
    for(const question of patch.questions||[]){
     if(!question.id)throw new Error('Invalid Cambridge 1–21 question patch: '+patch.examId);
     const previous=questionPatches.get(question.id);
     if(previous)throw new Error('Duplicate Cambridge 1–21 question fix: '+question.id);
     questionPatches.set(question.id,question);
    }
   }
   const missingQuestionIds=new Set(questionPatches.keys());
   // First pass: question-level repairs (keys, type/options and clean text).
   let questions=section.questions.map(question=>{
    const fix=questionPatches.get(question.id);
    if(!fix)return question;
    missingQuestionIds.delete(question.id);
    let updated={...question};
    if(fix.acceptedAnswers!==undefined){
     const keyValueOk=value=>typeof value==='string'&&value.trim()||Array.isArray(value)&&value.length===2&&value.every(item=>typeof item==='string'&&item.trim());
     if(!Array.isArray(fix.acceptedAnswers)||!fix.acceptedAnswers.length||fix.acceptedAnswers.some(value=>!keyValueOk(value)))throw new Error('Invalid Cambridge 1–21 answer key: '+question.id);
     if(section.keyStatus==='unavailable'){
      if(!verified)throw new Error('Cambridge 1–21 key repair on ungraded section: '+question.id);
      if(fix.previousAcceptedAnswers!==undefined)throw new Error('Cambridge 1–21 verified key must start from an unkeyed question: '+question.id);
     } else {
      if(!fix.keyEvidence?.pdf||!Number.isInteger(fix.keyEvidence?.page))throw new Error('Cambridge 1–21 key repair lacks printed key evidence: '+question.id);
      if(JSON.stringify(question.acceptedAnswers)!==JSON.stringify(fix.previousAcceptedAnswers))throw new Error('Cambridge 1–21 key repair does not match source evidence: '+question.id);
     }
     updated.acceptedAnswers=fix.acceptedAnswers.map(value=>Array.isArray(value)?[...value]:value);
    }
    if(fix.type!==undefined){
     if(fix.type!==question.type&&fix.previousType!==question.type)throw new Error('Cambridge 1–21 control repair does not match source type: '+question.id);
     if(!['text','matching','choice','multi','ynng','tfng'].includes(fix.type))throw new Error('Unsupported Cambridge 1–21 control repair: '+question.id);
     if(fix.type!=='text'){
      if(!Array.isArray(fix.options)||fix.options.length<2)throw new Error('Cambridge 1–21 control repair requires options: '+question.id);
      const values=new Set(fix.options.map(option=>option.value));
      if(values.size!==fix.options.length||fix.options.some(option=>typeof option.value!=='string'||typeof option.text!=='string'||!option.value||!option.text))throw new Error('Invalid Cambridge 1–21 options: '+question.id);
      updated.options=fix.options.map(option=>({...option}));
      const key=updated.acceptedAnswers;
      if(section.keyStatus!=='unavailable'&&!key?.every(answer=>typeof answer==='string'&&values.has(answer)))throw new Error('Cambridge 1–21 options do not contain the answer key: '+question.id);
     } else if(question.options)delete updated.options;
     updated.type=fix.type;
     delete updated.maxSelections;
    } else if(fix.options!==undefined){
     if(!Array.isArray(fix.options)||fix.options.length<2)throw new Error('Invalid Cambridge 1–21 options: '+question.id);
     const values=new Set(fix.options.map(option=>option.value));
     if(values.size!==fix.options.length||fix.options.some(option=>typeof option.value!=='string'||typeof option.text!=='string'||!option.value||!option.text))throw new Error('Invalid Cambridge 1–21 options: '+question.id);
     updated.options=fix.options.map(option=>({...option}));
    }
    if(fix.text!==undefined){
     if(typeof fix.text!=='string')throw new Error('Invalid Cambridge 1–21 question text: '+question.id);
     updated.text=fix.text;
     if(updated.sourceAnchor&&(updated.sourceAnchor.start!==undefined||updated.sourceAnchor.end!==undefined)){
      const {start,end,...rest}=updated.sourceAnchor;updated.sourceAnchor=rest;
     }
    }
    if(fix.answerGroup!==undefined){
     if(typeof fix.answerGroup!=='string'||!/^[-\w]{1,100}$/.test(fix.answerGroup))throw new Error('Invalid Cambridge 1–21 answer group: '+question.id);
     updated.answerGroup=fix.answerGroup;
    }
    if(fix.answerFieldCount!==undefined){
     if(fix.answerFieldCount!==2||updated.type!=='text')throw new Error('Invalid Cambridge 1–21 linked blanks: '+question.id);
     if(!updated.acceptedAnswers?.every(answer=>Array.isArray(answer)&&answer.length===2))throw new Error('Cambridge 1–21 linked blanks require two-part keys: '+question.id);
     updated.answerFieldCount=2;
    }
    if(fix.answerOrder!==undefined){
     if(!['any','printed'].includes(fix.answerOrder))throw new Error('Invalid Cambridge 1–21 answer order: '+question.id);
     updated.answerOrder=fix.answerOrder;
    }
    if(fix.maxSelections!==undefined){
     if(!Number.isInteger(fix.maxSelections)||fix.maxSelections<1||updated.type!=='multi'||!updated.options||fix.maxSelections>updated.options.length)throw new Error('Invalid Cambridge 1–21 selection limit: '+question.id);
     updated.maxSelections=fix.maxSelections;
    }
    if(fix.anchorKind!==undefined){
     if(!['numbered-text','context-only','native-text'].includes(fix.anchorKind)||!updated.sourceAnchor)throw new Error('Invalid Cambridge 1–21 source anchor repair: '+question.id);
     const {start,end,...rest}=updated.sourceAnchor;
     updated.sourceAnchor={...rest,kind:fix.anchorKind};
    }
    return updated;
   });
   if(missingQuestionIds.size)throw new Error('Cambridge source question missing: '+[...missingQuestionIds].join(','));
   // Second pass: prompt-group repairs, anchor maintenance and inline slot validation.
   const missingGroupIds=new Set(groupPatches.keys());
   for(const [groupId,group] of groupPatches){
    const index=questions.findIndex(question=>question.promptGroup?.id===groupId);
    if(index<0)throw new Error('Cambridge 1–21 group missing: '+groupId);
    if(questions[index].id!==group.questionId)throw new Error('Cambridge 1–21 group anchor mismatch: '+groupId);
    missingGroupIds.delete(groupId);
    const promptGroup=questions[index].promptGroup;
    const members=[];
    for(let i=index;i<questions.length;i++){
     if(i>index&&questions[i].promptGroup)break;
     members.push(questions[i]);
    }
    const text=group.text!==undefined?group.text:promptGroup.text;
    if(typeof text!=='string')throw new Error('Invalid Cambridge 1–21 group text: '+groupId);
    const changedText=text!==promptGroup.text;
    const next={...promptGroup,text};
    if(group.table!==undefined)next.table=group.table;
    let slots=promptGroup.answerSlots;
    if(changedText)slots=undefined;
    if(group.answerSlots!==undefined){
     const cleaned=cleanAnswerSlots(group.answerSlots,text);
     if(cleaned.length!==group.answerSlots.length||!cleaned.length)throw new Error('Invalid Cambridge 1–21 printed answer slots: '+groupId);
     const numbers=cleaned.map(slot=>slot.number).sort((a,b)=>a-b);
     const expected=members.map(question=>question.sourceAnchor?.number??Number(/-q(\d+)$/.exec(question.id)?.[1]??0)).sort((a,b)=>a-b);
     if(numbers.length!==expected.length||numbers.some((number,i)=>number!==expected[i]))throw new Error('Cambridge 1–21 answer slots do not match group questions: '+groupId);
     slots=cleaned;
    }
    if(slots)next.answerSlots=slots; else delete next.answerSlots;
    if(changedText||group.table!==undefined||group.answerSlots!==undefined){
     questions[index]={...questions[index],promptGroup:next};
    }
    if(changedText){
     for(let i=index;i<index+members.length;i++){
      const question=questions[i],anchor=question.sourceAnchor;
      if(!anchor||anchor.groupId!==groupId)continue;
      if(anchor.kind==='numbered-text'&&question.text){
       const first=text.indexOf(question.text),last=text.lastIndexOf(question.text);
       if(first>=0&&first===last)questions[i]={...question,sourceAnchor:{...anchor,start:first,end:first+question.text.length}};
       else{const {start,end,...rest}=anchor;questions[i]={...question,sourceAnchor:rest};}
      }else if(anchor.start!==undefined||anchor.end!==undefined){
       const {start,end,...rest}=anchor;questions[i]={...question,sourceAnchor:rest};
      }
     }
    }
   }
   if(missingGroupIds.size)throw new Error('Cambridge source group missing: '+[...missingGroupIds].join(','));
   if(verified){
    if(section.keyStatus!=='unavailable')throw new Error('Verified Cambridge key activation requires an ungraded section: '+section.id);
    if(!verified.pdf||!Number.isInteger(verified.page))throw new Error('Verified Cambridge key activation lacks printed key evidence: '+section.id);
    if(questions.some(question=>!question.acceptedAnswers?.length))throw new Error('Verified Cambridge key activation requires a complete key: '+section.id);
    const {keyStatus,sourceNotice,sourceKeyHold,...rest}=section;
    return {...rest,questions,sourceKeyReview:{page:verified.sourcePage??verified.page,printedPage:verified.printedPage}};
   }
   return {...section,questions};
  });
  if(paperPatches.some(patch=>!usedSections.has(patch.skill)))throw new Error('Cambridge source section missing: '+paper.id);
  return {...paper,sections};
 });
 if(foundPapers.size!==byPaper.size)throw new Error('Cambridge source paper missing: '+[...byPaper.keys()].filter(id=>!foundPapers.has(id)).join(','));
 return result;
}
