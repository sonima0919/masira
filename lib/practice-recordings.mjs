import {AppError,assertIdentity} from './workspace.mjs';
import {readAudio} from './language.mjs';
import {readPracticeVoices} from './practice-media.mjs';
import {Buffer} from 'node:buffer';
export async function listPracticeRecordings(db,user,attemptId){
 const rows=await db.prepare('SELECT section_id,question_id,mime_type,size,updated_at FROM practice_recordings WHERE attempt_id=? AND user_id=?').bind(attemptId,assertIdentity(user)).all();
 return rows.results.map(r=>({sectionId:r.section_id,questionId:r.question_id,mimeType:r.mime_type,size:r.size,updatedAt:r.updated_at,url:`/api/practice/recordings/${attemptId}?section=${encodeURIComponent(r.section_id)}&question=${encodeURIComponent(r.question_id)}`}));
}
export async function savePracticeRecording({db,bucket,user,attempt,section,questionId,file}){
 const owner=assertIdentity(user);if(!bucket)throw new AppError(503,'ذخیره‌سازی صدا آماده نیست.');
 if(section.skill!=='speaking'||!attempt.sections.includes(section.id)||!section.questions.some(q=>q.id===questionId))throw new AppError(400,'صدای این سؤال متعلق به بخش انتخابی نیست.');
 if(attempt.reports[section.id])throw new AppError(409,'برای بخش تصحیح‌شده نمی‌توان صدای تازه جایگزین کرد.');
 const audio=await readAudio(file),key=`recordings/${encodeURIComponent(owner)}/${attempt.id}/${crypto.randomUUID()}`;
 const old=await db.prepare('SELECT object_key FROM practice_recordings WHERE attempt_id=? AND user_id=? AND section_id=? AND question_id=?').bind(attempt.id,owner,section.id,questionId).first();
 await bucket.put(key,audio.bytes,{httpMetadata:{contentType:audio.mimeType}});
 try{
  const saved=await db.prepare('INSERT INTO practice_recordings (attempt_id,user_id,section_id,question_id,object_key,mime_type,size,updated_at) SELECT ?,?,?,?,?,?,?,? WHERE COALESCE((SELECT SUM(size) FROM practice_recordings WHERE attempt_id=? AND section_id=? AND question_id<>?),0)+?<=? ON CONFLICT(attempt_id,section_id,question_id) DO UPDATE SET object_key=excluded.object_key,mime_type=excluded.mime_type,size=excluded.size,updated_at=excluded.updated_at RETURNING question_id').bind(attempt.id,owner,section.id,questionId,key,audio.mimeType,audio.bytes.length,new Date().toISOString(),attempt.id,section.id,questionId,audio.bytes.length,8*1048576).first();
  if(!saved)throw new AppError(413,'مجموع صدای این بخش باید حداکثر ۸ مگابایت باشد.');
 }catch(error){await bucket.delete(key).catch(()=>{});throw error;}
 if(old?.object_key)await bucket.delete(old.object_key).catch(()=>{});
 return listPracticeRecordings(db,user,attempt.id);
}
export async function practiceRecordingFile(db,bucket,user,attemptId,sectionId,questionId){
 const row=await db.prepare('SELECT object_key,mime_type,size FROM practice_recordings WHERE attempt_id=? AND user_id=? AND section_id=? AND question_id=?').bind(attemptId,assertIdentity(user),sectionId,questionId).first();
 if(!row)throw new AppError(404,'صدای ذخیره‌شده پیدا نشد.');const file=await bucket?.get(row.object_key);if(!file)throw new AppError(404,'صدای ذخیره‌شده در دسترس نیست.');return {file,row};
}
export async function persistedPracticeVoices({db,bucket,user,attempt,section,form}){
 const stored=(await listPracticeRecordings(db,user,attempt.id)).filter(r=>r.sectionId===section.id),voices=new Map();
 for(const r of stored){const {file}=await practiceRecordingFile(db,bucket,user,attempt.id,section.id,r.questionId);voices.set(r.questionId,{questionId:r.questionId,mimeType:r.mimeType,data:Buffer.from(await file.arrayBuffer()).toString('base64')});}
 if(form&&[...form.keys()].some(k=>k==='audio'||k.startsWith('audio:'))){const supplied=await readPracticeVoices(form,section);if(supplied.some(v=>!v.questionId))voices.clear();for(const voice of supplied)voices.set(voice.questionId,voice);}
 if(!voices.size)throw new AppError(400,'صدای پاسخ‌های این بخش را ضبط یا اضافه کن.');
 if([...voices.values()].reduce((sum,v)=>sum+Buffer.from(v.data,'base64').length,0)>8*1048576)throw new AppError(413,'مجموع صداها باید حداکثر ۸ مگابایت باشد.');return [...voices.values()];
}

export async function deletePracticeRecordings(db,bucket,user){const rows=await db.prepare('SELECT object_key FROM practice_recordings WHERE user_id=?').bind(assertIdentity(user)).all();if(bucket)for(const row of rows.results)await bucket.delete(row.object_key);await db.prepare('DELETE FROM practice_recordings WHERE user_id=?').bind(user.userId).run();}
