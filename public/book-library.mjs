const PERSIAN_LABELS={
 book:'صفحهٔ کتاب', exercises:'تمرین و درسنامه', response:'پاسخ', teacher:'راهنمای مدرس'
};

export function bookRoute(slug,page){
 return 'resources?book='+encodeURIComponent(slug)+(page?'&page='+page:'');
}

export function bookPage(index,value){
 const requested=Number(value);
 const page=Number.isInteger(requested)&&requested>0?requested:index.firstExercise||1;
 return index.pages[Math.min(page,index.pages.length)-1];
}

export function normalizeBookAnswers(value){
 const entries=[];
 let characters=0;
 if(!value||typeof value!=='object'||Array.isArray(value))return {};
 for(const [key,text] of Object.entries(value)){
  if(!/^[a-z0-9-]{1,50}:\d{1,4}:e\d{1,3}:i\d{1,3}$/.test(key)||typeof text!=='string'||!text.trim())continue;
  const answer=text.slice(0,10000);
  characters+=answer.length;
  if(characters>500000||entries.length>=12000)break;
  entries.push([key,answer]);
 }
 return Object.fromEntries(entries);
}

function pageLink(book,page,label,esc,I,icon){
 if(!page)return `<span class="book-page-step is-disabled" aria-disabled="true">${I(icon)}${label}</span>`;
 return `<a class="book-page-step" href="#${esc(bookRoute(book.book,page))}" data-nav>${I(icon)}${label}</a>`;
}

function audioPanel(index,page,esc,I,book,interactive){
 if(!index.tracks.length||page.showAudio===false)return '';
 const tracks=new Map(index.tracks.map(track=>[track.id,track]));
 const pageTracks=page.tracks.map(id=>tracks.get(id)).filter(Boolean);
 const active=pageTracks[0];
 if(index.audioByPage&&!active)return '';
 const trackOption=track=>`<option value="${esc(track.file)}">${esc(track.label)}</option>`;
 const remaining=index.audioByPage?[]:index.tracks.filter(track=>!page.tracks.includes(track.id));
 return `<section id="book-audio-panel" class="book-audio${active?'':' book-audio-manual'}" dir="rtl">
  <div class="book-audio-head">${I('headphones')}<strong>${active?'صوت این صفحه':'صوت‌های کتاب'}</strong></div>
  <label class="sr-only" for="book-audio-select">انتخاب فایل صوتی کتاب</label>
  <select id="book-audio-select" data-book-track>${active?'':'<option value="">شمارهٔ ترک را انتخاب کن</option>'}
  ${pageTracks.length?`<optgroup label="صوت این صفحه">${pageTracks.map(trackOption).join('')}</optgroup>`:''}
  ${remaining.length?`<optgroup label="فهرست صوت‌های کتاب">${remaining.map(trackOption).join('')}</optgroup>`:''}</select>
  <audio data-book-audio-player controls preload="metadata" ${active?`src="${esc(active.file)}"`:'hidden'}></audio>
  <p class="small book-audio-error" data-book-audio-error role="status" hidden>پخش فایل ممکن نشد. دوباره صوت را انتخاب کن.</p>
  ${active&&index.audioByPage&&interactive?`<button class="btn sm book-transcript-button" type="button" data-book-transcript="${page.sourcePage??page.number}" data-track-ids="${esc(pageTracks.map(track=>track.id).join(','))}" data-book-slug="${esc(book)}" aria-controls="book-transcript-content" aria-expanded="false">نمایش متن شنیداری</button>
  <div id="book-transcript-content" class="book-transcript-content" data-book-transcript-content hidden>
   <p data-book-transcript-status role="status"></p><div data-book-transcript-lines lang="en" dir="ltr"></div>
  </div>`:''}
 </section>`;
}

function exerciseItem(book,page,exercise,item,index,answers,esc,questionsInBook){
 const id=`${book.book}:${page.sourcePage??page.number}:${exercise.id}:${item.slot||'i'+(index+1)}`;
 const value=Object.hasOwn(answers,id)?answers[id]:answers[item.previousKey]||'';
 const printedLabel=item.label||'';
 const promptLabel=/[?؟]/.test(printedLabel)||printedLabel.length>40;
 const slotLabel=questionsInBook&&(promptLabel||!printedLabel)?String(index+1):printedLabel;
 const itemText=questionsInBook?'':item.text;
 const label=slotLabel&&slotLabel!=='پاسخ'?`پاسخ ${slotLabel}`:'پاسخ تمرین';
 const attrs=`id="${id}" data-book-answer="${id}"${item.previousKey?` data-book-previous="${esc(item.previousKey)}"`:''}${item.check?'':` aria-label="${esc(label)}"`} dir="auto"`;
 let control;
 if(item.check){
  control=`<input type="checkbox" ${attrs} value="1" ${value==='1'?'checked':''}>`;
 }else if(item.options?.length){
  const savedChoice=String(value).trim().toLowerCase();
  const selected=item.options.includes(value)?value:item.options.find((option,i)=>
   option.toLowerCase()===savedChoice||item.optionLabels?.[i]?.toLowerCase()===savedChoice);
  control=`<select ${attrs} dir="ltr"><option value="">انتخاب پاسخ</option>${item.options.map((option,i)=>`<option value="${esc(option)}" ${option===selected?'selected':''}>${esc(item.optionLabels?.[i]??option)}</option>`).join('')}</select>`;
 }else if(item.long)control=`<textarea ${attrs} rows="${item.size==='sentence'?2:4}" maxlength="${item.size==='sentence'?1000:10000}" placeholder="پاسخت را بنویس…">${esc(value)}</textarea>`;
 else control=`<input type="text" ${attrs} maxlength="500" autocomplete="off" placeholder="پاسخ" value="${esc(value)}">`;
 return `<div class="book-answer-row${item.size?' answer-'+esc(item.size):''}"><label for="${id}">
  ${slotLabel?`<span class="book-item-number" dir="auto">${esc(slotLabel)}</span>`:''}
  ${itemText?`<span class="book-item-text" dir="ltr" lang="en">${esc(itemText)}</span>`:!slotLabel?'<span>پاسخ تمرین</span>':''}
 </label>${control}${questionsInBook?`<button class="btn sm book-check-answer" type="button" data-book-check aria-controls="${id}-feedback" aria-label="تصحیح ${esc(label)}">تصحیح</button>
 <div id="${id}-feedback" class="book-answer-feedback" data-book-feedback role="status"></div>`:''}</div>`;
}

const bookPracticeApi='/api/resources/book-practice';
const controlValue=control=>control.type==='checkbox'?(control.checked?'1':'0'):control.value;

export async function checkBookAnswer(button,{api,demo}){
 const row=button.closest('.book-answer-row');
 const control=row.querySelector('[data-book-answer]');
 const feedback=row.querySelector('[data-book-feedback]');
 const answer=controlValue(control);
 if(!answer.trim()){
  feedback.textContent='اول پاسخت را وارد کن.';
  control.focus();
  return;
 }
 if(demo){
  feedback.textContent='برای تصحیح پاسخ وارد حساب مسیرا شو.';
  return;
 }
 button.disabled=true;
 feedback.textContent='در حال تصحیح…';
 try{
  const result=await api(bookPracticeApi,{method:'POST',body:JSON.stringify({id:control.dataset.bookAnswer,answer})});
  if(controlValue(control)!==answer)return;
  const doc=row.ownerDocument;
  const renderLine=(label,value,direction='rtl')=>{
   const line=doc.createElement('p');
   const title=doc.createElement('strong');
   title.textContent=label;
   const text=doc.createElement('span');
   text.dir=direction;
   text.textContent=value;
   line.append(title,text);
   feedback.append(line);
  };
  feedback.replaceChildren();
  feedback.dataset.result=result.type==='key'?(result.correct?'correct':'incorrect'):result.type;
  if(result.type==='key'){
   renderLine(result.correct?'درست است':'با کلید کتاب مطابقت ندارد',result.expected.join(' / '),'auto');
  }else if(result.type==='open'){
   renderLine('بازخورد هوش مصنوعی',result.feedback);
   renderLine('نسخهٔ اصلاح‌شده',result.revision,'ltr');
   renderLine(result.referencePage?'نمونهٔ کتاب':'نمونهٔ آموزشی',result.sample,'ltr');
  }else{
   feedback.textContent=result.message;
   if(result.readerPage){
    const link=doc.createElement('a');
    link.href='#'+bookRoute(control.dataset.bookAnswer.split(':')[0],result.readerPage);
    link.dataset.nav='';
    link.textContent='مشاهدهٔ پاسخ‌نامه';
    feedback.append(' ',link);
   }
  }
 }catch(error){
  if(controlValue(control)===answer){
   delete feedback.dataset.result;
   feedback.textContent=error.message;
  }
 }finally{
  button.disabled=false;
 }
}

export function resetBookFeedback(control){
 const feedback=control.closest('.book-answer-row')?.querySelector('[data-book-feedback]');
 if(feedback){
  feedback.replaceChildren();
  delete feedback.dataset.result;
 }
}

export function closeBookTranscript(panel){
 const button=panel.querySelector('[data-book-transcript]');
 if(!button)return;
 panel.querySelector('[data-book-transcript-content]').hidden=true;
 button.setAttribute('aria-expanded','false');
 button.textContent='نمایش متن شنیداری';
}

export async function toggleBookTranscript(button,{api,demo}){
 const panel=button.closest('.book-audio');
 const content=panel.querySelector('[data-book-transcript-content]');
 if(!content.hidden){
  closeBookTranscript(panel);
  return;
 }
 const select=panel.querySelector('[data-book-track]');
 const trackIds=button.dataset.trackIds.split(',');
 const track=trackIds[select.selectedIndex];
 if(!track)return;
 content.hidden=false;
 button.setAttribute('aria-expanded','true');
 button.textContent='بستن متن شنیداری';
 const status=content.querySelector('[data-book-transcript-status]');
 const lines=content.querySelector('[data-book-transcript-lines]');
 lines.replaceChildren();
 if(demo){
  status.textContent='برای دیدن متن هایلایت‌شده وارد حساب مسیرا شو.';
  return;
 }
 // Opening a different track or reopening the panel supersedes an earlier request.
 const request=Symbol();
 content.transcriptRequest=request;
 const isCurrent=()=>content.transcriptRequest===request&&!content.hidden&&trackIds[select.selectedIndex]===track;
 status.textContent='در حال دریافت متن…';
 try{
  const query=new URLSearchParams({book:button.dataset.bookSlug,page:button.dataset.bookTranscript,track});
  const result=await api(bookPracticeApi+'?'+query);
  if(!isCurrent())return;
  const hasHighlights=result.paragraphs.some(parts=>parts.some(part=>part.highlight));
  status.textContent=hasHighlights?`متن ترک ${track}`:`متن ترک ${track} · هایلایت پاسخ‌ها در انتظار بازبینی`;
  const doc=panel.ownerDocument;
  for(const parts of result.paragraphs){
   const line=doc.createElement('p');
   for(const part of parts){
    if(part.highlight){
     const mark=doc.createElement('mark');
     mark.textContent=part.text;
     line.append(mark);
    }else line.append(part.text);
   }
   lines.append(line);
  }
 }catch(error){
  if(isCurrent())status.textContent=error.message;
 }
}

function voicePanel(book,page,exercise,esc,I,questionsInBook){
 const key=book.book+':'+(page.sourcePage??page.number)+':'+exercise.id;
 return `<section class="book-voice" data-book-voice="${esc(key)}" aria-label="پاسخ گفتاری">
  <div class="book-voice-head">${I('mic')}<strong>${exercise.speaking==='pair'?'تمرین گفت‌وگو':'تمرین گفتار'}</strong></div>
  <p>${exercise.speaking==='pair'?'با پارتنر نوبتی حرف بزنید. برای تمرین انفرادی، هر دو نقش را اجرا کن.':'پاسخت را با صدای بلند بگو و برای مرور ضبط کن.'}</p>
  ${!questionsInBook&&exercise.cues?.length?`<ul class="book-speaking-cues" lang="en" dir="ltr">${exercise.cues.map(cue=>`<li>${esc(cue)}</li>`).join('')}</ul>`:''}
  <div class="book-voice-actions">
   <button type="button" class="btn sm primary" data-book-record="start">ضبط ویس</button>
   <button type="button" class="btn sm danger" data-book-record="stop" hidden>توقف و ذخیره</button>
   <button type="button" class="btn sm" data-book-record="retry" hidden>تلاش برای ذخیره</button>
   <button type="button" class="btn sm ghost" data-book-record="delete" hidden>حذف ویس</button>
   <button type="button" class="btn sm" data-book-record="grade" title="ارسال ویس به سرویس هوش مصنوعی برای تصحیح" hidden>تصحیح ویس</button>
   <span role="status" aria-live="polite" data-book-voice-status></span>
  </div>
  <audio controls preload="none" hidden aria-label="بازپخش ویس تمرین"></audio>
  <div class="book-answer-feedback" data-book-voice-report aria-live="polite" hidden></div>
 </section>`;
}

function exerciseCard(book,page,exercise,answers,esc,I,questionsInBook){
 return `<article class="book-exercise" aria-labelledby="book-ex-${exercise.id}">
  <h3 id="book-ex-${exercise.id}">${esc(exercise.label)}</h3>
  ${!questionsInBook&&exercise.prompt?`<p class="book-exercise-prompt" dir="ltr" lang="en">${esc(exercise.prompt)}</p>`:''}
  ${exercise.items.length?`<div class="book-answer-list">${exercise.items.map((item,index)=>exerciseItem(book,page,exercise,item,index,answers,esc,questionsInBook)).join('')}</div>`:''}
  ${exercise.speaking?voicePanel(book,page,exercise,esc,I,questionsInBook):''}
  ${exercise.lesson?`<details class="book-lesson"${questionsInBook?'':' open'}>
   <summary>${I('book')}<strong>درسنامه و راهنمای پاسخ</strong></summary>
   <p>${esc(exercise.lesson.text)}</p>
   ${exercise.lesson.example?'<p class="book-example-title">نمونه برای تمرین</p>':''}
   ${exercise.lesson.example?`<p class="book-lesson-example" lang="en" dir="ltr">${esc(exercise.lesson.example)}</p>`:''}
  </details>`:''}
 </article>`;
}

export function renderBookReader({book,index,page,answers,status='',failed=false,demo=false}, {esc,num,I}){
 const exercises=page?.exercises||[];
 const columns=exercises.length>0;
 const questionsInBook=index?.questionsInBook===true&&!book.teacher;
 const audio=page&&(columns||index.audioByPage)?audioPanel(index,page,esc,I,book.book,questionsInBook):'';
 const nav=page?`<form id="book-page-form" data-book="${esc(book.book)}">
  ${pageLink(book,page.number>1?page.number-1:null,'قبلی',esc,I,'chevron')}
  <label class="sr-only" for="book-page-number">رفتن به شمارهٔ صفحه</label>
  <input id="book-page-number" name="page" type="text" inputmode="numeric" maxlength="4"
    aria-describedby="book-page-count" value="${num(page.number)}">
  <span id="book-page-count">از ${num(index.pages.length)}</span>
  <button type="submit" class="book-go" aria-label="رفتن به صفحه">${I('arrow')}</button>
  ${pageLink(book,page.number<index.pages.length?page.number+1:null,'بعدی',esc,I,'chevron')}
 </form>`:'';
 const exercisePages=index?.pages.filter(item=>item.exercises.length)||[];
 const chapterOptions=index?.chapters||[];
 return `<main id="main" class="book-reader${columns?' has-exercises':''}" data-pane="book">
  <header class="book-reader-header">
   <a class="book-reader-back" href="#resources" data-nav>${I('arrow')}<span>کتابخانه منابع</span></a>
   <div class="book-reader-title"><h1 dir="ltr" lang="en" title="${esc(book.title)}">${esc(book.title)}</h1><p>${esc(book.publisher)}${book.teacher?' · '+PERSIAN_LABELS.teacher:''}</p></div>${nav}
  </header>
  ${!page?`<div class="book-reader-message" role="status">${esc(status||'در حال بازکردن کتاب…')}${failed?' <button class="btn sm" type="button" data-book-retry>تلاش دوباره</button>':''}</div>`:`
   <div class="book-reader-actions">
    ${chapterOptions.length?`<label>فصل <select data-book-jump="${esc(book.book)}"><option value="">فهرست فصل‌ها</option>${chapterOptions.map(ch=>`<option value="${ch.page}">${esc(ch.title)}</option>`).join('')}</select></label>`:''}
    ${exercisePages.length?`<label>تمرین‌ها <select data-book-jump="${esc(book.book)}"><option value="">رفتن به صفحهٔ تمرین</option>${exercisePages.map(item=>`<option value="${item.number}" ${item===page?'selected':''}>صفحهٔ ${num(item.number)} · ${num(item.exercises.length)} تمرین</option>`).join('')}</select></label>`:''}
    ${audio&&index.audioByPage?`<button class="book-audio-button" type="button" aria-controls="book-audio-panel" data-book-show-audio>${I('headphones')}صوت این صفحه</button>`:''}
    <div class="book-zoom"><button type="button" data-book-zoom="-1" aria-label="کوچک کردن صفحه">−</button><span data-book-zoom-label>۱۰۰٪</span><button type="button" data-book-zoom="1" aria-label="بزرگ کردن صفحه">+</button></div>
   </div>
   ${columns?`<div class="book-pane-switch" role="group" aria-label="نمای صفحه و تمرین">
    <button type="button" data-book-pane="book" aria-pressed="true">${PERSIAN_LABELS.book}</button>
    <button type="button" data-book-pane="exercises" aria-pressed="false">${PERSIAN_LABELS.exercises}</button>
   </div>`:''}
   <div class="book-reader-grid">
    <section class="book-page-pane" aria-label="${PERSIAN_LABELS.book}" tabindex="0">
     ${columns?'':audio}
     <figure class="book-page-frame" dir="ltr"><img src="${esc(page.image)}" width="${page.width}" height="${page.height}" alt="${esc(book.title)} — صفحهٔ ${num(page.number)}"></figure>
    </section>
    ${columns?`<section class="book-response-pane" aria-labelledby="book-response-title"${questionsInBook?' data-questions-in-book':''}>
     <header><h2 id="book-response-title">${PERSIAN_LABELS.exercises}</h2><span class="book-sync" data-sync-status>${demo?'ذخیره در همین پیش‌نمایش':'ذخیرهٔ خودکار پاسخ‌ها'}</span></header>
     ${audio}
     <div class="book-exercise-list">${exercises.map(exercise=>exerciseCard(book,page,exercise,answers,esc,I,questionsInBook)).join('')}</div>
    </section>`:''}
   </div>`}`
  + '</main>';
}
