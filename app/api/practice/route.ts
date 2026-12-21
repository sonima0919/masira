import {sourceMetadata,assertSourceAvailable} from '../../../lib/source-assets.mjs';
import {listPracticeRecordings,persistedPracticeVoices} from '../../../lib/practice-recordings.mjs';
import {assessmentConfiguration} from '../../../lib/ai-provider.mjs';
import {env} from 'cloudflare:workers';
import {context,json,failure} from '../../../lib/api';
import {AppError,assertSameOrigin,readBody,getWorkspace} from '../../../lib/workspace.mjs';
import {withModelQuota} from '../../../lib/model-usage.mjs';
import {includesLanguage} from '../../../public/onboarding.mjs';
import {publishedExamBank,examForAttempt} from '../../../lib/practice-library.mjs';
import {practiceAssessmentMedia,readPracticeVoices} from '../../../lib/practice-media.mjs';
import {validateExam,examMetadata,practiceAttempt,practiceAttemptSummary,practicePublic,cleanPracticeDraft,markPractice,gradePractice,gradeOnlyAtEnd,shortSpeakingSection,practicePauseState,practicePauseTransition} from '../../../lib/practice.mjs';
import {beginSpeakingClock} from '../../../lib/speaking-clock.mjs';
import {practiceEvidence} from '../../../lib/practice-evidence.mjs';
import {boundedForm} from '../../../lib/language.mjs';
import {CAMBRIDGE_EXAMS,isSuppliedCambridge,selectCambridgeExam} from '../../../content/cambridge-selection.mjs';
import {EXAM_BANK} from '../../../content/exam-bank.mjs';
export const dynamic='force-dynamic';
const builtInPaperIds=new Set((EXAM_BANK as PracticeBank).map(paper=>paper.id));
function visiblePaper(paper:{id:string;exam:string},exam:string,cambridge:boolean){
 return paper.exam===exam&&(isSuppliedCambridge(paper)||!cambridge&&!builtInPaperIds.has(paper.id));
}
async function publicAttempt(attempt:any,exam:any){const {db,user}=await context();return {...practicePublic(attempt,exam),recordings:await listPracticeRecordings(db,user,attempt.id)};}
function catalogExam(catalog:unknown,exam:unknown,fallback:string){
 if(catalog!==undefined&&catalog!==null&&catalog!==''&&catalog!=='cambridge')throw new AppError(400,'فهرست تمرین معتبر نیست.');
 if(catalog!=='cambridge')return fallback;
 if(exam!==undefined&&exam!==null&&exam!==''&&!CAMBRIDGE_EXAMS.includes(String(exam)))throw new AppError(400,'برای تمرین کمبریج، Academic یا General Training را انتخاب کن.');
 return selectCambridgeExam(exam);
}
type PracticeBank=Array<{id:string;exam:string;title:string;sections:Array<{id:string;skill:string;seconds:number;materials?:Array<{pdf?:string}>}>}>;
export async function GET(request:Request){try{
 const {db,user}=await context(),workspace=await getWorkspace(db,user);if(!workspace||!includesLanguage(workspace.state.profile.service))throw new AppError(400,'مسیر زبان را انتخاب کن.');
 const params=new URL(request.url).searchParams,id=params.get('id');
 if(id){const a=await practiceAttempt(db,user,id),exam=await examForAttempt(db,a);if(!exam)throw new AppError(404,'منبع این آزمون فعلاً در دسترس نیست.');return json(await publicAttempt(a,exam));}
 const catalog=params.get('catalog'),selectedExam=catalogExam(catalog,params.get('exam'),workspace.state.profile.exam),cambridge=catalog==='cambridge';
 const bank=await publishedExamBank(db) as PracticeBank;
 const rows=await db.prepare('SELECT id,exam_id,exam_snapshot,current_section,deadline_at,sections_json,drafts_json,results_json,reports_json,created_at,updated_at FROM practice_attempts WHERE user_id=? ORDER BY updated_at DESC LIMIT 100').bind(user.userId).all();
 return json({...cambridge?{catalog:'cambridge',exam:selectedExam}:{},exams:bank.filter(b=>visiblePaper(b,selectedExam,cambridge)).map(examMetadata).map(sourceMetadata),attempts:rows.results.flatMap(r=>{const b=r.exam_snapshot?JSON.parse(String(r.exam_snapshot)):bank.find(b=>b.id===r.exam_id);return b&&b.exam===selectedExam&&(!cambridge||isSuppliedCambridge(b))?[practiceAttemptSummary(r,b)]:[];})});
}catch(error){return failure(error);}}
export async function POST(request:Request){try{
 const {db,user}=await context();assertSameOrigin(request,['application/json','multipart/form-data']);
 const workspace=await getWorkspace(db,user);if(!workspace||!includesLanguage(workspace.state.profile.service))throw new AppError(400,'مسیر زبان را انتخاب کن.');
 const form=request.headers.get('content-type')?.startsWith('multipart/form-data')?await boundedForm(request):null;
 let body;try{body=form?JSON.parse(String(form.get('data')||'')):await readBody(request,300000);}catch{throw new AppError(400,'اطلاعات تمرین قابل خواندن نیست.');}
 const now=Date.now();
 if(body.action==='create'){
  const selectedExam=catalogExam(body.catalog,body.exam,workspace.state.profile.exam),bank=await publishedExamBank(db) as PracticeBank;const exam=bank.find(b=>b.id===body.examId&&visiblePaper(b,selectedExam,body.catalog==='cambridge'));if(!exam)throw new AppError(404,'آزمون انتخاب‌شده موجود نیست.');
  assertSourceAvailable(exam,body.skill);
  const mode=body.mode==='practice'?'practice':'exam',adjustment=[-10,-5,0,5,10].includes(Number(body.adjustment))?Number(body.adjustment):0;const selected=body.skill==='speaking-short'?'speaking':body.skill;
  const snapshot=structuredClone(exam);snapshot.sections=snapshot.sections.map(s=>({...((body.skill==='speaking-short'&&s.skill==='speaking')?shortSpeakingSection(s):s),seconds:Math.max(30,Math.min(7200,(body.skill==='speaking-short'&&s.skill==='speaking'?180:s.seconds)+(s.skill==='speaking'&&exam.exam.startsWith('IELTS')?0:adjustment*60)))}));
  const sections=snapshot.sections.filter(s=>!selected||s.skill===selected);if(!sections.length)throw new AppError(400,'این مهارت در منبع نیست.');
  const recent=await db.prepare('SELECT count(*) count FROM practice_attempts WHERE user_id=? AND created_at>?').bind(user.userId,new Date(now-86400000).toISOString()).first();if(Number(recent?.count)>=20)throw new AppError(429,'برای امروز ۲۰ نوبت تمرین ثبت شده است. یکی از تمرین‌های قبلی را ادامه بده.');
  const id=crypto.randomUUID(),date=new Date(now).toISOString();await db.prepare("INSERT INTO practice_attempts (id,user_id,exam_id,exam_snapshot,sections_json,current_section,drafts_json,results_json,reports_json,deadline_at,revision,created_at,updated_at) VALUES (?,?,?,?,?,0,'{}','{}','{}',?,1,?,?)").bind(id,user.userId,exam.id,JSON.stringify(snapshot),JSON.stringify(sections.map(s=>s.id)),mode==='practice'?0:now+sections[0].seconds*1000,date,date).run();return json(await publicAttempt(await practiceAttempt(db,user,id),snapshot));
 }
 const attempt=await practiceAttempt(db,user,body.id),exam=await examForAttempt(db,attempt);if(!exam)throw new AppError(404,'منبع آزمون موجود نیست.');
 const gradeAtEnd=gradeOnlyAtEnd(exam,attempt);
 if(gradeAtEnd&&attempt.current_section<attempt.sections.length&&['grade','check'].includes(body.action)){
  throw new AppError(403,'تصحیح و نمایش جواب‌ها بعد از پایان آزمون انجام می‌شود.','exam_in_progress');
 }
 if(body.action==='grade'){
  const section=exam.sections.find((s:{id:string})=>s.id===body.sectionId),index=attempt.sections.indexOf(body.sectionId);if(!section||index<0||index>=attempt.current_section)throw new AppError(400,'ابتدا این بخش را تمام کن.');
  if(section.keyStatus==='unavailable')throw new AppError(400,'کلید این مهارت هنوز بازبینی نشده است؛ پاسخ‌ها محفوظ‌اند و نمره تولید نمی‌شود.','source_key_unavailable');
  if(attempt.reports[section.id])return json({report:attempt.reports[section.id]});
  const voices=section.skill==='speaking'?await persistedPracticeVoices({db,bucket:env.BUCKET,user,attempt,section,form}):[];
  if(section.skill==='writing'&&!section.questions.some((q:{id:string})=>String(attempt.drafts[section.id]?.answers?.[q.id]||'').trim()))throw new AppError(400,'ابتدا پاسخ نوشتاری خود را ثبت کن.');
  return await withModelQuota(db,user,'practice:'+attempt.id,async()=>{
   const documents=['writing','speaking'].includes(section.skill)?await practiceAssessmentMedia({section,db,bucket:env.BUCKET,userId:user.userId,readStatic:(path:string)=>fetch(new URL(path,request.url))}):[];
   const report=await gradePractice({documents,...assessmentConfiguration(env),bank:exam,section,draft:attempt.drafts[section.id],objective:attempt.results[section.id],voices});
   const saved=await db.prepare('UPDATE practice_attempts SET reports_json=?,revision=revision+1,updated_at=? WHERE id=? AND user_id=? AND revision=? RETURNING revision').bind(JSON.stringify({...attempt.reports,[section.id]:report}),new Date().toISOString(),attempt.id,user.userId,attempt.revision).first();if(!saved)throw new AppError(409,'تمرین هم‌زمان تغییر کرده است؛ دوباره بازش کن.','revision_conflict');return json({report,revision:saved.revision});
  });
 }
 if(!['save','finish','pause','resume','speaking-start','check'].includes(body.action))throw new AppError(400,'درخواست معتبر نیست.');
 if(body.revision!==attempt.revision)throw new AppError(409,'تمرین در صفحه دیگری تغییر کرده؛ دوباره بازش کن.','revision_conflict');
 const section=exam.sections.find((s:{id:string})=>s.id===attempt.sections[attempt.current_section]);if(!section)throw new AppError(400,'این تمرین تمام شده است.');
 if(body.action==='check'){
  if(practicePauseState(attempt,now).mode!=='practice')throw new AppError(403,'نمایش پاسخ فقط در حالت تمرین در دسترس است.','practice_only');
  if(body.sectionId!==section.id)throw new AppError(400,'فقط پاسخ بخش جاری را می‌توان بررسی کرد.');
  if(!['reading','listening'].includes(section.skill))throw new AppError(400,'این مهارت پاسخ‌نامهٔ کوتاه ندارد.');
  if(section.keyStatus==='unavailable')throw new AppError(400,'کلید این مهارت هنوز بازبینی نشده است؛ پاسخی نمایش داده نمی‌شود.','source_key_unavailable');
  const checked=markPractice(section,attempt.drafts[section.id]||{answers:{}}).details.find((q:{id:string})=>q.id===body.questionId);if(!checked)throw new AppError(404,'سؤال انتخاب‌شده در این بخش نیست.');
  const evidence=practiceEvidence(exam,section,checked.id);
  return json({questionId:checked.id,sectionId:section.id,selected:checked.selected,correct:checked.correct,acceptedAnswers:checked.acceptedAnswers,explanation:checked.explanation,evidence,revision:attempt.revision});
 }
 if(body.action==='speaking-start'){
  const drafts=beginSpeakingClock(attempt,exam,section,body.questionId,body.step,now);const saved=await db.prepare('UPDATE practice_attempts SET drafts_json=?,revision=revision+1,updated_at=? WHERE id=? AND user_id=? AND revision=? RETURNING revision').bind(JSON.stringify(drafts),new Date(now).toISOString(),attempt.id,user.userId,attempt.revision).first();if(!saved)throw new AppError(409,'تمرین هم‌زمان تغییر کرده است.','revision_conflict');return json(await publicAttempt({...attempt,drafts,revision:saved.revision},exam));
 }
 if(body.action==='pause'||body.action==='resume'){
  const change=practicePauseTransition(attempt,body.action==='pause',now);const saved=await db.prepare('UPDATE practice_attempts SET drafts_json=?,deadline_at=?,revision=revision+1,updated_at=? WHERE id=? AND user_id=? AND revision=? RETURNING revision').bind(JSON.stringify(change.drafts),change.deadline,new Date(now).toISOString(),attempt.id,user.userId,attempt.revision).first();if(!saved)throw new AppError(409,'تمرین هم‌زمان تغییر کرده است.','revision_conflict');return json(await publicAttempt({...attempt,drafts:change.drafts,deadline_at:change.deadline,revision:saved.revision},exam));
 }
 const timing=practicePauseState(attempt,now);if(timing.paused)throw new AppError(409,'ابتدا آزمون را از حالت توقف خارج کن.');
 const expired=attempt.deadline_at>0&&now>attempt.deadline_at;
 if(expired&&body.action==='save')throw new AppError(409,'زمان این بخش تمام شده است؛ آخرین پاسخ‌های ذخیره‌شده ثبت می‌شوند.','practice_expired');
 const draft=expired?attempt.drafts[section.id]||{answers:{},flags:{},notes:''}:cleanPracticeDraft(section,body.draft);
 const drafts={...attempt.drafts,__pause:{paused:false},[section.id]:draft},results={...attempt.results};let current=attempt.current_section,deadline=attempt.deadline_at;
 if(body.action==='finish'){
  results[section.id]={expired,finishedAt:new Date(now).toISOString()};
  current++;
  const next=exam.sections.find((s:{id:string})=>s.id===attempt.sections[current]);
  deadline=next&&attempt.deadline_at>0?now+next.seconds*1000:0;
  // Preserve section submission times, but wait for the last selected skill to score the saved drafts.
  if(!gradeAtEnd||current===attempt.sections.length){
   for(const id of gradeAtEnd?attempt.sections:[section.id]){
    const submitted=exam.sections.find((s:{id:string})=>s.id===id);
    results[id]={...results[id],...markPractice(submitted,drafts[id]||{answers:{}})};
   }
  }
 }
 const updated=await db.prepare('UPDATE practice_attempts SET drafts_json=?,results_json=?,current_section=?,deadline_at=?,revision=revision+1,updated_at=? WHERE id=? AND user_id=? AND revision=? RETURNING revision').bind(JSON.stringify(drafts),JSON.stringify(results),current,deadline,new Date(now).toISOString(),attempt.id,user.userId,attempt.revision).first();
 if(!updated)throw new AppError(409,'تمرین هم‌زمان تغییر کرده؛ دوباره بازش کن.','revision_conflict');
 return json(await publicAttempt({...attempt,drafts,results,current_section:current,deadline_at:deadline,revision:updated.revision},exam));
}catch(error){return failure(error);}}
