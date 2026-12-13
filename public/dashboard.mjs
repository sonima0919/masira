import {planStats} from './core.mjs';
import {countryInfo} from './countries.mjs';
import {includesLanguage, includesMigration, SELF_LEVELS} from './onboarding.mjs';

const paths = {language:'آمادگی آزمون زبان', migration:'مهاجرت تحصیلی', both:'زبان و مهاجرت تحصیلی'};
const skillLabels = {listening:'شنیدار', reading:'درک مطلب', writing:'نوشتار', speaking:'گفتار'};

function link(label,route,escape) {
 return `<a class="dashboard-link" href="#${route}" data-nav aria-label="${escape(label)}">${escape(label)}</a>`;
}

function button(label,action,escape) {
 return `<button class="dashboard-link" type="button" data-action="${action}">${escape(label)}</button>`;
}

function card(kind,title,icon,action,body,{esc,I}) {
 return `<section class="dashboard-card dashboard-${kind}" aria-labelledby="dashboard-${kind}-title">
  <header class="dashboard-card-head"><span class="dashboard-card-icon" aria-hidden="true">${I(icon)}</span>
  <h2 id="dashboard-${kind}-title">${esc(title)}</h2>${action}</header>${body}</section>`;
}

function profileCard(profile,hasLanguage,hasMigration,h) {
 const {esc,num,fmt,degrees}=h;
 const destination=countryInfo(profile.countryCode||profile.country)?.name||profile.country;
 const degree=degrees[profile.degree]?.split(' · ')[0];
 const fields=[['مسیر انتخابی',paths[profile.service]],
  ...(hasLanguage?[
   ['آزمون هدف',profile.exam],
   ['نمرهٔ هدف',profile.target===''?'':num(profile.target)],
   ['زمان مطالعه',`${num(profile.dailyMinutes)} دقیقه · ${num(profile.studyDays.length)} روز`],
   ['تاریخ آزمون',profile.examDate?fmt(profile.examDate,{year:'numeric',month:'short',day:'numeric'}):''],
  ]:[]),
  ...(hasMigration?[
   ['رشته و مقطع',[profile.field,degree].filter(Boolean).join(' · ')],
   ['مقصد تحصیلی',destination],
  ]:[]),
 ].filter(([,value])=>value);
 const body=`<p class="dashboard-profile-name"><bdi>${esc(profile.name||'داوطلب')}</bdi></p>
  <dl class="dashboard-profile-fields">${fields.map(([label,value])=>`<div><dt>${esc(label)}</dt><dd dir="auto">${esc(value)}</dd></div>`).join('')}</dl>`;
 return card('profile',hasLanguage?'هدف و تنظیمات مطالعه':'هدف تحصیلی','target',link('ویرایش اطلاعات','profile',esc),body,h);
}

function assessmentCard(view,hasLanguage,hasMigration,h) {
 const {esc,num,fmt}=h,{state,assessment,report,loading,error,aiTrial,canPrepare}=view;
 const selfLevel=state.profile.levelMethod==='known'&&Object.hasOwn(SELF_LEVELS,state.profile.selfLevel)?state.profile.selfLevel:'';
 const practiceLevel=state.assessment.result?.level?.label;
 const level=assessment?.level||selfLevel||practiceLevel||'—';
 const source=assessment?.level?'برآورد هوش مصنوعی':selfLevel?'خوداظهاری داوطلب':practiceLevel?'آزمون کوتاه پایه':'سطح ثبت نشده';
 const activity=assessment?.skills||[];
 const value=item=>item.marks?`${num(item.marks.correct)} از ${num(item.marks.total)}`:item.score!=null?`${num(item.score)} از ${num(item.maxScore)}`:item.level||'—';
 const marks=activity.length?`<dl class="dashboard-skill-scores">${activity.map(item=>`<div><dt>${skillLabels[item.skill]}</dt><dd dir="auto">${esc(value(item))}</dd></div>`).join('')}</dl>`:
  `<p class="dashboard-muted">${loading?'در حال دریافت ارزیابی…':error?'دریافت ارزیابی ممکن نشد.':'تخمین هوش مصنوعی ثبت نشده است.'}</p>`;
 const language=hasLanguage?`<div class="dashboard-level"><strong dir="auto">${esc(level)}</strong><div><span>سطح زبان</span><small>${source}</small></div>${assessment?.updatedAt?`<time datetime="${esc(assessment.updatedAt)}">${fmt(assessment.updatedAt)}</time>`:''}</div>${marks}`:'';
 const migration=hasMigration&&(!hasLanguage||report||canPrepare)?`<div class="dashboard-report-line"><div><strong>ارزیابی رزومه</strong><p class="dashboard-report-summary">${esc(report?.report?.summary||'گزارش مسیر ثبت نشده است.')}</p></div>${report?button('گزارش مسیر','dashboard-report',esc):canPrepare?button('آماده‌سازی گزارش','prepare-dashboard',esc):''}</div>`:'';
 return card('assessment',hasLanguage?'سطح و ارزیابی':'ارزیابی مسیر','target',hasLanguage?link('تعیین سطح','assessment',esc):'',language+migration+
  (aiTrial&&!activity.length&&!report?`<div class="dashboard-trial">${button('خروجی آزمایشی هوش مصنوعی','ai-trial',esc)}</div>`:''),h);
}

function activityCard(view,hasLanguage,h) {
 const {esc,num}=h,{state,attempts,error,demo}=view;
 const applications=state.opportunities.filter(item=>item.kind==='program'||item.kind==='professor');
 const display=hasLanguage?attempts:{total:applications.length,completed:applications.filter(p=>p.stage==='result').length,inProgress:applications.filter(p=>p.stage==='submitted').length};
 const labels=hasLanguage?['نوبت ثبت‌شده','تکمیل‌شده','در حال انجام']:['پرونده','دارای نتیجه','ارسال‌شده'];
 const values=display?[display.total,display.completed,display.inProgress]:[];
 const body=`<dl class="dashboard-attempt-totals">${labels.map((label,index)=>`<div><dt>${label}</dt><dd>${values[index]!=null?num(values[index]):'—'}</dd></div>`).join('')}</dl>
  ${hasLanguage&&!display?`<p class="dashboard-muted">${demo?'آمار نوبت‌ها با ورود به حساب در دسترس است.':error?button('تلاش دوباره','dashboard-refresh',esc):'در حال دریافت آمار…'}</p>`:''}`;
 return card('activity',hasLanguage?'آزمون و تمرین':'پیگیری اپلای',hasLanguage?'clock':'board',
  hasLanguage?link('تست و تمرین','cambridge',esc):link('پرونده‌ها','migration?tab=applications',esc),body,h);
}

function todayStudy(state,today) {
 const exam=state.profile.exam;
 const day=!state.plan.exam||state.plan.exam===exam?state.plan.days.find(item=>item.date===today):null;
 return {day,tasks:day?.tasks||[],hasSource:state.studySources.some(source=>source.exam===exam)};
}

function todayCard(view,study,h) {
 const {esc,I,num}=h,{state,today}=view;
 if(!study){
  const due=state.opportunities.filter(item=>item.deadline===today);
  const body=due.length?`<p class="dashboard-today-summary">${num(due.length)} مورد برای امروز</p><ul class="dashboard-tasks">${due.slice(0,4).map(item=>`<li class="dashboard-deadline" title="${esc(item.title)}" dir="auto">${esc(item.title)}</li>`).join('')}</ul>`:'<p class="dashboard-empty">برای امروز موعدی ثبت نشده است.</p>';
  return card('today','امروز','calendar',link('مهاجرت من','migration',esc),body,h);
 }

 const {day,tasks,hasSource}=study;
 const stats=planStats({days:day?[day]:[]},state.completed);
 const action=day?link('برنامهٔ هفته','plan',esc):hasSource?link('ساخت برنامهٔ مطالعه','plan',esc):link('انتخاب منبع','resources',esc);
 const empty=day?'امروز در برنامه‌ات روز استراحت است.':hasSource?'برای امروز برنامه‌ای ثبت نشده است.':'برای ساخت برنامه، منبع مطالعه را انتخاب کن.';
 const body=tasks.length?`<div class="dashboard-today-summary"><strong>${num(stats.done)} از ${num(stats.total)} فعالیت انجام شده</strong><span>${I('clock')} ${num(stats.minutes)} دقیقه مطالعه</span></div>
  <progress class="dashboard-progress" value="${stats.done}" max="${stats.total}" aria-label="پیشرفت برنامهٔ امروز"></progress>
  <ul class="dashboard-tasks">${tasks.slice(0,5).map(task=>`<li><label class="dashboard-task ${state.completed[task.id]?'done':''}"><input type="checkbox" data-task="${esc(task.id)}" ${state.completed[task.id]?'checked':''} aria-label="ثبت انجام: ${esc(task.title)}"><span title="${esc(task.title)}" dir="auto">${esc(task.title)}</span><small>${num(task.minutes)} دقیقه</small></label></li>`).join('')}</ul>
  ${tasks.length>5?link(`${num(tasks.length-5)} فعالیت دیگر`,'plan',esc):''}`:`<div class="dashboard-empty"><span aria-hidden="true">${I(day?'moon':'calendar')}</span><p>${empty}</p></div>`;
 return card('today','برنامهٔ امروز','calendar',action,body,h);
}

function nextAction(view,study) {
 if(!study)return {
  title:'درخواست‌های تحصیلی‌ات را پیگیری کن',
  body:'پرونده‌ها و موعدهایت را در یک جا ببین.',
  route:'migration?tab=applications',label:'دیدن پرونده‌ها',icon:'board'
 };
 const next=study.tasks.find(task=>!view.state.completed[task.id]);
 if(next)return {
  title:'ادامهٔ برنامهٔ امروز',body:next.title,route:'plan',label:'باز کردن برنامه',icon:'calendar'
 };
 if(study.tasks.length)return {
  title:'برنامهٔ امروز را کامل کردی',body:'می‌توانی برنامهٔ نوبت بعد یا تمرین‌های آزمون را ببینی.',
  route:'plan',label:'دیدن برنامهٔ هفته',icon:'calendar'
 };
 if(study.hasSource)return {
  title:study.day?'امروز روز استراحت است':'نوبت مطالعه‌ات را تنظیم کن',
  body:study.day?'برنامهٔ هفته نشان می‌دهد چه زمانی دوباره مطالعه می‌کنی.':'منابع انتخاب‌شده‌ات آماده‌اند. زمان‌بندی را در برنامهٔ مطالعه تنظیم کن.',
  route:'plan',label:'باز کردن برنامه',icon:'calendar'
 };
 return {
  title:'مطالعه را از یک کتاب شروع کن',
  body:'برای تمرین صفحه‌به‌صفحه یک کتاب باز کن یا آن را به برنامهٔ مطالعه اضافه کن.',
  route:'resources',label:'باز کردن کتابخانه',icon:'book'
 };
}

function startPanel(view,study,h) {
 const {esc,I}=h,next=nextAction(view,study);
 return `<section class="dashboard-start-panel" aria-labelledby="dashboard-start-title">
  <div class="dashboard-start-copy">
   ${study?`<span class="dashboard-exam-name">${I('graduation')} <bdi>${esc(view.state.profile.exam)}</bdi></span>`:''}
   <h2 id="dashboard-start-title">${esc(next.title)}</h2>
   <p dir="auto">${esc(next.body)}</p>
   <a class="dashboard-primary" href="#${next.route}" data-nav>${I(next.icon)}<span>${next.label}</span>${I('chevron')}</a>
  </div>
  <div class="dashboard-start-visual" aria-hidden="true"></div>
 </section>`;
}

function shortcuts(hasLanguage,hasMigration,{I}) {
 const entries=[
  ...(hasLanguage?[
   ['resources','book','کتابخانه','کتاب‌ها و تمرین‌های صفحه‌به‌صفحه'],
   ['plan','calendar','برنامهٔ مطالعه','زمان‌بندی و فعالیت‌های هفته'],
   ['cambridge','headphones','تست و تمرین','آزمون‌ها و تمرین مهارت‌ها']
  ]:[]),
  ...(hasMigration?[['migration','graduation','مهاجرت تحصیلی','مسیر تحصیلی و پیگیری اپلای']]:[])
 ];
 if(entries.length<2)return '';
 return `<nav class="dashboard-shortcuts" aria-label="دسترسی سریع داشبورد">
  ${entries.map(([route,icon,title,description])=>`<a class="dashboard-shortcut" href="#${route}" data-nav>
   <span class="dashboard-shortcut-icon" aria-hidden="true">${I(icon)}</span>
   <span><strong>${title}</strong><small>${description}</small></span><span class="dashboard-shortcut-arrow" aria-hidden="true">${I('chevron')}</span>
  </a>`).join('')}
 </nav>`;
}

export function renderDashboard(view,h) {
 const {esc,fmt,I}=h;
 const language=includesLanguage(view.state.profile.service),migration=includesMigration(view.state.profile.service);
 const study=language?todayStudy(view.state,view.today):null;
 return `<div class="dashboard-overview">
  <header class="dashboard-heading"><h1>داشبورد من</h1><div class="dashboard-heading-meta">${view.demo?'<button class="dashboard-demo" type="button" data-action="demo-next-view" aria-label="حالت آزمایشی، بخش بعدی پیش‌نمایش" title="حالت آزمایشی">بخش بعدی</button>':''}
  <time datetime="${esc(view.today)}">${I('calendar')} ${fmt(view.today,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</time></div></header>
  ${startPanel(view,study,h)}
  ${shortcuts(language,migration,h)}
  <div class="dashboard-grid">
   ${todayCard(view,study,h)}
   ${assessmentCard(view,language,migration,h)}
   ${activityCard(view,language,h)}
   ${profileCard(view.state.profile,language,migration,h)}
  </div>
 </div>`;
}
