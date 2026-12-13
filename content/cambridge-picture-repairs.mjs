import repairs from './cambridge-picture-repairs.json' with {type:'json'};
import {practiceOptionSupportsKey} from '../public/practice-core.mjs';

// Put source-backed diagram, text and option repairs on top of the imported bank.
// Existing attempt snapshots retain the same identifiers, control types and keys.
export function applyCambridgePictureRepairs(papers,sourceRepairs=repairs) {
 const byPaper=new Map();
 for(const patch of sourceRepairs){
  if(!byPaper.has(patch.examId))byPaper.set(patch.examId,[]);
  byPaper.get(patch.examId).push(patch);
 }
 const found=new Set();
 const result=papers.map(paper=>{
  const patches=byPaper.get(paper.id);if(!patches)return paper;
  found.add(paper.id);
  const sections=paper.sections.map(section=>{
   const relevant=patches.filter(patch=>patch.skill===section.skill);if(!relevant.length)return section;
   const groupPatches=new Map(),questions=new Map();
   for(const patch of relevant){
    for(const group of patch.groups||[patch.group].filter(Boolean)){
     if(groupPatches.has(group.questionId))throw new Error('Duplicate Cambridge group fix: '+group.questionId);
     groupPatches.set(group.questionId,group);
    }
    for(const question of patch.questions||[]){
     if(questions.has(question.id))throw new Error('Duplicate Cambridge question fix: '+question.id);
     questions.set(question.id,question);
    }
   }
   let changedGroup=null;
   const repaired=section.questions.map(question=>{
    if(question.promptGroup)changedGroup=null;
    const group=groupPatches.get(question.id),fix=questions.get(question.id);
    let promptGroup=question.promptGroup;
    if(group){
     if(!promptGroup)throw new Error('Cambridge source group missing: '+question.id);
     const {answerSlots,...source}=promptGroup;
     const slots=group.answerSlots??(group.text===undefined?answerSlots:undefined);
     promptGroup={...source,text:group.text??source.text,...(group.title?{title:group.title}:{}),...(slots?{answerSlots:slots}:{}),...(group.table?{table:group.table}:{}),...(group.flow?{flow:group.flow,flowTitle:group.flowTitle}:{}),...(group.after?{after:group.after}:{}),...(group.image?{image:group.image,imageAlt:group.imageAlt}:{})};
     changedGroup=promptGroup.id;
     groupPatches.delete(question.id);
    }
    const oldKey=question.acceptedAnswers,key=fix?.acceptedAnswers??oldKey;
    if(fix?.acceptedAnswers&&(!fix.keyEvidence?.page||!fix.keyEvidence?.pdf||section.keyStatus==='unavailable'||question.answerGroup||JSON.stringify(oldKey)!==JSON.stringify(fix.previousAcceptedAnswers)))throw new Error('Cambridge key repair does not match source evidence: '+question.id);
    if(fix?.options){
     const values=new Set(fix.options.map(option=>option.value));
     if(values.size!==fix.options.length||(key||[]).flat().some(value=>!fix.options.some(option=>practiceOptionSupportsKey(option,value))))throw new Error('Cambridge options do not match source keys: '+question.id);
    }
    const changedType=fix?.type&&fix.type!==question.type;
    if(changedType){
     const objective=['text','matching','choice','tfng','ynng','multi'];
     const guarded=section.keyStatus==='unavailable'&&fix.sourcePage&&objective.includes(question.type)&&objective.includes(fix.type);
     const allowed=(guarded||['text','matching'].includes(question.type)&&['choice','matching'].includes(fix.type))&&(fix.type==='text'||fix.options?.length);
     const reachable=section.keyStatus==='unavailable'||key?.some(answer=>fix.options?.some(option=>option.value===answer));
     if(!allowed||!reachable||key?.some(answer=>typeof answer!=='string'))throw new Error('Unsupported Cambridge control repair: '+question.id);
    }
    if(fix?.answerPrefix&&(question.type!=='text'||!['£','$','€'].includes(fix.answerPrefix)))throw new Error('Invalid printed currency prefix: '+question.id);
    if(fix)questions.delete(question.id);
    if(!fix&&!changedGroup)return question;
    const sourceAnchor=question.sourceAnchor&&((changedGroup===question.sourceAnchor.groupId||fix?.text!==undefined||fix?.contextOnly)
      ?{kind:fix?.contextOnly?'context-only':fix?.text?'numbered-text':question.sourceAnchor.kind,number:question.sourceAnchor.number,groupId:question.sourceAnchor.groupId}
      :question.sourceAnchor);
    const updated={...question,...(group?{promptGroup}:{}),...(fix?.text!==undefined?{text:fix.text}:{}),...(fix?.options?{options:fix.options}:{}),...(fix?.acceptedAnswers?{acceptedAnswers:key}:{}),...(fix?.image?{image:fix.image,imageAlt:fix.imageAlt}:{}),...(fix?.answerPrefix?{answerPrefix:fix.answerPrefix}:{}),...(changedType?{type:fix.type,presentationTypeRepair:true}:{}),...(sourceAnchor?{sourceAnchor}:{})};
    if(changedType&&fix.type==='text')delete updated.options;
    if(changedType&&fix.type!=='multi')delete updated.maxSelections;
    return updated;
   });
   if(groupPatches.size||questions.size)throw new Error('Cambridge source question missing: '+[...groupPatches.keys(),...questions.keys()].join(','));
   return {...section,questions:repaired};
  });
  if(patches.some(patch=>!paper.sections.some(section=>section.skill===patch.skill)))throw new Error('Cambridge source section missing: '+paper.id);
  return {...paper,sections};
 });
 if(found.size!==byPaper.size)throw new Error('Cambridge source paper missing: '+[...byPaper.keys()].filter(id=>!found.has(id)).join(','));
 return result;
}
