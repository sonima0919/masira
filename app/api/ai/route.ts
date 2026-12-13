import {aiConfiguration,aiStatus} from '../../../lib/ai-provider.mjs';
import {env} from 'cloudflare:workers';
import {context,json,failure} from '../../../lib/api';
import {AppError,assertSameOrigin,readBody,getWorkspace} from '../../../lib/workspace.mjs';
import {aiInput} from '../../../lib/ai.mjs';
import {withModelQuota} from '../../../lib/model-usage.mjs';
import {runGeminiReport} from '../../../lib/gemini.mjs';
import {Buffer} from 'node:buffer';
export const dynamic='force-dynamic';
export async function GET(){
  try{const {user,db}=await context();const rows=await db.prepare('SELECT id,task,report_json,created_at FROM ai_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 12').bind(user.userId).all();return json({configured:!!aiConfiguration(env).key,reports:rows.results.map(r=>({id:r.id,task:r.task,report:JSON.parse(String(r.report_json)),createdAt:r.created_at}))});}catch(e){return failure(e);}
}
export async function POST(request:Request){
  try{
    const {user,db}=await context();assertSameOrigin(request);
    const body=await readBody(request,12000),workspace=await getWorkspace(db,user);
    if(!workspace)throw new AppError(409,'ابتدا ثبت‌نام را کامل کن.');
    if(!aiConfiguration(env).key)throw new AppError(503,'پردازش گزارش فعلاً در دسترس نیست.','ai_not_configured');
    const focus=String(body.focus||'').slice(0,600);
    let resumeFile=null;
    if(body.task==='resume'&&env.BUCKET){const row=await db.prepare('SELECT object_key,filename FROM resume_files WHERE user_id=?').bind(user.userId).first();if(row){const object=await env.BUCKET.get(String(row.object_key));if(object)resumeFile={filename:String(row.filename),data:`data:${/\.txt$/i.test(String(row.filename))?'text/plain':'application/pdf'};base64,${Buffer.from(await object.arrayBuffer()).toString('base64')}`};}}
    aiInput(body.task,workspace.state.profile,focus,!!resumeFile);
    const report=await withModelQuota(db,user,'report:'+body.task,()=>runGeminiReport({key:aiConfiguration(env).key,model:aiConfiguration(env).model,task:body.task,profile:workspace.state.profile,focus,resumeFile}));
    const id=crypto.randomUUID(),createdAt=new Date().toISOString();
    await db.prepare('INSERT INTO ai_reports (id,user_id,task,report_json,created_at) VALUES (?,?,?,?,?)').bind(id,user.userId,body.task,JSON.stringify(report),createdAt).run();
    await db.prepare("DELETE FROM ai_reports WHERE user_id = ? AND task <> 'dashboard' AND id NOT IN (SELECT id FROM ai_reports WHERE user_id = ? ORDER BY created_at DESC LIMIT 12)").bind(user.userId,user.userId).run();
    return json({id,task:body.task,report,createdAt});
  }catch(e){return failure(e);}
}
