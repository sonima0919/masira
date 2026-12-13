import {aiConfiguration,aiStatus} from '../../../../lib/ai-provider.mjs';
import {env} from 'cloudflare:workers';
import {json,failure} from '../../../../lib/api';
import {assertSameOrigin,readBody,AppError} from '../../../../lib/workspace.mjs';
import {requireAdmin} from '../../../../lib/admin-auth.mjs';
import {withModelQuota} from '../../../../lib/model-usage.mjs';
import {createLibraryEntry} from '../../../../lib/practice-library.mjs';
import {extractPdfSection,assemblePdfPaper} from '../../../../lib/pdf-paper.mjs';
import {EXAMS} from '../../../../public/exams.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{
 const admin=await requireAdmin(env.DB,request.headers.get('cookie')||'');assertSameOrigin(request);const body=await readBody(request,10000);
 if(body.action==='create'){if(!EXAMS.includes(body.draft?.exam))throw new AppError(400,'آزمون را انتخاب کن.');return json(await createLibraryEntry(env.DB,{...body.draft,nativePaper:null,paperReviewed:false,pdfImport:{skills:body.skills,settings:body.settings,sections:{}}}),201);}
 if(!Number.isSafeInteger(body.revision)||body.revision<1)throw new AppError(400,'نسخه آزمون معتبر نیست.');
 if(body.action==='extract')return json(await withModelQuota(env.DB,{userId:'admin:'+admin.id},'pdf-paper:'+body.id,()=>extractPdfSection({db:env.DB,bucket:env.BUCKET,key:aiConfiguration(env).key,model:aiConfiguration(env).model,id:body.id,revision:body.revision,skill:body.skill})));
 if(body.action==='assemble')return json(await assemblePdfPaper(env.DB,body.id,body.revision));
 throw new AppError(400,'درخواست معتبر نیست.');
}catch(error){return failure(error);}}
