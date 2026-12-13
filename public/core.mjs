import {normalizeVocabulary} from './vocabulary.mjs';
import {normalizeBookAnswers} from './book-library.mjs';
import {EXAMS,normalizeExam,examInfo,normalizeScoreScale,scoreInfo,examSkills,examActivity} from './exams.mjs';
import {countryInfo,countryCurrency,budgetNumber} from './countries.mjs';
export {EXAMS};
export const VERSION = 1;
export const STORAGE_KEY = 'masira.workspace.v1';
export const SKILLS = {reading:'درک مطلب',listening:'شنیدار',writing:'نوشتار',speaking:'گفتار',grammar:'دستور زبان',vocabulary:'واژگان'};
export const WEEKDAYS = [{id:6,label:'شنبه'},{id:0,label:'یکشنبه'},{id:1,label:'دوشنبه'},{id:2,label:'سه‌شنبه'},{id:3,label:'چهارشنبه'},{id:4,label:'پنجشنبه'},{id:5,label:'جمعه'}];
export function uid(){return globalThis.crypto?.randomUUID?.()||`m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;}
export function localISO(date=new Date()) {return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;}
export function addDays(iso,n) {const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return localISO(d);}
export function freshState() {return {schemaVersion:VERSION,profile:{name:'',phone:'',username:'',service:'both',levelMethod:'assess',selfLevel:'',goal:'study',degree:'master',field:'',gpa:'',gpaScale:'20',country:'',countryCode:'',additionalCountries:[],budget:'',visaFunds:'',budgetCurrency:'',exam:'IELTS Academic',scoreScale:'band',target:'7',currentScore:'',dailyMinutes:60,studyDays:[6,0,1,2,3],examDate:'',research:'',cv:''},assessment:{answers:{},index:0,startedAt:null,result:null},plan:{start:null,createdAt:null,days:[]},completed:{},savedResources:[],vocabulary:[],studySources:[],opportunities:[],mock:{active:null,history:[],writingDraft:''},languageDraft:null,events:[]};}
export function normalizeProfile(input={}) {
 const p={...freshState().profile};
 for(const key of ['name','phone','username','service','levelMethod','selfLevel','goal','degree','field','gpa','gpaScale','country','countryCode','budget','visaFunds','budgetCurrency','exam','scoreScale','target','currentScore','examDate','research','cv']) if(typeof input[key]==='string')p[key]=input[key].slice(0,key==='cv'?50000:key==='research'?10000:1000);
 const destination=countryInfo(p.countryCode||p.country);
 p.countryCode=destination?.code||'';if(destination)p.country=destination.english;
 p.budgetCurrency=countryCurrency(p.countryCode,p.budgetCurrency);p.budget=budgetNumber(p.budget);p.visaFunds=budgetNumber(p.visaFunds);
 if(Array.isArray(input.additionalCountries))p.additionalCountries=[...new Set(input.additionalCountries.map(c=>countryInfo(c)?.code).filter(c=>c&&c!==p.countryCode))].slice(0,249);
 const rawExam=p.exam;p.exam=normalizeExam(rawExam)||rawExam;
 p.scoreScale=normalizeScoreScale(rawExam,p.scoreScale);
 for(const key of ['gpa','currentScore','target'])p[key]=p[key].replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/٫/g,'.');
 p.dailyMinutes=Math.min(600,Math.max(15,Math.round((Number(input.dailyMinutes)||60)/5)*5));
 if(Array.isArray(input.studyDays))p.studyDays=[...new Set(input.studyDays.map(Number).filter(n=>Number.isInteger(n)&&n>=0&&n<=6))];
 return p;
}
export function analyzeAssessment(answers,questions) {
 const breakdown={};let correct=0,answered=0;
 for(const q of questions){const category=q.category||'reading';breakdown[category]??={correct:0,total:0};breakdown[category].total++;
  if(Number.isInteger(answers[q.id])){answered++;if(answers[q.id]===q.answer){correct++;breakdown[category].correct++;}}
 }
 const ratio=questions.length?correct/questions.length:0;
 const level=ratio>=.85?{id:'advanced',label:'پیشرفته',range:'تمرین‌های چالشی'}:ratio>=.65?{id:'upper',label:'میانی رو به بالا',range:'تمرین‌های میانی و پیشرفته'}:ratio>=.4?{id:'intermediate',label:'میانی',range:'تقویت پایه و کاربرد'}:{id:'foundation',label:'پایه',range:'ساختن پایه زبان'};
 const weakest=Object.keys(breakdown).sort((a,b)=>breakdown[a].correct/breakdown[a].total-breakdown[b].correct/breakdown[b].total)[0]||'reading';
 return {correct,total:questions.length,answered,breakdown,level,weakest,at:new Date().toISOString()};
}
const activities={
 reading:['یک متن کوتاه بخوان و ایده اصلی را بنویس','در متن، شاهد پاسخ‌ها را پیدا کن','یک متن متناسب با سطح بخوان و خلاصه کن','واژه‌های جدید را در جمله مرور کن','درک مطلب زمان‌دار + تحلیل اشتباه‌ها','دو متن با موضوع مشابه را مقایسه کن','مرور دفترچه خطاهای درک مطلب'],
 listening:['یک فایل کوتاه گوش کن و نکته‌ها را ثبت کن','ابتدا بدون متن و بعد همراه متن گوش کن','از یک گفت‌وگو، اطلاعات کلیدی را یادداشت کن','یک قطعه کوتاه را جمله‌به‌جمله تکرار کن','شنیدار هدفمند و مرور پاسخ‌های اشتباه','یک فایل تازه در همان سطح گوش کن','مرور واژه‌ها و الگوهای شنیده‌شده'],
 writing:['یک بند با جمله موضوعی روشن بنویس','متن قبلی را از نظر انسجام بازنویسی کن','یک نظر را با دو دلیل توضیح بده','روی مثال و پشتیبانی از استدلال کار کن','نوشتار زمان‌دار؛ سپس بازخوانی متن','جمله‌های تکراری را بازنویسی کن','مرور خطاهای پرتکرار نوشتاری'],
 speaking:['درباره یک موضوع آشنا یک دقیقه صحبت کن','پاسخ خودت را ضبط و دوباره گوش کن','یک تجربه را با ترتیب زمانی تعریف کن','یک نظر را همراه با دلیل بیان کن','درباره یک تصویر یا ایده توضیح بده','به سؤال‌های تکمیلی پاسخ بلندتر بده','یک پاسخ قبلی را روان‌تر تکرار کن']};
export function makeWeeklyPlan(profile,result,start=localISO()) {
 const p=normalizeProfile(profile);if(!normalizeExam(p.exam))throw new Error('یکی از سه آزمون پشتیبانی‌شده را انتخاب کن.');if(!p.studyDays.length)throw new Error('حداقل یک روز مطالعه انتخاب کن.');
 const names=examSkills(p);
 const weak=result?.weakest==='vocabulary'||(result?.weakest==='grammar'&&!names.includes('grammar'))?'reading':result?.weakest;
 const days=Array.from({length:7},(_,i)=>{
  const date=addDays(start,i),day=new Date(date+'T12:00:00').getDay();
  if(!p.studyDays.includes(day))return {date,tasks:[],totalMinutes:0};
  let order=[...names.slice(i%names.length),...names.slice(0,i%names.length)];
  const count=Math.min(names.length,Math.floor(p.dailyMinutes/10)||1);
  if(weak&&order.includes(weak)&&(count>1||i===0))order=[weak,...order.filter(x=>x!==weak)];
  const selected=order.slice(0,count),units=p.dailyMinutes/5;
  const allocated=selected.map(()=>Math.floor(units/count));
  for(let j=0;j<units%count;j++)allocated[j]++;
  if(weak&&selected[0]===weak&&selected.length>1&&allocated[1]>1){allocated[0]++;allocated[1]--;}
  const tasks=selected.map((skill,j)=>({id:`${date}:${p.exam}:${skill}`,skill,title:examActivity(p,skill,i)||activities[skill]?.[i]||activities.reading[i],minutes:allocated[j]*5}));
  return {date,tasks,totalMinutes:p.dailyMinutes};
 });
 return {start,createdAt:new Date().toISOString(),exam:p.exam,scoreScale:p.scoreScale,target:p.target,dailyMinutes:p.dailyMinutes,days};
}
export function planStats(plan,completed={}) {
 const tasks=(plan?.days||[]).flatMap(d=>d.tasks||[]);const done=tasks.filter(t=>completed[t.id]);
 return {total:tasks.length,done:done.length,minutes:tasks.reduce((s,t)=>s+t.minutes,0),doneMinutes:done.reduce((s,t)=>s+t.minutes,0),percent:tasks.length?Math.round(done.length/tasks.length*100):0};
}
export function readiness(profile,resume=null) {
 const p=normalizeProfile(profile),gpa=Number(p.gpa),scale=Number(p.gpaScale);
 return [
 {id:'field',label:'رشته و مقطع هدف',ok:!!p.field.trim()&&!!p.degree,help:'رشته و مقطع را مشخص کن تا بررسی فرصت‌ها دقیق‌تر شود.'},
 {id:'visaFunds',label:'تمکن قابل ارائه به سفارت',ok:!!p.visaFunds.trim(),help:'مبلغ تمکن را جدا از بودجه شهریه ثبت کن.'},
 {id:'destinations',label:'مقصدهای من',ok:!!p.countryCode,help:'مقصد اصلی و مقصدهای دیگر را در پروفایل ثبت کن.'},
 {id:'budget',label:'بودجه و مقصد هدف',ok:!!p.budget.trim()&&!!p.country.trim(),help:'بودجه سالانه و مقصد ترجیحی را مشخص کن.'},
 {id:'cv',label:'رزومه',ok:p.cv.trim().length>=40||!!resume,help:'فایل PDF یا متن رزومه را از پروفایل اضافه کن.'},
 {id:'research',label:'علاقه و تجربه مرتبط',ok:p.research.trim().length>=10,help:'چند موضوع یا تجربه مرتبط با رشته هدف بنویس.'}
 ];
}
export function opportunityFit(profile,opportunity) {
 const p=normalizeProfile(profile),checks=[];
 if(opportunity.minScore!==''&&opportunity.minScore!=null){
  if(!p.currentScore||!opportunity.exam||normalizeExam(opportunity.exam)!==p.exam||normalizeScoreScale(opportunity.exam,opportunity.scoreScale)!==p.scoreScale)checks.push({label:'شرط زبان',status:'unknown',detail:'نوع آزمون و مقیاس نمره رسمی باید با شرط ثبت‌شده یکسان باشد.'});
  else checks.push({label:'شرط زبان',status:Number(p.currentScore)>=Number(opportunity.minScore)?'pass':'gap',detail:`نمره ثبت‌شده ${p.currentScore} / حداقل درج‌شده ${opportunity.minScore}`});
 }
 if(opportunity.minGpa!==''&&opportunity.minGpa!=null){
  if(!p.gpa||!opportunity.gpaScale||Number(p.gpaScale)!==Number(opportunity.gpaScale))checks.push({label:'معدل',status:'unknown',detail:'معدل با مقیاس یکسان در دسترس نیست.'});
  else checks.push({label:'معدل',status:Number(p.gpa)>=Number(opportunity.minGpa)?'pass':'gap',detail:`معدل ${p.gpa} / حداقل درج‌شده ${opportunity.minGpa}`});
 }
 const label=checks.some(c=>c.status==='gap')?'کسری در شرایط ثبت‌شده':!checks.length||checks.some(c=>c.status==='unknown')?'نیازمند بررسی':'شرایط ثبت‌شده تأمین است';
 return {label,status:checks.some(c=>c.status==='gap')?'gap':!checks.length||checks.some(c=>c.status==='unknown')?'unknown':'pass',checks};
}
export function safeUrl(value) {try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)?url.href:'';}catch{return '';}}
export function daysUntil(value,today=localISO()) {if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return null;return Math.round((new Date(value+'T12:00:00')-new Date(today+'T12:00:00'))/86400000);}
export function validateImport(value,questions=[],options={}) {
 if(!value||value.schemaVersion!==VERSION||!value.profile||!Array.isArray(value.opportunities)||!Array.isArray(value.savedResources))throw new Error('این فایل، پشتیبان معتبر مسیرا نیست.');
 if(value.opportunities.length>500)throw new Error('تعداد فرصت‌ها بیش از حد مجاز است.');
 const state=freshState();state.profile=normalizeProfile(value.profile);
 state.opportunities=value.opportunities.map(o=>({id:String(o.id||uid()).slice(0,100),title:String(o.title||'فرصت بدون عنوان').slice(0,300),institution:String(o.institution||'').slice(0,300),country:String(o.country||'').slice(0,100),kind:['program','professor','funding','embassy'].includes(o.kind)?o.kind:'program',degree:String(o.degree||''),url:safeUrl(o.url),deadline:/^\d{4}-\d{2}-\d{2}$/.test(o.deadline||'')?o.deadline:'',notes:String(o.notes||'').slice(0,10000),stage:['saved','preparing','submitted','result'].includes(o.stage)?o.stage:'saved',exam:normalizeExam(o.exam)||String(o.exam||'').slice(0,100),scoreScale:normalizeScoreScale(o.exam,o.scoreScale),minScore:String(o.minScore??''),minGpa:String(o.minGpa??''),gpaScale:String(o.gpaScale??''),funding:String(o.funding||'unknown'),createdAt:String(o.createdAt||new Date().toISOString())}));
 state.vocabulary=normalizeVocabulary(value.vocabulary);
 state.savedResources=value.savedResources.filter(x=>typeof x==='string').slice(0,100);
 state.bookAnswers=normalizeBookAnswers(value.bookAnswers);
 if(Array.isArray(value.studySources))state.studySources=value.studySources.filter(s=>s&&typeof s.id==='string'&&typeof s.title==='string'&&['reading','listening','writing','speaking'].includes(s.skill)&&Number(s.from)>0&&Number(s.to)>=Number(s.from)&&Number(s.to)<=10000&&Number(s.minutesPerPage)>=5&&Number(s.minutesPerPage)<=120).slice(0,40).map(s=>({id:s.id.slice(0,100),title:s.title.slice(0,200),exam:String(s.exam||'').slice(0,100),skill:s.skill,...(typeof s.libraryId==='string'&&/^[a-f0-9-]{36}$/.test(s.libraryId)?{libraryId:s.libraryId}:{}),from:Math.round(s.from),to:Math.round(s.to),minutesPerPage:Math.round(Number(s.minutesPerPage)/5)*5}));
 if(value.assessment&&typeof value.assessment==='object'){
  const a=value.assessment;state.assessment.answers=Object.fromEntries(Object.entries(a.answers||{}).filter(([id,answer])=>/^q([1-9]|1\d|20)$/.test(id)&&Number.isInteger(answer)&&answer>=0&&answer<=3));
  state.assessment.index=Math.min(19,Math.max(0,Number.isInteger(a.index)?a.index:0));state.assessment.startedAt=typeof a.startedAt==='string'?a.startedAt:null;
  if(a.result&&questions.length&&questions.every(q=>Number.isInteger(state.assessment.answers[q.id])))state.assessment.result=analyzeAssessment(state.assessment.answers,questions);
 }
 if(value.plan&&Array.isArray(value.plan.days)&&value.plan.days.length<=31&&value.plan.days.every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d.date||'')&&Array.isArray(d.tasks)&&d.tasks.length<=10&&d.tasks.every(t=>typeof t.id==='string'&&typeof t.title==='string'&&Object.keys(SKILLS).includes(t.skill)&&Number.isFinite(t.minutes)&&t.minutes>0&&t.minutes<=600)))state.plan={...value.plan,days:value.plan.days.map(d=>({...d,totalMinutes:d.tasks.reduce((s,t)=>s+t.minutes,0)}))};
 if(value.completed&&typeof value.completed==='object')state.completed=Object.fromEntries(Object.entries(value.completed).filter(([k,v])=>typeof v==='string'&&k.length<200));
 if(value.mock&&Array.isArray(value.mock.history)){
  state.mock.history=value.mock.history.filter(r=>r&&['reading','writing'].includes(r.kind)&&typeof r.id==='string'&&typeof r.at==='string').slice(0,50).map(r=>r.kind==='writing'?{id:r.id,kind:r.kind,at:r.at,text:String(r.text||'').slice(0,30000),words:Number(r.words)||0,paragraphs:Number(r.paragraphs)||0,expired:!!r.expired}:{id:r.id,kind:r.kind,at:r.at,correct:Math.min(8,Math.max(0,Number(r.correct)||0)),total:8,answered:Math.min(8,Math.max(0,Number(r.answered)||0)),answers:Object.fromEntries(Object.entries(r.answers||{}).filter(([id,a])=>/^m[0-7]$/.test(id)&&Number.isInteger(a)&&a>=0&&a<=3)),expired:!!r.expired});
  const a=value.mock.active;if(options.restoreActive&&a&&['reading','writing'].includes(a.kind)&&Number.isFinite(a.endsAt))state.mock.active=a.kind==='writing'?{kind:'writing',startedAt:Number(a.startedAt)||Date.now(),endsAt:a.endsAt,text:String(a.text||'').slice(0,30000)}:{kind:'reading',startedAt:Number(a.startedAt)||Date.now(),endsAt:a.endsAt,index:Math.min(7,Math.max(0,Number(a.index)||0)),answers:Object.fromEntries(Object.entries(a.answers||{}).filter(([id,v])=>/^m[0-7]$/.test(id)&&Number.isInteger(v)&&v>=0&&v<=3))};
 }
 if(value.languageDraft&&typeof value.languageDraft.id==='string'&&value.languageDraft.id.length<=100){
  const d=value.languageDraft;state.languageDraft={id:d.id,texts:Array.isArray(d.texts)?d.texts.slice(0,2).map(t=>String(t).slice(0,15000)):[],answers:{}};
  for(const skill of ['reading','listening'])state.languageDraft.answers[skill]=Object.fromEntries(Object.entries(d.answers?.[skill]||{}).filter(([id,v])=>/^[rl]([0-9]|1[01])$/.test(id)&&Number.isInteger(v)&&v>=0&&v<=3));
 }
 state.events=Array.isArray(value.events)?value.events.filter(e=>e&&typeof e.text==='string'&&typeof e.at==='string').slice(0,30):[];return state;
}
