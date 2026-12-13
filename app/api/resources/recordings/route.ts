import {env} from 'cloudflare:workers';
import {context, json, failure} from '../../../../lib/api';
import {assertSameOrigin, getWorkspace, readBody, AppError} from '../../../../lib/workspace.mjs';
import {includesLanguage} from '../../../../public/onboarding.mjs';
import {listBookRecordings,saveBookRecording,readBookRecording,deleteBookRecording,bookVoiceForAssessment} from '../../../../lib/book-recordings.mjs';
import {gradeBookVoice} from '../../../../lib/book-practice.mjs';
import {assessmentConfiguration} from '../../../../lib/ai-provider.mjs';
import {withModelQuota} from '../../../../lib/model-usage.mjs';

export const dynamic='force-dynamic';

export async function GET(request:Request){
 try{
  const {db,user}=await context();
  const params=new URL(request.url).searchParams;
  const exercise=params.get('exercise');
  if(exercise)return await readBookRecording(db,env.BUCKET,user,exercise,request.headers.get('range'));
  return json({recordings:await listBookRecordings(db,user,Number(params.get('page')),params.get('book')??undefined)});
 }catch(error){return failure(error);}
}
export async function PUT(request:Request){
 try{
  const {db,user}=await context();
  assertSameOrigin(request,['application/octet-stream']);
  const workspace=await getWorkspace(db,user);
  if(!workspace||!includesLanguage(workspace.state.profile.service))throw new AppError(403,'این تمرین برای حساب فعلی در دسترس نیست.');
  const key=new URL(request.url).searchParams.get('exercise');
  return json(await saveBookRecording(db,env.BUCKET,user,key,request));
 }catch(error){return failure(error);}
}
export async function POST(request:Request){
 try{
  const {db,user}=await context();
  assertSameOrigin(request);
  const workspace=await getWorkspace(db,user);
  if(!workspace||!includesLanguage(workspace.state.profile.service))throw new AppError(403,'این تمرین برای حساب فعلی در دسترس نیست.');
  const key=new URL(request.url).searchParams.get('exercise');
  if(!key)throw new AppError(400,'تمرین گفتاری را مشخص کن.');
  const {version}=await readBody(request,2000);
  const audio=await bookVoiceForAssessment(db,env.BUCKET,user,key,version);
  const config=assessmentConfiguration(env);
  if(!config.key)throw new AppError(503,'تصحیح ویس در انتظار فعال‌سازی هوش مصنوعی است.','ai_not_configured');
  const report=await withModelQuota(db,user,'book-voice:'+key,()=>gradeBookVoice(key,audio,config));
  return json({report});
 }catch(error){return failure(error);}
}
export async function DELETE(request:Request){
 try{
  const {db,user}=await context();
  assertSameOrigin(request);
  await deleteBookRecording(db,env.BUCKET,user,new URL(request.url).searchParams.get('exercise'));
  return json({deleted:true});
 }catch(error){return failure(error);}
}
