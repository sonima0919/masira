import {assessmentConfiguration} from '../../../lib/ai-provider.mjs';
import {env} from 'cloudflare:workers';
import {context,json,failure} from '../../../lib/api';
import {AppError,assertSameOrigin,readBody,getWorkspace} from '../../../lib/workspace.mjs';
import {withModelQuota} from '../../../lib/model-usage.mjs';
import {includesLanguage} from '../../../public/onboarding.mjs';
import {createLanguagePack,publicPack,attemptFor,markObjective,readAudio,boundedForm,gradeLanguage,summarizeLanguage} from '../../../lib/language.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{
  const {user,db}=await context(),id=new URL(request.url).searchParams.get('id');
  if(id){const attempt=await attemptFor(db,user,id);return json({id:attempt.id,exam:attempt.exam,pack:publicPack(attempt.pack),reports:attempt.reports,revision:attempt.revision,createdAt:attempt.created_at});}
  const rows=await db.prepare('SELECT id,exam,reports_json,created_at FROM language_attempts WHERE user_id=? ORDER BY created_at DESC LIMIT 12').bind(user.userId).all();
  return json({attempts:rows.results.map(row=>({id:row.id,exam:row.exam,reports:JSON.parse(String(row.reports_json)),createdAt:row.created_at}))});
 }catch(e){return failure(e);}
}
export async function POST(request:Request){
 try{
  const {user,db}=await context();assertSameOrigin(request,['application/json','multipart/form-data']);
  const workspace=await getWorkspace(db,user);if(!workspace||!includesLanguage(workspace.state.profile.service))throw new AppError(400,'ابتدا مسیر زبان را در پروفایل انتخاب کن.');
  const config=assessmentConfiguration(env);
  if(!config.key)throw new AppError(503,'ارزیابی فعلاً در دسترس نیست.','ai_not_configured');
  const multipart=request.headers.get('content-type')?.startsWith('multipart/form-data');
  const form=multipart?await boundedForm(request):null;
  let body;try{body=form?JSON.parse(String(form.get('data')||'')):await readBody(request,65000);}catch{throw new AppError(400,'پاسخ‌ها قابل خواندن نیستند.');}
  if(body.action==='create'){
   return await withModelQuota(db,user,'language:create',async()=>{const exam=workspace.state.profile.exam;
   const pack=await createLanguagePack({...config,exam});
   const id=crypto.randomUUID(),createdAt=new Date().toISOString();
   await db.prepare('INSERT INTO language_attempts (id,user_id,exam,pack_json,reports_json,revision,created_at,updated_at) VALUES (?,?,?,?,?,1,?,?)').bind(id,user.userId,exam,JSON.stringify(pack),'{}',createdAt,createdAt).run();
   return json({id,exam,pack:publicPack(pack),reports:{},revision:1,createdAt});});
  }
  const attempt=await attemptFor(db,user,body.id);
  if(body.action==='listen')return json({transcript:attempt.pack.listening.transcript});
  if(body.action!=='submit')throw new AppError(400,'درخواست معتبر نیست.');
  if(Number(body.revision)!==attempt.revision)throw new AppError(409,'این ارزیابی در صفحه دیگری تغییر کرده است؛ دوباره بازش کن.','revision_conflict');
  const skill=String(body.skill),audio=skill==='speaking'?await readAudio(form?.get('audio')):null;
  if(['reading','listening'].includes(skill))markObjective(attempt.pack,skill,body.answers);
  return await withModelQuota(db,user,'language:'+attempt.id,async()=>{
  const report=await gradeLanguage({...config,pack:attempt.pack,skill,answers:body.answers,texts:body.texts,audio});
  const reports={...attempt.reports,[skill]:report},now=new Date().toISOString();
  try{const overall=await summarizeLanguage({...config,reports,exam:attempt.exam});if(overall)reports.overall=overall;}catch{reports.overall=null;}
  const updated=await db.prepare('UPDATE language_attempts SET reports_json=?,revision=revision+1,updated_at=? WHERE id=? AND user_id=? AND revision=? RETURNING revision').bind(JSON.stringify(reports),now,attempt.id,user.userId,attempt.revision).first();
  if(!updated)throw new AppError(409,'ارزیابی در صفحه دیگری تغییر کرد؛ دوباره بازش کن.','revision_conflict');
  return json({report,reports,revision:updated.revision});});
 }catch(e){return failure(e);}
}
