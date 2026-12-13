import {AppError,assertIdentity} from './workspace.mjs';

export const MAX_RESUME_BYTES=5*1024*1024;
export function assertResumeOrigin(request){
  if(request.headers.get('origin')!==new URL(request.url).origin)throw new AppError(403,'این درخواست مجاز نیست.');
}
export async function readResume(request){
  const contentType=request.headers.get('content-type')?.split(';')[0];if(!['application/pdf','text/plain'].includes(contentType))throw new AppError(415,'رزومه باید PDF یا TXT باشد.');
  if(Number(request.headers.get('content-length'))>MAX_RESUME_BYTES)throw new AppError(413,'حجم PDF باید حداکثر ۵ مگابایت باشد.');
  const reader=request.body?.getReader();if(!reader)throw new AppError(400,'فایل خالی است.');
  let size=0;const chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_RESUME_BYTES){await reader.cancel();throw new AppError(413,'حجم PDF باید حداکثر ۵ مگابایت باشد.');}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  if(contentType==='application/pdf'&&(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-'||!new TextDecoder().decode(bytes.slice(-2048)).includes('%%EOF')))throw new AppError(400,'فایل انتخاب‌شده PDF معتبر نیست.');
  if(contentType==='text/plain'){if(size>250000)throw new AppError(413,'فایل TXT باید کمتر از ۲۵۰ کیلوبایت باشد.');let text;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new AppError(400,'فایل TXT باید UTF-8 باشد.');}if(text.trim().length<80||text.includes('\0'))throw new AppError(400,'فایل TXT باید حداقل چند خط رزومه داشته باشد.');}
  let filename='resume.pdf';try{filename=decodeURIComponent(request.headers.get('x-file-name')||'resume.pdf');}catch{}
  filename=filename.replace(/[\x00-\x1f\x7f/\\]/g,'_').slice(0,150);const extension=contentType==='application/pdf'?'.pdf':'.txt';if(!filename.toLowerCase().endsWith(extension))throw new AppError(400,'پسوند فایل با نوع رزومه یکسان نیست.');
  return {bytes,filename,contentType};
}
export async function resumeMetadata(db,user){
  const id=assertIdentity(user);
  const row=await db.prepare('SELECT filename,size,uploaded_at FROM resume_files WHERE user_id = ?').bind(id).first();
  return row?{filename:row.filename,size:row.size,uploadedAt:row.uploaded_at}:null;
}
export async function saveResume(db,bucket,user,{bytes,filename,contentType=/\.txt$/i.test(filename)?'text/plain':'application/pdf'}){
  const id=assertIdentity(user);if(!bucket)throw new AppError(503,'ذخیره فایل فعلاً در دسترس نیست.');
  const workspace=await db.prepare('SELECT user_id FROM user_workspaces WHERE user_id = ?').bind(id).first();
  if(!workspace)throw new AppError(404,'ابتدا حساب مسیرا را بساز.');
  const old=await db.prepare('SELECT object_key FROM resume_files WHERE user_id = ?').bind(id).first();
  const key=`resumes/${encodeURIComponent(id)}/${crypto.randomUUID()}${contentType==='text/plain'?'.txt':'.pdf'}`,uploadedAt=new Date().toISOString();
  await bucket.put(key,bytes,{httpMetadata:{contentType}});
  try{await db.prepare('INSERT INTO resume_files (user_id,object_key,filename,size,uploaded_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET object_key=excluded.object_key,filename=excluded.filename,size=excluded.size,uploaded_at=excluded.uploaded_at').bind(id,key,filename,bytes.length,uploadedAt).run();}
  catch(error){await bucket.delete(key);throw error;}
  if(old?.object_key)await bucket.delete(old.object_key);
  return {filename,size:bytes.length,uploadedAt};
}
export async function downloadResume(db,bucket,user){
  const id=assertIdentity(user);
  const row=await db.prepare('SELECT object_key,filename FROM resume_files WHERE user_id = ?').bind(id).first();
  if(!row||!bucket)throw new AppError(404,'رزومه PDF پیدا نشد.');
  const object=await bucket.get(row.object_key);if(!object)throw new AppError(404,'رزومه PDF پیدا نشد.');
  return new Response(object.body,{headers:{'Content-Type':/\.txt$/i.test(row.filename)?'text/plain; charset=utf-8':'application/pdf','Content-Disposition':`attachment; filename="resume"; filename*=UTF-8''${encodeURIComponent(row.filename).replace(/'/g,'%27')}`,'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Content-Security-Policy':"sandbox; default-src 'none'"}});
}
export async function deleteResume(db,bucket,user){
  const id=assertIdentity(user),row=await db.prepare('SELECT object_key FROM resume_files WHERE user_id = ?').bind(id).first();
  if(row){if(!bucket)throw new AppError(503,'ذخیره فایل فعلاً در دسترس نیست.');await bucket.delete(row.object_key);await db.prepare('DELETE FROM resume_files WHERE user_id = ?').bind(id).run();}
}

export async function readSignupMultipart(request){
 const reader=request.body?.getReader();if(!reader)throw new AppError(400,'درخواست خالی است.');let length=0;const chunks=[];
 while(true){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>6*1024*1024){await reader.cancel();throw new AppError(413,'حجم درخواست بیش از حد مجاز است.');}chunks.push(value);}
 const bytes=new Uint8Array(length);let index=0;for(const chunk of chunks){bytes.set(chunk,index);index+=chunk.length;}
 let data;try{data=await new Response(bytes,{headers:{'Content-Type':request.headers.get('content-type')}}).formData();}catch{throw new AppError(400,'فرم قابل خواندن نیست.');}
 let body;try{body=JSON.parse(String(data.get('data')||''));}catch{throw new AppError(400,'اطلاعات ثبت‌نام قابل خواندن نیست.');}
 if(!body||typeof body!=='object'||Array.isArray(body)||body.action!=='signup')throw new AppError(400,'قالب ثبت‌نام معتبر نیست.','invalid_signup_payload');
 const file=data.get('resume');let resume=null;
 if(file&&typeof file.arrayBuffer==='function'){
  const contentType=/\.txt$/i.test(file.name)?'text/plain':'application/pdf';
  resume=await readResume(new Request(request.url,{method:'PUT',headers:{'content-type':contentType,'x-file-name':encodeURIComponent(file.name)},body:await file.arrayBuffer()}));
  if(contentType==='text/plain')body.profile={...body.profile,cv:new TextDecoder().decode(resume.bytes).slice(0,50000)};
 }
 return {body,resume};
}
