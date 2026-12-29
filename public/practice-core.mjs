export function sectionParts(section){
 const questions=section.questions||[],materials=section.materials||[];
 if(section.parts?.length){const qById=new Map(questions.map(q=>[q.id,q])),mById=new Map(materials.map(m=>[m.id,m]));return section.parts.map(part=>({...part,questions:part.questionIds.map(id=>qById.get(id)).filter(Boolean),materials:part.materialIds.map(id=>mById.get(id)).filter(Boolean)}));}
 const used=[...new Set(questions.map(q=>q.materialId).filter(id=>materials.some(m=>m.id===id)))];
 if(used.length>1&&questions.every(q=>used.includes(q.materialId)))return used.map((id,index)=>({id:'part-'+id,title:section.skill==='writing'?'Task '+(index+1):'Part '+(index+1),instructions:'',questions:questions.filter(q=>q.materialId===id),materials:materials.filter(m=>m.id===id),questionIds:questions.filter(q=>q.materialId===id).map(q=>q.id),materialIds:[id]}));
 return [{id:'all',title:section.skill==='writing'?'Writing tasks':'Part 1',instructions:'',questions,materials,questionIds:questions.map(q=>q.id),materialIds:materials.map(m=>m.id)}];
}
export function hasPracticeAnswer(value){return Array.isArray(value)?value.some(v=>String(v).trim()):typeof value==='string'&&!!value.trim();}
export function practiceOptionValue(option){return typeof option==='string'?option:option.value;}
export function practiceOptionText(option){return typeof option==='string'?option:option.text;}
export function practiceOptionCode(option){
 const value=practiceOptionValue(option),label=practiceOptionText(option);
 return value!==label&&/^(?:[A-Z]|[ivxlcdm]{1,6})$/.test(value)?value:'';
}
export function practiceOptionLabel(option){
 const code=practiceOptionCode(option);return code?`${code} — ${practiceOptionText(option)}`:practiceOptionText(option);
}
export function practiceOptionSupportsKey(option,key){
 const normalized=value=>String(value).normalize('NFKC').trim().toLowerCase().replace(/[.?!]+$/,'').replace(/\s+/g,' ');
 const target=normalized(key);
 return normalized(practiceOptionValue(option))===target||normalized(practiceOptionText(option))===target;
}
export function practiceProgress(section,draft={}){const questions=section.questions||[];return {total:questions.length,answered:questions.filter(q=>hasPracticeAnswer(draft.answers?.[q.id])).length,flagged:questions.filter(q=>draft.flags?.[q.id]).length};}
// Offsets identify printed numeric markers only; metadata never supplies answer text.
export function cleanAnswerSlots(value,text=''){
 if(!Array.isArray(value)||!value.length||value.length>100||typeof text!=='string')return [];
 const slots=[],numbers=new Set();let end=-1;
 for(const item of value){
  if(!item||!Number.isInteger(item.number)||item.number<1||item.number>100||numbers.has(item.number)||!Number.isInteger(item.start)||!Number.isInteger(item.end)||item.start<0||item.start<end||item.end<=item.start||item.end>text.length)return [];
  const marker=text.slice(item.start,item.end).trim();
  if(!/^\(?\d{1,2}\)?$/.test(marker)||Number(marker.replace(/[()]/g,''))!==item.number)return [];
  slots.push({number:item.number,start:item.start,end:item.end});numbers.add(item.number);end=item.end;
 }
 return slots;
}
// Offsets refer to immutable source fragments, never to editable answer controls.
export function practiceTextSegments(id,value='',answerSlots=[]){
 const text=String(value),parts=[];let at=0,index=0;
 const explicit=cleanAnswerSlots(answerSlots,text),matches=explicit.length?explicit.map(s=>({...s,prefix:text.slice(s.start,s.end)+' '})):[];
 if(!explicit.length){
  const direct=/((?:\(\d{1,2}\)|\b\d{1,2}(?![\d)])))[ \t]*([$£€][ \t]*)?(?:[.·…_]{2,}|…)/g;
  for(const m of text.matchAll(direct))matches.push({start:m.index,end:m.index+m[0].length,number:Number(m[1].replace(/[()]/g,'')),prefix:m[1]+' '+(m[2]||'')});
  for(const m of text.matchAll(/(?:[.·…_]{2,}|…)[ \t]*\n?[ \t]*\((\d{1,2})\)/g)){
   const end=m.index+m[0].length;
   if(!matches.some(slot=>slot.start<end&&slot.end>m.index))matches.push({start:m.index,end,number:Number(m[1]),prefix:m[1]+' '});
  }
 }
 for(const m of text.matchAll(/\[\[(\d{1,2})\.2\]\]/g))matches.push({start:m.index,end:m.index+m[0].length,number:Number(m[1]),prefix:'',part:2});
 matches.sort((a,b)=>a.start-b.start);
 for(const m of matches){if(m.start<at)continue;if(m.start>at)parts.push({id:id+'-text-'+index++,text:text.slice(at,m.start)});parts.push({number:m.number,prefix:m.prefix,raw:m.part?'.....':text.slice(m.start,m.end),...(m.part?{part:m.part}:{})});at=m.end;}
 if(at<text.length||!parts.length)parts.push({id:id+'-text-'+index,text:text.slice(at)});return parts;
}
export function practiceTextSources(section){
 const sources=new Map(),add=(id,text,slots)=>{for(const part of practiceTextSegments(id,text,slots))if(part.id)sources.set(part.id,part.text);};
 for(const m of section.materials||[])sources.set(m.id,m.text||'');
 for(const q of section.questions||[]){sources.set('question-'+q.id,q.text||'');for(const [i,o] of(q.options||[]).entries())sources.set('option-'+q.id+'-'+i,practiceOptionText(o));const g=q.promptGroup;if(!g)continue;add('context-'+g.id,g.text,g.answerSlots);if(g.after)add('after-'+g.id,g.after);g.flow?.forEach((step,i)=>add('flow-'+g.id+'-'+i,step));if(g.table){add('caption-'+g.id,g.table.caption);g.table.headers.forEach((v,i)=>add('header-'+g.id+'-'+i,v));g.table.rows.forEach((r,i)=>r.forEach((v,j)=>add('cell-'+g.id+'-'+i+'-'+j,v)));}}
 return sources;
}
export function cleanHighlights(section,value=[]){
 const result=[],sources=practiceTextSources(section);
 for(const item of Array.isArray(value)?value.slice(0,200):[]){const source=sources.get(item?.materialId);if(source===undefined||!Number.isInteger(item.start)||!Number.isInteger(item.end)||item.start<0||item.end<=item.start||item.end>Math.min(60000,source.length))continue;const note=typeof item.note==='string'?item.note.trim().slice(0,2000):'';result.push({materialId:item.materialId,start:item.start,end:item.end,...(note?{note}:{})});}
 result.sort((a,b)=>a.materialId.localeCompare(b.materialId)||a.start-b.start);const merged=[];for(const item of result){const prev=merged.at(-1);if(prev&&prev.materialId===item.materialId&&item.start<=prev.end){prev.end=Math.max(prev.end,item.end);const note=[...new Set([prev.note,item.note].filter(Boolean))].join('\n').slice(0,2000);if(note)prev.note=note;}else merged.push({...item});}return merged;
}
export function cleanAudioProgress(section,value={}){const progress={};for(const m of section.materials||[]){const entry=value?.[m.id];if(m.audio&&entry&&Number.isFinite(entry.position)&&entry.position>=0)progress[m.id]={position:Math.min(7200,entry.position),played:entry.played===true,ended:entry.ended===true};}return progress;}
// Only controls present in this part may update their answers. Hidden parts stay intact.
export function mergePracticeForm(section,previous,data,visibleIds,flags){
 const draft={answers:{...(previous?.answers||{})},flags:{...(previous?.flags||{})},notes:data.has('practiceNotes')?String(data.get('practiceNotes')||''):previous?.notes||'',highlights:cleanHighlights(section,previous?.highlights),audioProgress:cleanAudioProgress(section,previous?.audioProgress)};
 for(const q of section.questions){if(!visibleIds.includes(q.id))continue;if(q.answerFieldCount===2)draft.answers[q.id]=[String(data.get(q.id)||''),String(data.get(q.id+'-part2')||'')];else if(q.type==='multi')draft.answers[q.id]=data.getAll(q.id).map(String);else if(q.type==='order')draft.answers[q.id]=String(data.get(q.id)||'').split(',').map(v=>v.trim()).filter(Boolean);else if(q.type!=='speaking')draft.answers[q.id]=String(data.get(q.id)||'');draft.flags[q.id]=flags[q.id]===true;}
 return draft;
}
