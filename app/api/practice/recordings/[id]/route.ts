import {env} from 'cloudflare:workers';
import {context,json,failure} from '../../../../../lib/api';
import {assertSameOrigin,AppError} from '../../../../../lib/workspace.mjs';
import {practiceAttempt} from '../../../../../lib/practice.mjs';
import {examForAttempt} from '../../../../../lib/practice-library.mjs';
import {boundedForm} from '../../../../../lib/language.mjs';
import {listPracticeRecordings,practiceRecordingFile,savePracticeRecording} from '../../../../../lib/practice-recordings.mjs';
export const dynamic='force-dynamic';
type Params={params:Promise<{id:string}>};
export async function GET(request:Request,route:Params){try{const {db,user}=await context(),{id}=await route.params;await practiceAttempt(db,user,id);const url=new URL(request.url),section=url.searchParams.get('section'),question=url.searchParams.get('question');if(!section||!question)return json({recordings:await listPracticeRecordings(db,user,id)});const {file,row}=await practiceRecordingFile(db,env.BUCKET,user,id,section,question);return new Response(await file.arrayBuffer(),{headers:{'Content-Type':String(row.mime_type),'Content-Length':String(row.size),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}catch(error){return failure(error);}}
export async function POST(request:Request,route:Params){try{const {db,user}=await context();assertSameOrigin(request,['multipart/form-data']);const {id}=await route.params,attempt=await practiceAttempt(db,user,id),exam=await examForAttempt(db,attempt),form=await boundedForm(request);const section=exam?.sections.find((s:{id:string})=>s.id===form.get('sectionId'));if(!section)throw new AppError(400,'بخش گفتار پیدا نشد.');return json({recordings:await savePracticeRecording({db,bucket:env.BUCKET,user,attempt,section,questionId:String(form.get('questionId')||''),file:form.get('audio')})});}catch(error){return failure(error);}}
