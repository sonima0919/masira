import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpeakingCapture} from '../public/speaking-recorder.mjs';

function fixture({permission,maxBytes,now}={}){
 let stopped=0,recorded=null,duration=0,timeout=null,files=[],errors=[],states=[];
 const stream={getTracks:()=>[{stop(){stopped++;}}]};
 class Recorder{
  static isTypeSupported(type){return type.startsWith('audio/webm');}
  constructor(source,options){assert.equal(source,stream);this.mimeType=options.mimeType;this.state='inactive';recorded=this;}
  start(){this.state='recording';}
  stop(){this.state='inactive';queueMicrotask(()=>{this.ondataavailable?.({data:new Blob(['final spoken words'])});this.onstop?.();});}
 }
 const capture=createSpeakingCapture({mediaDevices:{getUserMedia:()=>permission||Promise.resolve(stream)},Recorder,maxBytes,now,onFile:file=>files.push(file),onError:error=>errors.push(error),onState:state=>states.push(state),schedule(fn,ms){timeout=fn;duration=ms;return 1;},unschedule(){timeout=null;}});
 return {capture,stream,files,errors,states,get stopped(){return stopped;},get recorded(){return recorded;},get duration(){return duration;},expire(){timeout?.();}};
}
test('a two-minute timed recording finalizes the last chunk before its submission promise resolves',async()=>{
 const f=fixture();await f.capture.start(120000);assert.equal(f.duration,120000);assert.equal(f.capture.recording,true);f.expire();const file=await f.capture.stop();assert.equal(await file.text(),'final spoken words');assert.equal(file,f.files[0]);assert.equal(f.capture.recording,false);assert.equal(f.stopped,1);assert.deepEqual(f.states,[true,false]);
});
test('finishing a section while recording waits for the final audio event and supports already finalized audio',async()=>{
 const f=fixture();await f.capture.start(45000);const result=f.capture.stop();assert.equal(f.files.length,0);const file=await result;assert.equal(await file.text(),'final spoken words');assert.equal(await f.capture.stop(),file);
});
test('cancelling while microphone permission is pending discards late streams without recording or callbacks',async()=>{
 let allow;const permission=new Promise(resolve=>{allow=resolve;}),f=fixture({permission}),starting=f.capture.start();f.capture.cancel();allow(f.stream);assert.equal(await starting,false);assert.equal(f.recorded,null);assert.equal(f.files.length,0);assert.equal(f.stopped,1);
});
test('a cancelled or oversized capture never submits partial or stale audio',async()=>{
 const cancelled=fixture();await cancelled.capture.start();const finalizing=cancelled.capture.stop();cancelled.capture.cancel();assert.equal(await finalizing,null);await Promise.resolve();assert.equal(cancelled.files.length,0);
 const large=fixture({maxBytes:2});await large.capture.start();assert.equal(await large.capture.stop(),null);assert.equal(large.files.length,0);assert.equal(large.errors.length,1);assert.equal(large.stopped,1);
});
test('a recorder device error closes the microphone and returns no assessable recording',async()=>{
 const f=fixture();await f.capture.start();f.recorded.onerror();assert.equal(await f.capture.stop(),null);await Promise.resolve();assert.equal(f.files.length,0);assert.equal(f.errors.length,1);assert.equal(f.capture.recording,false);assert.equal(f.stopped,1);
});
test('waiting for microphone permission consumes response time instead of extending the part deadline',async()=>{
 let allow,time=100000;const permission=new Promise(resolve=>allow=resolve),f=fixture({permission,now:()=>time}),starting=f.capture.start(120000,{deadlineAt:220000});time=125000;allow(f.stream);assert.equal(await starting,true);assert.equal(f.duration,95000);await f.capture.stop();
 let lateAllow;const latePermission=new Promise(resolve=>lateAllow=resolve),late=fixture({permission:latePermission,now:()=>time}),lateStart=late.capture.start(120000,{deadlineAt:220000});time=230000;lateAllow(late.stream);assert.equal(await lateStart,false);assert.equal(late.recorded,null);assert.equal(late.stopped,1);assert.equal(late.files.length,0);
});
