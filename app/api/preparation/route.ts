import {aiConfiguration,aiStatus} from '../../../lib/ai-provider.mjs';
import {env} from 'cloudflare:workers';
import {context,json,failure} from '../../../lib/api';
import {AppError,assertSameOrigin,getWorkspace,readBody} from '../../../lib/workspace.mjs';
import {includesMigration} from '../../../public/onboarding.mjs';
import {preparationKey,preparationStatus,advancePreparation} from '../../../lib/preparation.mjs';
import {Buffer} from 'node:buffer';
export const dynamic='force-dynamic';
async function preparationContext(){
 const {user,db}=await context(),workspace=await getWorkspace(db,user);
 if(!workspace||!includesMigration(workspace.state.profile.service))throw new AppError(400,'این بخش مخصوص مسیر مهاجرت تحصیلی است.');
 const stored=await db.prepare('SELECT object_key,filename,uploaded_at FROM resume_files WHERE user_id=?').bind(user.userId).first();
 const profile=workspace.state.profile,profileKey=await preparationKey(profile,stored);
 return {user,db,profile,profileKey,stored};
}
export async function GET(){try{const {db,user,profileKey}=await preparationContext();return json(await preparationStatus(db,user,profileKey));}catch(error){return failure(error);}}
export async function POST(request:Request){
 try{
  assertSameOrigin(request);const body=await readBody(request,2000),ctx=await preparationContext();
  let resumeFile=null;
  if(ctx.stored&&env.BUCKET){const file=await env.BUCKET.get(String(ctx.stored.object_key));if(file)resumeFile={filename:String(ctx.stored.filename),data:`data:${/\.txt$/i.test(String(ctx.stored.filename))?'text/plain':'application/pdf'};base64,${Buffer.from(await file.arrayBuffer()).toString('base64')}`};}
  return json(await advancePreparation({...ctx,key:aiConfiguration(env).key,model:aiConfiguration(env).model,resumeFile,force:body.force===true,retry:body.retry===true}));
 }catch(error){return failure(error);}
}
