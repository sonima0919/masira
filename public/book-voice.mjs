import {createSpeakingCapture} from './speaking-recorder.mjs';

const endpoint='/api/resources/recordings';
const maxTime=300000;
let demoDatabase;

async function demoRecording(mode,key,blob){
 if(!demoDatabase)demoDatabase=new Promise((resolve,reject)=>{
  const request=indexedDB.open('masira-book-voices',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('voices');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
 const db=await demoDatabase;
 return new Promise((resolve,reject)=>{
  const transaction=db.transaction('voices',mode==='read'?'readonly':'readwrite');
  const store=transaction.objectStore('voices');
  const request=mode==='read'?store.get(key):mode==='delete'?store.delete(key):store.put(blob,key);
  transaction.oncomplete=()=>resolve(request.result);
  transaction.onabort=()=>reject(transaction.error);
 });
}

function paintReport(container,report){
 if(container.bookVoiceReport===report)return;
 container.bookVoiceReport=report;
 container.hidden=!report;
 container.replaceChildren();
 if(!report)return;
 const doc=container.ownerDocument;
 for(const [field,label,isEnglish] of [
  ['summary','بازخورد هوش مصنوعی',false],['pronunciation','تلفظ',false],
  ['transcript','متن ویس',true],['improvedAnswer','نسخهٔ پیشنهادی',true]
 ]){
  if(!report[field])continue;
  const line=doc.createElement('p'),heading=doc.createElement('strong'),value=doc.createElement('span');
  heading.textContent=label;
  value.textContent=report[field];
  if(isEnglish){value.dir='ltr';value.lang='en';}
  line.append(heading,value);
  container.append(line);
 }
}

export function createBookVoiceController({api,getOwner,notify}){
 let view=null,active=null,capture=null;
 const clips=new Map(),messages=new Map();
 const isCurrent=job=>job.owner===getOwner();
 const apiPath=key=>endpoint+'?exercise='+encodeURIComponent(key);

 function setClip(key,clip){
  const previous=clips.get(key);
  if(previous?.objectUrl)URL.revokeObjectURL(previous.url);
  if(clip)clips.set(key,clip);
  else clips.delete(key);
 }
 function paint(){
  if(!view)return;
  for(const panel of view.reader.querySelectorAll('[data-book-voice]')){
   const key=panel.dataset.bookVoice,clip=clips.get(key);
   const phase=active?.key===key?active.phase:'';
   const start=panel.querySelector('[data-book-record="start"]');
   const stop=panel.querySelector('[data-book-record="stop"]');
   const remove=panel.querySelector('[data-book-record="delete"]');
   const retry=panel.querySelector('[data-book-record="retry"]');
   const grade=panel.querySelector('[data-book-record="grade"]');
   const audio=panel.querySelector('audio');
   start.disabled=!!active;
   start.hidden=phase==='recording';
   start.textContent=clip?'ضبط دوباره':'ضبط ویس';
   stop.hidden=phase!=='recording';
   retry.hidden=!clip?.unsaved||!!active;
   remove.hidden=!clip;
   remove.disabled=!!active;
   grade.hidden=view.demo||!clip||!!clip.unsaved;
   grade.disabled=!!active||!!clip?.grading||!!clip?.report;
   grade.textContent=clip?.grading?'در حال تصحیح…':clip?.report?'ویس تصحیح شد':'تصحیح ویس';
   paintReport(panel.querySelector('[data-book-voice-report]'),clip?.report);
   panel.dataset.phase=phase;
   audio.hidden=!clip;
   if(clip&&audio.getAttribute('src')!==clip.url)audio.setAttribute('src',clip.url);
   if(!clip&&audio.hasAttribute('src')){audio.removeAttribute('src');audio.load();}
   const message=({permission:'در انتظار اجازهٔ میکروفون…',recording:'در حال ضبط صدا',saving:'در حال ذخیرهٔ ویس…'})[phase]||messages.get(key)||(clip?(view.demo?'در همین مرورگر ذخیره شد.':'در حساب ذخیره شد.'):'');
   panel.querySelector('[data-book-voice-status]').textContent=message;
  }
 }
 async function mount(reader,{book,page,demo,owner}){
  const keys=[...reader.querySelectorAll('[data-book-voice]')].map(panel=>panel.dataset.bookVoice);
  view={reader,page,demo,owner,keys};
  paint();
  if(!keys.length)return;
  const requested=view;
  try{
   if(demo){
    const found=await Promise.all(keys.map(async key=>[key,await demoRecording('read',key)]));
    if(view!==requested||!isCurrent(requested))return;
    for(const [key,blob] of found)if(blob&&!clips.has(key))setClip(key,{url:URL.createObjectURL(blob),objectUrl:true});
   }else{
    const data=await api(endpoint+'?book='+encodeURIComponent(book)+'&page='+page);
    if(view!==requested||!isCurrent(requested))return;
    for(const clip of data.recordings||[])if(keys.includes(clip.key)&&!clips.has(clip.key))setClip(clip.key,clip);
   }
  }catch{
   if(view===requested&&isCurrent(requested)&&!demo)notify('دریافت ویس‌های ذخیره‌شده ممکن نشد.',true);
  }
  if(view===requested)paint();
 }

 async function store(job,blob){
  if(!isCurrent(job))return;
  job.phase='saving';paint();
  try{
   const clip=job.demo
    ?(await demoRecording('write',job.key,blob),{url:URL.createObjectURL(blob),objectUrl:true})
    :await api(apiPath(job.key),{method:'PUT',headers:{'Content-Type':'application/octet-stream'},body:blob});
   if(isCurrent(job)){messages.delete(job.key);setClip(job.key,clip);}
   else if(clip.objectUrl)URL.revokeObjectURL(clip.url);
  }catch(error){
   if(isCurrent(job)){
    setClip(job.key,{url:URL.createObjectURL(blob),objectUrl:true,unsaved:blob});
    messages.set(job.key,'ویس آمادهٔ بازپخش است. برای ذخیره دوباره تلاش کن.');
    notify(error.message||'ذخیرهٔ ویس انجام نشد.',true);
   }
  }finally{
   if(active===job){active=null;capture=null;paint();}
  }
 }

 async function start(key){
  if(active||!view?.keys.includes(key))return;
  if(!navigator.mediaDevices?.getUserMedia||!globalThis.MediaRecorder){
   messages.set(key,'ضبط صدا در این مرورگر در دسترس نیست.');
   paint();
   return;
  }
  const job={key,owner:view.owner,demo:view.demo,phase:'permission'};
  for(const audio of view.reader.querySelectorAll('audio'))audio.pause();
  active=job;messages.delete(key);paint();
  capture=createSpeakingCapture({
   mediaDevices:navigator.mediaDevices,Recorder:globalThis.MediaRecorder,
   onState:recording=>{
    if(recording&&active===job){job.phase='recording';paint();}
   },
   onFile:blob=>{if(active===job)void store(job,blob);},
   onError:error=>{
    if(active!==job)return;
    active=null;capture=null;messages.set(key,error.message);paint();
   },
  });
  try{
   if(!await capture.start(maxTime)&&active===job){active=null;capture=null;paint();}
  }catch(error){
   if(active!==job)return;
   active=null;capture=null;
   messages.set(key,error.name==='NotAllowedError'?'اجازهٔ میکروفون را در مرورگر فعال کن.':'میکروفون در دسترس نیست. ورودی صوتی را بررسی کن.');
   paint();
  }
 }

 async function gradeClip(key){
  const clip=clips.get(key),owner=view.owner;
  if(view.demo||!clip||clip.unsaved||clip.grading||clip.report)return;
  const version=new URL(clip.url,location.origin).searchParams.get('v');
  clip.grading=true;
  messages.delete(key);
  paint();
  const stillCurrent=()=>getOwner()===owner&&clips.get(key)===clip;
  try{
   const {report}=await api(apiPath(key),{method:'POST',body:JSON.stringify({version})});
   if(stillCurrent())clip.report=report;
  }catch(error){
   if(stillCurrent())messages.set(key,error.message||'تصحیح ویس انجام نشد.');
  }finally{
   clip.grading=false;
   if(stillCurrent())paint();
  }
 }

 function leave(){
  view=null;
  if(active?.phase==='permission'){
   capture?.cancel();
   active=null;capture=null;
  }else if(active?.phase==='recording')void capture?.stop();
 }
 function reset(){
  leave();
  active=null;capture=null;
  for(const key of clips.keys())setClip(key,null);
  messages.clear();
 }
 async function handle(button){
  const key=button.closest('[data-book-voice]')?.dataset.bookVoice;
  if(!key||!view?.keys.includes(key))return;
  const action=button.dataset.bookRecord;
  if(action==='start'){await start(key);return;}
  if(action==='stop'){if(active?.key===key)await capture?.stop();return;}
  if(active)return;
  if(action==='grade'){await gradeClip(key);return;}
  const job={key,owner:view.owner,demo:view.demo,phase:'saving'};
  if(action==='retry'&&clips.get(key)?.unsaved){
   active=job;
   await store(job,clips.get(key).unsaved);
  }else if(action==='delete'&&window.confirm('این ویس حذف شود؟')){
   active=job;
   paint();
   try{
    if(job.demo)await demoRecording('delete',key);
    else await api(apiPath(key),{method:'DELETE'});
    if(isCurrent(job)){setClip(key,null);messages.delete(key);}
   }catch(error){notify(error.message||'حذف ویس انجام نشد.',true);}
   finally{if(active===job){active=null;paint();}}
  }
 }

 return {mount,handle,leave,reset};
}
