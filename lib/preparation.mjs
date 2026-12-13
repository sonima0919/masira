import {AppError,assertIdentity} from './workspace.mjs';
import {withModelQuota} from './model-usage.mjs';
import {runGeminiReport,migrationBrief,candidateUniversityUrls,retrieveUniversityEvidence,formatUniversityReport} from './gemini.mjs';
import {countryInfo} from '../public/countries.mjs';

export const PREPARATION_STEPS=['بررسی رزومه و سابقه تخصصی','یافتن صفحات دانشگاه و حمایت مالی','بررسی شرایط، هزینه‌ها و ارتباط با استاد','تنظیم پرونده و پیشنهادهای شخصی'];
export async function preparationKey(profile,resume){
 const value=JSON.stringify({version:2,degree:profile.degree,field:profile.field,countryCode:profile.countryCode,research:profile.research,budget:profile.budget,visaFunds:profile.visaFunds,currency:profile.budgetCurrency,cv:profile.cv,resumeDate:resume?.uploaded_at});
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),v=>v.toString(16).padStart(2,'0')).join('');
}
async function rowFor(db,user){return db.prepare('SELECT * FROM dashboard_preparations WHERE user_id=?').bind(assertIdentity(user)).first();}
export async function preparationStatus(db,user,profileKey,now=Date.now()){
 const row=await rowFor(db,user);
 if(!row||row.profile_key!==profileKey)return {status:'pending',step:0,steps:PREPARATION_STEPS};
 let record=null;
 if(row.step===4&&row.report_id){const r=await db.prepare("SELECT id,task,report_json,created_at FROM ai_reports WHERE id=? AND user_id=? AND task='dashboard'").bind(row.report_id,user.userId).first();if(r)record={id:r.id,task:r.task,report:JSON.parse(r.report_json),createdAt:r.created_at};}
 return {status:record?'complete':row.error_json?'error':row.locked_until>now?'processing':'pending',step:Math.min(Number(row.step),3+(record?1:0)),steps:PREPARATION_STEPS,...(record?{record}:{}),...(row.error_json?{error:JSON.parse(row.error_json)}:{}),...(row.locked_until>now?{retryAfter:Math.min(5,Math.ceil((row.locked_until-now)/1000))}:{})};
}
/** @param {{db:any,user:any,profileKey:string,profile:any,key?:string,model?:string,resumeFile?:{filename:string,data:string}|null,force?:boolean,retry?:boolean,fetcher?:typeof fetch,now?:number}} options */
export async function advancePreparation({db,user,profileKey,profile,key,model,resumeFile=null,force=false,retry=false,fetcher=fetch,now=Date.now()}){
 assertIdentity(user);if(!key)throw new AppError(503,'اتصال پردازش پرونده نیاز به بررسی مدیر برنامه دارد.','ai_not_configured');
 await db.prepare("INSERT INTO dashboard_preparations (user_id,profile_key,step,state_json,locked_until,updated_at) VALUES (?,?,0,'{}',0,?) ON CONFLICT(user_id) DO UPDATE SET profile_key=excluded.profile_key,step=0,state_json='{}',report_id=NULL,error_json=NULL,locked_until=0,updated_at=excluded.updated_at WHERE (profile_key<>excluded.profile_key OR ?) AND locked_until < ?").bind(user.userId,profileKey,now,force?1:0,now).run();
 const row=await rowFor(db,user);
 if(row.profile_key!==profileKey)return {status:'processing',step:0,steps:PREPARATION_STEPS,retryAfter:3};
 if(row.step===4)return preparationStatus(db,user,profileKey,now);
 if(row.error_json){const error=JSON.parse(row.error_json);if(!retry||error.retryAt>now)return preparationStatus(db,user,profileKey,now);}
 const leaseUntil=now+120000;
 const claimed=await db.prepare('UPDATE dashboard_preparations SET locked_until=?,error_json=NULL,updated_at=? WHERE user_id=? AND profile_key=? AND step=? AND locked_until < ? RETURNING step').bind(leaseUntil,now,user.userId,profileKey,row.step,now).first();
 if(!claimed)return preparationStatus(db,user,profileKey,now);
 try{
  const state=JSON.parse(row.state_json),step=Number(row.step);
  await withModelQuota(db,user,'preparation',async()=>{
   if(step===0)state.analysis=await runGeminiReport({key,model,task:'resume',profile,resumeFile,fetcher});
   const brief=migrationBrief(profile,state.analysis);
   if(step===1)state.urls=await candidateUniversityUrls({key,model,brief,fetcher});
   if(step===2)state.evidence=await retrieveUniversityEvidence({key,model,brief,urls:state.urls,fetcher});
   if(step===3){
    const report=await formatUniversityReport({key,model,brief,analysis:state.analysis,evidence:state.evidence,profile,fetcher});
    report.items=report.items.filter(item=>(profile.degree!=='bachelor'||item.category!=='professor')&&countryInfo(item.country)?.code===profile.countryCode);
    report.profileKey=profileKey;
    report.coverage=Object.fromEntries((profile.degree==='bachelor'?['program','funding']:['program','funding','professor']).map(category=>[category,report.items.filter(item=>item.category===category).length]));
    const id=crypto.randomUUID(),createdAt=new Date(now).toISOString();
    await db.batch([
     db.prepare("INSERT INTO ai_reports (id,user_id,task,report_json,created_at) SELECT ?,?,'dashboard',?,? WHERE EXISTS (SELECT 1 FROM dashboard_preparations WHERE user_id=? AND profile_key=? AND locked_until=?)").bind(id,user.userId,JSON.stringify(report),createdAt,user.userId,profileKey,leaseUntil),
     db.prepare("UPDATE dashboard_preparations SET step=4,state_json='{}',report_id=?,locked_until=0,error_json=NULL,updated_at=? WHERE user_id=? AND profile_key=? AND locked_until=?").bind(id,now,user.userId,profileKey,leaseUntil)
    ]);
   }else await db.prepare('UPDATE dashboard_preparations SET step=?,state_json=?,locked_until=0,error_json=NULL,updated_at=? WHERE user_id=? AND profile_key=? AND locked_until=?').bind(step+1,JSON.stringify(state),now,user.userId,profileKey,leaseUntil).run();
  },now);
 }catch(error){
  const message=error instanceof AppError?error.message:'این مرحله تکمیل نشد. اطلاعات و مرحله‌های قبلی ذخیره شده‌اند.',code=error instanceof AppError?error.code:'preparation_failed';
  const retryAt=Number(error.retryAfter)>0?Date.now()+Number(error.retryAfter)*1000:0;
  await db.prepare('UPDATE dashboard_preparations SET error_json=?,locked_until=0,updated_at=? WHERE user_id=? AND profile_key=? AND locked_until=?').bind(JSON.stringify({message,code,retryAt}),Date.now(),user.userId,profileKey,leaseUntil).run();
 }
 return preparationStatus(db,user,profileKey);
}
