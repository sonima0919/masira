import {AppError, assertIdentity} from './workspace.mjs';
import {Buffer} from 'node:buffer';
import {readMediaUpload} from './media-upload.mjs';
import {byteRange} from './http-range.mjs';
import {FOUNDATION_RECORDING_KEYS} from '../content/foundation-recording-keys.mjs';
import {MINDSET_1_RECORDING_KEYS} from '../content/mindset-1-recording-keys.mjs';
import {learnerBookIndexes} from './study-book-indexes.mjs';

const exercises=new Set([...FOUNDATION_RECORDING_KEYS,...MINDSET_1_RECORDING_KEYS]);
for(const [slug,book] of learnerBookIndexes){
 for(const [number,page] of book.pages){
  for(const exercise of page.exercises.filter(exercise=>exercise.speaking)){
   exercises.add(slug+':'+number+':'+exercise.id);
  }
 }
}
const maxBytes=8*1024*1024;
const keysByBookPage=new Map();
for(const exercise of exercises){
 const [book,page]=exercise.split(':');
 const key=book+':'+page;
 if(!keysByBookPage.has(key))keysByBookPage.set(key,new Set());
 keysByBookPage.get(key).add(exercise);
}
const endpoint='/api/resources/recordings';

function recordingKey(key){
 if(!exercises.has(key))throw new AppError(404,'تمرین گفتاری پیدا نشد.');
 return key;
}
function publicRecording(row){
 return {key:row.exercise_key,url:endpoint+'?exercise='+encodeURIComponent(row.exercise_key)+'&v='+encodeURIComponent(row.object_key.split('/').at(-1)),updatedAt:row.updated_at};
}

export async function listBookRecordings(db,user,page,book='mindset-foundation'){
 const owner=assertIdentity(user);
 const keys=keysByBookPage.get(book+':'+page);
 if(!keys)return [];
 const rows=await db.prepare('SELECT exercise_key,object_key,updated_at FROM book_recordings WHERE user_id=? AND book_page=? AND exercise_key LIKE ?').bind(owner,page,book+':%').all();
 return rows.results.filter(row=>keys.has(row.exercise_key)).map(publicRecording);
}

export async function saveBookRecording(db,bucket,user,key,request){
 const owner=assertIdentity(user),exercise=recordingKey(key);
 if(!bucket)throw new AppError(503,'ذخیرهٔ ویس در دسترس نیست.');
 const audio=await readMediaUpload(request,'audio',maxBytes);
 const page=Number(exercise.split(':')[1]),now=new Date().toISOString();
 const objectKey=`book-voices/${encodeURIComponent(owner)}/${crypto.randomUUID()}`;
 const previous=await db.prepare('SELECT object_key FROM book_recordings WHERE user_id=? AND exercise_key=?').bind(owner,exercise).first();
 await bucket.put(objectKey,audio.bytes,{httpMetadata:{contentType:audio.mime}});
 let saved;
 try{
  saved=previous
   ?await db.prepare('UPDATE book_recordings SET object_key=?,mime_type=?,size=?,updated_at=? WHERE user_id=? AND exercise_key=? AND object_key=? RETURNING *').bind(objectKey,audio.mime,audio.bytes.length,now,owner,exercise,previous.object_key).first()
   :await db.prepare('INSERT INTO book_recordings (user_id,exercise_key,book_page,object_key,mime_type,size,updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING *').bind(owner,exercise,page,objectKey,audio.mime,audio.bytes.length,now).first();
  if(!saved)throw new AppError(409,'این ویس هم‌زمان تغییر کرده است. صفحه را دوباره باز کن.');
 }catch(error){
  await bucket.delete(objectKey).catch(()=>{});
  throw error;
 }
 if(previous)await bucket.delete(previous.object_key).catch(()=>{});
 return publicRecording(saved);
}

async function bookRecordingRow(db,user,key){
 const owner=assertIdentity(user),exercise=recordingKey(key);
 const row=await db.prepare('SELECT object_key,mime_type,size FROM book_recordings WHERE user_id=? AND exercise_key=?').bind(owner,exercise).first();
 if(!row)throw new AppError(404,'ویسی برای این تمرین ذخیره نشده است.');
 return row;
}

export async function bookVoiceForAssessment(db,bucket,user,key,version){
 const row=await bookRecordingRow(db,user,key);
 if(typeof version!=='string'||version!==row.object_key.split('/').at(-1)){
  throw new AppError(409,'ویس این تمرین تغییر کرده است. صفحه را دوباره باز کن.','recording_version_conflict');
 }
 const object=await bucket?.get(row.object_key);
 if(!object)throw new AppError(404,'فایل ویس در دسترس نیست.');
 const bytes=Buffer.from(await object.arrayBuffer());
 if(!bytes.length||bytes.length>maxBytes)throw new AppError(413,'حجم ویس برای تصحیح معتبر نیست.');
 return {mimeType:row.mime_type,data:bytes.toString('base64')};
}

export async function readBookRecording(db,bucket,user,key,value){
 const row=await bookRecordingRow(db,user,key);
 const range=byteRange(value,row.size);
 const headers={'Content-Type':row.mime_type,'Content-Length':String(range?range.length:row.size),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes'};
 if(range===false)return new Response(null,{status:416,headers:{...headers,'Content-Length':'0','Content-Range':'bytes */'+row.size}});
 const object=await bucket?.get(row.object_key,range?{range:{offset:range.start,length:range.length}}:undefined);
 if(!object)throw new AppError(404,'فایل ویس در دسترس نیست.');
 if(range)headers['Content-Range']=`bytes ${range.start}-${range.end}/${row.size}`;
 return new Response(object.body,{status:range?206:200,headers});
}

export async function deleteBookRecording(db,bucket,user,key){
 const owner=assertIdentity(user),exercise=recordingKey(key);
 const row=await db.prepare('DELETE FROM book_recordings WHERE user_id=? AND exercise_key=? RETURNING object_key').bind(owner,exercise).first();
 if(row&&bucket)await bucket.delete(row.object_key);
}

export async function deleteBookRecordings(db,bucket,user){
 const owner=assertIdentity(user);
 const rows=await db.prepare('SELECT object_key FROM book_recordings WHERE user_id=?').bind(owner).all();
 if(bucket&&rows.results.length)await bucket.delete(rows.results.map(row=>row.object_key));
 await db.prepare('DELETE FROM book_recordings WHERE user_id=?').bind(owner).run();
}
