// Finalize MediaRecorder's last audio chunk before a timed section is submitted.
export function createSpeakingCapture({mediaDevices,Recorder,onFile=()=>{},onState=()=>{},onError=()=>{},schedule=setTimeout,unschedule=clearTimeout,maxBytes=8*1024*1024,now=Date.now}){
 let generation=0,recorder=null,stream=null,timer=null,pending=null,resolvePending=null,opening=false;
 const release=()=>{if(timer!==null)unschedule(timer);timer=null;stream?.getTracks().forEach(track=>track.stop());stream=null;};
 const settle=file=>{resolvePending?.(file);resolvePending=null;};
 function cancel(){generation++;opening=false;if(recorder){recorder.onstop=null;recorder.ondataavailable=null;recorder.onerror=null;if(recorder.state==='recording')recorder.stop();}release();recorder=null;settle(null);pending=null;onState(false);}
 async function start(milliseconds=120000,{deadlineAt=Infinity}={}){
  if(opening||recorder?.state==='recording')return false;
  const token=++generation;opening=true;
  let acquired;
  try{
   acquired=await mediaDevices.getUserMedia({audio:true});
   if(token!==generation){acquired.getTracks().forEach(track=>track.stop());return false;}
   stream=acquired;const allowed=Math.min(milliseconds,deadlineAt-now());
   if(allowed<=0){release();opening=false;onState(false);return false;}
   const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(type=>Recorder.isTypeSupported(type));
   recorder=new Recorder(stream,mime?{mimeType:mime,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000});const active=recorder,chunks=[];let size=0,failed=false;
   pending=new Promise(resolve=>{resolvePending=resolve;});
   active.ondataavailable=event=>{if(token!==generation||!event.data.size)return;size+=event.data.size;if(size>maxBytes){failed=true;if(active.state==='recording')active.stop();return;}chunks.push(event.data);};
   active.onerror=()=>{if(token!==generation)return;failed=true;active.onstop=null;active.ondataavailable=null;if(active.state==='recording')active.stop();release();onState(false);settle(null);onError(new Error('ضبط صدا متوقف شد؛ می‌توانی فایل صوتی را انتخاب کنی.'));};
   active.onstop=()=>{
    if(token!==generation)return;release();onState(false);
    if(failed||!size){settle(null);onError(new Error(failed?'حجم صدا بیش از حد مجاز است؛ دوباره ضبط کن.':'صدایی ضبط نشد؛ میکروفون را بررسی کن.'));return;}
    const blob=new Blob(chunks,{type:active.mimeType}),ext=blob.type.includes('mp4')?'m4a':blob.type.includes('ogg')?'ogg':'webm';
    const file=new File([blob],'speaking-response.'+ext,{type:blob.type});onFile(file);settle(file);
   };
   active.start(1000);opening=false;onState(true);timer=schedule(()=>{if(active.state==='recording')active.stop();},Math.max(1,Math.min(300000,allowed)));return true;
  }catch(error){if(token!==generation){acquired?.getTracks().forEach(track=>track.stop());return false;}release();opening=false;settle(null);onState(false);throw error;}
 }
 async function stop(){if(opening){cancel();return null;}if(recorder?.state==='recording')recorder.stop();return pending?await pending:null;}
 return {start,stop,cancel,get recording(){return recorder?.state==='recording';}};
}
