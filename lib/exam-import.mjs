import {AppError} from './workspace.mjs';
import {validateExam,cleanPromptTable,cleanBuilderBlock,cleanSourceAnchor} from './practice.mjs';
import {cleanAnswerSlots,practiceOptionValue} from '../public/practice-core.mjs';
const clip=(v,max)=>typeof v==='string'?v.slice(0,max):'';
const identifier=(v,fallback)=>typeof v==='string'&&/^[-\w]{1,100}$/.test(v)?v:fallback;
const figureFields=v=>v.image?{image:clip(v.image,300),imageAlt:clip(v.imageAlt,300)}:{};
const builderFields=v=>cleanBuilderBlock(v.builder)?{builder:cleanBuilderBlock(v.builder)}:{};
function cleanGroup(group,i,j){
 const text=clip(group.text,20000),answerSlots=cleanAnswerSlots(group.answerSlots,text);
 return {id:identifier(group.id,'task-group-'+i+'-'+j),title:clip(group.title,300),text,table:cleanPromptTable(group.table),...(answerSlots.length?{answerSlots}:{}),...(group.figure?{figure:clip(group.figure,100)}:{}),...figureFields(group)};
}

// Canonicalize uploaded JSON. Ignore extra/model fields and never accept executable HTML.
export function cleanNativePaper(value,{allowIncomplete=false}={}){
 if(!value||typeof value!=='object'||JSON.stringify(value).length>700000||!Array.isArray(value.sections)||!value.sections.length||value.sections.length>4)throw new AppError(400,'فایل آزمون باید یک تا چهار بخش معتبر داشته باشد.','invalid_paper');
 for(const section of value.sections)if(!section||!Array.isArray(section.questions)||section.questions.length>100||!Array.isArray(section.materials)||section.materials.length>24)throw new AppError(400,'تعداد یا ساختار متن‌ها و سؤال‌ها معتبر نیست.');
 const sections=value.sections.map((s,i)=>({id:identifier(s.id,'section-'+i),title:clip(s.title,200),skill:s.skill,seconds:s.seconds,instructions:clip(s.instructions,5000),...(s.keyStatus==='unavailable'?{keyStatus:'unavailable',sourceNotice:clip(s.sourceNotice,500)}:{}),
 materials:s.materials.map((m,j)=>({id:identifier(m.id,'material-'+j),title:clip(m.title,300),text:clip(m.text,60000),...Object.fromEntries(['audio','pdf','figure','assessmentSource'].filter(k=>m[k]).map(k=>[k,clip(m[k],300)])),...figureFields(m),...builderFields(m),...(m.tables?{tables:m.tables.slice(0,4).map(cleanPromptTable)}:{})})),
 questions:s.questions.map((q,j)=>({id:identifier(q.id,'s'+i+'q'+j),materialId:clip(q.materialId,100)||undefined,type:q.type,text:clip(q.text,20000),...figureFields(q),...builderFields(q),...(q.sourceAnchor?{sourceAnchor:cleanSourceAnchor(q.sourceAnchor)}:{}),...(s.keyStatus!=='unavailable'&&q.answerGroup?{answerGroup:identifier(q.answerGroup,'invalid-group')}:{}),...(q.promptGroup?{promptGroup:cleanGroup(q.promptGroup,i,j)}:{}),...(Array.isArray(q.options)?{options:q.options.slice(0,50).map(v=>typeof v==='string'?clip(v,2000):{value:clip(v?.value,100),text:clip(v?.text,2000),...figureFields(v||{})})}:{}),...(s.keyStatus!=='unavailable'&&!['writing','speaking'].includes(q.type)?{acceptedAnswers:(Array.isArray(q.acceptedAnswers)?q.acceptedAnswers:[]).slice(0,20).map(a=>Array.isArray(a)?a.slice(0,50).map(v=>clip(v,500)):clip(a,500))}:{}),explanation:clip(q.explanation,3000),...(Number.isInteger(q.maxSelections)?{maxSelections:q.maxSelections}:{}),...(['£','$','€'].includes(q.answerPrefix)?{answerPrefix:q.answerPrefix}:{}),...(Number.isInteger(q.maxWords)&&q.maxWords>0?{maxWords:Math.min(100,q.maxWords)}:{}),...(Number.isInteger(q.minimumWords)&&q.minimumWords>0?{minimumWords:Math.min(1000,q.minimumWords)}:{})})),
 ...(Array.isArray(s.transcripts)?{transcripts:s.transcripts.slice(0,12).map(t=>({partId:clip(t.partId,100),title:clip(t.title,200),text:clip(t.text,50000),start:Math.max(0,Number(t.start)||0)}))}:{}),
 ...(s.parts?{parts:Array.isArray(s.parts)?s.parts.slice(0,12).map((p,j)=>({id:identifier(p.id,'part-'+j),title:clip(p.title,200),instructions:clip(p.instructions,3000),questionIds:Array.isArray(p.questionIds)?p.questionIds.slice(0,100).map(v=>clip(v,100)):[],materialIds:Array.isArray(p.materialIds)?p.materialIds.slice(0,24).map(v=>clip(v,100)):[]})):[]}:{} )
 }));
 const paper={sections};
 for(const s of sections)for(const q of s.questions){if(s.keyStatus!=='unavailable'&&!['writing','speaking'].includes(q.type)&&(!q.acceptedAnswers.length||q.acceptedAnswers.some(a=>Array.isArray(a)?!a.length||a.some(v=>!v):!a))&&!allowIncomplete)throw new AppError(400,'کلید بعضی سؤال‌ها خالی است.','invalid_paper_key');if(['writing','speaking'].includes(s.skill)&&q.type!==s.skill||['reading','listening'].includes(s.skill)&&['writing','speaking'].includes(q.type))throw new AppError(400,'نوع سؤال با مهارت بخش سازگار نیست.');}
 // This structural check can tolerate absent keys. Its marker is never stored.
 const validation=allowIncomplete?{sections:sections.map(s=>({...s,questions:s.questions.map(q=>({...q,...(!q.text&&!q.sourceAnchor?{text:'validation-only'}:{}),...(s.keyStatus!=='unavailable'&&!['writing','speaking'].includes(q.type)&&!q.acceptedAnswers?.length?{acceptedAnswers:['validation-only']}:{})}))}))}:paper;
 try{validateExam({id:'validation',title:'Validation',exam:'IELTS Academic',sourceUrl:'https://example.org/source',permissionConfirmed:true,...resolveNativeMedia(validation,[],true)});}catch{throw new AppError(400,'ساختار بخش‌ها، سؤال‌ها، گزینه‌ها یا کلید فایل معتبر نیست.','invalid_paper');}
 return paper;
}
export function resolveNativeMedia(paper,assets,draft=false){
 return {...paper,sections:paper.sections.map(s=>({...s,materials:s.materials.map(m=>({...m,...Object.fromEntries(['audio','image','pdf'].filter(k=>m[k]).map(kind=>{
 const value=m[kind];let found;
 if((value==='questions'||/^(reading|listening|writing|speaking)-pdf$/.test(value))&&kind==='pdf')found=assets.find(a=>a.kind===value);
 else if(value.startsWith('audio:')&&kind==='audio'){const key=value.slice(6);found=/^\d+$/.test(key)?assets.filter(a=>a.kind==='audio')[Number(key)-1]:assets.find(a=>a.kind==='audio'&&a.filename===key);}
 else if(value.startsWith('/api/practice/files/'))found=assets.find(a=>a.url===value&&(kind==='audio'?a.kind==='audio':kind==='pdf'&&(a.kind==='questions'||/^(reading|listening|writing|speaking)-pdf$/.test(a.kind))));
 else if(/^\/exam-assets\/[\w./-]+$/.test(value)&&!value.includes('..'))return [kind,value];
 if(found)return [kind,found.url];
 if(draft&&((value==='questions'||/^(reading|listening|writing|speaking)-pdf$/.test(value))&&kind==='pdf'||value.startsWith('audio:')&&kind==='audio'||/^\/api\/practice\/files\/[a-f0-9-]{36}$/.test(value)))return [kind,'/exam-assets/pending-'+kind];
 throw new AppError(400,'فایل صوتی یا تصویریِ ارجاع‌شده به این آزمون اضافه نشده است.','paper_media_missing');
 }))})),}))};
}
export function makeNativeExam(entry,assets){
 const draft=entry.draft;
 if(!draft.paperReviewed)throw new AppError(400,'متن، بخش‌ها و کلید آزمون را مرور و تأیید کن.','paper_review_required');
 const sourceUrl=draft.sourceUrl||assets.find(a=>a.kind==='questions'||/^(reading|listening|writing|speaking)-pdf$/.test(a.kind))?.url||'';
 if(!sourceUrl&&!draft.visualBuilder)throw new AppError(400,'فایل سؤال‌ها یا لینک منبع آزمون را ثبت کن.');
 const paper=resolveNativeMedia(cleanNativePaper(draft.nativePaper),assets);
 if(paper.sections.some(s=>s.skill==='listening'&&!s.materials.some(m=>m.audio)))throw new AppError(400,'برای بخش لیسنینگ فایل صوتی واقعی لازم است.','audio_required');
 if(draft.visualBuilder)for(const section of paper.sections)for(const q of section.questions){
  if(!q.options||section.keyStatus==='unavailable'||!['choice','multi','matching','tfng','ynng','order'].includes(q.type))continue;
  const values=q.options.map(practiceOptionValue),valid=(q.acceptedAnswers||[]).every(a=>(q.type==='multi'||q.type==='order'?!Array.isArray(a)?false:a.every(v=>values.includes(v)):typeof a==='string'&&values.includes(a)));
  if(!valid)throw new AppError(400,'کلید یکی از سؤال‌های گزینه‌دار با گزینه‌هایش هماهنگ نیست.','invalid_paper_key');
 }
 return validateExam({id:entry.id,title:draft.title,exam:draft.exam,collection:draft.collection,sourceUrl,...(!sourceUrl?{sourceOrigin:'authored'}:{}),...(draft.visualBuilder?{visualBuilder:true}:{}),permissionConfirmed:true,...paper});
}
