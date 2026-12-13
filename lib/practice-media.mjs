import {Buffer} from 'node:buffer';
import {AppError} from './workspace.mjs';
import {practiceAssetFor} from './practice-library.mjs';
import {readAudio} from './language.mjs';

export async function readPracticeVoices(form,section){
 if(!form)throw new AppError(400,'فایل صدای خودت را اضافه کن.');
 const entries=[...form.entries()].filter(([k])=>k==='audio'||k.startsWith('audio:'));
 if(!entries.length||entries.length>section.questions.length||entries.some(([k])=>k==='audio')&&entries.length!==1)throw new AppError(400,'فایل‌های پاسخ صوتی معتبر نیستند.');
 let total=0;const seen=new Set(),voices=[];for(const [name,file] of entries){const questionId=name==='audio'?'':name.slice(6);if(questionId&&!section.questions.some(q=>q.id===questionId&&q.type==='speaking')||seen.has(name))throw new AppError(400,'صدا باید متعلق به سؤال همین بخش باشد.');seen.add(name);const audio=await readAudio(file);total+=audio.bytes.length;if(total>8*1048576)throw new AppError(413,'مجموع حجم صداها باید حداکثر ۸ مگابایت باشد.');voices.push({questionId,mimeType:audio.mimeType,data:Buffer.from(audio.bytes).toString('base64')});}return voices;
}

export async function practiceAssessmentMedia({section,db,bucket,userId,readStatic}){
 const documents=[],seen=new Set();let total=0;
 for(const material of section.materials||[]){
  const path=material.assessmentImage?'inline:'+material.id:material.assessmentSource||material.pdf||material.image;if(!path||seen.has(path))continue;seen.add(path);let bytes,mimeType;
  if(material.assessmentImage){
   const source=material.assessmentImage;mimeType=source.mimeType;
   if(!['image/jpeg','image/png'].includes(mimeType)||typeof source.data!=='string'||source.data.length>14*1048576)throw new AppError(413,'تصویر منبع برای تصحیح معتبر نیست.');
   bytes=Buffer.from(source.data,'base64');if(bytes.length>10*1048576||total+bytes.length>12*1048576)throw new AppError(413,'حجم تصویر منبع برای تصحیح بیش از حد مجاز است.');
   const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255,png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));if(mimeType==='image/jpeg'?!jpeg:!png)throw new AppError(415,'تصویر منبع سؤال معتبر نیست.');
  }else if(/^\/exam-assets\/[\w./-]+$/.test(path)&&!path.includes('..')){
   const response=await readStatic(path);if(!response.ok)throw new AppError(502,'تصویر یا فایل اصلی سؤال برای تصحیح بارگذاری نشد.','practice_media_unavailable');
   mimeType=path.endsWith('.pdf')?'application/pdf':path.endsWith('.png')?'image/png':/\.jpe?g$/.test(path)?'image/jpeg':'';
   if(!mimeType||Number(response.headers.get('content-length'))>10*1048576)throw new AppError(413,'فایل سؤال برای تصحیح معتبر یا کم‌حجم نیست.');
   const reader=response.body?.getReader(),chunks=[];let length=0;if(!reader)throw new AppError(502,'فایل سؤال خالی است.');
   while(true){const r=await reader.read();if(r.done)break;length+=r.value.length;if(length>10*1048576||total+length>12*1048576){await reader.cancel();throw new AppError(413,'حجم فایل‌های سؤال برای تصحیح بیش از حد مجاز است.');}chunks.push(r.value);}
   bytes=Buffer.concat(chunks);
  }else{
   const row=await practiceAssetFor(db,path.split('/').at(-1),{userId});if(row.size>10*1048576||total+row.size>12*1048576)throw new AppError(413,'برای تصحیح، مجموع فایل‌های سؤال باید حداکثر ۱۲ مگابایت باشد.');
   const file=await bucket?.get(row.object_key);if(!file)throw new AppError(404,'فایل سؤال‌ها پیدا نشد.');bytes=Buffer.from(await file.arrayBuffer());mimeType='application/pdf';
  }
  total+=bytes.length;documents.push({mimeType,data:bytes.toString('base64')});
 }
 return documents;
}
