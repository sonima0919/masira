import {sectionParts,practiceOptionValue,practiceOptionText} from './practice-core.mjs';

const skillNames={reading:'Reading',listening:'Listening',writing:'Writing',speaking:'Speaking'};
const types={text:'جای خالی / پاسخ کوتاه',choice:'چندگزینه‌ای',multi:'چند پاسخ با چک‌باکس',matching:'تطبیق',tfng:'True / False / Not Given',ynng:'Yes / No / Not Given',order:'مرتب‌سازی',writing:'متن رایتینگ',speaking:'پرسش اسپیکینگ'};
const optionTypes=new Set(['choice','multi','matching','tfng','ynng','order']);
const fixed={tfng:['TRUE','FALSE','NOT GIVEN'],ynng:['YES','NO','NOT GIVEN']};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=(prefix)=>prefix+'-'+crypto.randomUUID();
const allowed=section=>['writing','speaking'].includes(section.skill)?[section.skill]:Object.keys(types).filter(type=>!['writing','speaking'].includes(type));
const letters=['A','B','C','D'];
const optionLines=q=>(q.options||[]).map(o=>practiceOptionValue(o)+': '+practiceOptionText(o)).join('\n');
const keys=q=>(q.acceptedAnswers||[]).map(a=>Array.isArray(a)?a.join(' + '):a).join(' | ');
const block=(item)=>item.builder??={width:'full',boxed:false};
const title=(type)=>types[type]||type;
const isNativeAsset=path=>typeof path==='string'&&/^\/exam-assets\/[\w./-]+$/.test(path)&&!path.includes('..');
const image=(path,alt)=>isNativeAsset(path)?`<img class="builder-art" src="${esc(path)}" alt="${esc(alt||'شکل سؤال')}">`:'';
function newQuestion(type,id=uid('question')){
 return {id,type,text:'',builder:{width:'full',boxed:false,standalone:true},...(optionTypes.has(type)?{options:(fixed[type]||letters).map(value=>({value,text:value}))}:{}),...(!['writing','speaking'].includes(type)?{acceptedAnswers:[]}:{})};
}
export function beginVisualBuilder(draft){
 draft.visualBuilder=true;
 if(!draft.nativePaper){const m={id:uid('text'),title:'',text:'',builder:{standalone:true}},q=newQuestion('text');draft.nativePaper={sections:[{id:uid('section'),title:'Reading',skill:'reading',seconds:3600,instructions:'',materials:[m],questions:[q],parts:[{id:uid('part'),title:'Part 1',instructions:'',materialIds:[m.id],questionIds:[q.id]}]}]};}
 for(const section of draft.nativePaper.sections){
  if(!section.parts?.length)section.parts=sectionParts(section).map(({id,title,instructions,materialIds,questionIds})=>({id,title,instructions,materialIds,questionIds}));
  let group;
  for(const [i,q] of section.questions.entries()){
   if(q.promptGroup)group=q.promptGroup;
   if(group&&!q.sourceAnchor)q.sourceAnchor={kind:'native-text',number:i+1,groupId:group.id};
  }
 }
 return draft;
}
function findSlice(paper,sectionId,partId){
 const section=paper.sections.find(s=>s.id===sectionId)||paper.sections[0];
 const part=section?.parts.find(p=>p.id===partId)||section?.parts[0];
 return {section,part};
}
function visible(section,part,kind){
 const ids=kind==='material'?part.materialIds:part.questionIds,items=kind==='material'?section.materials:section.questions;
 return ids.map(id=>items.find(item=>item.id===id)).filter(Boolean);
}
function compound(section,part,id){
 const questions=visible(section,part,'question'),index=questions.findIndex(q=>q.id===id);
 if(index<0)return [];
 const q=questions[index],source=q.sourceAnchor?.groupId||q.promptGroup?.id;
 if(source)return questions.filter(item=>(item.promptGroup?.id||item.sourceAnchor?.groupId)===source).map(item=>item.id);
 if(q.answerGroup)return questions.filter(item=>item.answerGroup===q.answerGroup).map(item=>item.id);
 return [id];
}
function expanded(section,part,kind,ids){
 const items=visible(section,part,kind),wanted=new Set(ids),groups=new Set(items.filter(item=>wanted.has(item.id)&&item.builder?.group).map(item=>item.builder.group));
 for(const item of items)if(groups.has(item.builder?.group))wanted.add(item.id);
 if(kind==='question')for(const id of [...wanted])for(const related of compound(section,part,id))wanted.add(related);
 return items.filter(item=>wanted.has(item.id)).map(item=>item.id);
}
function writeOrder(section,part,kind,ids){
 if(kind==='material'){part.materialIds=[...ids];return;}
 part.questionIds=[...ids];
 const ordered=section.parts.flatMap(p=>p.questionIds);
 const byId=new Map(section.questions.map(q=>[q.id,q]));
 section.questions=ordered.map(id=>byId.get(id)).filter(Boolean);
}
export function moveBuilderBlocks(paper,{sectionId,partId,kind,ids,targetId,edge='before'}){
 const {section,part}=findSlice(paper,sectionId,partId);
 if(!part||!['material','question'].includes(kind))return false;
 const order=visible(section,part,kind).map(item=>item.id),members=expanded(section,part,kind,ids);
 if(!members.length||members.includes(targetId)||!order.includes(targetId))return false;
 const target=kind==='question'?compound(section,part,targetId):[targetId];
 const anchor=['right','after'].includes(edge)?target.at(-1):target[0];
 const remaining=order.filter(id=>!members.includes(id));
 const index=remaining.indexOf(anchor);if(index<0)return false;
 if(['left','right'].includes(edge)&&target.length===1&&(kind==='material'||members.every(id=>compound(section,part,id).length===1))){
  for(const item of visible(section,part,kind))if(members.includes(item.id)||item.id===targetId){const b=block(item);b.width='half';b.lineStart=item.id===(edge==='left'?members[0]:targetId);}
 }
 remaining.splice(index+Number(['right','after'].includes(edge)),0,...members);
 writeOrder(section,part,kind,remaining);
 return true;
}
export function splitBuilderText(paper,{sectionId,partId,id,start,end,newId=uid('text')}){
 const {section,part}=findSlice(paper,sectionId,partId),material=section?.materials.find(m=>m.id===id);
 if(!part?.materialIds.includes(id)||!material||typeof material.text!=='string'||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>material.text.length||start>=end||section.materials.length+(end<material.text.length?2:1)>24)return false;
 const source=material.text,selected=source.slice(start,end).trim();if(!selected)return false;
 const before=source.slice(0,start),after=source.slice(end),selection={id:newId,title:'',text:selected,builder:{width:material.builder?.width||'full',boxed:true,standalone:true}},tail={id:uid('text'),title:'',text:after,builder:{standalone:true}};
 const existingIndex=part.materialIds.indexOf(id),added=[selection,...(after.trim()?[tail]:[])];
 material.text=before;
 section.materials.push(...added);
 part.materialIds.splice(existingIndex+1,0,...added.map(m=>m.id));
 if(!before.trim()&&!material.title&&!material.audio&&!material.figure&&!material.image&&!material.tables&&!material.pdf){part.materialIds=part.materialIds.filter(v=>v!==id);if(!section.parts.some(p=>p.materialIds.includes(id))){section.materials=section.materials.filter(m=>m.id!==id);for(const q of section.questions)if(q.materialId===id)q.materialId=newId;}}
 return newId;
}
export function editBuilder(paper,command,view={}){
 const {section,part}=findSlice(paper,view.sectionId,view.partId);
 if(!section||!part)return false;
 const {action,kind,id,type}=command;
 if(action==='add-section'){
  if(!skillNames[type]||paper.sections.some(s=>s.skill===type)||paper.sections.length>=4)return false;
  const q=newQuestion(['writing','speaking'].includes(type)?type:'text'),newPart={id:uid('part'),title:'Part 1',instructions:'',questionIds:[q.id],materialIds:[]};
  const s={id:uid('section'),title:skillNames[type],skill:type,seconds:type==='speaking'?840:type==='listening'?1800:3600,instructions:'',materials:[],questions:[q],parts:[newPart]};paper.sections.push(s);view.sectionId=s.id;view.partId=newPart.id;return true;
 }
 if(action==='add-part'){
  if(section.parts.length>=12||section.questions.length>=100)return false;
  const q=newQuestion(allowed(section)[0]);section.questions.push(q);
  const next={id:uid('part'),title:'Part '+(section.parts.length+1),instructions:'',questionIds:[q.id],materialIds:[]};section.parts.push(next);view.partId=next.id;return true;
 }
 if(action==='add-material'){
  if(section.materials.length>=24)return false;
  const m={id:uid('text'),title:'',text:'',builder:{standalone:true}};section.materials.push(m);part.materialIds.push(m.id);return m.id;
 }
 if(action==='add-question'){
  if(!allowed(section).includes(type)||section.questions.length>=100)return false;
  const q=newQuestion(type);section.questions.push(q);writeOrder(section,part,'question',[...part.questionIds,q.id]);return q.id;
 }
 if(!['material','question'].includes(kind))return false;
 const items=visible(section,part,kind),item=items.find(row=>row.id===id);
 const ids=expanded(section,part,kind,command.ids?.length?command.ids:id?[id]:[]),chosen=items.filter(row=>ids.includes(row.id));
 if(action==='type'){
  if(!item||!allowed(section).includes(type)||compound(section,part,id).length>1||item.type===type)return false;
  const initial=newQuestion(type,item.id);for(const key of ['options','acceptedAnswers','answerGroup','maxSelections','maxWords'])delete item[key];Object.assign(item,initial,{text:item.text,builder:item.builder||initial.builder});return true;
 }
 if(!ids.length)return false;
 if(action==='remove'){
  if(kind==='question'){
   if(part.questionIds.every(q=>ids.includes(q)))return false;
   section.questions=section.questions.filter(q=>!ids.includes(q.id));
   writeOrder(section,part,kind,part.questionIds.filter(q=>!ids.includes(q)));
  }else{
   part.materialIds=part.materialIds.filter(m=>!ids.includes(m));
   const stillReferenced=new Set(section.parts.flatMap(p=>p.materialIds));
   section.materials=section.materials.filter(m=>!ids.includes(m.id)||stillReferenced.has(m.id));
   for(const q of section.questions)if(ids.includes(q.materialId)&&!stillReferenced.has(q.materialId))delete q.materialId;
  }
  return true;
 }
 if(action==='boxed'||action==='unbox'||action==='half'||action==='full'||action==='group'||action==='ungroup'){
  if(action==='half'&&chosen.length>1){const order=items.map(row=>row.id),first=order.indexOf(ids[0]),rest=order.filter(id=>!ids.includes(id));rest.splice(first,0,...ids);writeOrder(section,part,kind,rest);}
  const group=action==='group'?uid('group'):null;
  for(const row of chosen){const b=block(row);if(action==='half'||action==='full'){b.width=action;b.lineStart=action==='half'&&row.id===ids[0];}if(action==='boxed'||action==='unbox')b.boxed=action==='boxed';if(group)b.group=group;if(action==='ungroup')delete b.group;}
  return true;
 }
 if(action==='up'||action==='down'){
  const order=items.map(row=>row.id),first=order.indexOf(ids[0]),last=order.indexOf(ids.at(-1)),targetId=action==='up'?order[first-1]:order[last+1];
  return targetId?moveBuilderBlocks(paper,{sectionId:section.id,partId:part.id,kind,ids,targetId,edge:action==='up'?'before':'after'}):false;
 }
 return false;
}
export function captureBuilder(paper,form,view){
 if(!form)return;
 const {section,part}=findSlice(paper,view.sectionId,view.partId);if(!part)return;
 for(const input of form.querySelectorAll('[data-builder-prop]')){
  const {builderProp:prop,builderId:id,builderKind:kind}=input.dataset,value=input.value;
  if(kind==='section'){
   if(prop==='seconds')section.seconds=Math.max(30,Math.min(7200,(Number(value)||1)*60));else if(prop==='ungraded'){if(input.checked)section.keyStatus='unavailable';else delete section.keyStatus;}else section[prop]=value;
   continue;
  }
  if(kind==='part'){part[prop]=value;continue;}
  const row=(kind==='material'?section.materials:section.questions).find(item=>item.id===id);
  if(!row)continue;
  if(prop==='groupText'){if(row.promptGroup&&row.promptGroup.text!==value){row.promptGroup.text=value;delete row.promptGroup.answerSlots;}}
  else if(prop==='options'){
   if(value===optionLines(row))continue;
   const prev=new Map((row.options||[]).map(o=>[practiceOptionValue(o),o]));
   row.options=value.split('\n').map(line=>line.trim()).filter(Boolean).map((line,i)=>{
    const split=line.indexOf(':'),value=(split>0?line.slice(0,split):String.fromCharCode(65+i)).trim(),text=(split>0?line.slice(split+1):line).trim()||value,old=prev.get(value);
    return {...(typeof old==='object'?old:{}),value,text};
   });
  }else if(prop==='key'){if(value!==keys(row))row.acceptedAnswers=value.split('|').map(a=>a.trim()).filter(Boolean).map(a=>['multi','order'].includes(row.type)?a.split('+').map(v=>v.trim()).filter(Boolean):a);}
  else if(prop==='maxWords'){const n=Number(value);if(Number.isInteger(n)&&n>0)row.maxWords=n;else delete row.maxWords;}
  else row[prop]=value;
 }
}
const act=(label,action,more='')=>`<button type="button" class="btn sm" data-builder-action="${action}" ${more}>${label}</button>`;
const prop=(kind,id,name)=>`data-builder-kind="${kind}" data-builder-id="${esc(id)}" data-builder-prop="${name}"`;
const resourcePath=v=>String(v||'').startsWith('/api/practice/files/')||String(v||'').startsWith('/exam-assets/');
function previewItem(item,kind,n,groupIndex){
 if(kind==='material')return `${item.title?`<h3 dir="auto">${esc(item.title)}</h3>`:''}<div class="builder-preview-text" dir="auto">${esc(item.text)}</div>${image(item.image,item.imageAlt)}`;
 const opts=(item.options||[]).map(o=>`<label class="builder-preview-option"><input type="${item.type==='multi'?'checkbox':'radio'}" name="preview-${esc(item.id)}" value="${esc(practiceOptionValue(o))}"> <span>${esc(practiceOptionText(o))}</span>${image(o.image,o.imageAlt)}</label>`).join('');
 const blank='<input aria-label="جای پاسخ" type="text" class="builder-inline-preview">';
 const text=esc(item.text);
 return `${item.promptGroup?`<h4>${esc(item.promptGroup.title)}</h4><p class="builder-preview-text">${esc(item.promptGroup.text)}</p>${image(item.promptGroup.image,item.promptGroup.imageAlt)}`:''}<div dir="ltr"><b>${n}.</b> ${item.type==='text'&&text.includes('[[blank]]')?text.replace('[[blank]]',blank):text||'…'}</div>${image(item.image,item.imageAlt)}${item.type==='writing'?'<textarea rows="4" aria-label="پاسخ نوشتاری"></textarea>':item.type==='speaking'?'<small>ضبط پاسخ در آزمون فعال است.</small>':['matching','order'].includes(item.type)?`<select aria-label="پاسخ"><option>انتخاب پاسخ</option>${(item.options||[]).map(o=>`<option>${esc(practiceOptionText(o))}</option>`).join('')}</select>`:opts||(!text.includes('[[blank]]')?blank:'')}`;
}
export function renderExamBuilder(paper,view={}){
 const {section,part}=findSlice(paper,view.sectionId,view.partId);
 if(!part)return '';
 const selection=new Set(view.selected||[]),kind=view.kind||'material',items=visible(section,part,kind),preview=!!view.preview;
 const tabs=paper.sections.map(s=>act(skillNames[s.skill]||s.title,'section',`data-id="${esc(s.id)}" aria-pressed="${s.id===section.id}"`)).join('');
 const parts=section.parts.map(p=>act(esc(p.title),'part',`data-id="${esc(p.id)}" aria-pressed="${p.id===part.id}"`)).join('');
 const cards=items.map(item=>{
  const idEsc=esc(item.id),number=section.questions.findIndex(q=>q.id===item.id)+1,b=item.builder||{},checked=selection.has(item.id),makeProp=name=>prop(kind,item.id,name);
  const titleText=kind==='question'?number+' · '+title(item.type):item.title||'کادر متن';
  const content=kind==='material'?`<input type="text" dir="auto" maxlength="300" placeholder="عنوان کادر (اختیاری)" aria-label="عنوان کادر" ${makeProp('title')} value="${esc(item.title)}"><textarea dir="auto" rows="5" maxlength="60000" aria-label="متن کادر" placeholder="متن انگلیسی یا دستور آزمون" ${makeProp('text')}>${esc(item.text)}</textarea>${image(item.image,item.imageAlt)}<output data-builder-word-count aria-live="polite"></output>${act('کادر کردن کلمات انتخابی','split',`data-id="${idEsc}"`)}${section.skill==='listening'?`<label class="field"><span>صوت</span><select ${makeProp('audio')}>${resourcePath(item.audio)?`<option value="${esc(item.audio)}">صوت منبع</option>`:''}<option value="" ${!item.audio?'selected':''}>بدون صوت</option>${Array.from({length:8},(_,i)=>`<option value="audio:${i+1}" ${item.audio==='audio:'+(i+1)?'selected':''}>فایل صوتی بارگذاری‌شدهٔ ${i+1}</option>`).join('')}</select></label>`:''}`
   :`<label class="field"><span>نوع سؤال</span><select data-builder-type="${idEsc}" ${compound(section,part,item.id).length>1?'disabled':''}>${allowed(section).map(t=>`<option value="${t}" ${t===item.type?'selected':''}>${title(t)}</option>`).join('')}</select></label>${item.promptGroup?`<label class="field"><span>متن مشترک گروه</span><textarea dir="ltr" rows="3" ${makeProp('groupText')}>${esc(item.promptGroup.text)}</textarea></label>${image(item.promptGroup.image,item.promptGroup.imageAlt)}`:''}<textarea dir="ltr" rows="3" maxlength="20000" aria-label="متن سؤال" ${makeProp('text')} placeholder="متن سؤال را بنویس">${esc(item.text)}</textarea>${image(item.image,item.imageAlt)}${item.type==='text'?'<small>برای جای خالی وسط جمله، [[blank]] را همان‌جا بگذار.</small>':''}${optionTypes.has(item.type)?`<label class="field"><span>گزینه‌ها، هر خط: A: متن گزینه</span><textarea rows="4" dir="ltr" ${makeProp('options')} ${fixed[item.type]?'readonly':''}>${esc(optionLines(item))}</textarea></label>${(item.options||[]).filter(o=>o.image).map(o=>image(o.image,o.imageAlt)).join('')}`:''}${!['writing','speaking'].includes(item.type)&&section.keyStatus!=='unavailable'?`<label class="field"><span>پاسخ درست · فقط مدیر</span><input type="text" dir="ltr" ${makeProp('key')} value="${esc(keys(item))}" placeholder="پاسخ‌های جایگزین | چند پاسخ با +"></label>`:''}${item.type==='text'? `<label class="field"><span>حداکثر تعداد کلمه (اختیاری)</span><input type="number" min="1" max="100" ${makeProp('maxWords')} value="${esc(item.maxWords)}"></label>`:''}`;
  return `<article data-builder-block data-id="${idEsc}" data-builder-kind="${kind}" data-builder-width="${b.width==='half'?'half':'full'}" class="builder-block ${b.boxed?'is-boxed':''} ${b.lineStart?'starts-builder-row':''} ${checked?'is-selected':''}">${preview?previewItem(item,kind,number):`<header class="builder-block-header"><button type="button" class="builder-grip" draggable="true" data-builder-drag="${idEsc}" aria-label="جابه‌جایی ${esc(titleText)}" title="برای جابه‌جایی بکش">⠿</button><label class="builder-select"><input type="checkbox" data-builder-select value="${idEsc}" ${checked?'checked':''} aria-label="انتخاب کادر"><strong>${esc(titleText)}</strong></label>${b.group?'<small>گروه</small>':''}<div class="builder-block-actions">${act('↑','up',`data-id="${idEsc}" aria-label="بردن به بالا"`)}${act('↓','down',`data-id="${idEsc}" aria-label="بردن به پایین"`)}${act('حذف','remove',`data-id="${idEsc}"`)}</div></header><div class="builder-block-body">${content}</div>`}</article>`;
 }).join('');
 return `<section class="exam-builder" data-exam-builder><nav class="builder-bar" aria-label="مهارت‌ها">${tabs}${Object.keys(skillNames).filter(k=>!paper.sections.some(s=>s.skill===k)).map(k=>act('+ '+skillNames[k],'add-section',`data-type="${k}"`)).join('')}</nav><nav class="builder-bar" aria-label="بخش‌ها">${parts}${act('＋ پارت','add-part')}</nav><details class="builder-settings"><summary>تنظیمات بخش و پارت</summary><div class="form-grid"><label class="field"><span>عنوان مهارت</span><input ${prop('section',section.id,'title')} value="${esc(section.title)}"></label><label class="field"><span>زمان بخش (دقیقه)</span><input type="number" min=".5" max="120" step=".5" ${prop('section',section.id,'seconds')} value="${section.seconds/60}"></label><label class="field"><span>عنوان پارت</span><input ${prop('part',part.id,'title')} value="${esc(part.title)}"></label><label class="field"><span>راهنمای پارت</span><textarea ${prop('part',part.id,'instructions')} rows="2">${esc(part.instructions)}</textarea></label>${['reading','listening'].includes(section.skill)?`<label class="consent"><input type="checkbox" ${prop('section',section.id,'ungraded')} ${section.keyStatus==='unavailable'?'checked':''}><span>ذخیرهٔ پاسخ بدون تصحیح خودکار</span></label>`:''}</div></details><div class="builder-bar builder-view">${act('کادرهای متن','kind','data-kind="material" aria-pressed="'+(kind==='material')+'"')}${act('کادرهای سؤال','kind','data-kind="question" aria-pressed="'+(kind==='question')+'"')}${act(preview?'برگشت به ویرایش':'پیش‌نمایش چیدمان','preview','aria-pressed="'+preview+'"')}</div>${preview?'':`<div class="builder-tools">${kind==='material'?act('＋ کادر متن','add-material'):`<label>نوع سؤال <select id="builder-new-type">${allowed(section).map(t=>`<option value="${t}">${title(t)}</option>`).join('')}</select></label>${act('＋ افزودن سؤال','add-question')}`}${act(view.lasso?'پایان انتخاب با کادر':'انتخاب با کشیدن کادر','lasso','aria-pressed="'+!!view.lasso+'"')}${act('کنار هم','half')}${act('تمام عرض','full')}${act('دورخط','boxed')}${act('حذف دورخط','unbox')}${act('گروه کن','group')}${act('جدا کن','ungroup')}<span data-builder-selection-count aria-live="polite">${selection.size} کادر</span></div><p class="small builder-tip">برای جابه‌جایی، دستگیرهٔ ⠿ را بکش. در حالت انتخاب با کادر، روی فضای خالی بکش یا کادرها را تیک بزن؛ سپس آن‌ها را با هم جابه‌جا کن.</p>`}<div data-builder-canvas class="builder-canvas ${view.lasso&&!preview?'builder-selection-mode':''} ${preview?'builder-preview':''}" dir="ltr">${cards||'<p class="builder-empty" dir="rtl">هنوز کادری در این پارت نیست.</p>'}</div></section>`;
}
