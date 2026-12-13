import {env} from 'cloudflare:workers';
import {json,failure} from '../../../../lib/api';
import {assertSameOrigin,readBody,AppError} from '../../../../lib/workspace.mjs';
import {requireAdmin} from '../../../../lib/admin-auth.mjs';
import {cleanNativePaper} from '../../../../lib/exam-import.mjs';
import {createLibraryEntry,saveLibraryEntry,entryDetail} from '../../../../lib/practice-library.mjs';
import {EXAMS} from '../../../../public/exams.mjs';
import {EXAM_BANK} from '../../../../content/exam-bank.mjs';
import {isSuppliedCambridge} from '../../../../content/cambridge-selection.mjs';
export const dynamic='force-dynamic';
type SourcePaper={id:string;title:string;exam:string;collection?:string;sourceUrl:string;sections:{skill:string}[]};
const builtInPapers=EXAM_BANK as SourcePaper[];
export async function GET(request:Request){try{
 await requireAdmin(env.DB,request.headers.get('cookie')||'');
 return json({papers:builtInPapers.filter(isSuppliedCambridge).map(p=>({id:p.id,title:p.title,exam:p.exam}))});
}catch(error){return failure(error);}}
export async function POST(request:Request){try{
 await requireAdmin(env.DB,request.headers.get('cookie')||'');assertSameOrigin(request);const body=await readBody(request,800000);
 if(body.action==='copy-cambridge'){
  const paper=builtInPapers.find(p=>p.id===body.sourceId&&isSuppliedCambridge(p));if(!paper)throw new AppError(404,'منبع کمبریج در دسترس نیست.');
  return json(await createLibraryEntry(env.DB,{title:paper.title+' · نسخه قابل ویرایش',exam:paper.exam,collection:paper.collection,sourceUrl:paper.sourceUrl,skill:paper.sections[0].skill,nativePaper:{sections:paper.sections},visualBuilder:true,paperReviewed:false}),201);
 }
 if(body.action!=='import'||!EXAMS.includes(body.paper?.exam))throw new AppError(400,'یکی از سه آزمون پشتیبانی‌شده را در فایل مشخص کن.');
 const nativePaper=cleanNativePaper(body.paper),sections=nativePaper.sections as Array<{id:string;skill:string;seconds:number;questions:unknown[]}>;
 const draft={title:body.paper.title,exam:body.paper.exam,collection:body.paper.collection,sourceUrl:body.paper.sourceUrl,skill:sections[0].skill,minutes:Math.round(sections.reduce((sum,s)=>sum+s.seconds,0)/60),questionCount:sections.reduce((sum,s)=>sum+s.questions.length,0),nativePaper,paperReviewed:false};
 if(body.id){if(!Number.isSafeInteger(body.revision)||body.revision<1)throw new AppError(400,'نسخه آزمون معتبر نیست.');const current=await entryDetail(env.DB,body.id);return json(await saveLibraryEntry(env.DB,body.id,body.revision,{...current.draft,...draft}));}
 return json(await createLibraryEntry(env.DB,draft),201);
}catch(error){return failure(error);}}
