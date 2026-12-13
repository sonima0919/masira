import assert from 'node:assert/strict';
import {readFileSync,statSync,writeFileSync} from 'node:fs';
import {EXAM_BANK} from '../content/exam-bank.mjs';
import sourceRepairs from '../content/cambridge-source-review-repairs.json' with {type:'json'};
import {CAMBRIDGE_SOURCE_IDS,isSuppliedCambridge} from '../content/cambridge-selection.mjs';
import {markPractice,publicSection,validateExam} from '../lib/practice.mjs';
import {practiceOptionSupportsKey,practiceOptionText,practiceOptionValue,practiceTextSegments,sectionParts} from '../public/practice-core.mjs';

const readEvidence=name=>JSON.parse(readFileSync(new URL(`../import-evidence/${name}.json`,import.meta.url),'utf8'));
const parsedKeys=new Map(readEvidence('parsed-keys').map(k=>[`${k.slug}/${k.test}/${k.skill}`,k]));
const reviewedKeys=new Set(readEvidence('cambridge-fidelity-v28').keyRepairs.map(repair=>repair.id));
const assets=new Map();
const verifyAsset=path=>{
 if(!path?.startsWith('/exam-assets/'))return;
 if(!assets.has(path)){
  const url=new URL('../public'+path,import.meta.url);
  try{assets.set(path,statSync(url).size>0);}catch{assets.set(path,false);}
 }
 assert.equal(assets.get(path),true,`Missing Cambridge source asset ${path}`);
};
const letter=/^(?:[A-L]|[ivxlcdm]{1,6})$/;
const objective=s=>['reading','listening'].includes(s.skill);
const sourceNumber=(q,index)=>q.sourceAnchor?.number??Number(/-q(\d+)$/.exec(q.id)?.[1]??index+1);
const normalize=value=>String(value).normalize('NFKC').trim().toUpperCase().replace(/\s+/g,' ');

// Only compare printed cells whose format can be interpreted without guessing OCR glyphs.
function printedChoices(parsed,number,q){
 if(!parsed||!q.options?.length)return null;
 const printedGroup=parsed.groups.find(g=>g.numbers.includes(number));
 const allowed=q.options.map(o=>normalize(practiceOptionValue(o)));
 if(printedGroup&&printedGroup.answers.every(value=>allowed.includes(normalize(value))))return printedGroup.answers.map(normalize);
 const row=parsed.answers[number];
 if(!row||row.confidence!==undefined&&row.confidence<75)return null;
 const raw=normalize(row.raw);
 const match=/^([A-L]|[IVXLCDM]{1,6})(?:\s*\([^)]*\))?$/.exec(raw);
 if(match&&allowed.includes(match[1]))return [match[1]];
 if(['tfng','ynng'].includes(q.type)){
  const value=({T:'TRUE',F:'FALSE',Y:'YES',N:'NO',NG:'NOT GIVEN',NOTGIVEN:'NOT GIVEN'})[raw]??raw;
  if(['TRUE','FALSE','YES','NO','NOT GIVEN'].includes(value))return [value];
 }
 return null;
}

function checkGrading(section){
 const answers={},slots=new Map();
 for(const q of section.questions){
  const index=q.answerGroup?slots.get(q.answerGroup)??0:0;
  if(q.answerGroup)slots.set(q.answerGroup,index+1);
  answers[q.id]=section.keyStatus==='unavailable'?'Submitted example response':q.acceptedAnswers[index];
 }
 const result=markPractice(section,{answers});
 if(section.keyStatus==='unavailable'){
  assert.equal(result.ungraded,true,section.id);
  assert.equal(result.responseCount,section.questions.length,section.id);
  assert.equal(result.total,0,section.id);
  return 0;
 }
 assert.equal(result.correct,section.questions.length,`Stored key cannot be scored for ${section.questions[0].id}`);
 const first=section.questions[0];
 const withUnanswered=markPractice(section,{answers:{...answers,[first.id]:''}});
 assert.equal(withUnanswered.correct,result.correct-1,first.id);
 return result.correct;
}

function auditSection(paper,section,key){
 const groups=new Map(),missingGraphicRubrics=[],optionIdsToReview=[],keyCellsToReview=[],unreachableKeyOptions=[];
 const compact={skill:section.skill,questions:section.questions.length,parts:0,sourcePageImages:0,groups:0,printedExampleGroups:0,pictureOptions:0,figures:0,tables:0,inlineMarkers:0,storedKeyScored:0,printedChoiceKeyMatches:0,protectedKeyRepairs:0,reviewedListeningKeyCells:0};
 const pages=new Set();
 const recordPages=paths=>{for(const path of paths??[]){verifyAsset(path);pages.add(path);}};
 for(const material of section.materials??[]){
  for(const path of [material.audio,material.image,material.pdf,material.assessmentSource])verifyAsset(path);
  recordPages(material.referenceImages);
  compact.figures+=Number(Boolean(material.image||material.figure));
  compact.tables+=material.tables?.length??0;
 }

 const parts=sectionParts(section);
 compact.parts=parts.length;
 assert.equal(new Set(parts.flatMap(p=>p.questions.map(q=>q.id))).size,section.questions.length,paper.id);
 if(objective(section)){
  assert.deepEqual(section.questions.map(sourceNumber),Array.from({length:section.questions.length},(_,i)=>i+1),paper.id);
  compact.storedKeyScored=checkGrading(section);
  compact.keyStatus=section.keyStatus??'stored';
  if(section.sourceKeyHold)compact.keyHold=section.sourceKeyHold;
  if(section.sourceKeyReview){compact.reviewedListeningKeyCells=section.questions.length;compact.reviewedKeyPage=section.sourceKeyReview;}
  if(key)compact.parsedKeyPages=key.pages;
 }

 let current;
 for(const [index,q] of section.questions.entries()){
  if(q.promptGroup){
   current={group:q.promptGroup,questions:[]};
   groups.set(q.promptGroup.id,current);
  }
  const group=q.sourceAnchor?.groupId?groups.get(q.sourceAnchor.groupId):current;
  if(q.sourceAnchor?.groupId)assert.ok(group,q.id);
  group?.questions.push(q);
  verifyAsset(q.image);
  compact.figures+=Number(Boolean(q.image));
  const pictured=q.options?.filter(o=>o.image)??[];
  for(const option of pictured)verifyAsset(option.image);
  compact.pictureOptions+=pictured.length;
  if(q.options&&objective(section)){
   if((q.acceptedAnswers??[]).flat().some(a=>!q.options.some(o=>practiceOptionSupportsKey(o,a))))unreachableKeyOptions.push(q.id);
   if(!pictured.length&&['choice','multi'].includes(q.type)&&q.options.every(o=>letter.test(practiceOptionValue(o))&&practiceOptionValue(o)===practiceOptionText(o))){
    optionIdsToReview.push(q.id);
   }
   if(reviewedKeys.has(q.id)){compact.protectedKeyRepairs++;continue;}
   if(section.sourceKeyReview)continue;
   const printed=printedChoices(key,sourceNumber(q,index),q);
   if(!printed||!q.acceptedAnswers?.length)continue;
   const stored=q.acceptedAnswers.flat().map(normalize);
   if(printed.every(value=>stored.includes(value)))compact.printedChoiceKeyMatches++;
   else keyCellsToReview.push(q.id);
  }
 }

 for(const {group,questions} of groups.values()){
  verifyAsset(group.image);
  recordPages(group.referenceImages);
  compact.figures+=Number(Boolean(group.image||group.figure));
  compact.tables+=Number(Boolean(group.table));
  const cells=[...(group.flow??[]),...(group.table?[group.table.caption,...group.table.headers,...group.table.rows.flat()]:[])];
  if([group.text,group.after,group.imageAlt,...cells].some(value=>/(?:^|\n|\. )\s*Examples?\b/i.test(value??'')))compact.printedExampleGroups++;
  compact.inlineMarkers+=practiceTextSegments(group.id,group.text,group.answerSlots).concat([group.after??'',...cells].flatMap(value=>practiceTextSegments('cell',value))).filter(part=>part.number).length;
  const nativeFlow=group.flow||/↓|\bStep 1\b[\s\S]*\bStep 2\b/.test(group.text);
  if(!group.image&&!group.figure&&!group.table&&!nativeFlow&&questions.every(q=>!q.image&&!q.options?.some(o=>o.image))&&/\b(?:label|complete|look at)\s+(?:the |this )?(?:map|diagram|plan|picture|illustration|flow[ -]?chart)\b/i.test(group.text)){
   missingGraphicRubrics.push(group.id);
  }
 }
 compact.groups=groups.size;
 compact.sourcePageImages=pages.size;
 const active=publicSection(section);
 assert.ok(active.questions.every(q=>!Object.hasOwn(q,'acceptedAnswers')&&!Object.hasOwn(q,'answerGroup')),paper.id);
 assert.ok(!Object.hasOwn(active,'transcripts'),paper.id);
 return {...compact,missingGraphicRubrics,optionIdsToReview,keyCellsToReview,unreachableKeyOptions};
}

const papers=EXAM_BANK.filter(isSuppliedCambridge);
assert.deepEqual(papers.map(p=>p.id).sort(),[...CAMBRIDGE_SOURCE_IDS].sort());
const summary={papers:papers.length,volumes:21,sections:0,questions:0,objectiveSections:0,heldSections:0,sourcePageImages:0,pictureOptions:0,figures:0,tables:0,inlineMarkers:0,printedExampleGroups:0,storedKeyScored:0,printedChoiceKeyMatches:0,protectedKeyRepairs:0,reviewedListeningKeyCells:0,keyCellsToReview:0,optionIdsToReview:0,missingGraphicRubrics:0,unreachableKeyOptions:0};
const inventory=papers.map(paper=>{
 const [,volumeText,variant,test]=/^cambridge-(\d+)-(academic|general)-test-(.+)$/.exec(paper.id);
 const volume=Number(volumeText),slug=`cambridge-${volumeText.padStart(2,'0')}-${volume<=10?'shared':variant}`;
 validateExam(paper);
 verifyAsset(paper.sourceUrl);
 const sections=paper.sections.map(s=>auditSection(paper,s,parsedKeys.get(`${slug}/${test.toUpperCase()}/${s.skill}`)));
 for(const section of sections){
  summary.sections++;
  summary.objectiveSections+=Number(Boolean(section.keyStatus));
  summary.heldSections+=Number(section.keyStatus==='unavailable');
  for(const [key,value] of Object.entries(section))if(Object.hasOwn(summary,key))summary[key]+=Array.isArray(value)?value.length:value;
 }
 return {id:paper.id,volume,variant,test,sourcePdf:paper.sourceUrl,sourceQuestionPages:paper.provenance?.sourceQuestionPages??paper.provenance?.questionPdfPages,sourceKeyPages:paper.provenance?.sourceKeyPages??paper.provenance?.answerKeyPages,sections};
});
summary.sourceAssets=assets.size;
summary.patchedGroups=sourceRepairs.flatMap(p=>p.groups??[]).length;
summary.patchedQuestions=sourceRepairs.flatMap(p=>p.questions??[]).length;
summary.papersWithPatches=new Set(sourceRepairs.map(p=>p.examId)).size;
const destination=new URL('../import-evidence/cambridge-source-review-v33.json',import.meta.url);
if(process.argv.includes('--write'))writeFileSync(destination,JSON.stringify({summary,papers:inventory},null,2)+'\n');
console.log(JSON.stringify(summary));
