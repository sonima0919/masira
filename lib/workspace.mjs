import {freshState, normalizeProfile, validateImport, EXAMS} from '../public/core.mjs';
import {QUESTIONS} from '../public/data.mjs';
import {SERVICES,includesLanguage,includesMigration,levelInputError} from '../public/onboarding.mjs';
import {examScoreError} from '../public/exams.mjs';
import {migrationInputError} from '../public/countries.mjs';
export class AppError extends Error {
  constructor(status,message,code='request_failed'){super(message);this.status=status;this.code=code;this.retryAfter=0;}
}
export function assertIdentity(user){
  if(!user?.userId)throw new AppError(401,'برای ادامه وارد حساب شو.','authentication_required');
  return user.userId;
}
export function validateProfile(input,{registration=false,resumeProvided=false}={}){
  const p=normalizeProfile(input);
  if(!p.name.trim())throw new AppError(400,'نام را بنویس.');
  if(!Object.hasOwn(SERVICES,p.service))throw new AppError(400,'هدف معتبر انتخاب کن.');
  const levelError=levelInputError(p);if(levelError)throw new AppError(400,levelError,'invalid_level_choice');
  if(includesLanguage(p.service)&&!EXAMS.includes(p.exam))throw new AppError(400,'یکی از سه آزمون پشتیبانی‌شده را انتخاب کن.','invalid_exam');
  if(includesMigration(p.service)&&!p.field.trim())throw new AppError(400,'رشته یا حوزه هدف را بنویس.');
  if(!['study','research','work'].includes(p.goal)||!['bachelor','master','phd','other'].includes(p.degree))throw new AppError(400,'هدف و مقطع معتبر انتخاب کن.');
  if(includesMigration(p.service)&&registration){const error=migrationInputError(p);if(error)throw new AppError(400,error,'invalid_migration_profile');}
  if(includesMigration(p.service)&&registration&&!resumeProvided&&p.cv.trim().length<80)throw new AppError(400,'رزومه PDF یا TXT الزامی است.','resume_required');
  if(includesLanguage(p.service)&&(!p.target.trim()||!p.studyDays.length))throw new AppError(400,'هدف زبان و حداقل یک روز مطالعه را مشخص کن.');
  if(includesLanguage(p.service)){const scoreError=examScoreError(p);if(scoreError)throw new AppError(400,scoreError,'invalid_exam_score');}
  if(!['4','5','10','20','100'].includes(p.gpaScale))throw new AppError(400,'مقیاس معدل معتبر نیست.');
  if(p.gpa!==''&&(!Number.isFinite(Number(p.gpa))||Number(p.gpa)<0||Number(p.gpa)>Number(p.gpaScale)))throw new AppError(400,'معدل با مقیاس انتخاب‌شده سازگار نیست.');
  if(p.currentScore!==''&&(!Number.isFinite(Number(p.currentScore))||Number(p.currentScore)<0))throw new AppError(400,'نمره رسمی زبان معتبر نیست.');
  return p;
}
export function cleanState(value){
  if(JSON.stringify(value).length>3_000_000)throw new AppError(413,'حجم اطلاعات بیش از حد مجاز است.');
  const clean=validateImport(value,QUESTIONS,{restoreActive:true});
  clean.profile=validateProfile(clean.profile);
  return clean;
}
export async function getWorkspace(db,user){
  const id=assertIdentity(user);
  const row=await db.prepare('SELECT state_json, revision, updated_at FROM user_workspaces WHERE user_id = ?').bind(id).first();
  return row?{state:JSON.parse(row.state_json),revision:row.revision,updatedAt:row.updated_at}:null;
}
export async function registerWorkspace(db,user,profile){
  const id=assertIdentity(user),state=freshState(),now=new Date().toISOString();
  state.profile=validateProfile(profile,{registration:true});
  const row=await db.prepare('INSERT INTO user_workspaces (user_id,state_json,revision,created_at,updated_at) VALUES (?,?,1,?,?) ON CONFLICT(user_id) DO NOTHING RETURNING revision').bind(id,JSON.stringify(state),now,now).first();
  if(!row)throw new AppError(409,'این حساب قبلاً ثبت‌نام کرده است؛ دوباره وارد شو.','already_registered');
  return {state,revision:1,updatedAt:now};
}
export async function putWorkspace(db,user,value,revision){
  const id=assertIdentity(user);
  if(!Number.isSafeInteger(revision)||revision<1)throw new AppError(400,'نسخه اطلاعات معتبر نیست.');
  const state=cleanState(value),now=new Date().toISOString();
  const row=await db.prepare('UPDATE user_workspaces SET state_json = ?, revision = revision + 1, updated_at = ? WHERE user_id = ? AND revision = ? RETURNING revision').bind(JSON.stringify(state),now,id,revision).first();
  if(!row)throw new AppError(409,'اطلاعات حساب در جای دیگری تغییر کرده است. ابتدا نسخه تازه را دریافت کن.','revision_conflict');
  return {revision:row.revision,updatedAt:now};
}
export async function deleteWorkspace(db,user){
  const id=assertIdentity(user);
  await db.batch([
    db.prepare('DELETE FROM ai_reports WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM language_attempts WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM dashboard_preparations WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM practice_attempts WHERE user_id = ?').bind(id),
    db.prepare('DELETE FROM user_workspaces WHERE user_id = ?').bind(id),
    ...(['password','guest'].includes(user.provider)?[
      db.prepare('DELETE FROM account_sessions WHERE user_id = ?').bind(id),
      db.prepare('DELETE FROM account_credentials WHERE user_id = ?').bind(id)
    ]:[])
  ]);
}
export function assertSameOrigin(request,types=['application/json']){
  const origin=request.headers.get('origin');
  if(!origin||origin!==new URL(request.url).origin)throw new AppError(403,'این درخواست مجاز نیست.');
  if(!types.some(type=>request.headers.get('content-type')?.startsWith(type)))throw new AppError(415,'قالب درخواست معتبر نیست.');
}
export async function readBody(request,max=3_200_000){
  if(Number(request.headers.get('content-length'))>max)throw new AppError(413,'درخواست بیش از حد بزرگ است.');
  const reader=request.body?.getReader();if(!reader)throw new AppError(400,'درخواست خالی است.');
  let bytes=0;const chunks=[];
  while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>max){await reader.cancel();throw new AppError(413,'درخواست بیش از حد بزرگ است.');}chunks.push(value);}
  const data=new Uint8Array(bytes);let offset=0;for(const c of chunks){data.set(c,offset);offset+=c.length;}
  let parsed;try{parsed=JSON.parse(new TextDecoder().decode(data));}catch{throw new AppError(400,'اطلاعات قابل خواندن نیست.');}
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new AppError(400,'بدنهٔ درخواست باید یک شیء JSON باشد.','invalid_json_object');
  return parsed;
}
