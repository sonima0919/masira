import {STORAGE_KEY,uid,SKILLS,EXAMS,WEEKDAYS,freshState,normalizeProfile,localISO,addDays,analyzeAssessment,makeWeeklyPlan,planStats,readiness,opportunityFit,safeUrl,daysUntil,validateImport} from './core.mjs';
import {QUESTIONS,RESOURCES,MOCK_PASSAGE,MOCK_QUESTIONS,WRITING_PROMPT} from './data.mjs';
import {SERVICES,includesLanguage,includesMigration,latinName,accountInputError,normalizePhone,selectedProfile,LEVEL_METHODS,SELF_LEVELS,levelInputError,registrationRoute} from './onboarding.mjs';
import {DEMO_KEY,demoProfile,demoState} from './demo.mjs';
import {examInfo,normalizeExam,normalizeScoreScale,scoreInfo,examSkills,examScoreError} from './exams.mjs';
import {COUNTRIES,countryInfo,countryCurrency,currencyName,migrationInputError} from './countries.mjs';
import {signupPanels,panelError} from './flow.mjs';
import {makeSourcePlan,normalizeSources} from './source-plan.mjs';
import {sectionParts,hasPracticeAnswer,practiceProgress,cleanHighlights,mergePracticeForm,practiceOptionValue,practiceOptionText,practiceOptionCode,practiceOptionLabel,practiceTextSegments,practiceTextSources} from './practice-core.mjs';
import {demoPracticeSession} from './practice-demo.mjs';
import {renderNativeFigure} from './source-figures.mjs';
import {normalizeVocabulary,reviewVocabulary} from './vocabulary.mjs';
import {createSpeakingCapture} from './speaking-recorder.mjs';
import {speakingPartPolicy,speakingPartClock} from './speaking-timing.mjs';
import {attemptsForExam,skillState,filterExamCatalog,personalExamStatistics,selectedExamSections,preflightSteps,examReviewRows,reviewBreakdown} from './exam-center.mjs';
import {renderExamCatalog,renderExamDetail,renderExamPreflight} from './exam-center-ui.mjs';
import {renderCambridgeLibrary} from './cambridge-library.mjs';
import {renderDashboard} from './dashboard.mjs';
import {CAMBRIDGE_EXAMS,MASIRA_FOR_NIMA} from './cambridge-focus.mjs';
import {mountCambridgePlayer,unmountCambridgePlayer} from './cambridge-player-ui.mjs';
import {STUDY_BOOKS} from './study-books/catalog.mjs';
import {bookRoute,bookPage,renderBookReader,checkBookAnswer,resetBookFeedback,closeBookTranscript,toggleBookTranscript} from './book-library.mjs';
import {createBookVoiceController} from './book-voice.mjs';

const paths={
 pause:'<path d="M8 4v16M16 4v16"/>',play:'<path d="m7 4 13 8-13 8V4Z"/>',
 logout:'<path d="M9 4H4v16h5M9 12h12m-4-4 4 4-4 4"/>',
 dashboard:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
 route:'<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h7a4 4 0 0 1 0 8H9a4 4 0 0 0 0 8h8"/>',
 book:'<path d="M12 5v15M12 5c-4-3-8-2-9-1v14c3-1 6-1 9 2 3-3 6-3 9-2V4c-1-1-5-2-9 1Z"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6M17 2v6M3 11h18M8 15h1M15 15h1M8 18h1"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 graduation:'<path d="m2 8 10-5 10 5-10 5L2 8Zm4 3v6c4 3 8 3 12 0v-6M22 8v8"/>',
 doc:'<path d="M5 3h9l5 5v13H5V3Zm9 0v6h5M8 13h8M8 17h6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
 user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
 fund:'<path d="M3 7h18v13H3V7Zm2 0V4h14v3M16 11h5v5h-5v-5Z"/>',
 spark:'<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z"/>',
 bars:'<path d="M5 20v-7M12 20V4M19 20V9M2 21h20"/>',
 shield:'<path d="m12 2 9 4v6c0 5-5 8-9 10-4-2-9-5-9-10V6l9-4Z"/><path d="m8 12 3 3 5-6"/>',
 arrow:'<path d="M20 12H4m6-6-6 6 6 6"/>',
 chevron:'<path d="m15 5-7 7 7 7"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 check:'<path d="m5 12 4 4L19 6"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 8.5a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1-1.5 2.5M12 17h.01"/>',
 bookmark:'<path d="M6 3h12v18l-6-4-6 4V3Z"/>',
 pen:'<path d="m14 5 5 5M4 20l5-1L21 7l-5-5L4 14v6Z"/>',
 headphones:'<path d="M4 14v-3a8 8 0 0 1 16 0v3"/><rect x="2" y="12" width="5" height="8" rx="2"/><rect x="17" y="12" width="5" height="8" rx="2"/>',
 compass:'<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6 6-2Z"/>',
 globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 external:'<path d="M14 3h7v7M21 3 10 14M10 3H4v17h17v-6"/>',
 settings:'<path d="m9 3-1 3-3 1v4l-2 1 2 3v4l3 1 1 3h6l1-3 3-1v-4l2-3-2-1V7l-3-1-1-3H9Z"/><circle cx="12" cy="13" r="3"/>',
 upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6"/>',
 download:'<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>',
 trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 board:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18M15 3v18M5 7h2M11 7h2M17 7h2M5 11h2M11 11h2"/>',
 pin:'<path d="M19 10c0 6-7 11-7 11S5 16 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
 refresh:'<path d="M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5M4 16a8 8 0 0 0 14 3l3-3m0 5v-5h-5"/>',
 moon:'<path d="M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z"/>',
 print:'<path d="M7 8V3h10v5M7 16H3V9h18v7h-4M7 13h10v8H7v-8Z"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
 mail:'<rect x="2" y="5" width="20" height="15" rx="2"/><path d="m2 7 10 7L22 7"/>',
 mic:'<rect x="8" y="2" width="8" height="13" rx="4"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>'
};
const I=(name)=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]||paths.spark}</svg>`;
const esc=(v='')=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>new Intl.NumberFormat('fa-IR').format(Number(v)||0);
const fmt=(iso,opts={day:'numeric',month:'long'})=>{try{return new Date((String(iso).length===10)?iso+'T12:00:00':iso).toLocaleDateString('fa-IR',opts);}catch{return '—';}};
const tag=(text,cls='')=>`<span class="tag ${cls}">${esc(text)}</span>`;
const btn=(label,action,icon='arrow',cls='primary',attrs='')=>`<button type="button" class="btn ${cls}" data-action="${action}" aria-label="${esc(label)}" ${attrs}>${I(icon)}<span>${esc(label)}</span></button>`;
const linkBtn=(label,route,icon='arrow',cls='primary')=>`<a class="btn ${cls}" href="#${route}" data-nav aria-label="${esc(label)}">${I(icon)}<span>${esc(label)}</span></a>`;
const tile=(name,cls='')=>`<div class="icon-tile ${cls}">${I(name)}</div>`;
const option=(value,label,current)=>`<option value="${esc(value)}" ${String(value)===String(current)?'selected':''}>${esc(label)}</option>`;
const errorSlot=()=>'<div class="form-error" role="alert" data-form-error></div>';
const STAGES={saved:'ذخیره‌شده',preparing:'در حال آماده‌سازی',submitted:'ارسال‌شده',result:'نتیجه و پیگیری'};
const KINDS={program:'رشته و برنامه',professor:'استاد و گروه',funding:'بورسیه و فاند',embassy:'پیگیری سفارت'};
const EMBASSY_STAGES={saved:'برنامه‌ریزی',preparing:'آماده‌سازی مدارک',submitted:'ثبت یا مراجعه',result:'نتیجه'};
const TRACKS={applications:{label:'اپلای',add:'افزودن پروندهٔ اپلای',kind:'program',icon:'graduation'},funding:{label:'بورسیه',add:'افزودن بورسیه',kind:'funding',icon:'fund'},embassy:{label:'سفارت',add:'افزودن پیگیری سفارت',kind:'embassy',icon:'calendar'}};
const trackingTab=kind=>kind==='embassy'||kind==='funding'?kind:'applications';
const trackingStages=kind=>kind==='embassy'?EMBASSY_STAGES:STAGES;
const GOALS={study:'مهاجرت تحصیلی',research:'پژوهش و دکتری',work:'مسیر کاری'};
const DEGREES={bachelor:'کارشناسی · Bachelor’s degree',master:'کارشناسی ارشد · Master’s degree',phd:'دکترا · PhD'};
const NAV=[['dashboard','داشبورد من','dashboard','داشبورد'],['plan','برنامه مطالعه','calendar','برنامه'],['resources','کتابخانه منابع','book','منابع'],['cambridge','تست و تمرین','headphones','تمرین'],['migration','مهاجرت من','graduation','مهاجرت']];
const PAGE_TITLES={assessment:'تعیین سطح زبان',mock:'تست و تمرین',profile:'اطلاعات حساب',settings:'مدیریت حساب'};
const LANGUAGE_PAGES=new Set(['assessment','plan','resources','mock','cambridge']);
function activeNav(){return NAV;}
const routeName=()=>location.hash.slice(1).split('?')[0]||'dashboard';
const routeParams=()=>new URLSearchParams(location.hash.split('?')[1]||'');
const pageTitle=route=>NAV.find(([id])=>id===route)?.[1]||PAGE_TITLES[route]||'maseera';
const isPracticeRoute=()=>['mock','cambridge'].includes(routeName());
const practiceRoute=()=>routeName()==='cambridge'?'cambridge':'mock';
const cambridgeExam=()=>CAMBRIDGE_EXAMS.includes(ui.cambridgeExam)?ui.cambridgeExam:MASIRA_FOR_NIMA.defaultExam;
const practiceScope=()=>practiceRoute()==='cambridge'?'cambridge:'+cambridgeExam():'mock';
const usesCambridgePreset=session=>session?.visualBuilder===true||practiceRoute()==='cambridge'||CAMBRIDGE_EXAMS.includes(session?.exam)&&/^cambridge-\d+-(?:academic|general)-test-/.test(session?.examId||'');
function ensurePracticeCatalogScope(){const scope=practiceScope();if(!ui.practiceCatalogScope&&scope==='mock'){ui.practiceCatalogScope=scope;return;}if(ui.practiceCatalogScope===scope)return;ui.practiceCatalogScope=scope;ui.practiceLoaded=false;ui.practiceCatalog={exams:[],attempts:[]};ui.practiceSelectedExam='';ui.practiceDetailTab='test';ui.practicePreflight=null;ui.practiceError='';ui.practiceCollectionFilter='all';ui.practiceSkill=scope.startsWith('cambridge:')?MASIRA_FOR_NIMA.defaultSkill:'';}

let state=freshState(),storageWorks=true;
const ui={resourceEntries:[],resourceLoaded:false,resourceLoading:false,resourceError:'',resourceProfileExam:'',resourceQuery:'',resourceSkill:'all',resourceExam:'all',resourceSaved:false,profileTab:'profile',mockTab:'practice'};
let lastRoute='',dialogReturnFocus=null;
function save(){return saveAccount();}
function logEvent(text){state.events.unshift({id:uid(),text,at:new Date().toISOString()});state.events=state.events.slice(0,30);}
function toast(text,error=false){const el=document.createElement('div');el.className='toast'+(error?' error':'');el.innerHTML=I(error?'info':'check')+`<span>${esc(text)}</span>`;document.querySelector('#toasts').append(el);setTimeout(()=>el.remove(),4500);}
function go(name){closeDialog();if(routeName()===name)render();else location.hash=name;}
function heading(title,sub,actions='',eyebrow='مسیر شخصی تو، قدم‌به‌قدم'){return `<header class="page-heading"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div><div class="actions">${actions}</div></header>`;}
function empty(title,copy,action='',icon='compass',compact=false){return `<div class="empty ${compact?'compact':''}">${tile(icon)}<h3>${esc(title)}</h3><p>${esc(copy)}</p>${action}</div>`;}
function notice(text,type=''){return `<div class="notice ${type}">${I('info')}<span>${esc(text)}</span></div>`;}
function shell(content,route){
 const p=state.profile,dashboardPage=route==='dashboard',active=route==='mock'?'cambridge':route;
 return `<div class="sidebar-overlay" data-action="close-menu"></div>
 <aside class="app-sidebar" id="sidebar" aria-label="منوی اصلی">
  <button type="button" class="icon-btn drawer-close" data-action="close-menu" aria-label="بستن منو">${I('close')}</button>
  <a class="brand" href="#dashboard" data-nav><img src="/assets/mark.svg" alt=""><div class="brand-name" dir="ltr">maseera</div></a>
  <nav>${activeNav().map(([id,label,icon])=>`<a class="nav-item ${active===id?'active':''}" href="#${id}" data-nav ${active===id?'aria-current="page"':''}>${I(icon)}<span>${label}</span></a>`).join('')}</nav>
 </aside>
 <div class="shell${dashboardPage?' dashboard-shell':''}">
  <header class="topbar">
   <button class="icon-btn mobile-menu" data-action="toggle-menu" aria-label="باز کردن منو" aria-controls="sidebar" aria-expanded="false">${I('menu')}</button>
   <div class="breadcrumb"><span>فضای شخصی من</span>${I('chevron')}<strong>${pageTitle(route)}</strong></div>
   <div class="top-actions">
    <form id="global-search" class="search-form" role="search">${I('search')}<input name="query" type="search" placeholder="جست‌وجو در maseera…" aria-label="جست‌وجو در maseera"></form>
    <button class="icon-btn help-top" data-action="guide" aria-label="راهنمای استفاده">${I('help')}</button>
    ${isGuest()?'<a class="btn sm" href="/?account=1">ورود به حساب</a>':''}
    <div class="top-divider"></div>
    <a class="avatar" href="#settings" data-nav aria-label="مدیریت حساب">${esc(p.name.trim()[0]||'م')}</a>
   </div>
  </header>
  <main class="main${dashboardPage?' dashboard-main':''}" id="main" tabindex="-1">
   ${account.demo&&!dashboardPage?demoBanner():''}${!storageWorks?notice('اطلاعات این جلسه ذخیره نمی‌شود. برای نگه‌داشتن آن‌ها دسترسی ذخیره‌سازی مرورگر را فعال کن.','amber'):''}
   ${content}${dashboardPage?'':'<footer class="footer"><span>مسیرا؛ یک مسیر روشن برای زبان و آینده</span><span data-sync-status>متصل به حساب</span></footer>'}
  </main>
 </div>
 <nav class="bottom-nav" aria-label="دسترسی سریع">${activeNav().map(([id,label,icon,short])=>`<a class="${active===id?'active':''}" href="#${id}" data-nav aria-label="${label}" ${active===id?'aria-current="page"':''}>${I(icon)}<span>${short}</span></a>`).join('')}</nav>`;
}
function taskRow(t){const done=!!state.completed[t.id];return `<label class="task ${done?'done':''}"><input type="checkbox" class="task-check" data-task="${esc(t.id)}" ${done?'checked':''} aria-label="ثبت انجام: ${esc(t.title)}"><span class="task-main"><span class="task-title">${esc(t.title)}</span><span class="task-detail">${esc(SKILLS[t.skill])}</span></span><span class="task-time">${I('clock')}${num(t.minutes)} دقیقه</span></label>`;}
function dashboard(){
 const today=localISO(),overview=ui.dashboardOverview?.exam===state.profile.exam?ui.dashboardOverview:null;
 ui.dashboardDate=today;
 return renderDashboard({
  state,today,demo:account.demo,report:ui.aiReports.find(record=>record.task==='dashboard'),
  attempts:overview?.attempts,assessment:overview?.assessment,loading:!account.demo&&!overview&&!ui.dashboardError,error:ui.dashboardError,
  aiTrial:!account.demo&&account.aiTrial&&!assessmentReady()&&!account.aiConfigured,canPrepare:!account.demo&&account.aiConfigured&&!ui.autoPreparing,
 },{esc,I,num,fmt,degrees:DEGREES});
}
async function loadDashboardOverview(){
 const exam=state.profile.exam,user=account.user?.userId;
 if(!user||account.demo||ui.dashboardRequest?.exam===exam)return;
 const request={exam};ui.dashboardRequest=request;ui.dashboardExam=exam;ui.dashboardError='';
 try{
  const data=await api('/api/dashboard?exam='+encodeURIComponent(exam));
  if(ui.dashboardRequest===request&&account.user?.userId===user)ui.dashboardOverview={...data,exam};
 }catch(error){if(ui.dashboardRequest===request)ui.dashboardError=error.message;}
 finally{if(ui.dashboardRequest===request){ui.dashboardRequest=null;if(routeName()==='dashboard')render();}}
}
function updateDashboardDate(){
 if(account.registered&&routeName()==='dashboard'&&ui.dashboardDate&&localISO()!==ui.dashboardDate)render();
}
function migrationResultCard(item,record,index){return `<article class="card"><div class="row spread">${tag(KINDS[item.category]||'مسیر پیشنهادی','green')}${tag(item.country||state.profile.country)}</div><h3 class="mt">${esc(item.title)}</h3><p class="small">${esc(item.institution)}</p>${[['whyFit','تناسب با رزومه'],['admissionFit','انطباق با شرایط پذیرش'],['fundingFit','انطباق با شرایط فاند'],['requirements','شرایط، مدارک و مراحل اپلای'],['tuition','شهریه'],['applicationFee','اپلیکیشن فی'],['curriculum','سرفصل‌های رشته'],['funding','حمایت مالی'],['deadline','مهلت درج‌شده']].map(([key,label])=>`<p class="small mt-sm"><strong>${label}:</strong> ${esc(item[key]||'در منابع بررسی‌شده مشخص نشده است.')}</p>`).join('')}${item.email&&item.emailSource?`<p class="small mt"><strong>ایمیل تماس:</strong> <a class="ltr" href="mailto:${esc(item.email)}">${esc(item.email)}</a> · <a href="${esc(safeUrl(item.emailSource))}" target="_blank" rel="noopener">منبع ایمیل</a></p>`:'<p class="small mt">ایمیل مرتبط در منابع بررسی‌شده تأیید نشده است.</p>'}<a class="text-btn mt" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener">صفحه رسمی ${I('external')}</a>${safeUrl(item.url)?btn(state.opportunities.some(o=>safeUrl(o.url)===safeUrl(item.url))?'به پیگیری اضافه شده':'افزودن به پیگیری','save-ai-opportunity','bookmark','sm mt',`data-report="${esc(record.id)}" data-index="${index}" ${state.opportunities.some(o=>safeUrl(o.url)===safeUrl(item.url))?'disabled':''}`):''}</article>`;}
function dashboardReport(record){
 const r=record.report,categories=state.profile.degree==='bachelor'?['program','funding']:['program','funding','professor'];
 return `<section class="card"><div class="card-header"><div><span class="eyebrow">پرونده شخصی ${esc(state.profile.name)}</span><h2>بررسی رزومه و مسیر پیشنهادی</h2></div><div class="row wrap">${account.aiConfigured&&!account.demo&&includesMigration(state.profile.service)?btn('به‌روزرسانی پرونده','prepare-dashboard','refresh','sm'):''}${btn('چاپ / ذخیره PDF','print-report','print','sm',`data-id="${esc(record.id)}"`)}</div></div><p>${esc(r.summary)}</p>${r.researchStatus==='pending'?notice(r.researchError||'بررسی منابع دانشگاهی تکمیل نشده است.','amber'):''}${[['strengths','نقاط قوت'],['gaps','نیازمند تکمیل'],['nextSteps','قدم‌های بعدی']].map(([key,label])=>r[key]?.length?`<h3 class="mt">${label}</h3><ul>${r[key].map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`:'').join('')}<small>تهیه‌کننده: مسیرا · ${fmt(record.createdAt)} · ارزیابی کیفی، بدون تضمین پذیرش یا فاند</small></section>${categories.map(category=>{const items=(r.items||[]).filter(item=>item.category===category);return `<section class="migration-category mt"><div class="section-title"><h2>${{program:'رشته‌ها و دانشگاه‌های مرتبط',funding:'بورسیه و حمایت مالی',professor:'استادها و گروه‌های مرتبط'}[category]}</h2>${tag(`${num(items.length)} مورد مستند`)}</div>${items.length?`<div class="resource-grid">${items.map(item=>migrationResultCard(item,record,r.items.indexOf(item))).join('')}</div>`:`<div class="card"><p class="small">در صفحات رسمی بررسی‌شده، مورد قابل استناد در این بخش پیدا نشد. این نتیجه به معنی نبودن فرصت در کل کشور نیست.</p></div>`}</section>`;}).join('')}${r.sources?.length?`<details class="card mt"><summary>منابع رسمی بررسی‌شده (${num(r.sources.length)})</summary><ul>${r.sources.map(source=>`<li><a href="${esc(safeUrl(source.url))}" target="_blank" rel="noopener">${esc(source.title||source.url)}</a></li>`).join('')}</ul></details>`:''}`;
}

const PREPARATION_LABELS=['بررسی رزومه و سابقه تخصصی','یافتن صفحات دانشگاه و حمایت مالی','بررسی شرایط، هزینه‌ها و ارتباط با استاد','تنظیم پرونده و پیشنهادهای شخصی'];
function renderPreparation(){
 document.body.classList?.add('auth-only');document.title='آماده‌سازی پرونده | maseera';
 const progress=ui.preparationStatus||{step:0,steps:PREPARATION_LABELS},error=ui.autoError||progress.error?.message,remaining=Math.max(0,Math.ceil(((progress.error?.retryAt||0)-Date.now())/1000));
 document.querySelector('#app').innerHTML=`<main class="preparation-screen" id="main"><section class="preparation-art"><img src="/assets/study-room-v1.png" alt="فضای مطالعه مسیرا"><div><img src="/assets/mark.svg" alt=""><strong dir="ltr">maseera</strong><p>پرونده‌ای برای مسیر خودت</p></div></section><section class="preparation-card" aria-live="polite" aria-busy="${ui.autoPreparing}"><span class="eyebrow">حساب و اطلاعاتت ذخیره شده‌اند</span><h1>${error?'آماده‌سازی هنوز کامل نشده':'کمی صبر کن؛ داریم مسیرت را آماده می‌کنیم.'}</h1><p>رزومه، مقطع، رشته، حوزه تخصصی، مقصد و توان مالی تو را کنار هم بررسی می‌کنیم. بعد از تکمیل، پرونده آماده را در پرتال می‌بینی.</p><div class="preparation-progress" role="progressbar" aria-label="پیشرفت آماده‌سازی" aria-valuemin="0" aria-valuemax="4" aria-valuenow="${progress.step}"><span style="width:${progress.step*25}%"></span></div><ol class="preparation-steps">${(progress.steps||PREPARATION_LABELS).map((label,i)=>`<li class="${i<progress.step?'complete':i===progress.step?'current':''}"><span>${I(i<progress.step?'check':i===progress.step?'clock':'doc')}</span><div><strong>${label}</strong><small>${i<progress.step?'تکمیل و ذخیره شد':i===progress.step?error?'در انتظار ادامه':'در حال بررسی…':'در ادامه انجام می‌شود'}</small></div></li>`).join('')}</ol>${error?`<div class="notice amber" role="alert"><span>${esc(error)}${remaining?`<br>امکان ادامه از ${num(remaining)} ثانیه دیگر.`:''}</span></div><div class="mt">${btn('ادامه آماده‌سازی','preparation-retry','refresh','primary',ui.autoPreparing||remaining?'disabled':'')}</div>`:`<p class="small muted">این فرایند ممکن است چند دقیقه طول بکشد. مرحله‌های تکمیل‌شده با تازه‌کردن صفحه از بین نمی‌روند.</p>`}<div class="preparation-foot"><span class="small">${esc(state.profile.country)} · ${esc(DEGREES[state.profile.degree])}</span>${btn('خروج از حساب','account-signout','logout','ghost sm')}</div></section></main>`;
 if(error&&remaining&&!ui.preparationTimer)ui.preparationTimer=setTimeout(()=>{ui.preparationTimer=null;if(account.portalPending)render();},Math.min(remaining*1000,1000));
}
async function prepareDashboard(force=false,retry=false){
 if(account.demo||ui.autoPreparing)return;
 const userId=account.user?.userId,run=(ui.preparationRun||0)+1;ui.preparationRun=run;if(force)ui.preparationStatus={status:'pending',step:0,steps:PREPARATION_LABELS};account.portalPending=true;ui.autoPreparing=true;ui.autoError='';render();
 const active=()=>account.user?.userId===userId&&ui.preparationRun===run;
 try{
  await flushSync();let result=force?null:await api('/api/preparation');
  while(active()){
   if(result){ui.preparationStatus=result;render();
    if(result.status==='complete'&&result.record){ui.aiReports=[result.record,...ui.aiReports.filter(v=>v.task!=='dashboard')];ui.aiLoaded=true;account.portalPending=false;ui.autoError='';break;}
    if(result.status==='error'&&!retry){ui.autoError=result.error?.message||'این مرحله تکمیل نشد.';break;}
    if(result.status==='processing'){await new Promise(resolve=>setTimeout(resolve,Math.max(1,result.retryAfter||3)*1000));if(!active())break;result=await api('/api/preparation');continue;}
   }
   result=await api('/api/preparation',{method:'POST',body:JSON.stringify({force,retry})});force=false;retry=false;
  }
 }catch(error){if(active()){ui.autoError=error.message;ui.preparationStatus={...(ui.preparationStatus||{step:0,steps:PREPARATION_LABELS}),status:'error',error:{message:error.message,retryAt:error.retryAfter?Date.now()+error.retryAfter*1000:0}};}}
 finally{if(active()){ui.autoPreparing=false;render();}}
}

function printDocument(title,html,options={}){
 const win=window.open('','_blank');if(!win)return toast('اجازه باز شدن پنجره چاپ را فعال کن.',true);
 const base=location.origin,reportName=options.name??state.profile.name;win.document.write(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><base href="${base}/"><title>${esc('Masira_'+reportName+'_'+title)}</title><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/exam-player.css"><style>@page{size:A4;margin:16mm}body{background:#fff!important;color:#193c35;font-family:Estedad,Arial;font-size:11px}.print-heading{display:flex;align-items:center;gap:14px;padding-bottom:14px;border-bottom:2px solid #206c55;margin-bottom:18px}.print-heading img{width:48px;height:48px}.print-heading h1{font-size:22px}.print-heading p{font-size:10px}.print-meta{display:flex;gap:20px;flex-wrap:wrap;margin:14px 0}.card{box-shadow:none;break-inside:avoid;padding:15px;margin-bottom:12px}.resource-grid,.grid{display:block}.btn,button{display:none!important}.resource-grid .card{margin-top:14px}a{overflow-wrap:anywhere}li,p{line-height:2.1}.print-foot{margin-top:20px;border-top:1px solid #ccd9c2;padding-top:10px;font-size:9px;color:#6f7e65}</style></head><body><header class="print-heading"><img src="/assets/mark.svg" alt="لوگوی maseera"><div><h1 dir="ltr">maseera</h1><p>${esc(title)} · تهیه‌کننده: سامانه مسیرا</p></div></header><div class="print-meta"><strong>نام: <bdi>${esc(reportName)}</bdi></strong><span>تاریخ: ${fmt(localISO(),{year:'numeric',month:'long',day:'numeric'})}</span>${!options.trial&&includesLanguage(state.profile.service)?`<span>آزمون: <bdi>${esc(state.profile.exam)}</bdi></span>`:''}</div>${html}<footer class="print-foot">گزارش آموزشی و راهنمای تصمیم‌گیری؛ نمره رسمی آزمون یا تضمین پذیرش و بورسیه نیست.</footer></body></html>`);win.addEventListener('load',()=>{Promise.resolve(win.document.fonts?.ready).then(()=>{win.focus();win.print();});},{once:true});win.document.close();
}
function weekChart(){const days=state.plan.days.length?state.plan.days:Array.from({length:7},(_,i)=>({date:addDays(localISO(),i),tasks:[],totalMinutes:0}));const max=Math.max(60,...days.map(d=>d.totalMinutes));return `<div class="week-chart" role="img" aria-label="زمان مطالعه برنامه‌ریزی‌شده و انجام‌شده در هفت روز">${days.map(d=>{const done=d.tasks.filter(t=>state.completed[t.id]).reduce((s,t)=>s+t.minutes,0);return `<div class="chart-column ${d.date===localISO()?'today':''}" title="${esc(fmt(d.date,{weekday:'long'}))}: برنامه ${num(d.totalMinutes)} دقیقه، انجام‌شده ${num(done)} دقیقه"><div class="chart-bars"><div class="chart-bar" style="height:${Math.max(3,d.totalMinutes/max*86)}px"></div><div class="chart-bar done" style="height:${Math.max(3,done/max*86)}px;opacity:${done?1:.23}"></div></div><span class="day">${fmt(d.date,{weekday:'short'})}</span></div>`;}).join('')}</div>`;}
function field(label,name,value,placeholder='',type='text',extra=''){return `<div class="field ${extra}"><label for="${name}">${label}</label><input id="${name}" name="${name==='login-username'?'username':name}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${name==='name'?'autocomplete="given-name"':''}></div>`;}
function selectField(label,name,values,value,extra='',attrs=''){return `<div class="field ${extra}"><label for="${name}">${label}</label><select id="${name}" name="${name}" ${attrs}>${values.map(([v,l])=>option(v,l,value)).join('')}</select></div>`;}
function profileView(){
 const saved=state.profile,enable=routeParams().get('enable');
 const addLanguage=enable==='language'&&!includesLanguage(saved.service),addMigration=enable==='migration'&&!includesMigration(saved.service);
 const defaults=freshState().profile;
 const p=addLanguage?{...saved,service:'both',exam:defaults.exam,scoreScale:defaults.scoreScale,target:defaults.target,studyDays:defaults.studyDays,levelMethod:defaults.levelMethod}:addMigration?{...saved,service:'both'}:saved;
 const checks=includesMigration(saved.service)?readiness(saved,account.resume):[];
 const title=addLanguage?'افزودن مسیر زبان':addMigration?'تکمیل پروندهٔ مهاجرت':'اطلاعات حساب';
 return heading(title,'',linkBtn('مدیریت حساب','settings','settings','sm'))+`<div class="split"><form id="profile-form" class="card">
  ${p!==saved?'<input type="hidden" name="service" value="both">':''}<div class="section-title"><h2>مشخصات من</h2></div>
  <div class="form-grid">${accountField('نام و نام خانوادگی به انگلیسی','name',p.name,'Mahdi Hedayati','text','dir="ltr" autocomplete="name" required maxlength="100"')}<div class="field"><span class="field-label">مسیر انتخاب‌شده</span>${tag(SERVICES[p.service],'green')}</div></div>
  ${includesLanguage(p.service)?languageSignupFields(p):''}${includesMigration(p.service)?migrationSignupFields(p):''}${errorSlot()}
  <div class="form-actions"><button type="submit" class="btn primary">${I('check')}ذخیرهٔ اطلاعات</button></div></form>
  <aside class="stack">${destinationCard()}<section class="card profile-summary"><div class="profile-circle">${esc(saved.name.trim()[0]||'م')}</div><h2>${esc(saved.name)}</h2><p class="small">${esc(SERVICES[saved.service])}</p>
  ${checks.length?`<div class="readiness-list mt">${checks.map(c=>`<div class="readiness-item ${c.ok?'ok':''}"><span class="check-status">${I(c.ok?'check':'plus')}</span><div><strong>${esc(c.label)}</strong><small>${esc(c.ok?'اطلاعات اولیه ثبت شده است.':c.help)}</small></div></div>`).join('')}</div>`:linkBtn('مهاجرت من','migration','graduation','sm mt')}</section></aside></div>`;
}
function weekdayInputs(selected){return `<div class="weekday-pills">${WEEKDAYS.map(d=>`<label class="weekday-option"><input type="checkbox" name="studyDays" value="${d.id}" ${selected.includes(d.id)?'checked':''}><span>${d.label}</span></label>`).join('')}</div>`;}

function assessmentView(){return languageView('تعیین سطح چهارمهارته');}
function mockView(){return practiceView();}
const LANGUAGE_SKILL_NAMES={reading:'Reading · ریدینگ',listening:'Listening · لیسنینگ',writing:'Writing · رایتینگ',speaking:'Speaking · اسپیکینگ'};
function languageView(title){
 const session=ui.languageSession?.exam===state.profile.exam?ui.languageSession:null,skill=ui.languageSkill||'reading';
 let html=heading(title,`مسیر ${state.profile.exam} · ارزیابی پاسخ‌های خودت`,session?btn('گزارش قابل چاپ','print-language','print',''):'' )+
 `<section class="language-hero card"><div><span class="eyebrow">هر مهارت، یک قدم روشن‌تر</span><h2>بخوان، بشنو، بنویس و صحبت کن.</h2><p>۱۲ سؤال ریدینگ، ۱۲ سؤال لیسنینگ، دو تکلیف نوشتاری و پاسخ صوتی؛ همراه با تحلیل نقاط قوت و مسیر تمرین.</p><p class="small mt">سؤال‌های این ارزیابی تألیفی‌اند و مطابق قالب آزمون انتخابی ساخته می‌شوند. آزمون کمبریج پس از دریافت فایل و کلید همان کتاب اضافه می‌شود.</p><div class="info-chips mt">${Object.entries(LANGUAGE_SKILL_NAMES).map(([id,label])=>tag(label,id==='speaking'?'purple':'green')).join('')}</div></div><img src="/assets/study-room-v1.png" alt="همراه مطالعه مسیرا"><div class="language-hero-action">${btn(ui.languageBusy?'در حال آماده‌سازی…':session?'شروع نوبت تازه':'شروع ارزیابی','language-create','target','primary',ui.languageBusy||account.demo||!assessmentReady()?'disabled':'')}</div></section>`;
 if(account.demo)return html+notice('برای ثبت پاسخ و دریافت ارزیابی، وارد حساب خودت شو.','amber');
 if(ui.languageError)html+=notice(ui.languageError,'amber');
 if(ui.languageBusy)html+=`<div class="card ai-loading mt" role="status">${tile('clock')}<h3>در حال ${ui.languageBusy==='create'?'آماده‌سازی سؤال‌ها':'بررسی پاسخ‌ها'}</h3><p>این صفحه را باز نگه دار.</p><div class="loading-track"></div></div>`;
 if(session){
  const reports=session.reports||{},pack=session.pack,done=Object.keys(LANGUAGE_SKILL_NAMES).filter(k=>reports[k]).length;
  html+=`<section class="card mt"><div class="card-header"><h2>${esc(pack.title)}</h2>${tag(`${num(done)} از ۴ مهارت بررسی شده`,'green')}</div><div class="language-tabs" role="tablist">${Object.entries(LANGUAGE_SKILL_NAMES).map(([id,label])=>`<button type="button" role="tab" aria-selected="${skill===id}" class="language-tab ${skill===id?'active':''} ${reports[id]?'complete':''}" data-action="language-skill" data-skill="${id}">${I(({reading:'book',listening:'headphones',writing:'pen',speaking:'mic'})[id])}<span>${label}</span>${reports[id]?I('check'):''}</button>`).join('')}</div></section>`;
  const draft=state.languageDraft?.id===session.id?state.languageDraft:{texts:[],answers:{}};
  html+=`<form id="language-form" class="card mt" data-skill="${skill}"><div class="card-header"><h2>${LANGUAGE_SKILL_NAMES[skill]}</h2>${tag(pack.exam)}</div>`;
  if(['reading','listening'].includes(skill)){
   if(skill==='reading')html+=`<article class="language-passage en">${esc(pack.reading.passage).replace(/\n/g,'<br>')}</article>`;
   else html+=`<div class="listening-controls soft-box"><div>${tile('headphones')}<h3>به فایل شنیداری گوش بده</h3><p class="small">پخش با صدای انگلیسی مرورگر انجام می‌شود؛ این فایل ضبط‌شده کمبریج نیست.</p></div><div class="row wrap mt">${btn('پخش شنیدار','language-listen','headphones','primary sm',ui.languageBusy?'disabled':'')}${btn('توقف صدا','language-stop-listen','close','sm')}</div><p class="small" data-listening-status></p></div>`;
   html+=`<div class="language-questions">${pack[skill].questions.map((q,i)=>`<fieldset class="language-question en"><legend>${i+1}. ${esc(q.text)}</legend>${q.options.map((v,j)=>`<label class="language-option"><input type="radio" name="${esc(q.id)}" value="${j}" required ${draft.answers?.[skill]?.[q.id]===j?'checked':''}><span>${esc(v)}</span></label>`).join('')}</fieldset>`).join('')}</div>`;
  }else if(skill==='writing')html+=pack.writing.map((task,i)=>`<section class="writing-task"><div class="row spread"><h3><bdi>${esc(task.taskType)}</bdi></h3>${tag(`${num(task.minutes)} دقیقه · ${num(task.minimumWords)} واژه پیشنهادی`)}</div><div class="language-prompt en">${esc(task.prompt).replace(/\n/g,'<br>')}</div><label for="language-writing-${i}">پاسخ تکلیف ${num(i+1)}</label><textarea class="en" id="language-writing-${i}" name="writing${i}" rows="10" maxlength="15000" minlength="30" required placeholder="Write your answer here…">${esc(draft.texts?.[i]||'')}</textarea><small data-language-wordcount="${i}">${num((draft.texts?.[i]||'').trim().split(/\s+/).filter(Boolean).length)} واژه</small></section>`).join('');
  else html+=`<div class="language-prompt en">${esc(pack.speaking.prompt).replace(/\n/g,'<br>')}</div><div class="speaking-capture"><div>${tile('mic','purple')}<h3>پاسخت را با صدای خودت بگو</h3><p class="small">تا پنج دقیقه؛ با میکروفون ضبط کن یا فایل صوتی حداکثر ۸ مگابایت بفرست.</p></div><div class="row wrap mt">${btn(ui.recording?'پایان ضبط':'شروع ضبط',ui.recording?'language-record-stop':'language-record','mic','primary',ui.languageBusy?'disabled':'')}<label class="btn" for="language-audio-file">${I('upload')}انتخاب فایل صوتی</label><input class="file-input-hidden" type="file" id="language-audio-file" accept="audio/*"></div><p class="small mt" role="status">${ui.recording?'در حال ضبط…':ui.languageAudio?`فایل آماده: ${esc(ui.languageAudio.name)}`:'هنوز صدایی اضافه نشده است.'}</p>${ui.languageAudioUrl?`<audio controls class="mt" src="${esc(ui.languageAudioUrl)}"></audio>`:''}</div>`;
  html+=`<p class="small privacy-caption mt">پاسخ متنی یا صوتی برای ارزیابی با Google Gemini پردازش می‌شود. اطلاعات شخصی و حساس را در پاسخ‌ها وارد نکن. مسیرا فایل صوتی را نگه‌داری نمی‌کند.</p>${errorSlot()}<button type="submit" class="btn primary mt" ${ui.languageBusy||ui.recording?'disabled':''}>${I('check')}ارسال پاسخ و دریافت تحلیل</button></form>`;
  if(reports[skill])html+=`<div class="mt">${languageReport(reports[skill])}</div>`;
  if(reports.overall)html+=`<section class="card mt"><div class="card-header"><h2>جمع‌بندی چهار مهارت</h2>${reports.overall.cefr?tag('سطح پیشنهادی '+reports.overall.cefr,'purple'):''}</div><p>${esc(reports.overall.summary)}</p><ul>${reports.overall.priorities.map(t=>`<li>${esc(t)}</li>`).join('')}</ul><p class="small">${esc(reports.overall.notice)}</p>${linkBtn('تنظیم برنامه با این نتیجه','plan','calendar','primary sm')}</section>`;
 }
 if(ui.languageAttempts?.length)html+=`<section class="card mt"><div class="card-header"><h2>ارزیابی‌های من</h2>${tag(`${num(ui.languageAttempts.length)} نوبت`)}</div><div class="report-history">${ui.languageAttempts.filter(a=>a.exam===state.profile.exam).map(a=>`<button type="button" class="history-item" data-action="language-open" data-id="${esc(a.id)}">${I('doc')}<span>${esc(a.exam)}<small>${fmt(a.createdAt)} · ${num(Object.keys(LANGUAGE_SKILL_NAMES).filter(k=>a.reports[k]).length)} مهارت</small></span>${I('chevron')}</button>`).join('')}</div></section>`;
 return html;
}
function languageReport(r){return `<section class="card language-report"><div class="card-header"><h2>تحلیل ${esc(LANGUAGE_SKILL_NAMES[r.skill]||'پاسخ')}</h2><div class="row wrap">${r.objective?tag(`${num(r.objective.correct)} از ${num(r.objective.total)} پاسخ درست`,'green'):r.score!==null?tag(`${num(r.score)} · ${r.scale}`,'purple'):tag('نمره قابل اتکا نیست','amber')}${r.cefr?tag('برآورد تمرینی '+r.cefr):''}</div></div><p>${esc(r.summary)}</p><div class="criteria-grid mt">${(r.criteria||[]).map(c=>`<article class="soft-box"><div class="row spread"><h3>${esc(c.name)}</h3>${c.score!==null?tag(num(c.score),'purple'):''}</div><p class="small">${esc(c.feedback)}</p>${c.evidence?`<blockquote class="en">${esc(c.evidence)}</blockquote>`:''}</article>`).join('')}</div>${[['strengths','نقاط قوت'],['gaps','نیازمند تمرین'],['nextSteps','قدم‌های بعدی']].filter(([k])=>r[k]?.length).map(([k,label])=>`<h3 class="mt">${label}</h3><ul>${r[k].map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`).join('')}${r.corrections?.length?`<h3 class="mt">اصلاح پاسخ‌های تو</h3>${r.corrections.map(c=>`<div class="correction"><p class="en original">${esc(c.original)}</p><p class="en corrected">${esc(c.corrected)}</p><p class="small">${esc(c.reason)}</p></div>`).join('')}`:''}${r.objective?`<details class="mt"><summary>مرور پاسخ‌ها و کلید</summary>${r.objective.details.map(q=>`<div class="review-item">${tag(q.correct?'درست':'نیازمند مرور',q.correct?'green':'amber')}<p class="en">${esc(q.question)}</p><p class="en">Your answer: ${esc(q.selected)}</p><p class="en">Correct: ${esc(q.correctAnswer)}</p><p class="small">${esc(q.explanation)}</p></div>`).join('')}</details>`:''}${r.transcript?`<details class="mt"><summary>متن شنیده‌شده از پاسخ تو</summary><p class="en">${esc(r.transcript)}</p></details>`:''}${r.improvedAnswer?`<details class="mt"><summary>نسخه پیشنهادی پس از تحلیل</summary><p class="en">${esc(r.improvedAnswer).replace(/\n/g,'<br>')}</p></details>`:''}<div class="notice mt"><span>${esc(r.notice)}</span></div><small>مسیرا · ${fmt(r.checkedAt)} · ارزیابی پاسخ کاربر</small></section>`;}
async function loadLanguageHistory(){
 ui.languageLoaded=true;const userId=account.user?.userId;
 try{const r=await api('/api/language');if(account.user?.userId!==userId)return;ui.languageAttempts=r.attempts;if(!ui.languageSession&&state.languageDraft?.id&&r.attempts.some(a=>a.id===state.languageDraft.id&&a.exam===state.profile.exam))await openLanguageAttempt(state.languageDraft.id);else if(['assessment','mock','cambridge'].includes(routeName()))render();}catch(e){ui.languageError=e.message;if(['assessment','mock','cambridge'].includes(routeName()))render();}
}
async function createLanguageAttempt(){
 if(ui.languageBusy||account.demo)return;const userId=account.user?.userId;cleanupLanguageAudio();ui.languageBusy='create';ui.languageError='';render();
 try{await flushSync();const r=await api('/api/language',{method:'POST',body:JSON.stringify({action:'create'})});if(account.user?.userId!==userId)return;ui.languageSession=r;ui.languageSkill='reading';ui.languageAttempts=[r,...(ui.languageAttempts||[])];state.languageDraft={id:r.id,texts:[],answers:{}};save();}
 catch(e){ui.languageError=e.message;}finally{if(account.user?.userId===userId){ui.languageBusy=false;render();}}
}
async function openLanguageAttempt(id){
 if(ui.languageBusy)return;const userId=account.user?.userId;const r=await api('/api/language?id='+encodeURIComponent(id));if(account.user?.userId!==userId)return;cleanupLanguageAudio();ui.languageSession=r;ui.languageError='';if(state.languageDraft?.id!==r.id)state.languageDraft={id:r.id,texts:[],answers:{}};render();
}
function captureLanguageDraft(form){
 const session=ui.languageSession;if(!session||!form)return;
 const data=new FormData(form),skill=form.dataset.skill;state.languageDraft??={id:session.id,texts:[],answers:{}};const draft=state.languageDraft;
 if(skill==='writing'){draft.texts=session.pack.writing.map((_,i)=>String(data.get('writing'+i)||''));for(let i=0;i<draft.texts.length;i++){const out=form.querySelector(`[data-language-wordcount="${i}"]`);if(out)out.textContent=num(draft.texts[i].trim().split(/\s+/).filter(Boolean).length)+' واژه';}}
 if(['reading','listening'].includes(skill))draft.answers[skill]=Object.fromEntries([...data].filter(([k])=>session.pack[skill].questions.some(q=>q.id===k)).map(([k,v])=>[k,Number(v)]));save();
}
async function submitLanguage(form){
 if(ui.languageBusy||account.demo)return;captureLanguageDraft(form);const session=ui.languageSession,skill=form.dataset.skill,userId=account.user?.userId;
 if(skill==='speaking'&&!ui.languageAudio)return setFormError(form,'ابتدا پاسخ صوتی را ضبط یا انتخاب کن.');
 ui.languageBusy='grade';ui.languageError='';render();
 try{await flushSync();const data={action:'submit',id:session.id,revision:session.revision,skill,answers:state.languageDraft.answers?.[skill],texts:state.languageDraft.texts};let body=JSON.stringify(data);if(skill==='speaking'){body=new FormData();body.set('data',JSON.stringify(data));body.set('audio',ui.languageAudio);}
  const r=await api('/api/language',{method:'POST',body});if(account.user?.userId!==userId)return;ui.languageSession={...session,reports:r.reports,revision:r.revision};ui.languageAttempts=(ui.languageAttempts||[]).map(a=>a.id===session.id?{...a,reports:r.reports}:a);
 }catch(e){ui.languageError=e.message;}finally{if(account.user?.userId===userId){ui.languageBusy=false;render();}}
}
let speakingCapture=null;
function cleanupLanguageAudio(){
 speakingCapture?.cancel();speakingCapture=null;ui.recording=false;ui.recordingDeadline=0;ui.languageAudio=null;if(ui.languageAudioUrl)URL.revokeObjectURL(ui.languageAudioUrl);ui.languageAudioUrl='';window.speechSynthesis?.cancel();
}
function setLanguageAudio(file,questionId){
 if(isPracticeRoute()&&ui.practiceSession?.section?.skill==='speaking'){
  const section=ui.practiceSession.section,part=sectionParts(section).find(p=>p.id===ui.practicePart)||sectionParts(section)[0],id=questionId||ui.practiceQuestion||part.questions[0]?.id;
  if(!section.questions.some(q=>q.id===id))return;const total=Object.entries(ui.practiceVoiceClips||{}).filter(([key])=>key!==id).reduce((n,[,clip])=>n+clip.size,0)+file.size;
  if(total>8*1048576)return toast('مجموع حجم صداها باید حداکثر ۸ مگابایت باشد.',true);
  ui.practiceVoiceClips??={};ui.practiceVoiceUrls??={};if(ui.practiceVoiceUrls[id]?.startsWith('blob:'))URL.revokeObjectURL(ui.practiceVoiceUrls[id]);ui.practiceVoiceClips[id]=file;ui.practiceVoiceUrls[id]=URL.createObjectURL(file);ui.practiceDraft.answers[id]='Recorded response';queuePracticeSave();queuePracticeRecording(file,id);render();return;
 }
 if(file.size>8*1024*1024)return toast('حجم فایل صوتی باید حداکثر ۸ مگابایت باشد.',true);if(ui.languageAudioUrl)URL.revokeObjectURL(ui.languageAudioUrl);ui.languageAudio=file;ui.languageAudioUrl=URL.createObjectURL(file);render();
}
async function recordLanguageAudio(){
 if(ui.practiceTimingBusy||ui.practiceSession?.paused&&isPracticeRoute())return;
 if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined')return toast('ضبط در این مرورگر در دسترس نیست؛ فایل صوتی انتخاب کن.',true);
 const view=routeName(),practice=['mock','cambridge'].includes(view)?ui.practiceSession:null,section=practice?.section,userId=account.user?.userId;
 const questionId=section?.skill==='speaking'?(ui.practiceQuestion||sectionParts(section).find(p=>p.id===ui.practicePart)?.questions[0]?.id||section.questions[0]?.id):undefined;
 let remaining=section?(practice.mode==='practice'?Math.min(300000,section.seconds*1000):Math.min(300000,Math.max(0,practice.deadline-Date.now()+(ui.practiceClockOffset||0)))):300000;
 if(speakingPartPolicy(practice?.exam,section,questionId)){
  if(!await beginPracticeSpeaking('response',questionId))return;
  const clock=currentSpeakingClock(questionId);remaining=clock?.phase==='response'?clock.remainingMs:0;
 }
 if(remaining<1000)return toast('زمان این بخش تمام شده است.',true);
 cleanupLanguageAudio();ui.recordingDeadline=Date.now()+Math.min(300000,remaining);
 const belongs=()=>account.user?.userId===userId&&(!practice||ui.practiceSession?.id===practice.id&&ui.practiceSession?.section?.id===section.id),current=()=>belongs()&&routeName()===view;
 speakingCapture=createSpeakingCapture({mediaDevices:navigator.mediaDevices,Recorder:MediaRecorder,onState:recording=>{ui.recording=recording;},onFile:file=>{if(belongs())setLanguageAudio(file,questionId);},onError:error=>{if(current()){ui.recording=false;toast(error.message,true);render();}}});
 try{await speakingCapture.start(remaining,{deadlineAt:ui.recordingDeadline});if(current())render();else cleanupLanguageAudio();}
 catch{cleanupLanguageAudio();toast('اجازه میکروفون داده نشد یا دستگاه در دسترس نیست؛ می‌توانی فایل صوتی بفرستی.',true);}
}
async function stopLanguageRecording(){return speakingCapture?await speakingCapture.stop():ui.languageAudio;}
async function playLanguageListening(){
 if(!window.speechSynthesis||typeof SpeechSynthesisUtterance==='undefined')return toast('پخش انگلیسی در این مرورگر در دسترس نیست.',true);
 try{const r=await api('/api/language',{method:'POST',body:JSON.stringify({action:'listen',id:ui.languageSession.id})});window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(r.transcript);utterance.lang='en-US';utterance.rate=.92;const voice=window.speechSynthesis.getVoices().find(v=>v.lang.startsWith('en'));if(voice)utterance.voice=voice;window.speechSynthesis.speak(utterance);const out=document.querySelector('[data-listening-status]');if(out)out.textContent='در حال پخش؛ در صورت قطع صدا دوباره پخش را بزن.';}catch(e){toast(e.message,true);}
}
function legacyAssessmentView(){const a=state.assessment;
 if(a.result)return assessmentResult();
 if(!a.startedAt)return heading('تعیین سطح زبان','یک شروع کوتاه برای انتخاب سطح مناسب تمرین؛ نه جایگزین آزمون رسمی.')+notice(`آزمون انتخابی: ${state.profile.exam}. ارزیابی فعلی فقط آزمون کوتاه پایه است و نمره رسمی یا تعیین سطح کامل این آزمون را تولید نمی‌کند.`)+`<section class="card test-intro"><div><div class="eyebrow">اول خودت را بهتر بشناس</div><h2>از کجا شروع کنم؟<br>با همین ۲۰ سؤال.</h2><p>دستور زبان، واژگان و درک مطلب را مرور می‌کنی. در پایان، سطح پیشنهادی تمرین و بخش‌هایی که بیشتر به توجه نیاز دارند مشخص می‌شوند.</p><div class="info-chips"><span class="info-chip">${I('doc')}۲۰ سؤال تألیفی</span><span class="info-chip">${I('clock')}حدود ۱۰ تا ۱۵ دقیقه</span><span class="info-chip">${I('check')}ذخیره خودکار پاسخ‌ها</span></div>${btn('شروع ارزیابی','start-assessment','arrow','primary')}<p class="small muted mt">بدون کمک مترجم پاسخ بده؛ اگر پاسخ را نمی‌دانی، بهترین حدست را انتخاب کن.</p></div><div class="test-visual" aria-hidden="true"><div class="large-icon">${I('target')}</div><div class="floating-label a">شناخت نقطه شروع</div><div class="floating-label b">تمرین متناسب با تو</div></div></section><div class="notice mt">${I('info')}<span>این آزمون کوتاه، معیار استاندارد CEFR یا پیش‌بینی نمره IELTS نیست. شنیدار، گفتار و نوشتار در آن سنجیده نمی‌شوند.</span></div>`;
 const q=QUESTIONS[Math.min(a.index,QUESTIONS.length-1)],answered=Object.keys(a.answers).length;
 return heading('یک قدم تا شناخت نقطه شروع','پاسخ‌ها ذخیره می‌شوند؛ می‌توانی بعداً همین آزمون را ادامه بدهی.',btn('توقف و بازگشت','pause-assessment','close',''))+`<div class="test-layout"><section class="card test-question"><div class="question-top">${tag(SKILLS[q.category],'green')}<span class="small muted">سؤال ${num(a.index+1)} از ${num(QUESTIONS.length)}</span></div><div class="progress-track"><span style="width:${(a.index+1)/QUESTIONS.length*100}%"></span></div>${q.passage?`<div class="passage en mt">${esc(q.passage)}</div>`:''}<h2 class="question-title en">${esc(q.text)}</h2><div class="answers en" role="radiogroup" aria-label="گزینه‌های پاسخ">${q.options.map((o,i)=>`<label class="answer ${a.answers[q.id]===i?'selected':''}"><input type="radio" name="assessment-answer" value="${i}" ${a.answers[q.id]===i?'checked':''}><span>${esc(o)}</span><span class="letter">${'ABCD'[i]}</span></label>`).join('')}</div><div class="question-footer">${btn('سؤال قبلی','assessment-prev','arrow','',a.index===0?'disabled':'')}${a.index===QUESTIONS.length-1?btn('ثبت نتیجه','finish-assessment','check','primary'):btn('سؤال بعدی','assessment-next','arrow','primary')}</div></section><aside class="card question-side"><div class="card-header"><h3>نقشه سؤال‌ها</h3><span class="small muted" data-answered>${num(answered)} پاسخ</span></div><div class="question-map">${QUESTIONS.map((q,i)=>`<button type="button" data-action="assessment-jump" data-index="${i}" data-question="${q.id}" class="${i===a.index?'current':''} ${a.answers[q.id]!==undefined?'answered':''}" aria-label="رفتن به سؤال ${num(i+1)}">${num(i+1)}</button>`).join('')}</div><span class="small">پاسخ هر سؤال را هر زمان که خواستی تغییر بده.</span></aside></div>`;
}
function assessmentResult(){const r=state.assessment.result;return heading('نقطه شروع تو روشن‌تر شد','این نتیجه برای انتخاب تمرین است؛ نمره رسمی یا سنجش کامل زبان محسوب نمی‌شود.',btn('ارزیابی دوباره','retake-assessment','refresh',''))+`<div class="result-heading"><div class="result-score"><strong>${num(r.correct)}</strong><small>از ${num(r.total)} سؤال</small></div><div><div class="eyebrow">سطح تمرین پیشنهادی</div><h2>${esc(r.level.label)}</h2><p>${esc(r.level.range)} · پیشنهاد توجه بیشتر به ${esc(SKILLS[r.weakest])}</p></div></div><div class="score-breakdown">${Object.entries(r.breakdown).map(([skill,v])=>`<div><small>${esc(SKILLS[skill])}</small><strong>${num(v.correct)} <small>از ${num(v.total)}</small></strong><div class="progress-track mt-sm"><span style="width:${v.correct/v.total*100}%"></span></div></div>`).join('')}</div><div class="soft-box"><div class="row">${I('spark')}<span>در برنامه بعدی، تمرین مرتبط با ${esc(SKILLS[r.weakest])} اولویت بیشتری می‌گیرد. شنیدار، گفتار و نوشتار هنوز نیازمند بررسی مستقل‌اند.</span></div></div><div class="row wrap mt">${linkBtn('ساخت برنامه با این نتیجه','plan','calendar','primary')}${linkBtn('پیدا کردن منابع','resources','book','')}</div><section class="card mt"><div class="card-header"><h2>مرور پاسخ‌ها و یادگیری از اشتباه‌ها</h2>${tag('سؤال‌های تألیفی مسیرا')}</div><details><summary class="text-btn" style="cursor:pointer">نمایش پاسخ‌ها و توضیح‌ها</summary><div class="mt">${QUESTIONS.map((q,i)=>`<div class="review-item"><div class="row spread"><span class="small muted">سؤال ${num(i+1)} · ${esc(SKILLS[q.category])}</span>${tag(state.assessment.answers[q.id]===q.answer?'درست':'نیازمند مرور',state.assessment.answers[q.id]===q.answer?'green':'amber')}</div><h3 class="review-question en">${esc(q.text)}</h3><div class="review-answer en">Correct answer: ${esc(q.options[q.answer])}</div>${state.assessment.answers[q.id]!==q.answer?`<div class="review-answer wrong en">Your answer: ${esc(q.options[state.assessment.answers[q.id]]||'—')}</div>`:''}<p>${esc(q.explanation)}</p></div>`).join('')}</div></details></section>`;}
function planView(){if(!state.studySources?.some(s=>s.exam===state.profile.exam))return heading('برنامه مطالعه','برنامه بعد از انتخاب منابع ساخته می‌شود.')+`<section class="card"><h2>اول منبع و محدوده مطالعه را مشخص کن</h2><p class="small mt">برای هر منبع، مهارت، صفحه شروع و پایان و زمان تقریبی هر صفحه را ثبت کن.</p><div class="mt">${linkBtn('انتخاب منابع','resources','book','primary')}</div></section>`;const p=state.profile,plan=state.plan,stats=planStats(plan,state.completed),has=plan.days.length>0;
 const actions=has?`${btn('چاپ برنامه','print-plan','print','optional')}${btn('بازتنظیم برنامه','regenerate-plan','refresh','')}`:'';
 return heading('برنامه‌ای با ریتم خودت','هدف، زمان آزاد و نتیجه ارزیابی؛ کنار هم در یک برنامه هفتگی.',actions)+(ui.planBusy?notice('در حال تنظیم برنامه بر اساس منابع و نتیجه ارزیابی…'):'')+(plan.advice?`<section class="card plan-advice"><h3>پیشنهاد این هفته</h3><p>${esc(plan.advice)}</p><p class="small mt">${esc(plan.method)}</p></section>`:'')+(state.assessment.result?'':notice(p.levelMethod==='known'&&SELF_LEVELS[p.selfLevel]?`سطح شروع را خودت «${SELF_LEVELS[p.selfLevel]}» اعلام کرده‌ای. برنامه را با تجربه واقعی مطالعه تنظیم کن.`:'بدون تعیین سطح هم می‌توانی برنامه بسازی؛ پس از ارزیابی، پیشنهاد تمرین دقیق‌تر می‌شود.'))+`<div class="plan-layout"><div>${has?`<section class="card" style="margin-bottom:17px"><div class="card-header"><div><h2>هفته مطالعه من</h2><p>${fmt(plan.start)} تا ${fmt(addDays(plan.start,6))}</p></div><div class="row">${btn('هفته قبل','previous-week','arrow','sm')}${btn('هفته بعد','next-week','arrow','sm')}</div></div><div class="plan-summary"><div class="item"><small>مسیر زبان</small><strong class="ltr">${esc(plan.exam||p.exam)}</strong></div><div class="item"><small>هدف ثبت‌شده</small><strong>${esc(plan.target||p.target||'تعیین نشده')}</strong></div><div class="item"><small>زمان هفتگی</small><strong>${num(stats.minutes)} دقیقه</strong></div><div class="item"><small>تمرین انجام‌شده</small><strong>${num(stats.done)} از ${num(stats.total)}</strong></div></div><div class="progress-track"><span style="width:${stats.percent}%"></span></div></section>${plan.days.map(d=>`<section class="plan-day ${d.date===localISO()?'today':''}"><div class="plan-day-head"><strong>${fmt(d.date,{weekday:'long'})} ${d.date===localISO()?tag('امروز','green'):''}</strong><span>${fmt(d.date)} · ${d.totalMinutes?`${num(d.totalMinutes)} دقیقه`:'روز آزاد'}</span></div>${d.tasks.length?`<div class="plan-day-content">${d.tasks.map(taskRow).join('')}</div>`:`<div class="rest-day">${I('moon')}زمان استراحت یا مرور اختیاری؛ تمرینی برای این روز ثبت نشده است.</div>`}</section>`).join('')}`:`<section class="card">${empty('اولین هفته‌ات را بساز','روزها و زمان قابل اجرا را انتخاب کن. برنامه، هدف مطالعه و ترکیب تمرین‌های روزانه را تنظیم می‌کند.','','calendar')}<div class="grid three mt"><div class="soft-box center">۱ · زمان واقعی تو</div><div class="soft-box center">۲ · تمرین‌های متنوع</div><div class="soft-box center">۳ · ثبت پیشرفت</div></div></section>`}<div class="soft-box mt">${esc(state.assessment.result?`اولویت برنامه: ${SKILLS[state.assessment.result.weakest]}. برنامه را با توجه به تجربه واقعی مطالعه دوباره تنظیم کن.`:'محدوده صفحات و زمان هر فعالیت از منابع انتخابی تو محاسبه شده است. صفحه شروع منبع را با پیشرفت واقعی‌ات به‌روز کن.')}</div></div><aside class="card plan-config ${has?'collapsible':''} ${ui.planExpanded?'is-expanded':''}"><div class="card-header"><h2>تنظیم برنامه من</h2>${has?btn(ui.planExpanded?'بستن تنظیمات':'ویرایش تنظیمات','toggle-plan-config','settings','ghost sm config-toggle',`aria-expanded="${!!ui.planExpanded}"`):tile('settings')}</div><form id="plan-form"><div class="config-fields">${examSelector('آزمون هدف',p)}${scoreScaleFields(p)}<div class="exam-info" data-exam-info>${examNote(p)}</div>${examTargetField(p)}${studyTimeField(p)}<div class="field weekday-field"><span class="field-label">روزهای مطالعه</span>${weekdayInputs(p.studyDays)}</div></div>${errorSlot()}<button type="submit" class="btn primary wide">${I(has?'refresh':'plus')}${has?'ذخیره و بازتنظیم هفته':'ساخت برنامه هفتگی'}</button><p class="small muted mt-sm" style="font-size:10px">زمان مطالعه بین مهارت‌ها تقسیم می‌شود. این برنامه، رسیدن به نمره مشخص را تضمین نمی‌کند.</p></form></aside></div>`;
}
function studyResourceEntries(){
 return [...STUDY_BOOKS,...(ui.resourceEntries||[])].filter(resource=>resource.exams.includes(state.profile.exam));
}
function filteredResources(){
 const query=ui.resourceQuery.toLowerCase().trim(),family=state.profile.exam.startsWith('IELTS')?'IELTS':'TOEFL';
 const hosted=studyResourceEntries().map(r=>({...r,hosted:true,exam:family,icon:r.skill==='listening'?'headphones':'book',tag:'منبع مسیرا'}));
 return [...hosted,...RESOURCES].filter(r=>(r.exam==='all'||r.exam===family)&&(!query||`${r.title} ${r.description} ${r.publisher}`.toLowerCase().includes(query))&&(ui.resourceSkill==='all'||r.skill==='all'||r.skill===ui.resourceSkill)&&(ui.resourceExam==='all'||r.exam==='all'||r.exam===ui.resourceExam)&&(!ui.resourceSaved||state.savedResources.includes(r.id)));
}
function resourceCards(){
 const list=filteredResources();
 return list.length?list.map(resourceCard).join(''):`<div class="card" style="grid-column:1/-1">${empty('منبعی با این فیلتر پیدا نشد','عبارت جست‌وجو یا فیلترها را تغییر بده.',btn('پاک کردن فیلترها','reset-resource-filters','refresh','sm'),'search')}</div>`;
}
function resourceCard(r){
 const saved=state.savedResources.includes(r.id),attrs=`data-id="${esc(r.id)}"`;
 const cover=r.book?`<img class="book-cover" src="${esc(r.cover)}" alt="" width="62" height="86" loading="lazy">`:tile(r.icon);
 const format=r.book?(r.teacher?'راهنمای مدرس':r.audioCount?num(r.audioCount)+' فایل صوتی':'تمرین تعاملی'):num(r.assets?.length||0)+' فایل';
 let footer;
 if(r.book)footer=`<div class="resource-bottom">
  <a class="btn primary sm" href="#${esc(bookRoute(r.book,r.firstExercise))}" data-nav>${I('book')}${r.teacher?'مطالعهٔ راهنما':'مطالعه و تمرین'}</a>
  ${btn('انتخاب برای برنامه','select-resource','plus','sm',attrs)}
 </div>`;
 else if(r.hosted)footer=`<div class="resource-bottom">${btn('مشاهده منبع','open-resource','book','sm',attrs)}${btn('انتخاب برای برنامه','select-resource','plus','primary sm',attrs)}</div>`;
 else footer=`<div class="resource-bottom">${tag(r.tag,'green')}<a class="text-btn" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">رفتن به منبع ${I('external')}</a></div>`;
 return `<article class="card resource-card${r.book?' study-book-card':''}">
  <div class="resource-top">${cover}<button class="bookmark-btn ${saved?'active':''}" data-action="bookmark" ${attrs} aria-label="${saved?'حذف از':'افزودن به'} منابع ذخیره‌شده: ${esc(r.title)}" aria-pressed="${saved}">${I('bookmark')}</button></div>
  <h3>${esc(r.title)}</h3><div class="publisher ltr" style="text-align:right">${esc(r.publisher)}</div><p>${esc(r.description)}</p>
  ${r.hosted?`<div class="row wrap book-resource-tags">${tag(r.skill==='all'?'همه مهارت‌ها':SKILLS[r.skill])}${r.pageCount?tag(num(r.pageCount)+' صفحه'):''}${tag(format,'green')}</div>`:''}${footer}
 </article>`;
}
function resourcesView(){
 return heading('کتابخانه منابع',`منابع مسیر ${state.profile.exam} را ببین و برای برنامه مطالعه انتخاب کن.`,btn(ui.resourceSaved?'نمایش همه منابع':'ذخیره‌شده‌های من','toggle-saved-resources','bookmark',''))+
 `${!account.demo?`<div class="study-library-status">${ui.resourceError?`<span role="alert">${esc(ui.resourceError)}</span>${btn('تلاش دوباره','reload-resources','refresh','sm')}`:ui.resourceLoading||!ui.resourceLoaded?'<span role="status">در حال دریافت منابع آزمون…</span>':`<span>${num(studyResourceEntries().length)} منبع از مسیرا · همراه منابع ناشران</span>${btn('تازه‌سازی منابع','reload-resources','refresh','ghost sm')}`}</div>`:''}
 <div class="filter-bar"><div class="filter-search">${I('search')}<input class="input" id="resource-query" type="search" value="${esc(ui.resourceQuery)}" placeholder="جست‌وجوی منبع، ناشر یا موضوع..." aria-label="جست‌وجوی منابع"></div><select class="filter-select" id="resource-skill" aria-label="مهارت">${[['all','همه مهارت‌ها'],...Object.entries(SKILLS)].map(([v,l])=>option(v,l,ui.resourceSkill)).join('')}</select><select class="filter-select" id="resource-exam" aria-label="آزمون">${[['all','همه مسیرها'],['IELTS','IELTS'],['TOEFL','TOEFL']].map(([v,l])=>option(v,l,ui.resourceExam)).join('')}</select><span class="tag" id="resource-count">${num(filteredResources().length)} منبع</span></div><div class="resource-grid" id="resource-grid">${resourceCards()}</div><p class="small muted mt">لینک منابع ناشران در وب‌سایت همان ناشر باز می‌شود؛ برخی خدمات آن‌ها ممکن است نیازمند حساب یا پرداخت باشد.</p>${sourceLibrary()}`;
}
function sourceLibrary(){
 const sources=(state.studySources||[]).filter(s=>s.exam===state.profile.exam);
 return `<section class="card mt"><div class="card-header"><div><h2>منابع برنامه من</h2><p>محدوده‌هایی که برای مطالعه انتخاب کرده‌ای.</p></div>${sources.length?linkBtn('ساخت برنامه از این منابع','plan','calendar','primary sm'):''}</div>${sources.length?sources.map(source=>`<div class="source-row"><div><strong>${esc(source.title)}</strong><p class="small">${esc(SKILLS[source.skill])} · صفحه ${num(source.from)} تا ${num(source.to)} · ${num(source.minutesPerPage)} دقیقه برای هر صفحه</p></div><div class="row wrap">${source.libraryId?btn('باز کردن منبع','open-resource','book','ghost sm',`data-id="${esc(source.libraryId)}"`):''}${btn('حذف محدوده','remove-source','trash','ghost sm',`data-id="${esc(source.id)}"`)}</div></div>`).join(''):'<p class="small">از کتابخانه، «انتخاب برای برنامه» را بزن و محدوده صفحات را مشخص کن.</p>'}</section><details class="card mt"><summary>افزودن کتاب یا منبع شخصی به برنامه</summary><p class="small mt">اگر کتاب را خودت داری، مشخصات و محدوده مطالعه‌اش را اینجا وارد کن.</p><form id="source-form" class="form-grid mt">${accountField('نام کتاب و بخش','title','','مثلاً Cambridge 19 · Reading Test 1','text','required maxlength="200"')}${selectField('مهارت','skill',Object.entries(SKILLS).filter(([key])=>['reading','listening','writing','speaking'].includes(key)),'reading')}${accountField('صفحه فعلی / شروع','from','','مثلاً ۱۰','text','required inputmode="numeric" maxlength="5"')}${accountField('صفحه پایان','to','','مثلاً ۴۰','text','required inputmode="numeric" maxlength="5"')}${accountField('زمان تقریبی هر صفحه (دقیقه)','minutesPerPage','۱۰','مثلاً ۱۰','text','required inputmode="numeric"')}<div class="field"><span class="field-label">آزمون</span>${tag(state.profile.exam,'green')}</div>${errorSlot()}<button type="submit" class="btn primary">افزودن منبع</button></form></details>`;
}
function legacyMockView(){if(state.mock.active)return activeMockView();if(ui.mockResult)return mockResultView(ui.mockResult);return heading('آزمون و تمرین','تمرین کوتاه، زمان مشخص، و بازخوردی که مرزهایش روشن است.')+notice('این بخش فعلاً تمرین تألیفی کوتاه دارد؛ ماک کامل آزمون و تصحیح تخصصی نوشتار هنوز ارائه نمی‌شود.')+`<div class="mock-options"><article class="card mock-option">${tile('book')}<h2>تمرین زمان‌دار درک مطلب</h2><p>یک متن، هشت سؤال و مرور پاسخ‌ها؛ تمرین پیدا کردن شاهد و مدیریت زمان.</p><div class="info-chips"><span class="info-chip">${I('clock')}۱۲ دقیقه</span><span class="info-chip">${I('doc')}۸ سؤال</span><span class="info-chip">${I('check')}بازخورد فوری</span></div>${btn('شروع تمرین ریدینگ','start-reading','arrow','primary')}</article><article class="card mock-option">${tile('pen','amber')}<h2>تمرین نوشتار متمرکز</h2><p>یک موضوع، فضای نوشتن بدون حواس‌پرتی و ذخیره خودکار متن؛ با شمارش واژه و بندها.</p><div class="info-chips"><span class="info-chip">${I('clock')}۲۰ دقیقه</span><span class="info-chip">${I('pen')}متن آزاد</span><span class="info-chip">${I('shield')}بدون نمره ساختگی</span></div>${btn('شروع تمرین رایتینگ','start-writing','arrow','')}</article></div><section class="card mt"><div class="card-header"><h2>سابقه تمرین‌های من</h2>${tag(`${num(state.mock.history.length)} تمرین`)}</div>${state.mock.history.length?`<div style="overflow-x:auto"><table class="mock-history"><thead><tr><th>تمرین</th><th>تاریخ</th><th>نتیجه</th><th>گزارش</th></tr></thead><tbody>${state.mock.history.map(r=>`<tr><td>${r.kind==='reading'?'درک مطلب':'نوشتار'}</td><td>${fmt(r.at)}</td><td>${r.kind==='reading'?`${num(r.correct)} از ${num(r.total)} پاسخ درست`:`${num(r.words)} واژه`}</td><td><button class="text-btn" data-action="show-mock-result" data-id="${esc(r.id)}">مشاهده ${I('arrow')}</button></td></tr>`).join('')}</tbody></table></div>`:empty('اولین تمرینت اینجا ثبت می‌شود','یکی از تمرین‌ها را انجام بده؛ بعد نتیجه و پاسخ‌ها را مرور کن.','','bars',true)}</section>`;}
function activeMockView(){const a=state.mock.active;if(a.kind==='writing')return heading('فضای تمرین نوشتار','متن هنگام نوشتن ذخیره می‌شود؛ با خروج از صفحه هم زمان ادامه دارد.',`<div class="timer" data-timer>${I('clock')}<span>۲۰:۰۰</span></div>`)+`<section class="card"><div class="card-header"><h2>موضوع تمرین</h2>${tag('تألیفی · تمرین عمومی','green')}</div><div class="passage en">${esc(WRITING_PROMPT)}</div><label class="sr-only" for="writing-draft">متن انگلیسی تمرین نوشتار</label><textarea id="writing-draft" class="writing-area en" spellcheck="true" placeholder="Start writing here...">${esc(a.text||'')}</textarea><div class="writing-meta"><span id="word-count">${num(wordCount(a.text||''))} واژه</span><span>ذخیره خودکار متن در این مرورگر</span></div><div class="form-actions">${btn('پایان و ذخیره تمرین','finish-writing','check','primary')}${btn('خروج و ادامه بعدی','pause-mock','arrow','')}${btn('لغو تمرین','cancel-mock','close','ghost sm')}<span class="muted">شمارش واژه، نمره کیفیت نوشتار نیست.</span></div></section>`;
 const q=MOCK_QUESTIONS[a.index];return heading('تمرین کوتاه درک مطلب','بر اساس متن پاسخ بده؛ زمان حتی با خروج از صفحه ادامه پیدا می‌کند.',`<div class="timer" data-timer>${I('clock')}<span>۱۲:۰۰</span></div>`)+`<div class="test-layout"><section class="card test-question"><details open><summary class="text-btn" style="cursor:pointer;margin-bottom:12px">متن تمرین</summary><div class="passage en">${esc(MOCK_PASSAGE)}</div></details><div class="question-top">${tag('درک مطلب','green')}<span class="small muted">سؤال ${num(a.index+1)} از ${num(MOCK_QUESTIONS.length)}</span></div><h2 class="question-title en">${esc(q.text)}</h2><div class="answers en" role="radiogroup" aria-label="پاسخ تمرین ریدینگ">${q.options.map((o,i)=>`<label class="answer ${a.answers[q.id]===i?'selected':''}"><input type="radio" name="mock-answer" value="${i}" ${a.answers[q.id]===i?'checked':''}><span>${esc(o)}</span><span class="letter">${'ABCD'[i]}</span></label>`).join('')}</div><div class="question-footer">${btn('سؤال قبلی','mock-prev','arrow','',a.index===0?'disabled':'')}${a.index===MOCK_QUESTIONS.length-1?btn('ثبت پاسخ‌ها','finish-reading','check','primary'):btn('سؤال بعدی','mock-next','arrow','primary')}</div></section><aside class="card question-side"><div class="card-header"><h3>سؤال‌های تمرین</h3><span class="small muted" data-answered>${num(Object.keys(a.answers).length)} پاسخ</span></div><div class="question-map">${MOCK_QUESTIONS.map((q,i)=>`<button data-action="mock-jump" data-index="${i}" data-question="${q.id}" class="${i===a.index?'current':''} ${a.answers[q.id]!==undefined?'answered':''}" aria-label="رفتن به سؤال ${num(i+1)}">${num(i+1)}</button>`).join('')}</div><div class="divider"></div><p class="small muted" style="font-size:10px">پس از پایان زمان، پاسخ‌های ثبت‌شده بررسی می‌شوند.</p><div class="mt">${btn('پایان زودتر تمرین','request-finish-reading','check','sm')}${btn('بازگشت به داشبورد','pause-mock','arrow','ghost sm')}${btn('لغو تمرین','cancel-mock','close','ghost sm')}</div></aside></div>`;}
function wordCount(text){return (text.trim().match(/\S+/g)||[]).length;}
function mockResultView(r){if(r.kind==='writing')return heading('تمرین نوشتارت ذخیره شد','این گزارش، آمار متن است؛ کیفیت محتوا و نمره آزمون را ارزیابی نمی‌کند.',btn('بازگشت به تمرین‌ها','close-mock-result','arrow',''))+`<div class="score-breakdown"><div><small>تعداد واژه‌ها</small><strong>${num(r.words)}</strong></div><div><small>بندهای متن</small><strong>${num(r.paragraphs)}</strong></div><div><small>تاریخ ثبت</small><strong style="font-size:16px">${fmt(r.at)}</strong></div></div><section class="card"><div class="card-header"><h2>متن ثبت‌شده من</h2>${btn('کپی متن','copy-writing','doc','sm',`data-id="${esc(r.id)}"`)}</div><div class="passage en" style="min-height:150px">${esc(r.text||'متنی نوشته نشده است.')}</div><div class="soft-box"><strong>برای مرور شخصی:</strong> آیا نظر اصلی روشن است؟ هر بند یک ایده دارد؟ دلیل و مثال آورده‌ای؟ از تکرار غیرضروری کم کرده‌ای؟</div></section>`;
 return heading('گزارش تمرین درک مطلب','پاسخ‌ها و دلیل هر جواب را مرور کن؛ نتیجه به نمره آزمون تبدیل نمی‌شود.',btn('بازگشت به تمرین‌ها','close-mock-result','arrow',''))+`<div class="result-heading"><div class="result-score"><strong>${num(r.correct)}</strong><small>از ${num(r.total)}</small></div><div><h2>${r.correct>=6?'تمرین را با مرور دقیق ادامه بده':'از اشتباه‌ها سرنخ بگیر'}</h2><p>${num(r.answered)} سؤال پاسخ داده شده · ${fmt(r.at)}${r.expired?' · پایان زمان':''}</p></div></div><section class="card"><div class="card-header"><h2>مرور سؤال‌ها</h2>${tag('متن تألیفی مسیرا')}</div>${MOCK_QUESTIONS.map((q,i)=>`<div class="review-item"><div class="row spread"><span class="small muted">سؤال ${num(i+1)}</span>${tag(r.answers[q.id]===q.answer?'درست':r.answers[q.id]===undefined?'بدون پاسخ':'نیازمند مرور',r.answers[q.id]===q.answer?'green':'amber')}</div><h3 class="review-question en">${esc(q.text)}</h3><div class="review-answer en">Correct answer: ${esc(q.options[q.answer])}</div>${r.answers[q.id]!==undefined&&r.answers[q.id]!==q.answer?`<div class="review-answer wrong en">Your answer: ${esc(q.options[r.answers[q.id]])}</div>`:''}<p>${esc(q.explanation)}</p></div>`).join('')}</section>`;
}
function migrationTab(){
 const tab=routeParams().get('tab');
 return ['profile','analysis',...Object.keys(TRACKS)].includes(tab)?tab:'profile';
}

function migrationIntake(){
 const p=state.profile,enabled=includesMigration(p.service),country=countryInfo(p.countryCode||p.country);
 const details=[
  ['نام داوطلب',p.name],['شمارهٔ همراه',p.phone],['مسیر انتخابی',SERVICES[p.service]],
  ['مقطع هدف',DEGREES[p.degree]],['رشتهٔ تحصیلی',p.field],['مقصد اصلی',country?.name||p.country],
  ['شهریهٔ سالانه',p.budget?num(p.budget)+' '+p.budgetCurrency:''],['تمکن سفارت',p.visaFunds?num(p.visaFunds)+' '+p.budgetCurrency:''],
  ['معدل',p.gpa?p.gpa+' / '+p.gpaScale:''],['آزمون زبان',p.exam],['نمرهٔ ثبت‌شدهٔ زبان',p.currentScore],
 ].filter(([,value],index)=>value&&(enabled||index<3));
 const edit=enabled?linkBtn('ویرایش پرونده','profile','pen','sm'):linkBtn('تکمیل پروندهٔ مهاجرت','profile?enable=migration','pen','primary sm');
 const cv=account.resume?`<a class="btn sm" href="/api/resume?download=1" target="_blank" rel="noopener">${I('download')}${esc(account.resume.filename)}</a>`:'';
 return `<div class="migration-intake">
  <section class="card">
   <header class="migration-section-head"><h2>اطلاعات ثبت‌شده</h2>${edit}</header>
   <dl class="migration-details">${details.map(([label,value])=>`<div><dt>${label}</dt><dd dir="auto">${esc(value)}</dd></div>`).join('')}</dl>
   ${p.research?`<h3>سوابق و حوزهٔ تخصصی</h3><p class="migration-text" dir="auto">${esc(p.research)}</p>`:''}
  </section>
  <div class="migration-intake-aside stack">
   ${enabled?destinationCard():''}
   <section class="card"><h2>رزومه</h2>${cv}${p.cv?`<details class="mt-sm"><summary>مشاهدهٔ متن رزومه</summary><div class="migration-text mt-sm" dir="auto">${esc(p.cv)}</div></details>`:!cv?'<p class="small">رزومه‌ای ثبت نشده است.</p>':''}</section>
  </div>
 </div>`;
}

function migrationAnalysis(){
 const record=ui.aiReports.find(report=>report.task==='dashboard'),enabled=includesMigration(state.profile.service);
 const latest=record?dashboardReport(record):`<section class="card"><header class="migration-section-head"><h2>تحلیل پروندهٔ مهاجرت</h2>${
  enabled&&account.aiConfigured&&!account.demo?btn('آماده‌سازی گزارش','prepare-dashboard','spark','primary sm'):
  !enabled?linkBtn('تکمیل پرونده','profile?enable=migration','pen','sm'):''
 }</header><p class="small" aria-live="polite">${esc(ui.autoError||(!enabled?'ابتدا اطلاعات مسیر مهاجرت را در پرونده ثبت کن.':ui.aiLoading?'در حال دریافت گزارش‌های حساب…':'گزارشی برای این پرونده ثبت نشده است.'))}</p></section>`;
 return latest+(enabled?aiView(true):'');
}

function migrationTracking(tab){
 const track=TRACKS[tab],stages=trackingStages(track.kind),entries=state.opportunities.filter(item=>trackingTab(item.kind)===tab);
 const add=btn(track.add,'add-opportunity','plus','primary sm',`data-kind="${track.kind}"`);
 const deadlineLabel=tab==='embassy'?'وقت یا مهلت':'مهلت';
 return `<div class="migration-tracker">
  <header class="migration-section-head"><div><h2>پیگیری ${track.label}</h2><p class="small">${num(entries.length)} مورد ثبت‌شده</p></div>${add}</header>
  ${!entries.length?`<section class="card migration-empty"><span aria-hidden="true">${I(track.icon)}</span><p>هنوز موردی برای ${track.label} ثبت نشده است.</p></section>`:`<div class="board migration-board">${Object.entries(stages).map(([stage,label])=>{
   const list=entries.filter(item=>item.stage===stage);
   return `<section class="board-column"><h3 class="board-title">${label}<span>${num(list.length)}</span></h3>
   ${list.length?list.map(item=>`<article class="board-card" data-tracking-id="${esc(item.id)}">
    ${tag(KINDS[item.kind])}<h4 dir="auto">${esc(item.title)}</h4>${item.institution||item.country?`<p dir="auto">${esc([item.institution,item.country].filter(Boolean).join(' · '))}</p>`:''}
    ${item.deadline?`<p><span>${deadlineLabel}</span> <time datetime="${esc(item.deadline)}">${fmt(item.deadline,{year:'numeric',month:'long',day:'numeric'})}</time></p>`:''}
    <label class="sr-only" for="stage-${esc(item.id)}">وضعیت ${esc(item.title)}</label>
    <select id="stage-${esc(item.id)}" data-opportunity-stage="${esc(item.id)}">${Object.entries(stages).map(([value,name])=>option(value,name,item.stage)).join('')}</select>
    ${btn('جزئیات و ویرایش','opportunity-detail','doc','ghost sm',`data-id="${esc(item.id)}"`)}
   </article>`).join(''):'<p class="board-empty">موردی در این مرحله نیست.</p>'}</section>`;
  }).join('')}</div>`}
 </div>`;
}

function migrationView(){
 const tab=migrationTab(),tabs=[['profile','پرونده','doc'],['analysis','تحلیل هوش مصنوعی','spark'],...Object.entries(TRACKS).map(([id,track])=>[id,track.label,track.icon])];
 return `<section class="migration-page"><header class="migration-heading"><h1>مهاجرت من</h1></header>
 <nav class="migration-tabs" aria-label="بخش‌های مهاجرت">${tabs.map(([id,label,icon])=>`<a href="#migration?tab=${id}" data-nav ${tab===id?'aria-current="page"':''}>${I(icon)}<span>${label}</span></a>`).join('')}</nav>
 <div class="migration-content">${tab==='profile'?migrationIntake():tab==='analysis'?migrationAnalysis():migrationTracking(tab)}</div>
 </section>`;
}

function openDialog(title,body){closeDialog();dialogReturnFocus=document.activeElement;const root=document.querySelector('#dialog-root');root.innerHTML=`<dialog aria-labelledby="dialog-title"><div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button class="icon-btn" data-action="close-dialog" aria-label="بستن پنجره">${I('close')}</button></div><div class="dialog-body">${body}</div></dialog>`;const dialog=root.querySelector('dialog');dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog();}});dialog.addEventListener('close',()=>{root.innerHTML='';dialogReturnFocus?.focus?.();});dialog.showModal();}
function closeDialog(){const d=document.querySelector('dialog');if(d){d.close();document.querySelector('#dialog-root').innerHTML='';}}
function confirmDialog(title,copy,action,label='تأیید',attrs=''){openDialog(title,`<p>${esc(copy)}</p><div class="dialog-actions">${btn(label,action,'check','primary',attrs)}${btn('انصراف','close-dialog','close','')}</div>`);}
function guide(){openDialog('از کجا شروع کنم؟',`<div class="guide-steps"><div class="guide-step"><span class="number">۱</span><div><h3>مسیرت را تعریف کن</h3><p>اطلاعات مسیرت در ثبت‌نام ثبت شده است؛ هر زمان خواستی آن را از پروفایل ویرایش کن.</p></div></div><div class="guide-step"><span class="number">۲</span><div><h3>منابع برنامه را انتخاب کن</h3><p>منابع و محدوده مطالعه را انتخاب کن و بر اساس آن‌ها برنامه هفتگی بساز.</p></div></div><div class="guide-step"><span class="number">۳</span><div><h3>هر روز یک قدم ثبت کن</h3><p>تمرین‌ها را انجام بده، منابع را ذخیره کن و فرصت‌های دانشگاهی را با منبعشان پیگیری کن.</p></div></div></div><div class="soft-box mt">داده‌ها در همین مرورگر نگه داشته می‌شوند. برای انتقال یا نگهداری مستقل، از تنظیمات پشتیبان بگیر.</div><div class="dialog-actions">${linkBtn('تکمیل پروفایل','profile','user','primary')}${btn('متوجه شدم','close-dialog','check','')}</div>`);}
function opportunityDialog(id='',kind='program'){
 const initialKind=Object.hasOwn(KINDS,kind)?kind:'program';
 const o=state.opportunities.find(item=>item.id===id)||{
  title:'',institution:'',country:countryInfo(state.profile.countryCode||state.profile.country)?.name||state.profile.country,
  kind:initialKind,url:'',deadline:'',notes:'',stage:'saved',minScore:'',minGpa:'',gpaScale:'20',exam:state.profile.exam,scoreScale:state.profile.scoreScale,funding:'unknown'
 };
 const embassy=o.kind==='embassy',tab=trackingTab(o.kind),stages=trackingStages(o.kind);
 const title=id?(embassy?'ویرایش پیگیری سفارت':'ویرایش پرونده'):TRACKS[tab].add;
 const kinds=Object.entries(KINDS).filter(([key])=>key!=='embassy');
 const status=selectField('وضعیت پیگیری','stage',Object.entries(stages),o.stage);
 const conditions=embassy?'':`<details class="mt">
  <summary>شرایط درج‌شده در منبع</summary>
  <div class="form-grid mt">${examSelector('آزمون خواسته‌شده',o,true)}${scoreScaleFields(o)}${field('حداقل نمرهٔ زبان','minScore',o.minScore)}${field('حداقل معدل','minGpa',o.minGpa)}
  ${selectField('مقیاس معدل','gpaScale',[['20','از ۲۰'],['4','از ۴'],['5','از ۵'],['10','از ۱۰'],['100','از ۱۰۰']],o.gpaScale)}
  ${selectField('حمایت مالی','funding',[['unknown','نامشخص'],['full','کامل'],['partial','بخشی از هزینه‌ها'],['none','بدون حمایت']],o.funding)}</div>
 </details>`;
 openDialog(title,`<form id="opportunity-form" data-id="${esc(id)}">
  <div class="form-grid">${embassy?'<input type="hidden" name="kind" value="embassy">':selectField('نوع پرونده','kind',kinds,o.kind)}${status}
   ${field(embassy?'عنوان پیگیری':'نام رشته، استاد یا بورسیه','title',o.title,embassy?'مثلاً وقت مصاحبهٔ سفارت':'عنوان پرونده','text','full')}
   ${field(embassy?'سفارت یا مرکز مراجعه':'دانشگاه یا مؤسسه','institution',o.institution)}${field('کشور','country',o.country)}
   ${field(embassy?'تاریخ وقت یا مهلت (میلادی)':'آخرین مهلت (میلادی)','deadline',o.deadline,'','date')}
   ${field('نشانی منبع (اختیاری)','url',o.url,'https://…','url','full')}
  </div>
  ${conditions}
  <div class="field mt"><label for="notes">یادداشت و اقدام بعدی</label><textarea id="notes" name="notes" rows="4" maxlength="10000">${esc(o.notes)}</textarea></div>
  ${errorSlot()}<div class="form-actions"><button class="btn primary" type="submit">${I('check')}ذخیرهٔ پرونده</button>${btn('انصراف','close-dialog','close','')}</div>
 </form>`);
 document.querySelector('#title').required=true;
}

function opportunityDetail(id){
 const o=state.opportunities.find(item=>item.id===id);if(!o)return;
 const embassy=o.kind==='embassy',status=trackingStages(o.kind)[o.stage],url=safeUrl(o.url);
 const fit=embassy?null:opportunityFit(state.profile,o);
 const comparisons=fit?`<div class="divider"></div><h3>تطبیق با اطلاعات من</h3><div class="mt-sm">${tag(fit.label,fit.status==='gap'?'amber':fit.status==='pass'?'green':'')}</div>
  ${fit.checks.map(c=>`<div class="fit-detail"><strong>${esc(c.label)}</strong> · ${esc(c.detail)}</div>`).join('')}`:'';
 const when=o.deadline?fmt(o.deadline,{year:'numeric',month:'long',day:'numeric'}):'';
 const funding={unknown:'نامشخص',full:'کامل',partial:'بخشی از هزینه‌ها',none:'ثبت نشده'}[o.funding];
 openDialog('جزئیات پیگیری',`<div class="row spread">${tag(KINDS[o.kind],'green')}${tag(status||'ذخیره‌شده')}</div>
  <h3 class="mt" dir="auto">${esc(o.title)}</h3><p class="small" dir="auto">${esc([o.institution,o.country].filter(Boolean).join(' · '))}</p>
  <div class="row wrap mt-sm">${when?tag((embassy?'وقت یا مهلت':'مهلت')+' · '+when):''}${!embassy&&funding?tag('حمایت مالی · '+funding):''}</div>
  ${comparisons}
  <h3 class="mt">یادداشت و اقدام بعدی</h3><p class="migration-text" dir="auto">${esc(o.notes||'یادداشتی ثبت نشده است.')}</p>
  <div class="dialog-actions">${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer" class="btn">${I('external')}باز کردن منبع</a>`:''}
   ${btn('ویرایش','edit-opportunity','pen','primary',`data-id="${esc(o.id)}"`)}
   ${o.kind==='professor'?btn('پیش‌نویس مکاتبه','draft-email','mail','',`data-id="${esc(o.id)}"`):''}
   ${btn('حذف','delete-opportunity','trash','danger',`data-id="${esc(o.id)}"`)}
  </div>`);
}

function draftEmail(id){const o=state.opportunities.find(x=>x.id===id);if(!o)return;const p=state.profile;const text=`Subject: Inquiry about research opportunities\n\nDear ${o.title},\n\nMy name is ${p.name||'[your name]'}. I am exploring research opportunities related to ${p.field||'[your field of interest]'}.\n\nMy interests and relevant experience include:\n${p.research||'[add a short, factual description of your experience]'}\n\nI would appreciate learning whether your group is considering new applicants and whether there are any relevant funded opportunities. I would be happy to share my CV and further details.\n\nThank you for your time.\nKind regards,\n${p.name||'[your name]'}`;openDialog('پیش‌نویس اولیه مکاتبه',`<p>این متن یک الگوی اولیه از اطلاعات ثبت‌شده است. نام مخاطب، تناسب پژوهشی و جزئیات را پیش از استفاده بازبینی کن.</p><label class="sr-only" for="email-draft">متن پیش‌نویس ایمیل</label><textarea id="email-draft" class="writing-area en" style="min-height:370px">${esc(text)}</textarea><div class="dialog-actions">${btn('کپی متن','copy-email','doc','primary')}${btn('بستن','close-dialog','close','')}</div>`);}

const VIEWS={dashboard,assessment:assessmentView,plan:planView,resources:resourcesView,mock:mockView,cambridge:practiceView,profile:profileView,migration:migrationView,settings:accountSettings};
const OLD_MIGRATION_ROUTES={ai:'analysis',applications:'applications',opportunities:'applications'};
function render(){
 if(!account.ready)return;
 unmountCambridgePlayer();
 document.body.classList?.remove('auth-only');
 if(!account.registered){renderAuth();return;}
 if(account.portalPending){renderPreparation();return;}
 let route=routeName();
 if(Object.hasOwn(OLD_MIGRATION_ROUTES,route)){
  history.replaceState(null,'','#migration?tab='+OLD_MIGRATION_ROUTES[route]);route='migration';
 }
 if(!Object.hasOwn(VIEWS,route)){location.hash='dashboard';return;}
 const language=includesLanguage(state.profile.service),blocked=!language&&LANGUAGE_PAGES.has(route);
 if(!blocked&&route==='resources'&&currentBook()){showBookReader();return;}
 if(!blocked&&isPracticeRoute()){
  ensurePracticeCatalogScope();
  if(ui.practicePreflight){
   const paper=ui.practiceCatalog?.exams.find(p=>p.id===ui.practicePreflight.id);
   if(paper){document.querySelector('#app').innerHTML=renderExamPreflight(paper,ui.practicePreflight,state.profile,examCenterHelpers());document.title='آماده‌سازی آزمون | maseera';return;}
   ui.practicePreflight=null;
  }
  if(ui.practiceSession?.section&&(route!=='cambridge'||ui.practiceSessionOrigin==='cambridge'||ui.practiceCatalog?.exams.some(p=>p.id===ui.practiceSession.examId))){
   document.querySelector('#app').innerHTML=practicePlayer();document.title='تمرین '+ui.practiceSession.title+' | maseera';
   updatePracticeClock();if(usesCambridgePreset(ui.practiceSession))mountCambridgePlayer(document.querySelector('.cambridge-player'));
   return;
  }
 }
 const page=route==='migration'?route+':'+migrationTab():route;
 const y=window.scrollY,enteringDashboard=route==='dashboard'&&page!==lastRoute;
 const view=blocked?heading(pageTitle(route),'',linkBtn('افزودن مسیر زبان','profile?enable=language','plus','primary sm'))+`<section class="card"><p>برای استفاده از این بخش، آزمون هدف و برنامهٔ مطالعه را در پروفایل ثبت کن.</p></section>`:VIEWS[route]();
 document.querySelector('#app').innerHTML=shell(view,route);
 document.title=`${pageTitle(route)} | maseera`;
 if(state.mock.active&&route!=='mock'){
  document.querySelector('#main').insertAdjacentHTML('afterbegin',`<div class="notice amber">${I('clock')}<span>یک تمرین زمان‌دار در حال اجراست.</span><a class="text-btn" href="#mock" data-nav>ادامهٔ تمرین</a></div>`);
 }
 if(page!==lastRoute){window.scrollTo(0,0);document.querySelector('#main').focus({preventScroll:true});}else window.scrollTo(0,y);
 lastRoute=page;updateTimer();updateSyncStatus();
 if(route==='dashboard'&&language&&!account.demo&&!ui.dashboardRequest&&(enteringDashboard||ui.dashboardExam!==state.profile.exam))loadDashboardOverview();
 if((route==='dashboard'&&includesMigration(state.profile.service)||route==='migration'&&migrationTab()==='analysis')&&!ui.aiLoaded)loadAiReports();
 if(language&&!account.demo&&route==='assessment'&&!ui.languageLoaded)loadLanguageHistory();
 if(language&&isPracticeRoute()&&!ui.practiceLoaded)loadPractice();
 if(language&&route==='resources'&&!account.demo&&!ui.resourceLoading&&(!ui.resourceLoaded||ui.resourceProfileExam!==state.profile.exam))loadStudyResources();
}
function closeMenu(){const wasOpen=document.querySelector('.app-sidebar')?.classList.contains('open');document.querySelector('.app-sidebar')?.classList.remove('open');document.querySelector('.sidebar-overlay')?.classList.remove('open');document.querySelector('.mobile-menu')?.setAttribute('aria-expanded','false');document.body.style.overflow='';if(wasOpen)document.querySelector('.mobile-menu')?.focus();}
function setFormError(form,text){const el=form.querySelector('[data-form-error]');if(el){el.textContent=text;el.scrollIntoView({behavior:'smooth',block:'nearest'});}else toast(text,true);}
function decimal(value){return String(value||'').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/٫/g,'.').trim();}
function formProfile(form){const data=new FormData(form);return normalizeProfile({...state.profile,...Object.fromEntries(data),gpa:decimal(data.get('gpa')??state.profile.gpa),currentScore:form.dataset.clearOfficialScore==='true'?'':decimal(data.get('currentScore')??state.profile.currentScore),studyDays:form.querySelector('[name=studyDays]')?data.getAll('studyDays').map(Number):state.profile.studyDays});}
async function buildPlan(profile,start=localISO()){
 if(ui.planBusy)return;ui.planExpanded=false;state.profile=profile;
 if(account.demo){state.plan=makeSourcePlan(profile,state.studySources,start);save();render();return;}
 const userId=account.user?.userId;ui.planBusy=true;render();
 try{save();await flushSync();const r=await api('/api/study-plan',{method:'POST',body:JSON.stringify({start})});if(account.user?.userId!==userId)return;state.plan=r.plan;logEvent('برنامه هفتگی مطالعه تنظیم شد.');save();toast('برنامه هفتگی آماده شد.');}
 catch(e){toast(e.message,true);}finally{if(account.user?.userId===userId){ui.planBusy=false;render();}}
}
function finishAssessment(){const missing=QUESTIONS.findIndex(q=>state.assessment.answers[q.id]===undefined);if(missing>=0){state.assessment.index=missing;save();render();toast('برای ثبت نتیجه، همه سؤال‌ها را پاسخ بده.',true);return;}state.assessment.result=analyzeAssessment(state.assessment.answers,QUESTIONS);logEvent('ارزیابی کوتاه زبان تکمیل شد.');save();render();toast('نتیجه و پیشنهاد تمرین آماده است.');}
function startMock(kind){if(state.mock.active){go('mock');return;}state.mock.active=kind==='reading'?{kind,startedAt:Date.now(),endsAt:Date.now()+12*60*1000,index:0,answers:{}}:{kind,startedAt:Date.now(),endsAt:Date.now()+20*60*1000,text:''};ui.mockResult=null;save();go('mock');}
function finishReading(expired=false,force=false){const a=state.mock.active;if(!a||a.kind!=='reading')return;const answered=Object.keys(a.answers).length;if(!expired&&!force&&answered<MOCK_QUESTIONS.length){confirmDialog('پایان تمرین؟',`${num(MOCK_QUESTIONS.length-answered)} سؤال بدون پاسخ مانده است. پاسخ‌های فعلی ثبت و بررسی می‌شوند.`,'confirm-finish-reading','ثبت همین پاسخ‌ها');return;}closeDialog();const score=analyzeAssessment(a.answers,MOCK_QUESTIONS);const r={id:uid(),kind:'reading',at:new Date().toISOString(),answers:{...a.answers},correct:score.correct,total:score.total,answered:score.answered,expired};state.mock.history.unshift(r);state.mock.history=state.mock.history.slice(0,50);state.mock.active=null;ui.mockResult=r;logEvent('تمرین درک مطلب انجام و گزارش آن ثبت شد.');save();if(isPracticeRoute())render();toast(expired?'زمان تمرین تمام شد؛ گزارش ذخیره شد.':'گزارش تمرین آماده شد.');}
function finishWriting(expired=false){const a=state.mock.active;if(!a||a.kind!=='writing')return;const text=a.text||'';if(!expired&&!text.trim()){toast('اول کمی متن بنویس؛ یا تمرین را لغو کن.',true);return;}const r={id:uid(),kind:'writing',at:new Date().toISOString(),text,words:wordCount(text),paragraphs:text.trim()?text.trim().split(/\n\s*\n/).length:0,expired};state.mock.history.unshift(r);state.mock.history=state.mock.history.slice(0,50);state.mock.active=null;state.mock.writingDraft='';ui.mockResult=r;logEvent('متن تمرین نوشتار ذخیره شد.');save();if(isPracticeRoute())render();toast(expired?'زمان نوشتن تمام شد؛ متن ذخیره شد.':'متن و آمار تمرین ذخیره شد.');}
function updateTimer(){const a=state.mock.active;if(!a)return;const seconds=Math.max(0,Math.ceil((a.endsAt-Date.now())/1000));for(const el of document.querySelectorAll('[data-timer]')){el.classList.toggle('urgent',seconds<=60);const time=`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);el.innerHTML=I('clock')+`<span>${time}</span>`;}if(seconds===0){if(a.kind==='reading')finishReading(true,true);else finishWriting(true);}}
async function copyText(text,source){try{await navigator.clipboard.writeText(text);toast('متن کپی شد.');}catch{source?.focus();source?.select();toast('کپی خودکار ممکن نشد؛ متن را انتخاب و کپی کن.',true);}}
function downloadBackup(){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`maseera-backup-${localISO()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('دریافت فایل پشتیبان آغاز شد.');}
function globalSearch(query){const q=query.trim().toLowerCase();if(!q){toast('یک عبارت برای جست‌وجو بنویس.');return;}const resources=RESOURCES.filter(r=>`${r.title} ${r.description} ${r.publisher}`.toLowerCase().includes(q));const opportunities=state.opportunities.filter(o=>`${o.title} ${o.institution} ${o.country} ${o.notes}`.toLowerCase().includes(q));openDialog('نتیجه جست‌وجو',`<p>${num(resources.length+opportunities.length)} نتیجه برای «${esc(query)}»</p><div class="search-results">${resources.map(r=>`<article class="search-result">${tile(r.icon)}<div><h3>${esc(r.title)}</h3><p>${esc(r.publisher)}</p></div><a class="text-btn" href="${r.url}" target="_blank" rel="noopener noreferrer">منبع ${I('external')}</a></article>`).join('')}${opportunities.map(o=>`<article class="search-result">${tile('graduation')}<div><h3>${esc(o.title)}</h3><p>${esc(o.institution)}</p></div><button class="text-btn" data-action="opportunity-detail" data-id="${esc(o.id)}">بررسی ${I('arrow')}</button></article>`).join('')}${!resources.length&&!opportunities.length?empty('نتیجه‌ای پیدا نشد','با نام منبع، مهارت، دانشگاه یا کشور دوباره امتحان کن.','','search',true):''}</div>`);}

document.addEventListener('click',async event=>{
 if(event.target.closest('.skip-link')){event.preventDefault();document.querySelector('#main').focus();document.querySelector('#main').scrollIntoView();return;}
 if(event.target.closest('a[data-nav]')){closeMenu();closeDialog();}
 if(!account.registered)return;
 const el=event.target.closest('[data-action]');if(!el||el.disabled)return;const action=el.dataset.action,id=el.dataset.id;
 try{switch(action){
  case 'toggle-menu':{const open=document.querySelector('.app-sidebar').classList.toggle('open');document.querySelector('.sidebar-overlay').classList.toggle('open',open);el.setAttribute('aria-expanded',String(open));document.body.style.overflow=open?'hidden':'';if(open)document.querySelector('.drawer-close')?.focus();break;}
  case 'close-menu':closeMenu();break;
  case 'close-dialog':closeDialog();break;
  case 'guide':guide();break;
  case 'profile-guide':openDialog('چطور پروفایل را تکمیل کنم؟','<p>رشته و هدف واقعی، معدل با مقیاس اصلی، وضعیت مدرک زبان و بودجه را ثبت کن. هر بخش می‌تواند فعلاً خالی بماند؛ مسیرا موارد ناقص را مشخص می‌کند.</p><div class="soft-box">رزومه در حسابت ذخیره می‌شود. با درخواست تحلیل هوشمند، متن مرتبط برای پردازش به Google Gemini ارسال می‌شود. متن و فایل TXT قابل ثبت است.</div>'+`<div class="dialog-actions">${btn('متوجه شدم','close-dialog','check','primary')}</div>`);break;
  case 'start-assessment':state.assessment={answers:{},index:0,startedAt:new Date().toISOString(),result:null};save();render();break;
  case 'pause-assessment':go('dashboard');toast('پاسخ‌ها ذخیره شدند؛ بعداً ادامه بده.');break;
  case 'assessment-prev':state.assessment.index=Math.max(0,state.assessment.index-1);save();render();break;
  case 'assessment-next':state.assessment.index=Math.min(QUESTIONS.length-1,state.assessment.index+1);save();render();break;
  case 'assessment-jump':state.assessment.index=Number(el.dataset.index);save();render();break;
  case 'finish-assessment':finishAssessment();break;
  case 'retake-assessment':confirmDialog('ارزیابی تازه شروع شود؟','پاسخ‌ها و نتیجه ارزیابی قبلی با آزمون تازه جایگزین می‌شوند. برنامه مطالعه فعلی تا بازتنظیم حفظ می‌شود.','confirm-retake','شروع دوباره');break;
  case 'confirm-retake':closeDialog();state.assessment={answers:{},index:0,startedAt:new Date().toISOString(),result:null};save();render();break;
  case 'regenerate-plan':buildPlan(normalizeProfile(state.profile),state.plan.start||localISO());break;
  case 'previous-week':buildPlan(normalizeProfile(state.profile),addDays(state.plan.start,-7));break;
  case 'next-week':buildPlan(normalizeProfile(state.profile),addDays(state.plan.start,7));break;
  case 'print-plan':printDocument('برنامه مطالعه',document.querySelector('.plan-layout>div')?.innerHTML||planView());break;
  case 'toggle-plan-config':ui.planExpanded=!ui.planExpanded;render();break;
  case 'bookmark':if(!RESOURCES.some(r=>r.id===id))break;state.savedResources=state.savedResources.includes(id)?state.savedResources.filter(x=>x!==id):[...state.savedResources,id];save();document.querySelector('#resource-grid').innerHTML=resourceCards();document.querySelector('#resource-count').textContent=`${num(filteredResources().length)} منبع`;toast(state.savedResources.includes(id)?'منبع به فهرستت اضافه شد.':'منبع از فهرست ذخیره‌شده حذف شد.');break;
  case 'toggle-saved-resources':ui.resourceSaved=!ui.resourceSaved;render();break;
  case 'reset-resource-filters':ui.resourceQuery='';ui.resourceSkill='all';ui.resourceExam='all';ui.resourceSaved=false;render();break;
  case 'start-reading':startMock('reading');break;
  case 'start-writing':startMock('writing');break;
  case 'pause-mock':go('dashboard');toast('تمرین ذخیره شد؛ زمان همچنان ادامه دارد.');break;
  case 'mock-prev':if(state.mock.active?.kind==='reading'){state.mock.active.index=Math.max(0,state.mock.active.index-1);save();render();}break;
  case 'mock-next':if(state.mock.active?.kind==='reading'){state.mock.active.index=Math.min(MOCK_QUESTIONS.length-1,state.mock.active.index+1);save();render();}break;
  case 'mock-jump':if(state.mock.active?.kind==='reading'){state.mock.active.index=Number(el.dataset.index);save();render();}break;
  case 'request-finish-reading':case 'finish-reading':finishReading();break;
  case 'confirm-finish-reading':finishReading(false,true);break;
  case 'finish-writing':finishWriting();break;
  case 'cancel-mock':confirmDialog('تمرین لغو شود؟','متن یا پاسخ‌های این تمرین حذف می‌شوند و در سابقه ثبت نخواهند شد.','confirm-cancel-mock','لغو تمرین');break;
  case 'confirm-cancel-mock':closeDialog();state.mock.active=null;save();render();toast('تمرین لغو شد.');break;
  case 'show-mock-result':ui.mockResult=state.mock.history.find(r=>r.id===id);render();break;
  case 'close-mock-result':ui.mockResult=null;render();break;
  case 'copy-writing':await copyText(state.mock.history.find(r=>r.id===id)?.text||'');break;
  case 'add-opportunity':opportunityDialog('',el.dataset.kind);break;
  case 'edit-opportunity':opportunityDialog(id);break;
  case 'opportunity-detail':opportunityDetail(id);break;
  case 'draft-email':draftEmail(id);break;
  case 'copy-email':await copyText(document.querySelector('#email-draft').value,document.querySelector('#email-draft'));break;
  case 'delete-opportunity':confirmDialog('فرصت حذف شود؟','این فرصت و یادداشت‌هایش از فهرست و تابلوی پیگیری تو حذف می‌شوند.','confirm-delete-opportunity','حذف فرصت',`data-id="${esc(id)}"`);break;
  case 'confirm-delete-opportunity':closeDialog();state.opportunities=state.opportunities.filter(o=>o.id!==id);save();render();toast('فرصت حذف شد.');break;
  case 'export-data':downloadBackup();break;
  case 'confirm-import':state=ui.pendingImport;ui.pendingImport=null;closeDialog();save();ui.mockResult=null;go('dashboard');toast('پشتیبان بازیابی شد.');break;
 }}catch(error){console.error(error);toast(error.message||'این کار انجام نشد؛ دوباره تلاش کن.',true);}
});

document.addEventListener('submit',event=>{
 const form=event.target;if(!['profile-form','plan-form','opportunity-form','global-search'].includes(form.id))return;event.preventDefault();
 try{
  if(form.id==='global-search'){globalSearch(new FormData(form).get('query')||'');return;}
  if(form.id==='profile-form'){
   const p=formProfile(form);const levelError=levelInputError(p)||(includesLanguage(p.service)?examScoreError(p):'');if(levelError)return setFormError(form,levelError);if(p.gpa!==''&&(!Number.isFinite(Number(p.gpa))||Number(p.gpa)<0||Number(p.gpa)>Number(p.gpaScale)))return setFormError(form,'معدل باید یک عدد در محدوده مقیاس انتخاب‌شده باشد.');
   if(includesLanguage(p.service)&&!p.studyDays.length)return setFormError(form,'حداقل یک روز برای مطالعه انتخاب کن.');if(includesMigration(p.service)){const migrationError=migrationInputError(p);if(migrationError)return setFormError(form,migrationError);}if(!p.name.trim())return setFormError(form,'نام را بنویس.');state.profile=p;ui.aiLoaded=false;logEvent('اطلاعات پروفایل و مسیر به‌روز شد.');save();render();toast(state.plan.days.length?'پروفایل ذخیره شد؛ برای اعمال تغییرات روی هفته، برنامه را بازتنظیم کن.':'پروفایل ذخیره شد. حالا می‌توانی برنامه‌ات را بسازی.');return;
  }
  if(form.id==='plan-form'){const p=formProfile(form);const scoreError=examScoreError(p);if(scoreError)return setFormError(form,scoreError);if(!p.studyDays.length)return setFormError(form,'حداقل یک روز مطالعه انتخاب کن.');if(!p.target.trim())return setFormError(form,'نمره یا سطح هدف را مشخص کن.');buildPlan(p,state.plan.start||localISO());return;}
  if(form.id==='opportunity-form'){
   const d=Object.fromEntries(new FormData(form)),url=safeUrl(d.url),title=String(d.title||'').trim();
   if(!title||!Object.hasOwn(KINDS,d.kind))return setFormError(form,'عنوان و نوع پرونده را مشخص کن.');
   if(String(d.url||'').trim()&&!url)return setFormError(form,'نشانی معتبر با http یا https وارد کن.');
   for(const key of ['minScore','minGpa']){d[key]=decimal(d[key]||'');if(d[key]!==''&&(!Number.isFinite(Number(d[key]))||Number(d[key])<0))return setFormError(form,'شرط معدل و زبان باید عدد معتبر و غیرمنفی باشد.');}
   if(d.minGpa!==''&&Number(d.minGpa)>Number(d.gpaScale))return setFormError(form,'حداقل معدل از مقیاس انتخاب‌شده بزرگ‌تر است.');if(d.minScore!==''&&!d.exam)return setFormError(form,'برای شرط زبان، نام آزمون را هم انتخاب کن.');
   d.scoreScale=normalizeScoreScale(d.exam,d.scoreScale);if(d.minScore){const scoreError=examScoreError({exam:d.exam,scoreScale:d.scoreScale,target:d.minScore,currentScore:''});if(scoreError)return setFormError(form,scoreError);}
   const id=form.dataset.id,existing=state.opportunities.find(o=>o.id===id),o={...existing,...d,title:title.slice(0,300),institution:d.institution.trim().slice(0,300),country:d.country.trim().slice(0,100),url,
    stage:Object.hasOwn(trackingStages(d.kind),d.stage)?d.stage:'saved',id:existing?.id||uid(),createdAt:existing?.createdAt||new Date().toISOString()};
   if(existing)state.opportunities=state.opportunities.map(item=>item.id===id?o:item);else state.opportunities.unshift(o);
   logEvent(existing?'اطلاعات پیگیری به‌روز شد.':'پروندهٔ پیگیری اضافه شد.');save();closeDialog();
   if(routeName()==='migration'&&Object.hasOwn(TRACKS,migrationTab())&&trackingTab(o.kind)!==migrationTab())go('migration?tab='+trackingTab(o.kind));else render();
   toast('پرونده ذخیره شد.');return;
  }
 }catch(error){console.error(error);setFormError(form,error.message||'ثبت اطلاعات انجام نشد.');}
});

document.addEventListener('change',async event=>{const el=event.target;
 try{
  if(el.dataset.task){const task=state.plan.days.flatMap(d=>d.tasks).find(t=>t.id===el.dataset.task);if(!task)return;if(el.checked){state.completed[task.id]=new Date().toISOString();logEvent(`تمرین ${SKILLS[task.skill]} انجام شد.`);}else delete state.completed[task.id];save();render();return;}
  if(el.name==='assessment-answer'){const q=QUESTIONS[state.assessment.index];state.assessment.answers[q.id]=Number(el.value);save();updateAnswerUI(q.id);return;}
  if(el.name==='mock-answer'&&state.mock.active?.kind==='reading'){const q=MOCK_QUESTIONS[state.mock.active.index];state.mock.active.answers[q.id]=Number(el.value);save();updateAnswerUI(q.id);return;}
  if(el.id==='resource-skill'||el.id==='resource-exam'){ui[el.id==='resource-skill'?'resourceSkill':'resourceExam']=el.value;updateResources();return;}
  if(el.dataset.opportunityStage){const o=state.opportunities.find(o=>o.id===el.dataset.opportunityStage);if(o&&Object.hasOwn(trackingStages(o.kind),el.value)){o.stage=el.value;logEvent(`وضعیت «${o.title}» به ${trackingStages(o.kind)[o.stage]} تغییر کرد.`);save();render();toast('وضعیت پیگیری به‌روز شد.');}return;}
  if(el.id==='cv-file'){const file=el.files[0];if(!file)return;if(file.size>250000)return toast('فایل متنی باید کمتر از ۲۵۰ کیلوبایت باشد.',true);const text=await file.text();document.querySelector('#cv').value=text.slice(0,50000);toast('متن اضافه شد؛ برای نگه‌داشتن آن پروفایل را ذخیره کن.');return;}
  if(el.id==='import-file'){const file=el.files[0];if(!file)return;if(file.size>5000000){el.value='';return toast('فایل پشتیبان باید کمتر از ۵ مگابایت باشد.',true);}try{ui.pendingImport=validateImport(JSON.parse(await file.text()),QUESTIONS);confirmDialog('پشتیبان بازیابی شود؟','اطلاعات فعلی این حساب با فایل انتخاب‌شده جایگزین می‌شود.','confirm-import','بازیابی اطلاعات');}catch(error){toast(error.message||'فایل قابل بازیابی نیست.',true);}el.value='';return;}
 }catch(error){console.error(error);toast('اطلاعات ثبت نشد؛ دوباره بررسی کن.',true);}
});
function updateAnswerUI(questionId){for(const label of document.querySelectorAll('.answer'))label.classList.toggle('selected',label.querySelector('input')?.checked);document.querySelector(`[data-question="${questionId}"]`)?.classList.add('answered');const count=routeName()==='assessment'?Object.keys(state.assessment.answers).length:Object.keys(state.mock.active?.answers||{}).length;const el=document.querySelector('[data-answered]');if(el)el.textContent=`${num(count)} پاسخ`;}
function updateResources(){document.querySelector('#resource-grid').innerHTML=resourceCards();document.querySelector('#resource-count').textContent=`${num(filteredResources().length)} منبع`;}
document.addEventListener('input',event=>{const el=event.target;if(el.id==='resource-query'){ui.resourceQuery=el.value;updateResources();}if(el.id==='writing-draft'&&state.mock.active?.kind==='writing'){state.mock.active.text=el.value.slice(0,30000);save();document.querySelector('#word-count').textContent=`${num(wordCount(el.value))} واژه`;}});
window.addEventListener('hashchange',()=>{bookVoiceController.leave();speakingCapture?.stop().catch(()=>{});window.speechSynthesis?.cancel();closeMenu();closeDialog();render();});

document.addEventListener('keydown',event=>{
 if(event.key==='Escape')closeMenu();
 if(event.key==='Tab'&&document.querySelector('.app-sidebar.open')){
  const drawer=document.querySelector('.app-sidebar.open'),items=[...drawer.querySelectorAll('a[href],button:not([disabled])')].filter(el=>el.getClientRects().length),first=items[0],last=items.at(-1);
  if(event.shiftKey&&(document.activeElement===first||!drawer.contains(document.activeElement))){event.preventDefault();last?.focus();}
  else if(!event.shiftKey&&(document.activeElement===last||!drawer.contains(document.activeElement))){event.preventDefault();first?.focus();}
 }
});
setInterval(updateTimer,1000);
setInterval(updateDashboardDate,60000);


// Account onboarding, synchronization and AI reports.
function freshSignupDraft(){return {...freshState().profile,service:'',levelMethod:'',degree:'',studyDays:[]};}
const account={ready:false,user:null,registered:false,demo:false,portalPending:false,revision:0,signIn:'',signUp:'',signOut:'',aiConfigured:false,aiTrial:false,adminAccess:false,mode:'choose',step:1,panel:0,draft:freshSignupDraft(),resumeFile:null,resume:null,resumeTextOpen:false,resumeBusy:false,resumeError:'',credentials:{username:'',password:''},sync:'saved',error:'',conflict:false,recovery:null};
let syncTimer=null,syncPromise=null,dirtyVersion=0,savedVersion=0;
const DRAFT_KEY='masira.signup.v3';
const assessmentReady=()=>account.assessmentConfigured??account.aiConfigured;
const cacheKey=()=>`masira.account.${account.user?.userId||'anonymous'}`;
const isGuest=()=>account.user?.provider==='guest';
try{const draft=JSON.parse(sessionStorage.getItem(DRAFT_KEY)||'null');if(draft?.profile){account.draft=normalizeProfile(draft.profile);account.credentials.username=account.draft.username;}}catch{}
async function api(path,options={}){
 if(account.demo)throw new Error('در حالت آزمایشی، درخواست واقعی به حساب یا هوش مصنوعی ارسال نمی‌شود.');
 const r=await fetch(path,{credentials:'same-origin',cache:'no-store',...options,headers:{...(options.body instanceof FormData?{}:{'Content-Type':'application/json'}),...(account.user?.userId?{'X-Masira-Workspace':account.user.userId}:{}),...options.headers}});
 let data;try{data=await r.json();}catch{throw new Error('پاسخ سرویس قابل خواندن نیست.');}
 if(!r.ok){const e=new Error(data.error||'درخواست انجام نشد.');e.code=data.code;e.status=r.status;e.retryAfter=Number(data.retryAfter)||0;throw e;}return data;
}
function storeDraft(){if(account.demo)return storeDemo();try{sessionStorage.setItem(DRAFT_KEY,JSON.stringify({profile:account.draft}));}catch{toast('پیش‌نویس ثبت‌نام در این مرورگر ذخیره نمی‌شود.',true);}}
function writeCache(pending){if(account.demo)return storeDemo();try{localStorage.setItem(cacheKey(),JSON.stringify({state,revision:account.revision,pending}));storageWorks=true;}catch{storageWorks=false;}}
async function bootstrap(){
 try{
  const entryParams=new URLSearchParams(location.search);
  if(entryParams.get('demo')==='1'){if(entryParams.get('signup')==='1')startDemo();else restoreDemo();return;}
  const legacy=entryParams.get('legacy')==='1',accountOnly=entryParams.get('account')==='1';
  const session=await api('/api/session'+(legacy?'?legacy=1':accountOnly?'?account=1':''));
  if(!session.user&&!legacy&&!accountOnly){
   const openGuest=()=>api('/api/auth',{method:'POST',body:JSON.stringify({action:'guest'})});
   const locks=window.navigator?.locks;
   Object.assign(session,await (locks?locks.request('masira-guest-session',openGuest):openGuest()));
  }
  Object.assign(account,session);account.registered=!!session.workspace;
  if(legacy)history.replaceState(null,'','/'+location.hash);
  if(session.workspace){
   state=validateImport(session.workspace.state,QUESTIONS,{restoreActive:true});account.revision=session.workspace.revision;
   try{const cache=JSON.parse(localStorage.getItem(cacheKey())||'null');if(cache?.pending)account.recovery=cache;}catch{}
   if(!account.recovery)writeCache(false);
   if(includesMigration(state.profile.service)){try{account.resume=(await api('/api/resume')).resume;}catch{account.resumeError='اطلاعات فایل رزومه دریافت نشد؛ صفحه را تازه کن.';}}
  }else if(account.user){account.mode='signup';account.step=1;if(!account.draft.name&&latinName(account.user.fullName||''))account.draft.name=account.user.fullName;}
  account.ready=true;account.portalPending=account.registered&&!isGuest()&&includesMigration(state.profile.service)&&account.aiConfigured;render();if(account.portalPending)await prepareDashboard();
 }catch(e){document.querySelector('#app').innerHTML=`<main class="connection-screen" id="main"><img src="/assets/mark.svg" width="52" alt="maseera"><h1>ارتباط با مسیرا برقرار نشد</h1><p>${esc(e.message)}</p>${btn('تلاش دوباره','retry-session','refresh','primary')}${btn('تجربه آزمایشی بدون ثبت‌نام','start-demo','compass','')}</main>`;}
}
function saveAccount(){
 if(!account.registered)return false;
 if(account.demo){storeDemo();updateSyncStatus();return true;}
 dirtyVersion++;account.sync='pending';account.error='';writeCache(true);updateSyncStatus();
 clearTimeout(syncTimer);syncTimer=setTimeout(()=>flushSync().catch(()=>{}),550);return true;
}
async function flushSync(){
 clearTimeout(syncTimer);
 if(account.demo){storeDemo();return;}
 if(account.conflict)throw new Error('ابتدا تغییر هم‌زمان اطلاعات را بررسی کن.');
 if(syncPromise){await syncPromise;if(dirtyVersion>savedVersion)return flushSync();return;}
 if(dirtyVersion===savedVersion)return;
 const version=dirtyVersion,snapshot=JSON.parse(JSON.stringify(state));account.sync='pending';updateSyncStatus();
 syncPromise=(async()=>{
  try{
   const result=await api('/api/workspace',{method:'PUT',body:JSON.stringify({state:snapshot,revision:account.revision})});
   account.revision=result.revision;savedVersion=version;account.sync=dirtyVersion===version?'saved':'pending';account.error='';writeCache(dirtyVersion!==version);
  }catch(e){account.sync='error';account.error=e.message;account.conflict=e.code==='revision_conflict';writeCache(true);throw e;}
  finally{syncPromise=null;updateSyncStatus();}
 })();
 await syncPromise;if(dirtyVersion>savedVersion)return flushSync();
}
function updateSyncStatus(){
 if(account.demo){for(const el of document.querySelectorAll('[data-sync-status]')){el.textContent='آزمایشی · ذخیره در همین تب';el.classList.remove('sync-failed');}return;}
 for(const el of document.querySelectorAll('[data-sync-status]')){el.textContent=account.sync==='saved'?'ذخیره‌شده در حساب':account.sync==='pending'?'در حال ذخیره در حساب…':'ذخیره در حساب انجام نشد';el.classList.toggle('sync-failed',account.sync==='error');}
 const main=document.querySelector('.main');if(!main)return;
 let box=document.querySelector('#account-alert');
 if(!account.error&&!account.recovery){box?.remove();return;}
 if(!box){box=document.createElement('div');box.id='account-alert';box.className='notice amber account-alert';box.setAttribute('role','status');main.prepend(box);}
 box.innerHTML=I('info')+`<div><strong>${esc(account.recovery?'یک پیش‌نویس ذخیره‌نشده از این حساب پیدا شد.':account.error)}</strong><p>نسخه مرورگر را می‌توانی پشتیبان بگیری یا دوباره در حساب ذخیره کنی.</p><div class="row wrap">${btn('دریافت نسخه مرورگر','download-pending','download','sm')}${account.recovery?btn('بازیابی پیش‌نویس','recover-pending','refresh','sm'):account.conflict?btn('دریافت نسخه جدید حساب','reload-account','refresh','sm'):btn('تلاش برای ذخیره','retry-sync','refresh','sm')}</div></div>`;
}
const signAnchor=(label,url)=>`<a class="btn primary auth-continue" href="${esc(url)}" target="_top">${I('shield')}<span>${esc(label)}</span>${I('arrow')}</a>`;
function entryIllustration(){return `<svg viewBox="0 0 500 380" fill="none" aria-hidden="true"><defs><linearGradient id="entry-card" x1="145" y1="70" x2="348" y2="310" gradientUnits="userSpaceOnUse"><stop stop-color="#fffef3"/><stop offset="1" stop-color="#e2ebcb"/></linearGradient><linearGradient id="entry-book" x1="282" y1="160" x2="416" y2="298" gradientUnits="userSpaceOnUse"><stop stop-color="#55966f"/><stop offset="1" stop-color="#2b6551"/></linearGradient></defs><circle cx="258" cy="191" r="149" stroke="#c9e2ac" stroke-opacity=".17"/><circle cx="258" cy="191" r="118" stroke="#c9e2ac" stroke-opacity=".12"/><path class="entry-dashed-route" d="M63 294C125 351 181 309 147 259C113 210 73 174 123 113C174 50 309 38 405 96" stroke="#d9ec9f" stroke-opacity=".7" stroke-width="2" stroke-dasharray="5 9"/><circle cx="63" cy="294" r="6" fill="#d9ec9f"/><circle cx="405" cy="96" r="18" fill="#d9ec9f"/><path d="m398 96 5 5 9-11" stroke="#234f3e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><g class="entry-paper"><g transform="rotate(-9 238 198)"><rect x="135" y="75" width="213" height="250" rx="20" fill="#092d27" fill-opacity=".23" transform="translate(6 12)"/><rect x="135" y="75" width="213" height="250" rx="20" fill="url(#entry-card)"/><rect x="157" y="98" width="77" height="19" rx="9.5" fill="#d5e6ae"/><circle cx="316" cy="108" r="7" fill="#296a51"/><path d="M159 143h111M159 154h79" stroke="#255b47" stroke-width="7" stroke-linecap="round"/><path d="M159 182h143M159 195h121M159 208h133" stroke="#9db099" stroke-opacity=".55" stroke-width="4" stroke-linecap="round"/><rect x="157" y="234" width="39" height="39" rx="12" fill="#296b51"/><path d="m167 254 6 6 13-16" stroke="#e4efc0" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M211 245h62M211 259h91" stroke="#8caa80" stroke-width="4" stroke-linecap="round"/><path d="M159 297h49M284 297h39" stroke="#9eaf94" stroke-width="3" stroke-linecap="round"/></g></g><g class="entry-book"><g transform="rotate(13 353 247)"><rect x="294" y="169" width="122" height="154" rx="17" fill="#082e28" fill-opacity=".3" transform="translate(4 10)"/><rect x="294" y="169" width="122" height="154" rx="17" fill="url(#entry-book)"/><path d="M310 170v152" stroke="#a8cf98" stroke-opacity=".45" stroke-width="2"/><path d="m331 226 30-15 30 15-30 16-30-16Zm11 7v20c13 9 25 9 38 0v-20m11-7v26" stroke="#edf3d4" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M330 284h56M345 294h26" stroke="#c6dfae" stroke-width="3" stroke-linecap="round"/></g></g><path d="m91 158 4 11 12 4-12 4-4 12-4-12-12-4 12-4 4-11Z" fill="#d9ec9f"/><circle cx="394" cy="351" r="4" fill="#9fc797"/><circle cx="114" cy="66" r="3" fill="#9fc797"/></svg>`;}
function authLayout(content){
 if(account.mode==='choose')return `<main class="auth-viewport auth-landing welcome-page" id="main" tabindex="-1">
  <header class="welcome-header"><a class="entry-brand" href="/" aria-label="خانه maseera"><img src="/assets/mark.svg" alt=""><div><strong dir="ltr">maseera</strong><span>از هدف، تا قدم بعدی</span></div></a><span class="welcome-header-note">همراهِ مسیر زبان و تحصیل تو</span><span class="welcome-label">یک شروع تازه ${I('spark')}</span></header>
  <div class="welcome-hero"><section class="entry-access" aria-label="ورود یا ثبت‌نام"><div class="entry-access-body"><div class="entry-intro"><span class="entry-eyebrow">با یک قدم ساده شروع کن</span><h1>هدفت هر جاست،<br><em>مسیرت اینجاست.</em></h1><p>برای آزمون زبان آماده شو، برنامهٔ مطالعه‌ات را بساز و قدم‌های مهاجرت تحصیلی را منظم پیش ببر.</p></div>${content}<div class="welcome-reassurance">${I('check')} یک حساب، یک مسیر متناسب با هدف تو</div></div></section>
  <aside class="entry-visual welcome-workspace" aria-label="معرفی امکانات مسیرا"><div class="welcome-orbit" aria-hidden="true"></div><div class="welcome-workspace-top"><span class="welcome-dot"></span><b>فضای پیشرفت تو</b><span class="welcome-workspace-label">MASIRA</span></div><div class="welcome-preview"><div class="welcome-preview-heading">${tile('route')}<div><small>همه‌چیز از یک هدف شروع می‌شود</small><h2>قدم‌های کوچک، مسیر روشن</h2></div></div><ol class="welcome-steps"><li><span>۱</span><div><strong>هدفت را انتخاب کن</strong><small>زبان، مهاجرت تحصیلی یا هر دو</small></div>${I('target')}</li><li><span>۲</span><div><strong>مسیرت را بساز</strong><small>منابع و برنامه متناسب با شرایط تو</small></div>${I('calendar')}</li><li><span>۳</span><div><strong>تمرین کن و جلو برو</strong><small>آزمون، مرور و پیگیری قدم بعدی</small></div>${I('bars')}</li></ol></div><div class="welcome-chips"><span>${I('book')} آمادگی زبان</span><span>${I('graduation')} آیندهٔ تحصیلی</span></div></aside></div>
  <section class="welcome-features" aria-label="با مسیرا چه کار می‌توانی بکنی؟">${[['headphones','تمرین هدفمند','چهار مهارت زبان، آزمون و مرور پاسخ‌ها'],['calendar','برنامهٔ قابل اجرا','منابع و زمان مطالعه، متناسب با روزهای تو'],['graduation','مسیر تحصیلی منظم','رزومه، مقصد و پیگیری اپلای در یک جا']].map(([icon,title,copy])=>`<article>${tile(icon)}<div><h2>${title}</h2><p>${copy}</p></div></article>`).join('')}</section><footer class="welcome-footer">مسیرا؛ همراه زبان و آیندهٔ تو <span>روی موبایل، تبلت و کامپیوتر</span></footer></main>`;
 return `<main class="auth-viewport" id="main" tabindex="-1"><div class="auth-frame">${content}</div></main>`;
}
function accountField(label,name,value,placeholder='',type='text',attributes=''){
 return `<div class="field"><label for="${name}">${label}</label><input id="${name}" name="${name==='login-username'?'username':name}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${attributes}></div>`;
}
function passwordField(name='password',value='',newPassword=false){
 return `<div class="field password-field"><label for="${name}">رمز عبور</label><div class="password-input"><input id="${name}" name="password" type="password" dir="ltr" value="${esc(value)}" autocomplete="${newPassword?'new-password':'current-password'}" required ${newPassword?'minlength="10"':''} maxlength="128" ${newPassword?'aria-describedby="password-help"':''}><button type="button" data-action="toggle-password" aria-controls="${name}" aria-label="نمایش رمز عبور">نمایش</button></div>${newPassword?'<small id="password-help">حداقل ۱۰ کاراکتر</small>':''}</div>`;
}
function renderAuth(){
 document.body.classList?.add('auth-only');document.title='ورود و ثبت‌نام | maseera';
 const content=account.mode==='choose'?`<div class="auth-entry-choices">${btn('شروع مسیر من','auth-signup','arrow','primary')}${btn('ورود به حساب','auth-login','user','')}</div>`:account.mode==='login'?`<div class="auth-top">${btn('بازگشت','auth-home','arrow','ghost sm')}<h1>ورود</h1>${btn('ثبت‌نام','auth-signup','plus','ghost sm')}</div><form id="login-form" class="auth-panel-form"><div class="auth-panel-content"><div class="form-grid login-fields">${accountField('نام کاربری','login-username','','نام کاربری','text','dir="ltr" autocomplete="username" required maxlength="30"')}${passwordField('login-password')}</div>${errorSlot()}</div><div class="auth-panel-footer"><button type="submit" class="btn primary wide">ورود</button>${account.signIn?`<a class="legacy-compact" href="${esc(account.signIn)}" target="_top">ورود به حساب قبلی ChatGPT</a>`:''}${btn('ورود آزمایشی','start-demo','compass','ghost sm')}</div></form>`:signupContent();
 const guestLink=new URLSearchParams(location.search).get('account')==='1'?'<div class="mt"><a class="btn ghost sm" href="/">ادامه بدون ورود</a></div>':'';
 document.querySelector('#app').innerHTML=authLayout(content+guestLink);
}
function examNote(p){
 if(!normalizeExam(p.exam))return '<p>یکی از سه آزمون IELTS Academic، IELTS General Training یا TOEFL iBT را انتخاب کن.</p>';
 const info=examInfo(p.exam),scale=scoreInfo(p);
 return `<strong><bdi>${esc(p.exam)}</bdi></strong><div class="exam-skills">${examSkills(p).map(skill=>tag(SKILLS[skill])).join('')}</div><p>${esc(info.note)}</p><small>${esc(scale.label)}</small><a class="text-btn" href="${esc(info.source)}" target="_blank" rel="noopener noreferrer">توضیح رسمی آزمون ${I('external')}</a>`;
}
function examSelector(label,p,optional=false){return selectField(label,'exam',[['',optional?'ثبت نشده':'آزمون را انتخاب کن'],...EXAMS.map(exam=>[exam,exam])],normalizeExam(p.exam),'',optional?'':'required');}
function scoreScaleFields(p){
 const info=examInfo(p.exam),multiple=normalizeExam(p.exam)&&Object.keys(info.scales).length>1;
 return `<fieldset class="field full score-scale-field" data-score-scale ${multiple?'':'hidden disabled'}><label for="scoreScale">مقیاس نمره هدف</label><select id="scoreScale" name="scoreScale">${Object.entries(info.scales).map(([id,item])=>option(id,item.label,normalizeScoreScale(p.exam,p.scoreScale))).join('')}</select><small>نمره‌های مقیاس قدیمی و جدید را با هم مخلوط نکن.</small></fieldset>`;
}
function examTargetField(p){return accountField('نمره هدف','target',p.target,`مثلاً ${scoreInfo(p).example}`,'text','required maxlength="30" dir="auto"');}
function updateExamForm(form,changed){
 const exam=form.elements.exam.value,info=examInfo(exam),scaleSelect=form.elements.scoreScale;
 const scale=changed==='exam'?info.defaultScale:normalizeScoreScale(exam,scaleSelect?.value);
 const wrapper=form.querySelector('[data-score-scale]');
 if(scaleSelect){scaleSelect.innerHTML=Object.entries(info.scales).map(([id,item])=>option(id,item.label,scale)).join('');if(wrapper){wrapper.hidden=!normalizeExam(exam)||Object.keys(info.scales).length<2;wrapper.disabled=wrapper.hidden;}}
 const p={exam,scoreScale:scale},target=form.elements.target||form.elements.minScore,current=form.elements.currentScore;
 if(target){target.placeholder=`مثلاً ${scoreInfo(p).example}`;if(changed==='exam'||changed==='scoreScale')target.value='';}
 if(changed==='exam'||changed==='scoreScale'){if(current)current.value='';else form.dataset.clearOfficialScore='true';}
 const note=form.querySelector('[data-exam-info]');if(note)note.innerHTML=examNote(p);
 if(form.id==='signup-form'){captureSignup(form);storeDraft();}
}

function durationLabel(minutes){const hours=Math.floor(minutes/60),rest=minutes%60;return [hours?`${num(hours)} ساعت`:'',rest?`${num(rest)} دقیقه`:''].filter(Boolean).join(' و ');}
function studyTimeField(p){return `<div class="field full study-time"><label for="dailyMinutes">زمان مطالعه در روز</label><div class="study-time-value"><button type="button" class="time-step" data-action="study-time-step" data-delta="15" aria-label="۱۵ دقیقه بیشتر">+</button><output for="dailyMinutes" data-study-duration>${durationLabel(p.dailyMinutes)}</output><button type="button" class="time-step" data-action="study-time-step" data-delta="-15" aria-label="۱۵ دقیقه کمتر">−</button></div><input id="dailyMinutes" name="dailyMinutes" type="range" min="15" max="600" step="5" value="${p.dailyMinutes}" aria-valuetext="${durationLabel(p.dailyMinutes)}" style="--range-progress:${(p.dailyMinutes-15)/585*100}%"><div class="study-time-limits"><span>۱۵ دقیقه</span><span>۱۰ ساعت</span></div></div>`;}
function languageSignupFields(p){
 return `<section class="signup-section" data-service-section="language"><div class="signup-section-title">${I('book')}<h2>زبان و هدف یادگیری</h2></div><div class="form-grid">${examSelector('آزمون زبان',p)}${scoreScaleFields(p)}<div class="exam-info full" data-exam-info>${examNote(p)}</div>${examTargetField(p)}${field('تاریخ آزمون (میلادی، اختیاری)','examDate',p.examDate,'','date')}${studyTimeField(p)}<fieldset class="field full study-days"><legend>روزهای مطالعه</legend>${weekdayInputs(p.studyDays)}<small>حداقل یک روز را انتخاب کن.</small></fieldset></div>${languageLevelFields(p)}</section>`;
}
function countryOptions(current='',exclude=[]){return [['','کشور را انتخاب کن'],...COUNTRIES.filter(c=>!exclude.includes(c.code)).map(c=>[c.code,`${c.name} · ${c.english}`])].map(([v,l])=>option(v,l,current)).join('');}
function budgetCurrencyField(p){
 const destination=countryInfo(p.countryCode||p.country),currencies=destination?.currencies.length?destination.currencies:['USD','EUR','GBP'],current=countryCurrency(destination?.code,p.budgetCurrency);
 return `<label for="budgetCurrency">واحد پول مقصد</label>${!destination?'<div class="currency-display">ابتدا مقصد را انتخاب کن.</div>':currencies.length>1?`<select id="budgetCurrency" name="budgetCurrency">${currencies.map(c=>option(c,currencyName(c),current)).join('')}</select>`:`<input type="hidden" name="budgetCurrency" value="${current}"><div class="currency-display">${esc(currencyName(current))}</div>`}${destination&&!destination.currencies.length?'<small>این مقصد ارز رسمی ندارد؛ واحد بودجه را انتخاب کن.</small>':''}`;
}
function resumeFields(p){
 const pending=account.resumeFile,stored=account.resume,textOpen=account.resumeTextOpen||!!p.cv;
 return `<div class="field full resume-field"><span class="field-label">رزومه</span><div class="resume-upload"><div>${I('doc')}<strong>رزومه PDF یا TXT</strong><small>حداکثر ۵ مگابایت</small></div><label class="btn sm signup-upload" for="resume-pdf-file">${I('upload')}${pending||stored?'انتخاب فایل دیگر':'انتخاب فایل PDF'}</label><input class="file-input-hidden" type="file" id="resume-pdf-file" accept=".pdf,application/pdf" ${account.resumeBusy?'disabled':''}><div class="resume-status" data-resume-status aria-live="polite">${resumeStatus()}</div></div><button type="button" class="resume-text-toggle text-btn" data-action="toggle-resume-text" aria-expanded="${textOpen}" aria-controls="resume-text-panel">${I('pen')}${textOpen?'بستن بخش TXT':'رزومه TXT یا متن رزومه دارم'}</button><fieldset id="resume-text-panel" class="resume-text-panel" ${textOpen?'':'hidden'}><label for="cv">متن رزومه</label><textarea id="cv" name="cv" maxlength="50000" rows="6" placeholder="متن رزومه را اینجا کپی و پیست کن؛ فارسی یا انگلیسی.">${esc(p.cv)}</textarea><small>می‌توانی متن ساده (TXT) را اینجا بچسبانی.</small><label class="btn sm signup-upload" for="resume-txt-file">${I('upload')}افزودن فایل TXT</label><input class="file-input-hidden" type="file" id="resume-txt-file" accept=".txt,text/plain"></fieldset><small class="privacy-caption">رزومه برای آماده‌سازی پیشنهادهای تحصیلی با Google Gemini پردازش می‌شود. اطلاعات حساس و شناسه‌های شخصی را قبل از ارسال از فایل حذف کن.</small></div>`;
}
function resumeStatus(){
 if(account.resumeBusy)return 'در حال ذخیره رزومه…';
 if(account.resumeError)return `<span class="resume-error">${esc(account.resumeError)}</span>${account.resumeFile&&account.registered?btn('تلاش دوباره','retry-resume','refresh','sm'):''}`;
 if(account.resumeFile)return `<span><bdi>${esc(account.resumeFile.name)}</bdi> · ${num(Math.ceil(account.resumeFile.size/1024))} کیلوبایت</span><small>${account.demo?'فایل آزمایشی فقط در همین جلسه قابل استفاده است.':account.registered?'آماده ذخیره':'پس از ساخت حساب ذخیره می‌شود.'}</small>${btn('حذف انتخاب','clear-resume','close','ghost sm')}`;
 if(account.resume)return `<a class="text-btn" href="/api/resume?download=1" target="_blank" rel="noopener">${I('download')}<bdi>${esc(account.resume.filename)}</bdi></a><small>در حساب ذخیره شده است.</small>${btn('حذف PDF','remove-resume','trash','ghost sm')}`;
 return '<small>افزودن رزومه PDF یا TXT الزامی است. برای آماده‌سازی داشبورد، رزومه و اطلاعات مرتبط با سرویس Google Gemini پردازش می‌شود.</small>';
}
function migrationSignupFields(p){return `<section class="signup-section" data-service-section="migration"><div class="signup-section-title">${I('graduation')}<h2>مهاجرت تحصیلی</h2></div><div class="form-grid">${degreeFields(p)}${backgroundFields(p)}<div class="field full">${countryPicker(p.countryCode)}</div>${financeFields(p)}${resumeFields(p)}</div></section>`;}
function degreeFields(p){return selectField('مقطع هدف','degree',[['','مقطع را انتخاب کن'],...Object.entries(DEGREES)],p.degree,'','required')+accountField('رشته تحصیلی','field',p.field,'مثلاً مهندسی کامپیوتر','text','required maxlength="200"');}
function backgroundFields(p){return `<div class="field full"><label for="research">حوزه تخصصی، سوابق و علاقه‌ها</label><textarea id="research" name="research" maxlength="10000" rows="4" required placeholder="سابقه کار تخصصی، پژوهش یا حوزه‌ای که دوست داری دنبال کنی…">${esc(p.research)}</textarea></div>`;}
function financeFields(p){return `<div class="field full" data-budget-currency>${budgetCurrencyField(p)}</div>${accountField('توان پرداخت شهریه سالانه','budget',p.budget,'مثلاً ۱۵۰۰۰','text','required inputmode="decimal" maxlength="20"')}${accountField('تمکن قابل ارائه به سفارت','visaFunds',p.visaFunds,'مثلاً ۲۰۰۰۰','text','required inputmode="decimal" maxlength="20"')}<small class="full">بودجه شهریه سالانه و تمکن سفارت دو مبلغ جدا هستند. حدود توان تأمین هر کدام را با ارز مقصد وارد کن.</small>`;}
function countryPicker(current='',id='countryCode',exclude=[]){const country=countryInfo(current);return `<div class="country-picker" data-country-picker><label for="${id}-search">${id==='countryCode'?'مقصد ترجیحی':'مقصد دیگر'}</label><input id="${id}-search" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-list" autocomplete="off" placeholder="نام کشور را تایپ کن…" value="${esc(country?country.name+' · '+country.english:'')}" data-country-search data-exclude="${esc(exclude.join(','))}"><input type="hidden" id="${id}" name="${id}" value="${country?.code||''}"><div id="${id}-list" class="country-list" role="listbox" hidden></div></div>`;}
function countryMatches(query='',exclude=[]){const term=String(query).trim().toLocaleLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک');return COUNTRIES.filter(c=>!exclude.includes(c.code)&&[c.name,c.english,c.code].some(v=>v.toLocaleLowerCase().includes(term))).sort((a,b)=>Number([b.name,b.english].some(v=>v.toLowerCase().startsWith(term)))-Number([a.name,a.english].some(v=>v.toLowerCase().startsWith(term))));}
function updateCountryList(input){const picker=input.closest('[data-country-picker]'),list=picker.querySelector('[role=listbox]'),exclude=(input.dataset.exclude||'').split(',');const matches=countryMatches(input.value,exclude);list.innerHTML=matches.map((c,i)=>`<button type="button" role="option" aria-selected="false" data-action="choose-country" data-code="${c.code}" data-index="${i}">${esc(c.name)} <bdi>${esc(c.english)}</bdi></button>`).join('')||'<span class="small">کشوری پیدا نشد.</span>';list.hidden=false;input.setAttribute('aria-expanded','true');}
function destinationCard(){
 const p=state.profile;if(!includesMigration(p.service))return '';
 return `<section class="card destination-card"><div class="card-header"><div><h2>مقصدهای من</h2><p>مقصد اصلی: ${esc(countryInfo(p.countryCode||p.country)?.name||p.country||'انتخاب نشده')}</p></div>${tile('globe')}</div>${p.additionalCountries.length?`<div class="destination-tags">${p.additionalCountries.map(code=>`<span class="destination-tag">${esc(countryInfo(code).name)}<button type="button" data-action="remove-destination" data-code="${code}" aria-label="حذف ${esc(countryInfo(code).name)}">×</button></span>`).join('')}</div>`:''}<div class="destination-add">${countryPicker('','additional-country',[p.countryCode,...p.additionalCountries])}${btn('افزودن مقصد','add-destination','plus','sm')}</div></section>`;
}
function languageLevelFields(p){
 return `<fieldset class="placement-choice"><legend>سطح زبانت را چطور مشخص کنیم؟</legend>${Object.entries(LEVEL_METHODS).map(([key,label])=>`<label class="placement-option"><input type="radio" name="levelMethod" value="${key}" ${p.levelMethod===key?'checked':''} required><span>${esc(label)}</span></label>`).join('')}</fieldset><fieldset class="known-level-fields" data-known-level ${p.levelMethod==='known'?'':'hidden disabled'}>${selectField('سطح تقریبی من (خوداظهاری)','selfLevel',[['','سطح حدودی را انتخاب کن'],...Object.entries(SELF_LEVELS)],p.selfLevel,'',p.levelMethod==='known'?'required':'')}<small>این سطح را خودت اعلام می‌کنی و نمره رسمی آزمون نیست.</small></fieldset><p class="placement-note" data-assessment-note ${p.levelMethod==='assess'?'':'hidden'}>تعیین سطح اولیه را پس از ساخت حساب انجام می‌دهی. این ارزیابی جای مدرک رسمی زبان را نمی‌گیرد.</p>`;
}
function signupServiceChoices(p){
 const options=[['language','book','صرفاً می‌خواهم زبان بخوانم','تعیین سطح، برنامه مطالعه و تمرین'],['migration','graduation','صرفاً همراهی مهاجرت تحصیلی','رزومه، دانشگاه، استاد و فاند'],['both','route','هر دو: زبان و مهاجرت تحصیلی','همه خدمات در یک مسیر']];
 return `<fieldset class="service-choices inline-services"><legend>برای چه هدفی همراهت باشیم؟</legend>${options.map(([value,icon,title,copy])=>`<div class="service-option ${p.service===value?'is-open':''}"><label class="service-choice"><input type="radio" name="service" value="${value}" aria-controls="service-panel-${value}" ${p.service===value?'checked':''} required><span class="service-choice-card">${I(icon)}<span><strong>${title}</strong><small>${copy}</small></span><i class="service-radio" aria-hidden="true"></i></span></label><div class="service-panel" id="service-panel-${value}" hidden></div></div>`).join('')}</fieldset>`;
}
const SIGNUP_TITLES={identity:'مشخصات تو',credentials:'اطلاعات ورود',goal:'برای چه هدفی همراهت باشیم؟',exam:'آزمون و نمره هدف',study:'زمان و روزهای مطالعه',level:'تعیین سطح زبان',degree:'مقطع و رشته',background:'تخصص و تجربه',destination:'مقصد ترجیحی',finances:'شهریه و تمکن',resume:'رزومه تو'};
function signupPanelFields(panel,p){
 if(panel==='identity')return accountField('نام و نام خانوادگی به انگلیسی','name',p.name,'Mahdi Hedayati','text','dir="ltr" lang="en" autocomplete="name" required maxlength="100"')+accountField('شماره همراه','phone',p.phone,'۰۹۱۲۳۴۵۶۷۸۹','tel','dir="ltr" inputmode="tel" autocomplete="tel" required maxlength="24"');
 if(panel==='credentials')return accountField('نام کاربری','username',account.credentials.username||p.username,'mahdi.rezvani','text','dir="ltr" autocomplete="username" required minlength="3" maxlength="30"')+passwordField('password',account.credentials.password,true);
 if(panel==='goal')return signupServiceChoices(p);
 if(panel==='exam')return examSelector('آزمون زبان',p)+scoreScaleFields(p)+examTargetField(p);
 if(panel==='study')return studyTimeField(p)+`<fieldset class="field full study-days"><legend>روزهای مطالعه</legend>${weekdayInputs(p.studyDays)}<small>حداقل یک روز را انتخاب کن.</small></fieldset>`;
 if(panel==='level')return languageLevelFields(p);
 if(panel==='degree')return degreeFields(p);
 if(panel==='background')return backgroundFields(p);
 if(panel==='destination')return `<div class="field full">${countryPicker(p.countryCode)}<small>یک کشور انتخاب کن؛ مقصدهای دیگر را از داشبورد اضافه می‌کنی.</small></div>`;
 if(panel==='finances')return financeFields(p);
 return resumeFields(p);
}
function signupContent(){
 const p=account.draft,panels=signupPanels(p);account.panel=Math.min(account.panel||0,panels.length-1);const panel=panels[account.panel],last=account.panel===panels.length-1;
 return `<div class="auth-top">${btn('بازگشت','auth-home','arrow','ghost sm')}<h1>ثبت‌نام</h1><span class="signup-counter" aria-label="مرحله ${num(account.panel+1)} از ${num(panels.length)}">${num(account.panel+1)} از ${num(panels.length)}</span></div><div class="signup-meter" role="progressbar" aria-label="پیشرفت ثبت‌نام" aria-valuemin="0" aria-valuemax="${panels.length}" aria-valuenow="${account.panel+1}"><span style="width:${(account.panel+1)/panels.length*100}%"></span></div><form id="signup-form" class="auth-panel-form" novalidate><div class="auth-panel-content" data-signup-panel="${panel}"><h2>${SIGNUP_TITLES[panel]}</h2><div class="form-grid">${signupPanelFields(panel,p)}</div>${errorSlot()}</div><div class="auth-panel-footer"><div class="signup-panel-nav">${account.panel?btn('قبلی','signup-previous','arrow','ghost'):''}<button type="submit" class="btn primary">${last?(account.demo?'ورود آزمایشی':'ساخت حساب و آماده‌سازی داشبورد'):'ادامه'} ${I('arrow')}</button></div>${account.demo?'<span class="auth-demo-label">حالت آزمایشی؛ می‌توانی سؤال‌ها را رد کنی.</span>':''}</div></form>`;
}
function advanceSignup(form,direction=1){
 captureSignup(form);const panels=signupPanels(account.draft),panel=panels[account.panel||0];
 if(direction>0&&!account.demo){if(!form.reportValidity())return;const error=panelError(panel,account.draft,account.credentials,!!account.resumeFile||!!account.resume);if(error)return setFormError(form,error);}
 if(direction>0&&account.demo&&panel==='goal'&&!account.draft.service)account.draft.service='both';
 account.panel=Math.max(0,Math.min((account.panel||0)+direction,signupPanels(account.draft).length-1));storeDraft();renderAuth();
}
function handleSignup(form){const panels=signupPanels(account.draft);if((account.panel||0)<panels.length-1){advanceSignup(form);return Promise.resolve();}return submitSignup(form);}

function captureSignup(form){
 const data=new FormData(form),p={...account.draft,...Object.fromEntries(data)};
 if(data.has('username'))account.credentials.username=String(data.get('username')||'').trim().toLowerCase();if(data.has('password'))account.credentials.password=String(data.get('password')||'');p.username=account.credentials.username;p.phone=normalizePhone(p.phone);delete p.password;
 if(form.querySelector('[name=studyDays]'))p.studyDays=data.getAll('studyDays').map(Number);
 if(form.dataset.clearOfficialScore==='true')p.currentScore='';
 account.draft=normalizeProfile(p);return account.draft;
}
function resetAccountState(){
 bookVoiceController.reset();
 ui.dashboardOverview=null;ui.dashboardRequest=null;ui.dashboardExam='';ui.dashboardError='';ui.dashboardDate='';
 unmountCambridgePlayer();ui.practiceCatalogScope='';ui.practiceLoading=false;ui.practiceSessionOrigin='';ui.practiceChecks={};ui.practiceEvidenceId="";ui.practiceCheckBusy='';ui.practiceSourcePreview=false;
 clearPracticeVoiceClips();clearTimeout(syncTimer);clearTimeout(ui.preparationTimer);ui.preparationTimer=null;ui.preparationRun=(ui.preparationRun||0)+1;ui.autoPreparing=false;ui.autoError='';ui.preparationStatus=null;clearTimeout(ui.practiceSaveTimer);ui.practiceSession=null;ui.practiceDraft=null;ui.practiceAudio={};ui.practiceLoaded=false;ui.practiceCatalog=null;ui.practiceSelectedExam='';ui.practiceDetailTab='test';ui.practiceSkill='';ui.practicePreflight=null;ui.practiceResultSection='';ui.practiceError='';ui.practiceBusy=false;account.portalPending=false;dirtyVersion=0;savedVersion=0;account.sync='saved';account.error='';account.conflict=false;account.recovery=null;account.resume=null;account.resumeFile=null;account.resumeError='';account.resumeTextOpen=false;account.resumeBusy=false;ui.aiReports=[];ui.aiLoaded=false;ui.aiLoading=false;ui.aiSelected=null;cleanupLanguageAudio();ui.languageSession=null;ui.languageAttempts=[];ui.languageLoaded=false;ui.languageError='';ui.languageBusy=false;
}
function demoEntry(){return `<div class="demo-entry"><span>می‌خواهی اول محیط را ببینی؟</span>${btn('تجربه آزمایشی بدون ثبت‌نام','start-demo','compass','')}<small>فرم‌ها را خالی بگذار و مرحله‌به‌مرحله جلو برو.</small></div>`;}
function demoBanner(){
 const nav=activeNav(),index=nav.findIndex(x=>x[0]===routeName()),next=nav[(index+1)%nav.length];
 return `<div class="demo-banner" role="status"><div>${I('compass')}<span><strong>حالت آزمایشی</strong><small>${account.registered?'بخش‌های وب‌اپ را با اطلاعات نمونه امتحان کن.':'می‌توانی فرم‌ها را خالی بگذاری و ادامه بدهی.'}</small></span></div><div class="demo-banner-actions">${account.registered?btn('بخش بعدی','demo-next-view','arrow','sm',`title="${esc(next[1])}"`):''}${btn('خروج از آزمایش','exit-demo','close','ghost sm')}</div></div>`;
}
function storeDemo(){
 try{sessionStorage.setItem(DEMO_KEY,JSON.stringify({registered:account.registered,step:account.step,draft:{...normalizeProfile(account.draft),phone:'',username:''},state:account.registered?state:null}));storageWorks=true;}catch{storageWorks=false;}
}
function enableDemo(keepDraft=false){
 resetAccountState();account.demo=true;account.user=null;account.registered=false;account.ready=true;account.revision=0;account.mode='signup';account.aiConfigured=false;account.assessmentConfigured=false;
 account.draft=keepDraft?{...demoProfile(account.draft),service:account.draft.service}:{...freshSignupDraft(),name:'Demo User'};account.credentials={username:'',password:''};ui.aiLoaded=true;state=demoState(account.draft);
}
function startDemo(){
 enableDemo();account.step=1;account.panel=0;history.replaceState(null,'','/?demo=1');storeDemo();renderAuth();document.querySelector('#main').scrollIntoView();
}
function restoreDemo(){
 let snapshot=null;try{snapshot=JSON.parse(sessionStorage.getItem(DEMO_KEY)||'null');}catch{}
 if(!snapshot){startDemo();return;}
 enableDemo();account.draft=snapshot.registered?demoProfile(snapshot.draft):normalizeProfile({...freshSignupDraft(),...snapshot.draft});account.step=1;
 try{if(snapshot.registered&&snapshot.state){state=validateImport(snapshot.state,QUESTIONS,{restoreActive:true});account.registered=true;}}catch{state=demoState(account.draft);}
 render();
}
function advanceDemo(form=null){
 if(form)captureSignup(form);
 if(!account.demo)enableDemo(true);
 account.draft=demoProfile(account.draft);account.credentials={username:'',password:''};
 state=demoState(account.draft);account.registered=true;ui.aiLoaded=true;history.replaceState(null,'','/?demo=1#dashboard');storeDemo();render();
}
async function exitDemo(accountOnly=false){
 sessionStorage.removeItem(DEMO_KEY);resetAccountState();account.demo=false;account.registered=false;account.user=null;account.ready=false;account.mode='choose';account.step=1;account.draft=freshSignupDraft();account.credentials={username:'',password:''};state=freshState();
 history.replaceState(null,'',accountOnly?'/?account=1':'/');await bootstrap();
}
async function submitSignup(form){
 if(account.demo){advanceDemo(form);return;}
 const p=captureSignup(form);
 if(includesMigration(p.service)&&!account.resumeFile&&p.cv.trim().length<80)return setFormError(form,'رزومه PDF یا TXT را اضافه کن.');
 const accountError=accountInputError(p,account.credentials);if(accountError)return setFormError(form,accountError);
 if(includesLanguage(p.service)&&(!p.target.trim()||!p.studyDays.length))return setFormError(form,'هدف زبان و حداقل یک روز مطالعه را مشخص کن.');
 if(includesMigration(p.service)){const migrationError=migrationInputError(p);if(migrationError)return setFormError(form,migrationError);}
 if(includesMigration(p.service)&&p.gpa!==''&&(!Number.isFinite(Number(p.gpa))||Number(p.gpa)<0||Number(p.gpa)>Number(p.gpaScale)))return setFormError(form,'معدل باید در محدوده مقیاس انتخاب‌شده باشد.');
 const error=accountInputError(p,account.credentials)||levelInputError(p)||examScoreError(p);if(error)return setFormError(form,error);
 const button=form.querySelector('[type=submit]');button.disabled=true;
 try{
  const payload={action:'signup',profile:selectedProfile(p),...account.credentials},body=new FormData();body.set('data',JSON.stringify(payload));if(includesMigration(p.service)){if(account.resumeFile)body.set('resume',account.resumeFile);else if(p.cv.trim())body.set('resume',new File([p.cv],'resume.txt',{type:'text/plain'}));}
  const r=await api('/api/auth',{method:'POST',body});
  const pendingResume=null;resetAccountState();account.resume=r.resume||null;account.resumeFile=pendingResume;account.user=r.user;state=r.workspace.state;account.revision=r.workspace.revision;account.registered=true;account.aiConfigured=r.aiConfigured;account.assessmentConfigured=r.assessmentConfigured;account.aiTrial=!!r.aiTrial;account.credentials={username:'',password:''};sessionStorage.removeItem(DRAFT_KEY);writeCache(false);
  let resumeFailed=false;if(account.resumeFile){try{await uploadResume();}catch{resumeFailed=true;}}
  history.replaceState(null,'','/#dashboard');account.portalPending=includesMigration(state.profile.service)&&account.aiConfigured;render();if(account.portalPending)await prepareDashboard();else toast('حسابت ساخته شد؛ به مسیرا خوش آمدی.');
 }catch(e){if(e.code==='username_taken'){account.step=1;renderAuth();setFormError(document.querySelector('#signup-form'),e.message);}else{setFormError(form,e.message);button.disabled=false;}}
}
async function submitLogin(form){
 const data=new FormData(form),button=form.querySelector('[type=submit]');button.disabled=true;
 try{
  const result=await api('/api/auth',{method:'POST',body:JSON.stringify({action:'login',username:data.get('username'),password:data.get('password')})});
  resetAccountState();account.user=result.user;account.credentials={username:'',password:''};await bootstrap();if(account.registered){history.replaceState(null,'','/#dashboard');render();}
 }catch(e){setFormError(form,e.message);button.disabled=false;}
}

const AI_TASKS={resume:['تحلیل رزومه','doc','نقاط قوت، کمبودها و قدم‌های بعدی'],professors:['جست‌وجوی استاد','user','گروه‌ها و استادهای نزدیک به حوزه تو'],programs:['رشته و دانشگاه','graduation','برنامه‌های مرتبط با مقطع و مقصد تو'],funding:['بورسیه و فاند','fund','حمایت مالی و شرایط دریافت آن']};
ui.autoPreparing=false;ui.autoError='';ui.aiTask='professors';ui.aiReports=[];ui.aiLoaded=false;ui.aiBusy=false;ui.aiError='';ui.aiFocus='';ui.aiSelected=null;
function aiView(compact=false){
 const history=ui.aiReports.filter(r=>Object.hasOwn(AI_TASKS,r.task));
 const task=Object.hasOwn(AI_TASKS,ui.aiTask)?ui.aiTask:'resume',report=history.find(r=>r.id===ui.aiSelected&&r.task===task)||history.find(r=>r.task===task);
 return (compact?'':heading('پیشنهادهای مسیر تو','از اطلاعات ثبت‌نام تا انتخاب فرصت؛ هر پیشنهاد را با دلیل و منبع بررسی کن.',linkBtn('ویرایش رزومه','profile','pen','')))+`${account.demo?notice('در حالت آزمایشی می‌توانی بخش‌های بررسی را ببینی؛ اجرای واقعی هوش مصنوعی به حساب کاربری و اتصال سرویس نیاز دارد.','amber'):!account.aiConfigured?notice('این بخش برای استفاده آماده شده و در انتظار فعال‌سازی سرویس هوش مصنوعی توسط مدیر برنامه است.','amber'):''}<div class="ai-task-grid">${Object.entries(AI_TASKS).map(([key,[name,icon,copy]])=>`<button class="ai-task ${task===key?'active':''}" data-action="ai-task" data-id="${key}" aria-pressed="${task===key}">${tile(icon)}<strong>${name}</strong><small>${copy}</small></button>`).join('')}</div><div class="ai-layout"><section class="card ai-request"><div class="card-header"><h2>${AI_TASKS[task][0]}</h2>${tag(account.aiConfigured?'متصل':'در انتظار فعال‌سازی',account.aiConfigured?'green':'amber')}</div><div class="ai-profile-brief"><span>${esc(state.profile.field)}</span><span>${esc(DEGREES[state.profile.degree])}</span><span>${esc(state.profile.country||'مقصد آزاد')}</span></div><form id="ai-form">${task==='resume'?`<p class="small">تحلیل بر اساس متن رزومه و اطلاعات پروفایل ذخیره‌شده انجام می‌شود.</p><div class="soft-box mt-sm">${state.profile.cv?`${num(state.profile.cv.length)} نویسه از رزومه ثبت شده است.`:'هنوز متن رزومه‌ای ثبت نکرده‌ای.'}</div>`:`<div class="field"><label for="ai-focus">جست‌وجو را دقیق‌تر کن (اختیاری)</label><textarea id="ai-focus" name="focus" rows="3" maxlength="600" placeholder="مثلاً یادگیری ماشین برای سلامت، دانشگاه‌های ایتالیا، فاند دکتری…">${esc(ui.aiFocus)}</textarea><small>فقط حوزه و ترجیح جست‌وجو را بنویس؛ اطلاعات تماس لازم نیست.</small></div>`}<label class="consent mt"><input type="checkbox" name="consent" required ${!account.aiConfigured||ui.aiBusy?'disabled':''}><span>${task==='resume'?'متن رزومه و اطلاعات مرتبط برای تحلیل به Google Gemini ارسال شود.':'حوزه، مقصد و علاقه‌های مرتبط برای جست‌وجوی وب با Google Gemini استفاده شود.'}</span></label>${ui.aiError?`<div class="form-error visible" role="alert">${esc(ui.aiError)}</div>`:errorSlot()}<button type="submit" class="btn primary ai-run" ${!account.aiConfigured||ui.aiBusy?'disabled':''}>${I(ui.aiBusy?'clock':'spark')}<span>${ui.aiBusy?'در حال بررسی؛ ممکن است حدود دو دقیقه طول بکشد…':task==='resume'?'تحلیل رزومه من':'شروع جست‌وجوی خودکار'}</span></button><p class="small muted mt-sm">پاسخ‌ها در حسابت نگه‌داری می‌شوند. بررسی هر بخش را می‌توانی بلافاصله پس از بخش قبلی انجام بدهی.</p></form></section><section class="ai-output" aria-live="polite">${ui.aiBusy?`<div class="card ai-loading">${tile('search')}<h2>در حال ${task==='resume'?'تحلیل رزومه':'جست‌وجو و بررسی منابع'}</h2><p>نتیجه پس از کامل شدن، همراه با قدم‌های بعدی نمایش داده می‌شود.</p><div class="loading-track"></div></div>`:report?aiReport(report):`<div class="card ai-empty">${empty('پیشنهاد متناسب با مسیر تو','نوع بررسی را انتخاب کن. نتیجه، دلیل تناسب و موارد نیازمند بررسی اینجا قرار می‌گیرد.','','spark',true)}</div>`}</section></div>${history.length?`<section class="card mt"><div class="card-header"><h2>بررسی‌های قبلی</h2>${tag(num(history.length)+' گزارش')}</div><div class="report-history">${history.map(r=>`<button class="history-item ${report?.id===r.id?'active':''}" data-action="ai-history" data-id="${esc(r.id)}">${I(AI_TASKS[r.task]?.[1]||'doc')}<span>${esc(AI_TASKS[r.task]?.[0]||'گزارش')}<small>${fmt(r.createdAt)}</small></span>${I('chevron')}</button>`).join('')}</div></section>`:''}`;
}
function aiReport(record){
 const r=record.report,task=record.task;
 return `<div class="card ai-report"><div class="card-header"><h2>نتیجه بررسی</h2><span class="small muted">${fmt(r.checkedAt||record.createdAt)}</span></div><p class="ai-summary">${esc(r.summary)}</p>${[['strengths','نقاط قوت','green'],['gaps','نیازمند بررسی','amber'],['nextSteps','قدم‌های بعدی','']].filter(([key])=>r[key]?.length).map(([key,title,cls])=>`<div class="report-section ${cls}"><h3>${title}</h3><ul>${r[key].map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}<div class="soft-box mt small">${esc(r.notice)}</div></div>${(r.items||[]).map((item,i)=>`<article class="card ai-result-card"><div class="row spread">${tag(AI_TASKS[task][0],'green')}${tag(item.country||'مقصد در منبع')}</div><h3>${esc(item.title)}</h3><div class="institution">${esc(item.institution)}</div><p><strong>دلیل تناسب:</strong> ${esc(item.whyFit)}</p><p><strong>شرایط و ابهام‌ها:</strong> ${esc(item.requirements)}</p><p><strong>حمایت مالی:</strong> ${esc(item.funding||'نامشخص')}</p>${item.deadline?`<p><strong>مهلت درج‌شده:</strong> ${esc(item.deadline)}</p>`:''}<div class="card-actions"><a class="text-btn" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">منبع ${I('external')}</a>${btn(state.opportunities.some(o=>o.url===item.url)?'در فرصت‌ها ذخیره شده':'ذخیره در فرصت‌ها','save-ai-opportunity','bookmark','sm',`data-report="${esc(record.id)}" data-index="${i}" ${state.opportunities.some(o=>o.url===item.url)?'disabled':''}`)}</div></article>`).join('')}${task!=='resume'&&!(r.items||[]).length?notice('در این بررسی، فرصت قابل استنادی پیدا نشد. موضوع یا مقصد جست‌وجو را تغییر بده.'):''}${r.sources?.length?`<details class="card ai-sources"><summary>منابع بازیابی‌شده در این جست‌وجو (${num(r.sources.length)})</summary><ol>${r.sources.map(s=>`<li><a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.title||s.url)}</a></li>`).join('')}</ol></details>`:''}`;
}
async function loadAiReports(){
 if(account.demo){ui.aiLoaded=true;return;}
 const owner=account.user?.userId;
 ui.aiLoaded=true;ui.aiLoading=true;
 try{const r=await api('/api/ai');if(account.user?.userId!==owner)return;ui.aiReports=r.reports;account.aiConfigured=r.configured;}
 catch(error){if(account.user?.userId===owner)ui.autoError=error.message;}
 finally{if(account.user?.userId===owner){ui.aiLoading=false;if(['dashboard','migration'].includes(routeName()))render();}}
}
async function runAi(form){
 if(ui.aiBusy||!account.aiConfigured||account.demo||!includesMigration(state.profile.service))return;
 if(!new FormData(form).get('consent'))return setFormError(form,'اجازه پردازش اطلاعات مرتبط را تأیید کن.');
 const task=ui.aiTask,owner=account.user?.userId;ui.aiFocus=String(new FormData(form).get('focus')||'');
 if(task==='resume'&&state.profile.cv.trim().length<80)return setFormError(form,'ابتدا چند خط از متن رزومه را در پروفایل ثبت کن.');
 ui.aiBusy=true;ui.aiError='';render();
 try{await flushSync();const r=await api('/api/ai',{method:'POST',body:JSON.stringify({task,focus:ui.aiFocus})});if(account.user?.userId!==owner)return;ui.aiReports=[r,...ui.aiReports.filter(report=>report.task!=='dashboard')].slice(0,12).concat(ui.aiReports.filter(report=>report.task==='dashboard'));ui.aiSelected=r.id;toast('گزارش آماده و در حسابت ذخیره شد.');}
 catch(e){if(account.user?.userId===owner){ui.aiError=e.message;toast(e.message,true);}}
 finally{if(account.user?.userId===owner){ui.aiBusy=false;if(routeName()==='migration')render();}}
}
function saveAiOpportunity(reportId,index){
 const record=ui.aiReports.find(r=>r.id===reportId),item=record?.report?.items?.[index],url=safeUrl(item?.url);if(!url)return;
 if(state.opportunities.some(o=>safeUrl(o.url)===url))return toast('این فرصت قبلاً ذخیره شده است.');
 const kind=record.task==='professors'||item.category==='professor'?'professor':record.task==='funding'||item.category==='funding'?'funding':'program';
 state.opportunities.unshift({id:uid(),kind,title:item.title,institution:item.institution,country:item.country,url,degree:state.profile.degree,stage:'saved',funding:'unknown',exam:'',minScore:'',minGpa:'',gpaScale:'',deadline:/^\d{4}-\d{2}-\d{2}$/.test(item.deadline)?item.deadline:'',notes:`پیشنهاد هوش مصنوعی · ${fmt(record.createdAt)}\nدلیل تناسب: ${item.whyFit||''}\nشرایط: ${item.requirements||''}\nحمایت مالی: ${item.funding||''}\nمنبع: ${url}`,createdAt:new Date().toISOString()});
 logEvent('یک فرصت از گزارش هوش مصنوعی ذخیره شد.');save();render();toast('به پیگیری '+TRACKS[trackingTab(kind)].label+' اضافه شد.');
}
function accountSettings(){if(account.demo)return heading('تنظیمات نسخه آزمایشی','این آزمایش حساب واقعی نمی‌سازد؛ تغییرها فقط در همین تب نگه داشته می‌شوند.')+`<section class="card"><div class="row wrap">${btn('مرور دوباره مراحل ثبت‌نام','start-demo','refresh','')}${btn('خروج از آزمایش','exit-demo','close','primary')}</div></section>`;return heading(isGuest()?'فضای مهمان':'حساب و اطلاعات من',isGuest()?'تمرین‌ها در نشست همین مرورگر ذخیره می‌شوند.':'اطلاعاتت را مدیریت کن و یک نسخه پشتیبان داشته باش.')+`<section class="card settings-card mt"><div class="card-header"><h2>${isGuest()?'نشست مهمان':'حساب مسیرا'}</h2>${tag(isGuest()?'مهمان':'حساب شخصی','green')}</div><p><bdi>${esc(account.user?.username||account.user?.email||'')}</bdi></p><p class="small mt"><span data-sync-status></span></p><div class="row wrap mt">${linkBtn('ویرایش مشخصات','profile','pen','sm')}${account.adminAccess?`<a class="btn sm" href="/admin">${I('shield')}پنل مدیریت محتوا</a>`:''}${isGuest()?'<a class="btn" href="/?account=1">ورود یا ثبت‌نام</a>':btn('ذخیره و خروج از حساب','account-signout','user','')}</div><div class="divider"></div><div class="settings-row">${tile('download')}<div class="copy"><h3>دریافت پشتیبان</h3><p>پروفایل، برنامه، تمرین‌ها و فرصت‌ها در یک فایل JSON.</p></div>${btn('دریافت پشتیبان','export-data','download','')}</div><div class="settings-row">${tile('upload')}<div class="copy"><h3>بازیابی پشتیبان</h3><p>اطلاعات فایل، جایگزین اطلاعات این حساب می‌شود.</p></div><label class="btn" for="import-file">${I('upload')}انتخاب فایل</label><input id="import-file" class="file-input-hidden" type="file" accept=".json,application/json"></div>${hasLegacyData()?`<div class="soft-box mt"><h3>اطلاعات نسخه قبلی در این مرورگر</h3><p class="small">می‌توانی فایل آن را دریافت کنی و در صورت نیاز در حسابت بازیابی کنی.</p>${btn('دریافت اطلاعات نسخه قبلی','export-legacy','download','sm')}</div>`:''}<div class="privacy-facts"><div><strong>اطلاعات کجا ذخیره می‌شود؟</strong>در حساب خصوصی تو روی سرور؛ یک نسخه محلی برای ادامه کار و بازیابی تغییرهای ذخیره‌نشده در مرورگر نگه‌داری می‌شود.</div><div><strong>هوش مصنوعی چه اطلاعاتی می‌گیرد؟</strong>رزومه و پاسخ‌های متنی یا صوتی که برای ارزیابی می‌فرستی با Google Gemini پردازش می‌شوند. اطلاعات ورود و شماره همراه برای مدل ارسال نمی‌شود. فایل صوتی در سرور مسیرا نگه‌داری نمی‌شود؛ گزارش ارزیابی در حساب تو ذخیره می‌شود. در سهمیه رایگان گوگل، داده‌ها ممکن است برای بهبود سرویس استفاده شوند؛ اطلاعات حساس را از رزومه حذف کن.</div></div><div class="settings-row">${tile('trash','amber')}<div class="copy"><h3>حذف پرونده و گزارش‌ها</h3><p>اطلاعات مسیرا و گزارش‌های هوش مصنوعی این حساب حذف می‌شوند.</p></div>${btn('حذف اطلاعات حساب','delete-account','trash','danger')}</div></section>`;}
VIEWS.settings=accountSettings;
function hasLegacyData(){try{return !!localStorage.getItem(STORAGE_KEY);}catch{return false;}}
function downloadJson(value,name){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

// Account actions are available before the protected app is mounted.
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-action]');if(!el||el.disabled)return;
 const action=el.dataset.action;
 try{
  if(account.resumeBusy&&['account-signout','confirm-delete-account','auth-login','auth-signup'].includes(action))return toast('ذخیره رزومه در حال انجام است؛ کمی صبر کن.');
  if(action==='open-resource'){await openStudyResource(el.dataset.id);return;}
  if(action==='select-resource'){studyResourceDialog(el.dataset.id);return;}
  if(action==='reload-resources'){await loadStudyResources();return;}
  if(action==='remove-source'){state.studySources=state.studySources.filter(v=>v.id!==el.dataset.id);save();render();return;}
  if(action==='language-create'){await createLanguageAttempt();return;}
  if(action==='language-open'){await openLanguageAttempt(el.dataset.id);return;}
  if(action==='language-skill'){await stopLanguageRecording();captureLanguageDraft(document.querySelector('#language-form'));window.speechSynthesis?.cancel();ui.languageSkill=el.dataset.skill;render();return;}
  if(action==='language-listen'){await playLanguageListening();return;}
  if(action==='language-stop-listen'){window.speechSynthesis?.cancel();return;}
  if(action==='language-record'){await recordLanguageAudio();return;}
  if(action==='language-record-stop'){await stopLanguageRecording();return;}
  if(action==='print-language'){const a=ui.languageSession;if(a)printDocument('گزارش ارزیابی چهار مهارت',Object.keys(LANGUAGE_SKILL_NAMES).filter(k=>a.reports[k]).map(k=>languageReport(a.reports[k])).join(''));return;}
  if(action?.startsWith('practice-')){await practiceAction(el);return;}
  if(action==='ai-trial'){const result=await api('/api/ai/trial',{method:'POST',body:'{}'});openDialog('خروجی آزمایشی · بدون ارزیابی واقعی',`<div class="notice amber">${esc(result.report.notice)}</div><p class="mt">${esc(result.report.summary)}</p><h3 class="mt">قدم بعدی</h3><p>${esc(result.report.nextSteps[0])}</p>`);return;}
  if(action==='dashboard-refresh'){ui.dashboardExam='';ui.dashboardError='';render();return;}
  if(action==='dashboard-report'){go('migration?tab=analysis');return;}
  if(action==='prepare-dashboard'){if(account.aiConfigured&&!account.demo&&includesMigration(state.profile.service)){closeDialog();await prepareDashboard(true);}return;}
  if(action==='preparation-retry'){await prepareDashboard(false,true);return;}
  if(action==='print-report'){const report=ui.aiReports.find(v=>v.id===el.dataset.id);if(report)printDocument('گزارش مسیر تحصیلی',dashboardReport(report));return;}
  if(action==='auth-home'){account.mode='choose';renderAuth();return;}
  if(action==='signup-previous'){advanceSignup(document.querySelector('#signup-form'),-1);return;}
  if(action==='choose-country'){const picker=el.closest('[data-country-picker]'),input=picker.querySelector('[data-country-search]'),hidden=picker.querySelector('input[type=hidden]'),country=countryInfo(el.dataset.code);hidden.value=country.code;input.value=country.name+' · '+country.english;input.setAttribute('aria-expanded','false');picker.querySelector('[role=listbox]').hidden=true;const form=input.form;if(form?.elements.budget)updateCountryForm(form);if(form?.id==='signup-form'){captureSignup(form);storeDraft();}return;}
  if(action==='study-time-step'){const input=el.closest('.study-time').querySelector('input[type=range]');setStudyTime(input,Number(input.value)+Number(el.dataset.delta));return;}
  if(action==='toggle-resume-text'){const panel=document.querySelector('#resume-text-panel');account.resumeTextOpen=panel.hidden;panel.hidden=!account.resumeTextOpen;panel.disabled=false;el.setAttribute('aria-expanded',String(account.resumeTextOpen));el.innerHTML=I('pen')+(account.resumeTextOpen?'بستن بخش TXT':'رزومه TXT یا متن رزومه دارم');if(account.resumeTextOpen)panel.querySelector('textarea').focus({preventScroll:true});return;}
  if(action==='clear-resume'){account.resumeFile=null;account.resumeError='';const input=document.querySelector('#resume-pdf-file');if(input)input.value='';updateResumeStatus();return;}
  if(action==='retry-resume'){try{await uploadResume();toast('PDF رزومه در حساب ذخیره شد.');}catch{}return;}
  if(action==='remove-resume'){if(account.resumeBusy)return;await api('/api/resume',{method:'DELETE'});account.resume=null;account.resumeFile=null;account.resumeError='';updateResumeStatus();toast('فایل PDF حذف شد.');return;}
  if(action==='start-demo'){startDemo();return;}
  if(action==='demo-next'){advanceDemo(document.querySelector('#signup-form'));return;}
  if(action==='exit-demo'){await exitDemo();return;}
  if(action==='demo-next-view'&&account.demo){const nav=activeNav(),index=nav.findIndex(x=>x[0]===routeName());go(nav[(index+1)%nav.length][0]);return;}
  if(action==='account-signout'&&account.demo){await exitDemo();return;}
  if(action==='retry-session'){await bootstrap();return;}
  if(action==='toggle-password'){const input=document.getElementById(el.getAttribute('aria-controls'));const show=input.type==='password';input.type=show?'text':'password';el.textContent=show?'پنهان':'نمایش';el.setAttribute('aria-label',show?'پنهان کردن رمز عبور':'نمایش رمز عبور');return;}
  if((action==='auth-login'||action==='auth-signup')&&account.demo){await exitDemo(true);account.mode=action==='auth-login'?'login':'signup';if(!account.registered)renderAuth();return;}
  if(action==='auth-login'||action==='auth-signup'){account.panel=0;const form=document.querySelector('#signup-form');if(form)captureSignup(form);account.mode=action==='auth-login'?'login':'signup';renderAuth();return;}
  if(!account.registered)return;
  if(action==='add-destination'){const select=document.querySelector('#additional-country'),country=countryInfo(select.value);if(!country)return toast('یک کشور را انتخاب کن.',true);if(country.code!==state.profile.countryCode&&!state.profile.additionalCountries.includes(country.code)){state.profile.additionalCountries.push(country.code);save();render();toast('مقصد جدید اضافه شد.');}return;}
  if(action==='remove-destination'){state.profile.additionalCountries=state.profile.additionalCountries.filter(code=>code!==el.dataset.code);save();render();return;}
  if(action==='ai-task'){if(ui.aiBusy)return toast('بررسی فعلی در حال انجام است.');ui.aiTask=el.dataset.id;ui.aiSelected=null;ui.aiError='';render();}
  if(action==='ai-history'){const r=ui.aiReports.find(r=>r.id===el.dataset.id);if(!r)return;ui.aiTask=r.task;ui.aiSelected=r.id;render();}
  if(action==='save-ai-opportunity')saveAiOpportunity(el.dataset.report,Number(el.dataset.index));
  if(action==='retry-sync'){await flushSync();toast('اطلاعات در حساب ذخیره شد.');}
  if(action==='download-pending')downloadJson(account.recovery?.state||state,`maseera-pending-${localISO()}.json`);
  if(action==='recover-pending'){state=validateImport(account.recovery.state,QUESTIONS,{restoreActive:true});account.recovery=null;save();render();}
  if(action==='reload-account'){downloadJson(state,`maseera-pending-${localISO()}.json`);localStorage.removeItem(cacheKey());location.reload();}
  if(action==='export-legacy'){downloadJson(JSON.parse(localStorage.getItem(STORAGE_KEY)),`maseera-legacy-${localISO()}.json`);}
  if(action==='account-signout'){await flushPracticeRecordings();await flushPracticeDraft();await flushSync();const password=account.user?.provider==='password';await api('/api/auth',{method:'POST',body:JSON.stringify({action:'logout'})});localStorage.removeItem(cacheKey());sessionStorage.removeItem(DRAFT_KEY);resetAccountState();state=freshState();account.user=null;account.registered=false;account.mode='choose';account.step=1;account.draft=freshSignupDraft();account.credentials={username:'',password:''};if(password){history.replaceState(null,'','/');await bootstrap();}else window.top.location.href=account.signOut;}
  if(action==='delete-account')confirmDialog('اطلاعات این حساب حذف شود؟','پروفایل، تمرین‌ها، فرصت‌ها و گزارش‌های هوش مصنوعی مسیرا حذف می‌شوند. پیش از حذف می‌توانی فایل پشتیبان بگیری.','confirm-delete-account','حذف اطلاعات حساب');
  if(action==='confirm-delete-account'){const guest=isGuest();el.disabled=true;await flushSync();await api('/api/workspace',{method:'DELETE',body:'{}'});localStorage.removeItem(cacheKey());sessionStorage.removeItem(DRAFT_KEY);resetAccountState();state=freshState();account.user=null;account.draft=freshSignupDraft();account.credentials={username:'',password:''};account.registered=false;account.mode='signup';account.step=1;closeDialog();ui.aiReports=[];if(guest)await bootstrap();else render();toast('اطلاعات مسیرا حذف شد.');}
 }catch(err){toast(err.message,true);}
});
document.addEventListener('submit',e=>{if(e.target.id==='login-form'){e.preventDefault();submitLogin(e.target).catch(err=>setFormError(e.target,err.message));}if(e.target.id==='signup-form'){e.preventDefault();handleSignup(e.target).catch(err=>setFormError(e.target,err.message));}if(e.target.id==='ai-form'){e.preventDefault();runAi(e.target);}if(e.target.id==='language-form'){e.preventDefault();submitLanguage(e.target);}});
document.addEventListener('change',e=>{
 const el=e.target,form=el.form;
 if(el.name==='service'&&form?.id==='signup-form'){
  captureSignup(form);storeDraft();renderAuth();document.querySelector(`input[name="service"][value="${account.draft.service}"]`)?.focus({preventScroll:true});return;
 }
 if(el.name==='countryCode'&&['signup-form','profile-form'].includes(form?.id))updateCountryForm(form);
 if(el.name==='budgetCurrency'&&form?.elements.budget){form.elements.budget.value='';if(form.elements.visaFunds)form.elements.visaFunds.value='';}
 if(['exam','scoreScale'].includes(el.name)&&['signup-form','profile-form','plan-form','opportunity-form'].includes(form?.id))updateExamForm(form,el.name);
 if(el.name==='levelMethod'&&['signup-form','profile-form'].includes(form?.id)){
  if(form.id==='signup-form'){captureSignup(form);storeDraft();}
  const known=form.querySelector('[data-known-level]'),note=form.querySelector('[data-assessment-note]');
  if(known){known.hidden=el.value!=='known';known.disabled=el.value!=='known';const select=known.querySelector('select');if(select)select.required=el.value==='known';}
  if(note)note.hidden=el.value!=='assess';
 }
 if(form?.id==='signup-form'){captureSignup(form);storeDraft();}
});

function setStudyTime(input,value){
 value=Math.max(15,Math.min(600,Math.round(value/5)*5));input.value=value;input.style.setProperty('--range-progress',`${(value-15)/585*100}%`);input.setAttribute('aria-valuetext',durationLabel(value));input.closest('.study-time').querySelector('[data-study-duration]').textContent=durationLabel(value);
 if(input.form?.id==='signup-form'){captureSignup(input.form);storeDraft();}
}
function updateCountryForm(form){
 if(!form.elements.budget)return;
 const code=form.elements.countryCode.value,oldCurrency=form.elements.budgetCurrency?.value||'',currency=countryCurrency(code);
 if(oldCurrency&&oldCurrency!==currency){form.elements.budget.value='';if(form.elements.visaFunds)form.elements.visaFunds.value='';}
 form.querySelector('[data-budget-currency]').innerHTML=budgetCurrencyField({countryCode:code,budgetCurrency:currency});
}
function updateResumeStatus(){for(const el of document.querySelectorAll('[data-resume-status]'))el.innerHTML=resumeStatus();const input=document.querySelector('#resume-pdf-file');if(input)input.disabled=account.resumeBusy;}
async function uploadResume(){
 if(account.demo||!account.resumeFile||account.resumeBusy)return;
 account.resumeBusy=true;account.resumeError='';updateResumeStatus();
 try{const file=account.resumeFile,result=await api('/api/resume',{method:'PUT',body:file,headers:{'Content-Type':/\.txt$/i.test(file.name)?'text/plain':'application/pdf','X-File-Name':encodeURIComponent(file.name)}});account.resume=result.resume;account.resumeFile=null;}
 catch(error){account.resumeError=error.message;throw error;}
 finally{account.resumeBusy=false;updateResumeStatus();}
}
document.addEventListener('input',e=>{if(e.target.matches?.('[data-country-search]')){e.target.closest('[data-country-picker]').querySelector('input[type=hidden]').value='';updateCountryList(e.target);}if(e.target.name==='dailyMinutes'&&e.target.type==='range')setStudyTime(e.target,Number(e.target.value));});
document.addEventListener('change',async e=>{
 const input=e.target,file=input.files?.[0];if(!file||!['resume-pdf-file','resume-txt-file'].includes(input.id))return;
 try{
  if(input.id==='resume-txt-file'){if(file.size>250000)throw new Error('فایل متنی باید کمتر از ۲۵۰ کیلوبایت باشد.');document.querySelector('#cv').value=(await file.text()).slice(0,50000);account.resumeFile=file;account.resumeError='';updateResumeStatus();if(account.registered&&!account.demo)await uploadResume();if(input.form?.id==='signup-form'){captureSignup(input.form);storeDraft();}toast('متن رزومه اضافه شد.');return;}
  if(file.size>5*1024*1024)throw new Error('حجم PDF باید حداکثر ۵ مگابایت باشد.');
  if(!/\.pdf$/i.test(file.name)||await file.slice(0,5).text()!=='%PDF-'||!(await file.slice(-2048).text()).includes('%%EOF'))throw new Error('یک فایل PDF معتبر انتخاب کن.');
  account.resumeFile=file;account.resumeError='';updateResumeStatus();
  if(account.registered&&!account.demo){await uploadResume();toast('PDF رزومه در حساب ذخیره شد.');}
 }catch(error){input.value='';if(!account.resumeFile)toast(error.message,true);else{account.resumeError=error.message;updateResumeStatus();}}
});
document.addEventListener('submit',e=>{if(!['source-form','resource-study-form'].includes(e.target.id))return;e.preventDefault();const form=e.target;try{addStudySource(form);}catch(error){setFormError(form,error.message||'منبع اضافه نشد.');}});
document.addEventListener('focusin',e=>{if(e.target.matches?.('[data-country-search]')){const input=e.target;if(input.closest('[data-country-picker]').querySelector('input[type=hidden]').value){const value=input.value;input.value='';updateCountryList(input);input.value=value;input.select();}else updateCountryList(input);}});
document.addEventListener('keydown',e=>{const input=e.target.closest?.('[data-country-search]'),list=e.target.closest?.('[role=listbox]');if(input){const picker=input.closest('[data-country-picker]'),results=picker.querySelector('[role=listbox]');if(e.key==='Escape'){results.hidden=true;input.setAttribute('aria-expanded','false');}if(e.key==='ArrowDown'){e.preventDefault();if(results.hidden)updateCountryList(input);results.querySelector('button')?.focus();}if(e.key==='Enter'&&!results.hidden){e.preventDefault();results.querySelector('button')?.click();}}else if(list&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const options=Array.from(list.querySelectorAll('button')),index=options.indexOf(e.target);options[(index+(e.key==='ArrowDown'?1:options.length-1))%options.length]?.focus();}});
if(window.visualViewport){const fitAuth=()=>document.documentElement.style.setProperty('--auth-height',`${window.visualViewport.height}px`);window.visualViewport.addEventListener('resize',fitAuth);fitAuth();}
window.addEventListener('online',()=>{if(account.registered&&!account.conflict)flushSync().catch(()=>{});});
window.addEventListener('storage',e=>{if(!account.demo&&account.user&&e.key===cacheKey()&&e.newValue&&account.registered){account.error='اطلاعات این حساب در تب دیگری تغییر کرده است.';account.conflict=true;updateSyncStatus();}});
window.addEventListener('beforeunload',e=>{if(account.registered&&(dirtyVersion>savedVersion||ui.aiBusy||account.resumeBusy||ui.recording||ui.practiceSession?.section?.skill==='speaking'&&(recordingUploads.size>0||Object.keys(ui.practiceRecordingErrors||{}).length)||ui.practiceBusy||!account.demo&&(ui.practiceDraftVersion||0)>(ui.practiceSavedVersion||0)||ui.practiceSession&&Object.keys(ui.practiceAudio||{}).some(id=>!ui.practiceSession.reports?.[id]&&!ui.practiceSession.recordings?.some(r=>r.sectionId===id)))){e.preventDefault();e.returnValue='';}});

document.addEventListener('input',e=>{if(e.target.closest?.('#language-form'))captureLanguageDraft(e.target.closest('#language-form'));});
document.addEventListener('change',e=>{if(e.target.id==='language-audio-file'&&e.target.files[0])setLanguageAudio(e.target.files[0]);else if(e.target.closest?.('#language-form'))captureLanguageDraft(e.target.closest('#language-form'));});
function practiceView(){
 const external=state.profile.exam==='TOEFL iBT'?{title:'تمرین رسمی TOEFL · ETS',url:'https://www.ets.org/toefl/test-takers/ibt/prepare.html',copy:'منابع و نمونه‌های رسمی تافل؛ قالب منبع و تاریخ آزمون را در صفحه ETS انتخاب کن.'}:{title:'آشنایی رسمی با IELTS روی کامپیوتر',url:'https://ielts.org/take-a-test/preparation-resources/sample-test-questions/'+(state.profile.exam==='IELTS Academic'?'academic-test':'general-training-test'),copy:'نمونه‌های رسمی ریدینگ، لیسنینگ و رایتینگ در رابط آزمون کامپیوتری.'};
 const catalog=ui.practiceCatalog||{exams:[],attempts:[]};
 const cambridge=practiceRoute()==='cambridge',params=new URLSearchParams(location.hash.split('?')[1]||''),selected=params.get('exam')||ui.practiceSelectedExam,paper=catalog.exams.find(p=>p.id===selected&&(!cambridge||p.exam===cambridgeExam()));
 if(paper){const tab=params.get('tab')||ui.practiceDetailTab||'test',session=ui.practiceSession,results=session?.complete&&(session.examId===paper.id||!session.examId&&session.title===paper.title)?practiceResults(session):'';return renderExamDetail(paper,catalog.attempts,{cambridge,tab,skill:ui.practiceSkill??(cambridge?MASIRA_FOR_NIMA.defaultSkill:''),adjustment:ui.practiceAdjustment||0,results,error:ui.practiceError,busy:ui.practiceBusy,preview:account.demo&&!ui.practiceSourcePreview},examCenterHelpers());}
 if(cambridge)return renderCambridgeLibrary(catalog,{exam:cambridgeExam(),loading:(!account.demo||ui.practiceSourcePreview)&&(!ui.practiceLoaded||!!ui.practiceLoading),error:ui.practiceError,demo:account.demo},{...examCenterHelpers(),renderCatalog:paperCatalog});
 return heading('مرکز آزمون و تمرین',`مسیر ${state.profile.exam} · انتخاب کتاب، تست و مهارت`)+`<section class="practice-intro card"><div><span class="eyebrow">آمادگی برای روز آزمون</span><h2>یک میز، یک تست، تمرکز کامل.</h2><p>متن و سؤال کنار هم، حرکت بین Partها، زمان‌سنج، هایلایت، یادداشت و مرور پاسخ‌ها؛ هر تست با محتوای همان منبع.</p><div class="info-chips mt">${tag(state.profile.exam,'green')}${tag('آزمون کامل / تک‌مهارت','purple')}</div>${account.demo?`<div class="mt">${btn('نمایش محیط آزمون','practice-preview','external','primary sm')}${btn('بررسی مراحل شروع','practice-preview-setup','clock','sm')}<p class="small mt-sm">فقط در این پیش‌نمایش، متن تألیفی برای بررسی رابط نمایش داده می‌شود؛ تست کمبریج و نتیجه واقعی ندارد.</p></div>`:''}</div>${tile('clock','purple')}</section>${ui.practiceError?notice(ui.practiceError,'amber'):''}${ui.practiceBusy?notice('در حال ذخیره یا بررسی پاسخ‌ها…'):''}${ui.practiceSession?.complete?practiceResults(ui.practiceSession):''}<section class="card mt"><div class="card-header"><h2>آزمون‌های کتابخانه maseera</h2>${tag(`${num(catalog.exams.length)} آزمون`)}</div>${catalog.exams.length?paperCatalog(catalog.exams):`<div class="practice-bank-empty"><h3>برای آزمون انتخابی تو هنوز تمرینی منتشر نشده است.</h3><p class="small">تست‌ها پس از انتشار در این کتابخانه قرار می‌گیرند. نمونه‌های رسمی پایین هم در دسترس‌اند.</p></div>`}</section><section class="card mt official-practice"><div>${tile('external')}<h3>${external.title}</h3><p class="small">${external.copy}</p></div><a class="btn primary" href="${external.url}" target="_blank" rel="noopener noreferrer">باز کردن تمرین رسمی ${I('external')}</a><small>در وب‌سایت ارائه‌دهنده باز می‌شود؛ پاسخ‌ها و نتیجه آن خودکار به مسیرا منتقل نمی‌شوند.</small></section>${catalog.attempts.length?`<section class="card mt"><h2>نوبت‌های تمرین من</h2><div class="report-history">${catalog.attempts.map(a=>`<button class="history-item" data-action="practice-open" data-id="${esc(a.id)}">${I(a.current<a.total?'clock':'check')}<span>${esc(a.title)}<small>${a.current<a.total?'ادامه تمرین':'نمایش نتیجه'} · ${fmt(a.createdAt)}</small></span>${I('chevron')}</button>`).join('')}</div></section>`:''}`;
}
function examCenterHelpers(){return {esc,I,btn,tag,num,fmt};}
function paperCatalog(exams){
 const collections=[...new Set(exams.map(p=>p.collection).filter(Boolean))];
 return `<div class="exam-catalog-filters"><label><span>جست‌وجوی آزمون</span><input id="practice-query" type="search" value="${esc(ui.practiceQuery||'')}" placeholder="Cambridge / Test…"></label><label><span>کتاب</span><select id="practice-collection-filter">${[['all','همه کتاب‌ها'],...collections.map(c=>[c,c])].map(([v,l])=>option(v,l,ui.practiceCollectionFilter||'all')).join('')}</select></label><label><span>مهارت</span><select id="practice-skill-filter">${[['all','همه مهارت‌ها'],...Object.entries(LANGUAGE_SKILL_NAMES)].map(([v,l])=>option(v,l,ui.practiceSkillFilter||'all')).join('')}</select></label><label><span>وضعیت</span><select id="practice-status-filter">${[['all','همه آزمون‌ها'],['new','شروع نشده'],['active','در حال انجام'],['complete','انجام‌شده']].map(([v,l])=>option(v,l,ui.practiceStatusFilter||'all')).join('')}</select></label>${btn('واژه‌های من','practice-vocabulary','book','sm')}</div><div id="practice-catalog-cards">${practiceCatalogCards(exams)}</div>`;
}
function selectPracticeDetail(id,tab='test',skill){
 ui.practicePreflight=null;ui.practiceSelectedExam=id||'';ui.practiceDetailTab=tab;if(skill!==undefined)ui.practiceSkill=skill;
 history.replaceState(null,'','#'+practiceRoute()+(id?'?exam='+encodeURIComponent(id)+'&tab='+encodeURIComponent(tab):''));render();
}
function preparePractice(id,mode){
 const paper=ui.practiceCatalog?.exams.find(p=>p.id===id);if(!paper)return;
 const form=document.querySelector('#practice-start-form'),data=form?new FormData(form):null;
 const skill=data?String(data.get('skill')||''):String(ui.practiceSkill||''),adjustment=Number(data?.get('adjustment')||ui.practiceAdjustment||0);
 if(skill&&!paper.sections.some(s=>s.skill===skill)&&!(skill==='speaking-short'&&paper.shortPractice))return;
 ui.practicePreflight={id,skill,mode:mode==='practice'?'practice':'exam',adjustment,step:'identity'};
 ui.practiceSkill=skill;ui.practiceAdjustment=adjustment;closeDialog();render();window.scrollTo(0,0);
}

function practiceAnswerTable(session,section,forPrint=false){
 const result=session.results[section.id],review=session.review?.find(r=>r.section.id===section.id);
 const rows=review?examReviewRows(review.section,result):(result.details||[]).map((q,index)=>({...q,number:index+1,part:section.title,type:'Question',answered:hasPracticeAnswer(q.selected)}));
 const filter=forPrint?'all':ui.practiceResultFilter||'all',visible=rows.filter(q=>filter==='wrong'?!q.correct:filter==='unanswered'?!q.answered:true);
 return `${forPrint?'':`<div class="exam-result-filters" role="group" aria-label="فیلتر مرور پاسخ‌ها">${[['all','همه سؤال‌ها'],['wrong','نیازمند مرور'],['unanswered','بدون پاسخ']].map(([id,title])=>`<button type="button" data-action="practice-result-filter" data-filter="${id}" aria-pressed="${filter===id}">${title}</button>`).join('')}<button type="button" data-action="practice-result-all-keys">${ui.practiceAllKeys?'پنهان‌کردن همه کلیدها':'نمایش همه کلیدها'}</button></div>`}<div class="exam-result-breakdown">${reviewBreakdown(rows).map(p=>`<span>${esc(p.title)} · ${p.correct}/${p.total} correct</span>`).join('')}</div><div class="exam-table-wrap"><table class="exam-native-table en exam-result-table"><thead><tr><th>#Q</th><th>Part</th><th>Question type</th><th>Your answer</th><th>Accepted answer</th><th>Review</th></tr></thead><tbody>${visible.map(q=>{
  const key=forPrint||ui.practiceAllKeys||ui.practiceVisibleKeys?.[section.id+':'+q.id];
  return `<tr class="${q.correct?'correct':q.answered?'wrong':'unanswered'}"><td>${q.number}</td><td>${esc(q.part)}</td><td>${esc(q.type)}</td><td>${esc(Array.isArray(q.selected)?q.selected.join(', '):q.selected||'—')}</td><td>${key?esc(q.acceptedAnswers.map(a=>Array.isArray(a)?a.join(', '):a).join(' / ')):`<button type="button" data-action="practice-result-key" data-section="${esc(section.id)}" data-question="${esc(q.id)}" aria-label="Show correct answer for question ${q.number}">Show answer</button>`}</td><td>${forPrint?(q.correct?'✓':'✕'):`<button type="button" data-action="practice-result-question" data-section="${esc(section.id)}" data-question="${esc(q.id)}">${q.correct?'✓ Review':'Review'}</button>`}</td></tr>`;
 }).join('')||'<tr><td colspan="6">No questions match this filter.</td></tr>'}</tbody></table></div>`;
}
function practiceResultSource(review){
 const notes=(review.reviewNotes||[]).map(n=>`<details class="mt"><summary>${esc(n.title)}</summary><div dir="ltr" class="en exam-source-text">${esc(n.text)}</div></details>`).join('');
 return `<details class="mt"><summary>متن سؤال‌ها، پاسخ‌ها و یادداشت‌های من</summary><div class="exam-result-source en">${review.section.materials.filter(m=>m.text||m.figure||m.image).map(m=>`<h4>${esc(m.title)}</h4>${m.figure?renderNativeFigure(m.figure):m.image?`<img class="exam-task-figure" src="${esc(m.image)}" alt="Task diagram">`:''}<div class="exam-source-text">${practiceHighlightedText(m,review.draft)}</div>${practiceSourceReferences(m.referenceImages,m.referenceOpen)}`).join('')}<fieldset disabled>${practiceQuestions(review.section.questions,review.section,review.draft)}</fieldset></div>${review.draft.notes?`<p class="exam-review-note" dir="auto">${esc(review.draft.notes)}</p>`:''}${(review.draft.highlights||[]).filter(h=>h.note).map(h=>`<p class="exam-review-note" dir="auto">${esc(h.note)}</p>`).join('')}</details>${review.section.materials.filter(m=>m.audio).map(m=>`<div data-review-audio class="exam-review-audio"><audio controls preload="none" src="${esc(m.audio)}"></audio><label>Playback speed<select data-review-speed="1">${[.4,.6,.8,1,1.2,1.4,1.6,1.8,2].map(v=>`<option value="${v}" ${v===1?'selected':''}>${v}×</option>`).join('')}</select></label></div>`).join('')}${notes}${(review.transcripts||[]).map(t=>`<details><summary>${esc(t.title)} · Transcript</summary><p class="en exam-source-text">${esc(t.text)}</p></details>`).join('')}`;
}
function practiceResults(session,forPrint=false){
 const selected=session.sections.some(s=>s.id===ui.practiceResultSection)?ui.practiceResultSection:session.sections[0]?.id;
 return `<section class="card mt exam-result"><div class="card-header"><h2>نتیجه ${esc(session.title)}</h2>${forPrint?'':btn('چاپ / ذخیره PDF','practice-print','print','sm')}</div><div class="exam-result-summary">${session.sections.map(s=>{
  const r=session.results[s.id],report=session.reports[s.id],tagName=forPrint?'div':'button';
  return `<${tagName} ${forPrint?'':`type="button" data-action="practice-result-skill" data-section="${esc(s.id)}" aria-pressed="${s.id===selected}"`}><small>${esc(s.title)}</small><strong>${r?.total?`${num(r.correct)} / ${num(r.total)}`:report?.score!=null?esc(report.score):'—'}</strong><span>${r?.ungraded?'پاسخ‌ها ثبت شده · کلید در انتظار بازبینی':r?.total?num((r.details||[]).filter(q=>hasPracticeAnswer(q.selected)).length)+' پاسخ داده‌شده':report?'تحلیل ثبت‌شده':'در انتظار تحلیل'}</span></${tagName}>`;
 }).join('')}</div>${session.sections.map(s=>{
  const r=session.results[s.id],review=session.review?.find(v=>v.section.id===s.id);
  return `<article class="exam-result-section" ${!forPrint&&s.id!==selected?'hidden':''}><h3>${esc(s.title)}</h3>${r?.ungraded?`<p class="notice amber">${esc(r.notice)} · ${num(r.responseCount||0)} پاسخ ثبت‌شده</p>`:r?.total?`<p>${num(r.correct)} از ${num(r.total)} پاسخ درست · ${num((r.details||[]).filter(q=>hasPracticeAnswer(q.selected)).length)} پاسخ داده‌شده</p>${practiceAnswerTable(session,s,forPrint)}`:`<p class="small">${s.skill==='speaking'?'تحلیل تلفظ و گفتار فقط با صدای واقعی پاسخ تو انجام می‌شود.':'پاسخ هر تسک و اصلاح‌های آن در مرور و گزارش همین بخش قرار می‌گیرد.'}</p>`}${review?practiceResultSource(review):''}${r?.ungraded?'':session.reports[s.id]?`<div class="mt">${languageReport(session.reports[s.id])}</div>`:forPrint?'<p>تحلیل هوش مصنوعی برای این بخش ثبت نشده است.</p>':`${s.skill==='speaking'?`<label class="field mt"><span>صدای همین بخش برای تصحیح${ui.practiceAudio?.[s.id]?' · آماده ارسال':''}</span><input type="file" data-practice-result-audio="${esc(s.id)}" accept="audio/*"><small>صدای ذخیره‌شدهٔ حساب، خودکار برای تحلیل استفاده می‌شود؛ در صورت نیاز فایل جایگزین انتخاب کن.</small></label>`:''}${btn('تحلیل پاسخ‌های این بخش','practice-grade','spark','sm mt',`data-section="${esc(s.id)}" ${ui.practiceBusy?'disabled':''}`)}`}</article>`;
 }).join('')}<p class="small mt">تصحیح آموزشی همین منبع؛ کارنامه رسمی IELTS یا TOEFL نیست.</p></section>`;
}
function practiceResultQuestion(sectionId,questionId){
 const session=ui.practiceSession,review=session?.review?.find(r=>r.section.id===sectionId),result=session?.results?.[sectionId];if(!session?.complete||!review||!result)return;
 const q=review.section.questions.find(q=>q.id===questionId),answer=result.details.find(q=>q.id===questionId);if(!q||!answer)return;
 const part=sectionParts(review.section).find(p=>p.questionIds.includes(q.id)),questions=q.promptGroup?review.section.questions.filter(v=>v.promptGroup?.id===q.promptGroup.id):[q];
 openDialog('مرور سؤال '+num(review.section.questions.indexOf(q)+1),`<div class="row wrap">${tag(part?.title||review.section.title)}${tag(answer.correct?'درست':hasPracticeAnswer(answer.selected)?'نیازمند مرور':'بدون پاسخ',answer.correct?'green':'amber')}</div><p class="exam-review-selected en">Your answer: ${esc(Array.isArray(answer.selected)?answer.selected.join(', '):answer.selected||'—')}</p><p class="exam-result-key en">Accepted answer: ${esc(answer.acceptedAnswers.map(a=>Array.isArray(a)?a.join(', '):a).join(' / '))}</p>${answer.explanation?`<p class="exam-result-explanation" dir="auto">${esc(answer.explanation)}</p>`:'<p class="small mt">پاسخ مطابق کلید منبع است. برای این سؤال، توضیح تفصیلیِ بازبینی‌شده ثبت نشده است.</p>'}<div class="exam-result-review-layout en">${(part?.materials||[]).filter(m=>m.text||m.figure).map(m=>`${m.figure?renderNativeFigure(m.figure):''}<h3>${esc(m.title)}</h3><div class="exam-source-text">${practiceHighlightedText(m,review.draft)}</div>`).join('')}<fieldset disabled>${practiceQuestions(questions,review.section,review.draft)}</fieldset>${(review.transcripts||[]).filter(t=>!part||t.partId===part.id).map(t=>`<details><summary>${esc(t.title)} · Transcript</summary><p class="exam-source-text">${esc(t.text)}</p></details>`).join('')}</div>`);
}

function practiceQuestionIndex(section,question){return section.questions.findIndex(q=>q.id===question.id);}
const practiceSlotNumber=(section,q)=>q.sourceAnchor?.number||practiceQuestionIndex(section,q)+1;
const practiceHasBuilderLayout=items=>items.some(item=>item.builder?.width==='half'||item.builder?.boxed);
function practiceBuilderItem(item,html,layout){return layout?`<div class="exam-builder-item ${item.builder?.width==='half'?'builder-half':''} ${item.builder?.boxed?'builder-boxed':''} ${item.builder?.lineStart?'builder-row-start':''}">${html}</div>`:html;}
function practiceMaterialList(items,section,draft){
 const layout=practiceHasBuilderLayout(items),html=items.map(item=>practiceBuilderItem(item,practiceMaterial(item,section,draft),layout)).join('');
 return layout?`<div class="exam-builder-layout">${html}</div>`:html;
}
function practiceQuestions(questions,section,draft){
 let html='';const layout=practiceHasBuilderLayout(questions);
 for(let i=0;i<questions.length;){const group=[questions[i++]];while(i<questions.length&&!questions[i].promptGroup&&!questions[i].builder?.standalone)group.push(questions[i++]);const prompt=group[0].promptGroup;
  if(practicePairedGroup(group,prompt)){
   html+=practiceBuilderItem(group[0],practiceTaskContext(practiceTaskIntro(prompt,group),section,draft)+`<fieldset class="exam-question exam-paired" data-practice-pair="${group.map(q=>q.id).join(',')}"><legend>Choose ${['','ONE','TWO','THREE','FOUR','FIVE'][group.length]} answers</legend>${group.map(q=>`<span id="practice-q-${q.id}"><input type="hidden" name="${q.id}" value="${esc(draft.answers?.[q.id]||'')}"><label class="exam-flag"><input type="checkbox" data-practice-flag="${q.id}" ${draft.flags?.[q.id]?'checked':''}>Review ${practiceQuestionIndex(section,q)+1}</label>${practiceCheckControls(q)}</span>`).join('')}${group[0].options.map((o,j)=>`<label class="exam-option exam-lettered-option"><b class="exam-option-letter" aria-hidden="true">${esc(practiceOptionValue(o))}</b><input type="checkbox" data-paired-option value="${esc(practiceOptionValue(o))}" ${group.some(q=>draft.answers?.[q.id]===practiceOptionValue(o))?'checked':''}><span data-highlight-material="option-${group[0].id}-${j}">${practiceHighlightedText({id:'option-'+group[0].id+'-'+j,text:practiceOptionText(o)},draft)}</span></label>`).join('')}</fieldset>`,layout);continue;
  }
  const inline=practiceInlineGroup(prompt,group,section);
  if(inline.length){
   const rest=group.filter(q=>!inline.includes(q)),matching=group.every(q=>q.type==='matching');
   const native=practiceTaskContext(prompt,section,draft,inline)+inline.map(q=>practiceCheckControls(q)).join('')+rest.map(q=>practiceQuestion({...q,promptGroup:undefined},practiceQuestionIndex(section,q),draft)).join('')+(matching?practiceOptionPool(group[0]):'');
   html+=practiceBuilderItem(group[0],native,layout);
  }
  else if(prompt)html+=practiceBuilderItem(group[0],practiceTaskContext(practiceTaskIntro(prompt,group),section,draft)+group.map(q=>practiceQuestion({...q,promptGroup:undefined},practiceQuestionIndex(section,q),draft)).join('')+(group.every(q=>q.type==='matching')?practiceOptionPool(group[0]):''),layout);
  else html+=group.map(q=>practiceBuilderItem(q,practiceQuestion(q,practiceQuestionIndex(section,q),draft),layout)).join('')+(group.every(q=>q.type==='matching')?practiceBuilderItem({},practiceOptionPool(group[0]),layout):'');
 }
 return layout?`<div class="exam-builder-layout">${html}</div>`:html;
}
function practiceQuestion(q,index,draft){
 const answer=draft.answers?.[q.id]??'',text=(id,value)=>`<span data-highlight-material="${id}">${practiceHighlightedText({id,text:value},draft)}</span>`;const pieces=q.type==='text'?q.text.split('[[blank]]'):[],gap=pieces.length===2?pieces:null;let field='';
 if(q.type==='matching')field=`<div class="exam-drop-target" data-practice-drop="${q.id}"><select name="${q.id}" aria-label="Answer ${index+1}"><option value="">Select an answer</option>${q.options.map(o=>`<option value="${esc(practiceOptionValue(o))}" ${answer===practiceOptionValue(o)?'selected':''}>${esc(practiceOptionLabel(o))}</option>`).join('')}</select></div>`;
 else if(['choice','tfng','ynng','multi'].includes(q.type)){
  const illustrated=q.options.some(option=>typeof option!=='string'&&option.image),choices=q.options.map((o,j)=>{
   const value=practiceOptionValue(o),label=practiceOptionText(o),checked=(Array.isArray(answer)?answer.includes(value):answer===value)?'checked':'',input=`<input type="${q.type==='multi'?'checkbox':'radio'}" name="${q.id}" value="${esc(value)}" ${checked}>`;
   if(typeof o!=='string'&&o.image)return `<label class="exam-option exam-picture-option" data-picture-option="${esc(value)}"><span class="exam-picture-control">${input}<b>${esc(value)}</b>${label!==value?text('option-'+q.id+'-'+j,label):''}</span><img src="${esc(o.image)}" alt="${esc(o.imageAlt||'')}" decoding="async"></label>`;
   const code=practiceOptionCode(o);
   return `<label class="exam-option">${input}${code?`<b class="exam-option-code">${esc(code)}</b>`:''}${text('option-'+q.id+'-'+j,label)}</label>`;
  }).join('');
  field=illustrated?`<div class="exam-picture-choices">${choices}</div>`:choices;
 }
 else if(q.type==='writing')field=`<textarea name="${q.id}" rows="16" maxlength="15000" class="en" spellcheck="false" autocorrect="off" aria-label="Writing answer ${index+1}">${esc(answer)}</textarea><small data-practice-words="${q.id}">${num(String(answer).trim().split(/\s+/).filter(Boolean).length)} واژه${q.minimumWords?' · حداقل پیشنهادی '+num(q.minimumWords):''}</small>`;
 else if(q.type==='speaking')field='<p class="small">Record your answer to this question below.</p>';
 else field=`${q.type==='order'?`<p class="small">${q.options.map((v,i)=>`${i+1}. ${esc(practiceOptionText(v))}`).join(' / ')}</p><small>Enter the phrases in order, separated by commas.</small>`:''}<input name="${q.id}" value="${esc(Array.isArray(answer)?answer.join(', '):answer)}" maxlength="500" autocomplete="off" spellcheck="false" aria-label="Answer ${index+1}">${q.maxWords?`<small>Maximum ${q.maxWords} words.</small>`:''}`;
 return practiceTaskContext(q.promptGroup,ui.practiceSession?.section||{questions:[]},draft)+`<fieldset class="exam-question" id="practice-q-${q.id}" ${q.maxSelections?`data-max-selections="${q.maxSelections}"`:''}><legend><b>${index+1}.</b> ${gap?'':q.sourceAnchor?.kind==='context-only'||/^Enter the answer for this numbered item/.test(q.text)?'':text('question-'+q.id,q.text)}</legend>${q.image?`<img class="exam-question-figure" src="${esc(q.image)}" alt="${esc(q.imageAlt||'Source figure for question '+(index+1))}">`:''}${gap?`<span class="exam-authored-gap">${esc(gap[0])}${field}${esc(gap[1])}</span>`:field}${practiceCheckControls(q)}<label class="exam-flag"><input type="checkbox" data-practice-flag="${q.id}" ${draft.flags?.[q.id]?'checked':''}>Flag for review</label></fieldset>`;
}
function activePracticeEvidence(){
 const session=ui.practiceSession;
 if(session?.mode!=='practice'||session.complete||session.gradeAtEnd||account.demo)return;
 const check=ui.practiceChecks?.[ui.practiceEvidenceId];
 return check?.sectionId===session.section?.id?check?.evidence:undefined;
}
function evidenceText(text,ranges,lo=0,hi=text.length){
 let at=lo,out='';
 for(const range of ranges){
  const from=Math.max(lo,range.start),to=Math.min(hi,range.end);
  if(to<=from)continue;
  out+=esc(text.slice(at,from))+'<mark class="cambridge-clue">'+esc(text.slice(from,to))+'</mark>';
  at=to;
 }
 return out+esc(text.slice(at,hi));
}
function practiceCluePanel(q){
 const e=activePracticeEvidence();
 if(!e||ui.practiceEvidenceId!==q.id)return '';
 const close='<button type="button" data-action="practice-hide-clue">Hide</button>';
 if(e.kind==='listening'){
  return `<section class="cambridge-evidence"><header>Listening transcript ${close}</header><div class="cambridge-transcript" tabindex="0" dir="ltr">${evidenceText(e.text,e.ranges)}</div></section>`;
 }
 const m=ui.practiceSession.section.materials.find(m=>m.id===e.materialId);
 if(!m)return '';
 const excerpt=e.ranges.map(r=>evidenceText(m.text,[r],r.start,r.end)).join(' … ');
 return `<section class="cambridge-evidence"><header>${e.contextOnly?'Related text':'Passage evidence'} ${close}</header>${e.contextOnly?'<p dir="rtl">این بخش به موضوع سؤال مرتبط است. متن دربارهٔ خودِ ادعا اطلاعات کافی نمی‌دهد.</p>':''}<div dir="ltr">${excerpt}</div><button type="button" data-action="practice-show-clue">Show in passage</button></section>`;
}
function focusPracticeClue(){
 const e=activePracticeEvidence();
 if(!e)return;
 const source=document.querySelector(e.kind==='reading'?'.exam-source':'.cambridge-transcript');
 const mark=source?.querySelector('.cambridge-clue');
 if(mark&&source.clientHeight){
  source.scrollTop+=mark.getBoundingClientRect().top-source.getBoundingClientRect().top-Math.min(95,source.clientHeight/4);
 }
 const panel=document.querySelector('.cambridge-evidence');
 panel?.scrollIntoView?.({block:'nearest'});
}
function practiceCheckControls(q){
 const session=ui.practiceSession;if(account.demo||practiceRoute()!=='cambridge'||session?.mode!=='practice'||session.gradeAtEnd||session.complete||!['choice','tfng','ynng','text','matching','multi','order'].includes(q.type)||session.section?.keyStatus==='unavailable')return '';
 const check=ui.practiceChecks?.[q.id],number=practiceQuestionIndex(session.section,q)+1;
 const answers=(check?.acceptedAnswers||[]).map(v=>Array.isArray(v)?v.join(' + '):v).join(' / ');
 const label=number>0?'Q'+number:'';
 return `<div class="cambridge-check" data-check-question="${esc(q.id)}"><span>${label}</span><button type="button" data-action="practice-check-answer" data-question="${esc(q.id)}" ${ui.practiceCheckBusy===q.id?'disabled':''}>${ui.practiceCheckBusy===q.id?'Checking…':'Answer'}</button><button type="button" data-action="practice-check-analysis" data-question="${esc(q.id)}">Analysis</button>${check?`<div class="cambridge-check-result ${check.correct?'correct':'incorrect'}"><strong role="status">${check.correct?'Correct · ':''}Answer: ${esc(answers)}</strong>${check.analysis&&(check.explanation||!check.evidence)?`<p>${esc(check.explanation||'Compare your response with the answer key for this question.')}</p>`:''}${practiceCluePanel(q)}</div>`:''}</div>`;
}
async function checkPracticeQuestion(questionId,analysis=false){
 const session=ui.practiceSession;if(!session?.section||session.mode!=='practice'||session.gradeAtEnd||account.demo||ui.practiceCheckBusy)return;
 capturePractice(document.querySelector('#practice-form'));ui.practiceCheckBusy=questionId;
 try{await flushPracticeDraft();const sectionId=session.section.id,result=await api('/api/practice',{method:'POST',body:JSON.stringify({action:'check',id:session.id,sectionId,questionId,revision:ui.practiceSession.revision})});if(ui.practiceSession?.id!==session.id||ui.practiceSession?.section?.id!==sectionId)return;ui.practiceChecks??={};ui.practiceChecks[questionId]={...result,analysis};ui.practiceEvidenceId=questionId;ui.practiceError='';}
 catch(error){ui.practiceError=error.message;}finally{ui.practiceCheckBusy='';renderPracticeKeepingPosition();if(ui.practiceEvidenceId===questionId)focusPracticeClue();}
}
function practiceRecordingControls(questionId){
 const s=ui.practiceSession?.section,clipUrl=ui.practiceVoiceUrls?.[questionId],short=s?.questions.length===1,clock=currentSpeakingClock(questionId),preparing=clock?.phase==='preparation'&&!clock.ready;
 const disabled=ui.practiceBusy||ui.practiceTimingBusy||clock?.expired||preparing||clock?.number===2&&clock.phase==='idle';
 return `<div class="card" dir="rtl"><h3>${short?'تمرین کوتاه اسپیکینگ · Part 2':'پاسخ صوتی همین سؤال'}</h3>${clock?`<div class="exam-speaking-timing"><strong data-speaking-phase>${speakingPhaseLabel(clock)}</strong><bdi role="timer" data-speaking-clock>${practiceAudioTime(Math.ceil((clock.phase==='idle'?(clock.preparationSeconds||clock.partSeconds)*1000:clock.remainingMs)/1000))}</bdi></div><p class="small" data-speaking-help>${speakingTimingHelp(clock)}</p>`:''}<p class="small mt">پس از ضبط، صدا در حساب تو ذخیره می‌شود و پس از بازکردن دوبارهٔ آزمون در دسترس است. اگر ذخیره شکست خورد، همین‌جا دوباره تلاش کن یا فایل را دریافت کن.</p><div class="row wrap mt">${btn('خواندن سؤال با صدا','practice-speak-question','headphones','sm',ui.recording?'disabled':'')}${clock?.number===2&&clock.phase==='idle'?btn('شروع یک دقیقه آمادگی','practice-speaking-prepare','clock','primary sm',`data-question="${questionId}"`):''}${btn(ui.recording?'پایان ضبط':'شروع ضبط',ui.recording?'language-record-stop':'language-record','mic','primary sm',`data-speaking-record ${!ui.recording&&disabled?'disabled':''}`)}<label class="btn sm" for="language-audio-file">فایل صوتی</label><input class="file-input-hidden" type="file" id="language-audio-file" accept="audio/*" ${preparing||ui.practiceBusy?'disabled':''}></div>${!account.demo?`<p class="small mt" role="status">${recordingUploads.size?'در حال ذخیرهٔ صدا…':ui.practiceSession.recordings?.some(r=>r.sectionId===s.id&&r.questionId===questionId)?'صدای این سؤال در حساب ذخیره شده است.':'هنوز صدای این سؤال در حساب ذخیره نشده است.'}</p>${ui.practiceRecordingErrors?.[ui.practiceSession.id+'/'+s.id+'/'+questionId]?btn('تلاش دوباره برای ذخیره صدا','practice-recording-retry','refresh','sm',`data-question="${esc(questionId)}"`):''}`:''}${ui.recording?`<p class="small mt" role="timer" data-recording-clock>${practiceAudioTime(Math.max(0,Math.ceil((ui.recordingDeadline-Date.now())/1000)))}</p>`:''}${(clipUrl||ui.languageAudioUrl)?`<audio controls src="${esc(clipUrl||ui.languageAudioUrl)}"></audio><a class="text-btn small" href="${esc(clipUrl||ui.languageAudioUrl)}" download="speaking-response">ذخیره فایل ضبط‌شده</a>`:''}</div>`;
}

function readPracticeSpeaking(){
 const s=ui.practiceSession?.section;if(s?.skill!=='speaking'||ui.recording)return;
 if(!window.speechSynthesis||typeof SpeechSynthesisUtterance==='undefined')return toast('خواندن صوتی در این مرورگر فعال نیست؛ متن سؤال در صفحه آمده است.',true);
 const parts=sectionParts(s),part=parts.find(p=>p.id===ui.practicePart)||parts[0],q=part.questions.find(q=>q.id===ui.practiceQuestion)||part.questions[0],text=[...part.materials.map(m=>m.text),q?.text].filter(Boolean).join('\n').slice(0,12000),utterance=new SpeechSynthesisUtterance(text);
 utterance.lang='en-GB';utterance.rate=.94;const voice=window.speechSynthesis.getVoices().find(v=>v.lang.startsWith('en'));if(voice)utterance.voice=voice;window.speechSynthesis.cancel();window.speechSynthesis.speak(utterance);
}
function practiceHighlightedText(material,draft){
 const e=activePracticeEvidence(),ranges=cleanHighlights({materials:[material]},draft.highlights),source=material.text||'';
 const render=(start,end)=>e?.kind==='reading'&&e.materialId===material.id?evidenceText(source,e.ranges,start,end):esc(source.slice(start,end));
 let at=0,html='';for(const range of ranges){html+=render(at,range.start)+`<mark data-practice-mark="${esc(material.id)}" data-start="${range.start}" tabindex="0" role="button" title="${range.note?'Edit note':'Click to remove highlight'}" class="${range.note?'has-note':''}">${render(range.start,range.end)}</mark>`;at=range.end;}return html+render(at,source.length);
}
function practiceMaterial(m,section,draft){
 return `<section class="exam-material"><h2>${esc(m.title)}</h2><div class="exam-source-text" data-highlight-material="${m.id}">${practiceHighlightedText(m,draft)}</div>${m.figure?renderNativeFigure(m.figure):''}${m.image?`<img class="exam-task-figure" src="${esc(m.image)}" alt="Task diagram">`:''}${(m.tables||[]).map((table,i)=>practiceTaskContext({id:m.id+'-table-'+i,title:'',text:'',table},section,draft)).join('')}</section>`;
}
function practicePlayer(){
 const session=ui.practiceSession,s=session.section,draft=ui.practiceDraft||session.draft,parts=sectionParts(s),part=parts.find(p=>p.id===ui.practicePart)||parts[0],progress=practiceProgress(s,draft),currentQuestion=part.questionIds.includes(ui.practiceQuestion)?ui.practiceQuestion:part.questions[0]?.id;
 const width=Math.min(68,Math.max(32,ui.practiceSplit||50)),audios=s.materials.filter(m=>m.audio),speaking=s.skill==='speaking',single=speaking||s.skill==='listening',shown=speaking?part.questions.filter(q=>q.id===currentQuestion):part.questions;
 return `<main class="exam-player ${usesCambridgePreset(session)?'cambridge-player':''} ${ui.practiceContrast?'contrast':''} theme-${ui.practiceTheme||'light'} ${single?'single-pane':''}" id="main" dir="ltr" data-skill="${s.skill}" style="--paper-width:${width}%;--exam-font:${ui.practiceFont||17}px"><header class="exam-toolbar"><div class="exam-identity"><img src="/assets/mark.svg" alt="maseera"><div><strong>${esc(state.profile.name)}</strong><small>${esc(session.title)} · ${esc(s.title)}</small></div></div><div class="exam-clock-wrap"><strong class="exam-timer ${ui.practiceClockHidden?'clock-hidden':''}" data-practice-clock>--:--</strong><button type="button" data-action="practice-clock">${ui.practiceClockHidden?'Show time':'Hide time'}</button></div><div class="exam-tools">${btn('Exit','practice-library','logout','ghost sm')}${session.mode!=='practice'?btn(session.paused?'Resume':'Pause',session.paused?'practice-resume':'practice-pause',session.paused?'play':'pause','ghost sm'):''}${btn('Full screen','practice-fullscreen','external','ghost sm exam-fullscreen')}${btn('Notes','practice-notes','doc','ghost sm',`aria-expanded="${!!ui.practiceNotesOpen}"`)}${btn('Options','practice-options','menu','ghost sm',`aria-expanded="${!!ui.practiceOptionsOpen}"`)}${s.skill==='reading'?btn('Review / submit','practice-review','check','exam-header-submit',ui.practiceBusy||session.paused?'disabled':''):''}</div></header>${account.demo?'<div class="exam-alert" dir="rtl">'+(ui.practiceSourcePreview?'پیش‌نمایش با فایل واقعی کمبریج؛ برای ذخیرهٔ پاسخ‌ها وارد حساب شو.':'پیش‌نمایش رابط؛ نتیجه یا نمره‌ای ثبت نمی‌شود.')+'</div>':''}${ui.practiceError?`<div class="exam-alert" role="alert">${esc(ui.practiceError)}</div>`:''}${s.sourceNotice?`<div class="exam-alert" dir="rtl">${esc(s.sourceNotice)}</div>`:''}<div class="exam-instructions"><strong>${esc(part.title)}</strong><span>${esc(part.instructions||s.instructions)}</span><span data-practice-sync role="status" aria-live="polite">${account.demo?'Preview':ui.practiceSaveBusy?'Saving…':ui.practiceError?'Not saved':'Saved'}</span></div>${audios.length?`<div class="exam-listening-strip">${audios.map(m=>{const p=draft.audioProgress?.[m.id],playing=ui.practiceAudioPlayers?.get(session.id+':'+s.id+':'+m.id)?.paused===false;return `<div class="exam-audio-item"><button type="button" data-audio-toggle="${m.id}" data-action="${playing&&session.mode==='practice'?'practice-audio-pause':'practice-play'}" data-audio="${m.id}" ${session.paused||p?.ended&&session.mode!=='practice'||playing&&session.mode!=='practice'?'disabled':''}>${playing?(session.mode==='practice'?'Pause audio':'Playing…'):p?.ended?'Replay audio':p?.played?'Resume audio':'▶ Start audio'}</button><span data-audio-position="${m.id}">${practiceAudioTime(p?.position||0)}</span><label>Volume <input type="range" data-practice-volume="${m.id}" min="0" max="1" step=".1" value="${ui.practiceVolume??1}" aria-label="Audio volume"></label>${session.mode==='practice'?`<input type="range" data-practice-seek="${m.id}" min="0" max="${ui.practiceAudioPlayers?.get(session.id+':'+s.id+':'+m.id)?.duration||0}" step=".25" value="${p?.position||0}" aria-label="Seek audio" ${Number.isFinite(ui.practiceAudioPlayers?.get(session.id+':'+s.id+':'+m.id)?.duration)?'':'disabled'}>`:''}</div>`;}).join('')}${session.mode==='practice'?`<label>Speed <select data-practice-speed aria-label="Playback speed">${[.4,.6,.8,1,1.2,1.4,1.6,1.8,2].map(rate=>`<option value="${rate}" ${Number(ui.practicePlaybackRate||1)===rate?'selected':''}>${rate}×</option>`).join('')}</select></label>`:''}<span>${session.mode==='practice'?'Practice · replay available':'Audio is played once.'}</span></div>`:''}<div class="exam-mobile-switch"><button type="button" data-action="practice-pane" data-pane="source" class="${ui.practiceMobilePane!=='answers'?'active':''}">Passage / Task</button><button type="button" data-action="practice-pane" data-pane="answers" class="${ui.practiceMobilePane==='answers'?'active':''}">Answers</button></div><form id="practice-form" class="exam-workspace" data-mobile-pane="${ui.practiceMobilePane||'source'}" ${ui.practiceBusy||session.paused?'inert':''}><article class="exam-source" aria-label="Passage or task"><div class="exam-source-tools">${btn('Highlight','practice-highlight','pen','ghost sm')}</div>${practiceMaterialList(part.materials,s,draft)}</article><div class="exam-splitter" role="separator" aria-label="Resize passage and answer panels" aria-orientation="vertical" aria-valuemin="32" aria-valuemax="68" aria-valuenow="${width}" tabindex="0" data-exam-splitter></div><section class="exam-answers" aria-label="Questions and answers">${single?part.materials.map(m=>m.builder?.standalone&&!speaking&&m.text?'':m.figure?renderNativeFigure(m.figure):speaking&&m.text?`<div class="exam-cue-card" data-highlight-material="${m.id}">${practiceHighlightedText(m,draft)}</div>`:'').join(''):''}${single&&!speaking?practiceMaterialList(part.materials.filter(m=>m.builder?.standalone&&m.text),s,draft):''}${practiceQuestions(shown,s,draft)}${speaking?practiceRecordingControls(currentQuestion):''}</section>${ui.practiceNotesOpen?`<aside class="exam-notes-panel"><div><strong>My Notes</strong><button type="button" data-action="practice-notes" aria-label="Close notes">×</button></div><textarea name="practiceNotes" aria-label="Private notes" maxlength="20000" rows="8">${esc(draft.notes||'')}</textarea>${(draft.highlights||[]).filter(h=>h.note).map(h=>`<button type="button" class="exam-note-item" data-action="practice-edit-note" data-material="${h.materialId}" data-start="${h.start}">${esc(h.note)}</button>`).join('')}<small>Saved with your answers.</small></aside>`:''}</form>${ui.practiceOptionsOpen?practiceOptions():''}<div class="exam-floating-arrows"><button type="button" class="exam-arrow" data-action="practice-previous" aria-label="Previous question">‹</button><button type="button" class="exam-arrow" data-action="practice-next" aria-label="Next question">›</button></div><footer class="exam-footer"><nav class="exam-part-bar" aria-label="Test parts">${parts.map(p=>`<div class="exam-part-group ${p.id===part.id?'selected':''}"><button type="button" class="exam-part-tab" data-action="practice-part" data-part="${p.id}" aria-selected="${p.id===part.id}"><strong>${esc(p.title)}</strong><small><span data-part-progress="${p.id}">${practiceProgress({questions:p.questions},draft).answered}/${p.questions.length}</span> answered</small></button>${p.id===part.id?`<div class="exam-question-nav" aria-label="Question navigation">${p.questions.map(q=>{const i=s.questions.indexOf(q);return `<button type="button" data-action="practice-jump" data-question="${q.id}" class="${draft.flags?.[q.id]?'flagged':''} ${hasPracticeAnswer(draft.answers?.[q.id])?'answered':''} ${currentQuestion===q.id?'current':''}" aria-label="Question ${i+1}${hasPracticeAnswer(draft.answers?.[q.id])?', answered':', unanswered'}${draft.flags?.[q.id]?', flagged for review':''}" ${currentQuestion===q.id?'aria-current="true"':''}>${i+1}</button>`;}).join('')}</div>`:''}</div>`).join('')}</nav><span class="exam-nav-progress" data-exam-progress>${progress.answered} of ${progress.total} answered</span><label class="exam-review-current"><input type="checkbox" data-practice-review-current="${currentQuestion}" ${draft.flags?.[currentQuestion]?'checked':''}>Review</label>${btn('Review & finish','practice-review','check','exam-submit',ui.practiceBusy||session.paused?'disabled':'')}</footer>${session.paused?`<div class="exam-pause-overlay"><div><h2>Test paused</h2><p>Your answers have been stored. The time has been paused.</p>${btn('Resume test','practice-resume','play','primary')}${btn('Save and quit','practice-library','logout','')}</div></div>`:''}</main>`;
}
function practiceAudioTime(seconds){return Math.floor(seconds/60).toString().padStart(2,'0')+':'+Math.floor(seconds%60).toString().padStart(2,'0');}
function renderPracticeKeepingPosition(){
 document.querySelector('.exam-selection-menu')?.remove();
 const session=ui.practiceSession,scope=[session?.id,session?.section?.id,ui.practicePart||sectionParts(session?.section||{} )[0]?.id].join(':'),position=ui.practiceScroll?.scope===scope?ui.practiceScroll:{scope,left:0,right:0};
 // A hidden mobile pane has no layout box. Keep its previous position until it is visible again.
 for(const [selector,key] of [['.exam-source','left'],['.exam-answers','right']]){const pane=document.querySelector(selector);if(pane&&(!pane.getClientRects||pane.getClientRects().length))position[key]=pane.scrollTop||0;}
 ui.practiceScroll=position;render();
 const source=document.querySelector('.exam-source'),answers=document.querySelector('.exam-answers');if(source)source.scrollTop=position.left;if(answers)answers.scrollTop=position.right;
}
async function loadPractice(){
 ui.practiceLoaded=true;if(account.demo&&!ui.practiceSourcePreview)return;
 const user=account.user?.userId,scope=ui.practiceCatalogScope,cambridge=practiceRoute()==='cambridge',query='?exam='+encodeURIComponent(cambridgeExam()),url=cambridge?(ui.practiceSourcePreview?'/preview-catalog'+query:'/api/practice'+query+'&catalog=cambridge'):'/api/practice';
 ui.practiceLoading=true;
 try{let data;if(ui.practiceSourcePreview&&cambridge){const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw new Error('فهرست پیش‌نمایش کمبریج در دسترس نیست.');data=await response.json();}else data=await api(url);if(account.user?.userId!==user||ui.practiceCatalogScope!==scope)return;ui.practiceCatalog=data;ui.practiceError='';}
 catch(error){if(account.user?.userId===user&&ui.practiceCatalogScope===scope)ui.practiceError=error.message;}
 finally{if(ui.practiceCatalogScope===scope){ui.practiceLoading=false;if(isPracticeRoute())render();}}
}

function applyPractice(session){
 const newAttempt=ui.practiceSession?.id!==session.id;
 if(newAttempt){ui.practiceAudio={};ui.practiceResultSection='';ui.practiceResultFilter='all';ui.practiceAllKeys=false;ui.practiceVisibleKeys={};cleanupLanguageAudio();}
 const changed=newAttempt||ui.practiceSession?.section?.id!==session.section?.id;
 if(changed){ui.practiceChecks={};ui.practiceEvidenceId="";stopPracticeAudio();clearPracticeVoiceClips();ui.practicePart='';ui.practiceQuestion='';ui.practiceMobilePane='source';ui.practiceNotesOpen=false;ui.practiceOptionsOpen=false;}
 if(session.complete){const id=session.examId||ui.practiceCatalog?.attempts.find(a=>a.id===session.id)?.examId||ui.practiceCatalog?.exams.find(p=>p.title===session.title)?.id;if(id){ui.practiceSelectedExam=id;ui.practiceDetailTab='result';history.replaceState(null,'','#'+practiceRoute()+'?exam='+encodeURIComponent(id)+'&tab=result');}}
 ui.practiceSession=session;ui.practiceDraft=session.draft;
 if(changed&&session.section?.skill==='speaking'){ui.practiceRecordingErrors={};for(const r of session.recordings||[])if(r.sectionId===session.section.id)ui.practiceVoiceUrls[r.questionId]=r.url;}
 ui.practiceClockOffset=Date.now()-session.serverNow;ui.practiceDraftVersion=0;ui.practiceSavedVersion=0;ui.practiceExpiryAttempted='';
}
async function openPractice(id){await flushPracticeDraft();const r=await api('/api/practice?id='+encodeURIComponent(id));ui.practiceSessionOrigin=practiceRoute();applyPractice(r);ui.practiceError='';render();}
async function loadPracticePreview(examId,skill=''){
 const query=new URLSearchParams({exam:examId,skill});
 const response=await fetch('/preview-session?'+query,{cache:'no-store'});
 if(!response.ok)throw new Error('بخش آزمون بارگیری نشد. دوباره تلاش کن.');
 return response.json();
}
function startPreviewSection(session,mode,adjustment=0){
 const [section]=selectedExamSections({exam:session.exam,sections:[session.section]},'',adjustment);
 const now=Date.now(),remainingMs=mode==='practice'?0:section.seconds*1000;
 applyPractice({...session,section,mode,previewAdjustment:adjustment,deadline:remainingMs?now+remainingMs:0,remainingMs,serverNow:now,paused:false});
}
async function createPractice(id,skill,mode='exam',adjustment=0){
 if(ui.practiceBusy||account.demo)return;ui.practiceBusy=true;ui.practiceError='';render();
 try{const r=await api('/api/practice',{method:'POST',body:JSON.stringify({action:'create',examId:id,skill,mode,adjustment,...(practiceRoute()==='cambridge'?{catalog:'cambridge',exam:cambridgeExam()}:{})})});ui.practiceSessionOrigin=practiceRoute();applyPractice(r);ui.practiceLoaded=false;}catch(error){ui.practiceError=error.message;}finally{ui.practiceBusy=false;render();}
}
function capturePractice(form){
 const s=ui.practiceSession?.section;if(!form||!s||ui.practiceBusy||ui.practiceSession?.paused)return;
 const data=new FormData(form),visible=s.questions.filter(q=>form.querySelector('#practice-q-'+q.id)).map(q=>q.id),flags=Object.fromEntries(visible.map(id=>[id,form.querySelector(`[data-practice-flag="${id}"]`)?.checked===true]));
 ui.practiceDraft=mergePracticeForm(s,ui.practiceDraft||ui.practiceSession.draft,data,visible,flags);queuePracticeSave();updatePracticeProgress();
 for(const q of s.questions){const count=form.querySelector(`[data-practice-words="${q.id}"]`);if(count)count.textContent=String(ui.practiceDraft.answers[q.id]||'').trim().split(/\s+/).filter(Boolean).length+' words'+(q.minimumWords?' · Recommended minimum '+q.minimumWords:'');}
}
function queuePracticeSave(){ui.practiceDraftVersion=(ui.practiceDraftVersion||0)+1;clearTimeout(ui.practiceSaveTimer);ui.practiceSaveTimer=setTimeout(()=>flushPracticeDraft().catch(()=>{}),900);}
function updatePracticeProgress(){const s=ui.practiceSession?.section;if(!s)return;const draft=ui.practiceDraft,progress=practiceProgress(s,draft),status=document.querySelector('[data-exam-progress]');if(status)status.textContent=progress.answered+' of '+progress.total+' answered';for(const q of s.questions){const nav=document.querySelector(`[data-question="${q.id}"]`);nav?.classList.toggle('flagged',!!draft.flags?.[q.id]);nav?.classList.toggle('answered',hasPracticeAnswer(draft.answers?.[q.id]));}for(const part of sectionParts(s)){const el=document.querySelector(`[data-part-progress="${part.id}"]`);if(el)el.textContent=practiceProgress({questions:part.questions},draft).answered+'/'+part.questions.length;}}
async function flushPracticeDraft(){
 clearTimeout(ui.practiceSaveTimer);if(!ui.practiceSession?.section||ui.practiceSession.paused||account.demo)return;
 if(ui.practiceSavePromise){await ui.practiceSavePromise;if(ui.practiceDraftVersion>ui.practiceSavedVersion)return flushPracticeDraft();return;}
 if(!(ui.practiceDraftVersion>ui.practiceSavedVersion))return;
 const id=ui.practiceSession.id,user=account.user?.userId,version=ui.practiceDraftVersion,snapshot=JSON.parse(JSON.stringify(ui.practiceDraft));ui.practiceSaveBusy=true;
 ui.practiceSavePromise=(async()=>{try{const result=await api('/api/practice',{method:'POST',body:JSON.stringify({action:'save',id,revision:ui.practiceSession.revision,draft:snapshot})});if(account.user?.userId===user&&ui.practiceSession?.id===id){ui.practiceSession.revision=result.revision;ui.practiceSavedVersion=version;ui.practiceError='';}}catch(error){ui.practiceError=error.message;throw error;}finally{ui.practiceSaveBusy=false;ui.practiceSavePromise=null;const el=document.querySelector('[data-practice-sync]');if(el)el.textContent=ui.practiceError?'Not saved — retry before leaving':'Saved';}})();
 await ui.practiceSavePromise;if(ui.practiceDraftVersion>ui.practiceSavedVersion)return flushPracticeDraft();
}
async function finishPractice(expired=false){
 const session=ui.practiceSession;if(ui.practiceBusy||!session?.section)return;
 closeDialog();
 const nextIndex=session.current+1,next=session.sections[nextIndex];
 if(account.demo&&!next){stopPracticeAudio();cleanupLanguageAudio();clearPracticeVoiceClips();ui.practiceSession=null;ui.practicePreflight=null;selectPracticeDetail('');toast('نمایش محیط آزمون پایان یافت.');return;}
 capturePractice(document.querySelector('#practice-form'));const old=session.section,sessionId=session.id,userId=account.user?.userId;ui.practiceBusy=true;ui.practiceError='';
 try{
  if(account.demo){
   const preview=await loadPracticePreview(session.examId,next.skill);
   if(ui.practiceSession!==session)return;
   if(preview.section?.id!==next.id)throw new Error('مهارت بعدی آزمون بارگیری نشد. دوباره تلاش کن.');
   startPreviewSection({...session,current:nextIndex,section:preview.section,draft:preview.draft,speakingClock:preview.speakingClock},session.mode,session.previewAdjustment);
   return;
  }
  if(old.skill==='speaking'){const audio=await stopLanguageRecording()||ui.languageAudio;if(audio||Object.keys(ui.practiceVoiceClips||{}).length){ui.practiceAudio??={};ui.practiceAudio[old.id]=old.questions.length>1?{clips:{...ui.practiceVoiceClips}}:audio;}}
  if(account.user?.userId!==userId||ui.practiceSession?.id!==sessionId)return;
  await flushPracticeRecordings();
  try{await flushPracticeDraft();}catch(error){if(error.code!=='practice_expired')throw error;}
  stopPracticeAudio();const result=await api('/api/practice',{method:'POST',body:JSON.stringify({action:'finish',id:ui.practiceSession.id,revision:ui.practiceSession.revision,draft:ui.practiceDraft})});if(account.user?.userId!==userId||ui.practiceSession?.id!==sessionId)return;applyPractice(result);cleanupLanguageAudio();ui.practiceLoaded=false;render();
  if(result.complete&&assessmentReady()){for(const section of result.sections.filter(s=>['writing','speaking'].includes(s.skill)&&!result.reports[s.id]&&(s.skill==='speaking'?!!ui.practiceAudio?.[s.id]:!result.review||Object.values(result.review.find(v=>v.section.id===s.id)?.draft.answers||{}).some(v=>String(v).trim()))))await gradePracticeAttempt(section.id,ui.practiceAudio?.[section.id]);}
 }catch(error){ui.practiceError=error.message;}finally{ui.practiceBusy=false;render();}
}
async function gradePracticeAttempt(sectionId,audio=null){
 const session=ui.practiceSession;if(!session)return;const userId=account.user?.userId;
 const review=session.review?.find(v=>v.section.id===sectionId);if(review?.section.skill==='writing'&&!Object.values(review.draft.answers||{}).some(v=>String(v).trim())){ui.practiceError='برای تصحیح، پاسخ نوشتاری خودت را بنویس.';render();return;}
 if(session.sections.find(s=>s.id===sectionId)?.skill==='speaking'&&!audio&&!session.recordings?.some(r=>r.sectionId===sectionId)){ui.practiceError='برای ارزیابی گفتار، فایل صدای همین بخش را انتخاب کن.';render();return;}
 try{let body=JSON.stringify({action:'grade',id:session.id,sectionId});if(audio){body=new FormData();body.set('data',JSON.stringify({action:'grade',id:session.id,sectionId}));if(audio.clips){for(const [id,file] of Object.entries(audio.clips))body.set('audio:'+id,file);}else body.set('audio',audio);}const result=await api('/api/practice',{method:'POST',body});if(account.user?.userId===userId&&ui.practiceSession?.id===session.id){ui.practiceSession.reports[sectionId]=result.report;if(result.revision)ui.practiceSession.revision=result.revision;}}catch(error){ui.practiceError=error.message;}finally{render();}
}
function updatePracticeClock(){updateSpeakingPartClock();const recordingClock=document.querySelector('[data-recording-clock]');if(ui.recording&&recordingClock)recordingClock.textContent=practiceAudioTime(Math.max(0,Math.ceil((ui.recordingDeadline-Date.now())/1000)));const session=ui.practiceSession;if(!session?.section||!isPracticeRoute())return;const seconds=session.paused?Math.ceil(session.remainingMs/1000):Math.max(0,Math.ceil((session.deadline-Date.now()+(ui.practiceClockOffset||0))/1000));const clock=document.querySelector('[data-practice-clock]');if(clock){clock.textContent=session.mode==='practice'?'Practice':ui.practiceClockHidden&&seconds>=300?'Time hidden':practiceAudioTime(seconds);clock.classList.toggle('urgent',session.mode!=='practice'&&seconds<300);}const expiredKey=session.id+session.section.id;if(session.mode!=='practice'&&!session.paused&&!seconds&&!ui.practiceBusy&&ui.practiceExpiryAttempted!==expiredKey){ui.practiceExpiryAttempted=expiredKey;finishPractice(true);}}
async function practiceAction(el){
 const action=el.dataset.action;if(ui.practiceBusy)return;
 if(action==='practice-reload'){ui.practiceError='';ui.practiceLoaded=false;render();return;}
 if(action==='practice-cambridge-exam'){const exam=el.dataset.exam;if(!CAMBRIDGE_EXAMS.includes(exam)||cambridgeExam()===exam)return;await flushPracticeDraft();ui.cambridgeExam=exam;ui.practiceSession=null;ui.practiceQuery='';ui.practiceSkillFilter='all';ui.practiceStatusFilter='all';history.replaceState(null,'','#cambridge');render();return;}
 if(action==='practice-cambridge-book'){ui.practiceCollectionFilter=el.dataset.collection||'all';render();document.querySelector('#practice-catalog-cards')?.scrollIntoView({behavior:'smooth',block:'start'});return;}
 if(action==='practice-show-clue'||action==='practice-hide-clue'){
  if(!activePracticeEvidence())return;
  capturePractice(document.querySelector('#practice-form'));
  if(action==='practice-hide-clue'){delete ui.practiceChecks[ui.practiceEvidenceId];ui.practiceEvidenceId='';}
  else ui.practiceMobilePane='source';
  renderPracticeKeepingPosition();focusPracticeClue();return;
 }
 if(action==='practice-check-answer'||action==='practice-check-analysis'){await checkPracticeQuestion(el.dataset.question,action==='practice-check-analysis');return;}
 if(ui.practiceSession?.paused&&!['practice-resume','practice-library','practice-options'].includes(action))return;
 if(action==='practice-preview'&&account.demo){ui.practiceSessionOrigin=practiceRoute();applyPractice(demoPracticeSession(practiceRoute()==='cambridge'?cambridgeExam():state.profile.exam));ui.practiceError='';render();return;}
 if(action==='practice-detail'){selectPracticeDetail(el.dataset.id,'test',el.dataset.skill??(practiceRoute()==='cambridge'?MASIRA_FOR_NIMA.defaultSkill:''));return;}
 if(action==='practice-detail-tab'){selectPracticeDetail(new URLSearchParams(location.hash.split('?')[1]||'').get('exam')||ui.practiceSelectedExam,el.dataset.tab);return;}
 if(action==='practice-center-home'){if(ui.practiceSession?.complete)ui.practiceSession=null;selectPracticeDetail('');return;}
 if(action==='practice-preview-setup'&&account.demo){const session=demoPracticeSession(state.profile.exam),section=session.section;ui.practiceCatalog={exams:[{id:session.id,title:session.title,exam:session.exam,collection:'محتوای تألیفی برای پیش‌نمایش',sections:[{id:section.id,skill:section.skill,title:section.title,seconds:section.seconds,count:section.questions.length}]}],attempts:[]};selectPracticeDetail(session.id);return;}
 if(action==='practice-prepare'){preparePractice(el.dataset.id,el.dataset.mode);return;}
 if(action==='practice-preflight-cancel'){ui.practicePreflight=null;render();return;}
 if(action==='practice-preflight-next'||action==='practice-preflight-back'){const setup=ui.practicePreflight,paper=ui.practiceCatalog?.exams.find(p=>p.id===setup?.id);if(!paper)return;const steps=preflightSteps(paper,setup.skill),index=steps.indexOf(setup.step);setup.step=steps[Math.max(0,Math.min(steps.length-1,index+(action==='practice-preflight-next'?1:-1)))];render();return;}
 if(action==='practice-launch'){
  const setup=ui.practicePreflight;if(!setup||setup.step!=='instructions')return;
  if(account.demo){
   ui.practiceBusy=true;
   try{
    const session=ui.practiceSourcePreview?await loadPracticePreview(setup.id,setup.skill):demoPracticeSession(state.profile.exam);
    if(!account.demo||ui.practicePreflight!==setup)return;
    ui.practiceSessionOrigin=practiceRoute();ui.practicePreflight=null;ui.practiceError='';
    startPreviewSection({...session,examId:session.examId||session.id},setup.mode,setup.adjustment);
   }finally{ui.practiceBusy=false;render();}
   return;
  }
  ui.practicePreflight=null;await createPractice(setup.id,setup.skill||undefined,setup.mode,setup.adjustment);return;
 }
 if(action==='practice-create'){practiceStartDialog(el.dataset.id,el.dataset.skill);return;}
 if(action==='practice-confirm-start'){preparePractice(el.dataset.id,el.dataset.mode);return;}
 if(action==='practice-open'){await openPractice(el.dataset.id);return;}
 if(action==='practice-result-skill'){ui.practiceResultSection=el.dataset.section;ui.practiceResultFilter='all';render();return;}
 if(action==='practice-result-filter'){ui.practiceResultFilter=['all','wrong','unanswered'].includes(el.dataset.filter)?el.dataset.filter:'all';render();return;}
 if(action==='practice-result-key'){ui.practiceVisibleKeys??={};ui.practiceVisibleKeys[el.dataset.section+':'+el.dataset.question]=!ui.practiceVisibleKeys[el.dataset.section+':'+el.dataset.question];render();return;}
 if(action==='practice-result-all-keys'){ui.practiceAllKeys=!ui.practiceAllKeys;render();return;}
 if(action==='practice-result-question'){practiceResultQuestion(el.dataset.section,el.dataset.question);return;}
 if(action==='practice-review'){practiceReviewDialog();return;}
 if(action==='practice-finish'){await finishPractice();return;}
 if(action==='practice-recording-retry'){const file=ui.practiceVoiceClips?.[el.dataset.question];if(file)queuePracticeRecording(file,el.dataset.question);return;}
 if(action==='practice-grade'){await gradePracticeAttempt(el.dataset.section,ui.practiceAudio?.[el.dataset.section]||ui.languageAudio);return;}
 if(action==='practice-speaking-prepare'){await beginPracticeSpeaking('prepare',el.dataset.question);return;}
 if(action==='practice-speak-question'){readPracticeSpeaking();return;}
 if(action==='practice-library'){await stopLanguageRecording();await flushPracticeRecordings();capturePractice(document.querySelector('#practice-form'));stopPracticeAudio();try{await flushPracticeDraft();}catch(error){render();throw error;}cleanupLanguageAudio();ui.practiceSession=null;clearPracticeVoiceClips();ui.practiceLoaded=false;render();return;}
 if(action==='practice-jump'){await stopLanguageRecording();closeDialog();goPracticeQuestion(el.dataset.question);return;}
 if(action==='practice-part'){await stopLanguageRecording();capturePractice(document.querySelector('#practice-form'));const part=sectionParts(ui.practiceSession.section).find(p=>p.id===el.dataset.part);if(part){ui.practiceSelection=null;document.querySelector('.exam-selection-menu')?.remove();ui.practicePart=part.id;ui.practiceQuestion=part.questions[0]?.id;ui.practiceMobilePane='source';render();}return;}
 if(action==='practice-previous'||action==='practice-next'){await stopLanguageRecording();const questions=ui.practiceSession.section.questions,parts=sectionParts(ui.practiceSession.section),part=parts.find(p=>p.id===ui.practicePart)||parts[0],index=questions.findIndex(q=>q.id===(ui.practiceQuestion||part.questions[0]?.id));goPracticeQuestion(questions[Math.max(0,Math.min(questions.length-1,index+(action==='practice-next'?1:-1)))].id);return;}
 if(action==='practice-font'){capturePractice(document.querySelector('#practice-form'));ui.practiceFont=Math.max(14,Math.min(24,(ui.practiceFont||17)+Number(el.dataset.delta)));renderPracticeKeepingPosition();return;}
 if(action==='practice-clock'){ui.practiceClockHidden=!ui.practiceClockHidden;el.textContent=ui.practiceClockHidden?'Show time':'Hide time';el.setAttribute('aria-label',ui.practiceClockHidden?'Show remaining time':'Hide remaining time');document.querySelector('[data-practice-clock]')?.classList.toggle('clock-hidden',ui.practiceClockHidden);updatePracticeClock();return;}
 if(action==='practice-pane'){capturePractice(document.querySelector('#practice-form'));ui.practiceMobilePane=el.dataset.pane;renderPracticeKeepingPosition();document.querySelector('.exam-mobile-switch [data-pane="'+ui.practiceMobilePane+'"]')?.focus({preventScroll:true});return;}
 if(action==='practice-contrast'){capturePractice(document.querySelector('#practice-form'));ui.practiceContrast=!ui.practiceContrast;renderPracticeKeepingPosition();return;}
 if(action==='practice-notes'){capturePractice(document.querySelector('#practice-form'));ui.practiceNotesOpen=!ui.practiceNotesOpen;renderPracticeKeepingPosition();if(ui.practiceNotesOpen)document.querySelector('[name=practiceNotes]')?.focus();return;}
 if(action==='practice-fullscreen'){if(document.fullscreenElement)await document.exitFullscreen?.();else await document.documentElement.requestFullscreen?.();return;}
 if(action==='practice-highlight'){addPracticeHighlight();return;}
 if(action==='practice-clear-highlights'){capturePractice(document.querySelector('#practice-form'));const parts=sectionParts(ui.practiceSession.section),part=parts.find(p=>p.id===ui.practicePart)||parts[0];ui.practiceDraft.highlights=[];queuePracticeSave();renderPracticeKeepingPosition();return;}
 if(action==='practice-audio-pause'){const session=ui.practiceSession;if(session?.mode!=='practice')return;const id=el.dataset.audio,audio=ui.practiceAudioPlayers?.get(session.id+':'+session.section.id+':'+id);if(audio){audio.pause();ui.practiceDraft.audioProgress??={};ui.practiceDraft.audioProgress[id]={position:audio.currentTime||0,played:true,ended:audio.ended};queuePracticeSave();renderPracticeKeepingPosition();}return;}
 if(action==='practice-play'){await playPracticeAudio(el.dataset.audio);return;}
 if(action==='practice-options'){capturePractice(document.querySelector('#practice-form'));ui.practiceOptionsOpen=!ui.practiceOptionsOpen;renderPracticeKeepingPosition();document.querySelector(ui.practiceOptionsOpen?'.exam-options button':'.exam-tools [data-action="practice-options"]')?.focus({preventScroll:true});return;}
 if(action==='practice-note'){practiceNoteDialog(ui.practiceSelection||practiceSelection());return;}
 if(action==='practice-edit-note'){practiceNoteDialog(ui.practiceDraft.highlights.find(h=>h.materialId===el.dataset.material&&h.start===Number(el.dataset.start)));return;}
 if(action==='practice-delete-note'){const target=ui.practiceNoteTarget;if(target&&ui.practiceSession?.id===target.id&&ui.practiceSession?.section?.id===target.sectionId){const h=ui.practiceDraft.highlights.find(h=>h.materialId===target.selection.materialId&&h.start===target.selection.start);if(h)delete h.note;queuePracticeSave();closeDialog();renderPracticeKeepingPosition();}return;}
 if(action==='practice-dictionary'){practiceDictionary();return;}
 if(action==='practice-vocabulary'){practiceVocabulary();return;}
 if(action==='practice-card'){state.vocabulary=normalizeVocabulary(state.vocabulary).map(c=>c.id===el.dataset.id?reviewVocabulary(c,el.dataset.remembered==='1'):c);saveAccount();practiceVocabulary();return;}
 if(action==='practice-pick-option'){pickPracticeOption(el.dataset.source,el.dataset.value);return;}
 if(action==='practice-pause'||action==='practice-resume'){await pausePractice(action==='practice-pause');return;}
 if(action==='practice-sound-check'){const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return toast('پخش نمونه صدا در این مرورگر فعال نیست.',true);const context=new AudioContext(),osc=context.createOscillator(),gain=context.createGain();osc.frequency.value=660;gain.gain.value=.12;osc.connect(gain);gain.connect(context.destination);osc.start();osc.stop(context.currentTime+.6);osc.onended=()=>context.close();return;}
 if(action==='practice-print'&&ui.practiceSession)printDocument('گزارش آزمون '+ui.practiceSession.title,practiceResults(ui.practiceSession,true));
}
function practiceStartDialog(id,skill){selectPracticeDetail(id,'test',skill||'');}

function practiceReviewDialog(){
 capturePractice(document.querySelector('#practice-form'));const session=ui.practiceSession,s=session.section,draft=ui.practiceDraft,p=practiceProgress(s,draft);
 const next=session.sections[session.current+1],confirm=next?'ثبت و ادامه به '+next.title:account.demo?'پایان پیش‌نمایش':'ثبت نهایی این بخش';
 openDialog('مرور پیش از پایان بخش',`<p class="small">${session.mode==='practice'?'':'زمان آزمون هنگام مرور ادامه دارد. '}پس از ثبت نهایی، پاسخ‌های این بخش قفل می‌شوند.</p><div class="exam-review-stats"><span>${num(p.answered)} پاسخ داده‌شده</span><span>${num(p.total-p.answered)} بدون پاسخ</span><span>${num(p.flagged)} علامت‌خورده</span></div><div class="exam-review-grid">${s.questions.map((q,i)=>`<button type="button" data-action="practice-jump" data-question="${q.id}" class="${hasPracticeAnswer(draft.answers[q.id])?'answered':''} ${draft.flags[q.id]?'flagged':''}" aria-label="رفتن به سؤال ${i+1}">${i+1}</button>`).join('')}</div><div class="row wrap mt">${btn('بازگشت به سؤال‌ها','close-dialog','arrow','')}${btn(confirm,'practice-finish','check','primary')}</div>`);
}
function goPracticeQuestion(id){
 const section=ui.practiceSession?.section;if(!section)return;const part=sectionParts(section).find(p=>p.questionIds.includes(id));if(!part)return;
 const samePart=(ui.practicePart||sectionParts(section)[0]?.id)===part.id;
 capturePractice(document.querySelector('#practice-form'));ui.practiceSelection=null;document.querySelector('.exam-selection-menu')?.remove();ui.practicePart=part.id;ui.practiceQuestion=id;ui.practiceMobilePane='answers';if(samePart)renderPracticeKeepingPosition();else render();
 const target=document.querySelector('#practice-q-'+id);target?.scrollIntoView({behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});
 const field=target?.querySelector('input:not([type=hidden]):not([data-practice-flag]),textarea,select')||target?.closest('[data-practice-pair]')?.querySelector('[data-paired-option]');field?.focus({preventScroll:true});
}
function addPracticeHighlight(note){
 const selected=ui.practiceSelection||practiceSelection();if(!selected)return toast('بخشی از متن را انتخاب کن.');capturePractice(document.querySelector('#practice-form'));ui.practiceDraft.highlights=cleanHighlights(ui.practiceSession.section,[...(ui.practiceDraft.highlights||[]),{...selected,...(typeof note==='string'&&note.trim()?{note:note.trim()}: {})}]);ui.practiceSelection=null;window.getSelection?.()?.removeAllRanges();document.querySelector('.exam-selection-menu')?.remove();queuePracticeSave();renderPracticeKeepingPosition();
}
function stopPracticeAudio(){
 for(const [key,player] of ui.practiceAudioPlayers||[]){player.pause();const id=key.split(':').at(-1);if(ui.practiceDraft?.audioProgress&&ui.practiceSession?.section?.materials.some(m=>m.id===id)){ui.practiceDraft.audioProgress[id]={position:player.currentTime||0,played:true,ended:player.ended};}}ui.practiceAudioPlayers=new Map();
}
function syncPracticeAudioControl(id,audio,session){
 if(ui.practiceSession?.id!==session.id||ui.practiceSession?.section?.id!==session.section.id)return;
 const button=document.querySelector(`[data-audio-toggle="${id}"]`),playing=!audio.paused&&!audio.ended;
 if(button){button.dataset.action=playing&&session.mode==='practice'?'practice-audio-pause':'practice-play';button.disabled=session.paused||session.mode!=='practice'&&(playing||audio.ended);button.textContent=playing?(session.mode==='practice'?'Pause audio':'Playing…'):audio.ended?(session.mode==='practice'?'Replay audio':'Audio completed'):'Resume audio';}
 const seek=document.querySelector(`[data-practice-seek="${id}"]`);if(seek&&Number.isFinite(audio.duration)){seek.disabled=false;seek.max=String(audio.duration);if(document.activeElement!==seek)seek.value=String(audio.currentTime||0);}
}
async function playPracticeAudio(id){
 const session=ui.practiceSession,material=session?.section?.materials.find(m=>m.id===id&&m.audio);if(!material||session.paused||ui.practiceDraft.audioProgress?.[id]?.ended&&session.mode!=='practice')return;
 if(ui.practiceDraft.audioProgress?.[id]?.ended&&session.mode==='practice')ui.practiceDraft.audioProgress[id]={position:0,played:false,ended:false};
 ui.practiceAudioPlayers??=new Map();const key=session.id+':'+session.section.id+':'+id;let audio=ui.practiceAudioPlayers.get(key);
 const current=()=>ui.practiceSession?.id===session.id&&ui.practiceSession?.section?.id===session.section.id;
 if(!audio){
  audio=new Audio(material.audio);audio.volume=ui.practiceVolume??1;audio.playbackRate=session.mode==='practice'?ui.practicePlaybackRate||1:1;
  const saved=ui.practiceDraft.audioProgress?.[id]?.position||0;
  audio.addEventListener('loadedmetadata',()=>{if(!current())return;if(saved>0&&Number.isFinite(audio.duration))audio.currentTime=Math.min(saved,audio.duration);syncPracticeAudioControl(id,audio,session);},{once:true});
  audio.addEventListener('timeupdate',()=>{if(!current())return;const position=audio.currentTime||0,display=document.querySelector(`[data-audio-position="${id}"]`);if(display)display.textContent=practiceAudioTime(position);syncPracticeAudioControl(id,audio,session);if(Math.abs(position-(ui.practiceDraft.audioProgress?.[id]?.position||0))>=5){ui.practiceDraft.audioProgress??={};ui.practiceDraft.audioProgress[id]={position,played:true,ended:false};queuePracticeSave();}});
  audio.addEventListener('ended',()=>{if(!current())return;ui.practiceDraft.audioProgress??={};ui.practiceDraft.audioProgress[id]={position:audio.currentTime,played:true,ended:true};queuePracticeSave();syncPracticeAudioControl(id,audio,session);});
  ui.practiceAudioPlayers.set(key,audio);
 }
 try{if(audio.ended&&session.mode==='practice')audio.currentTime=0;await audio.play();if(!current()){audio.pause();return;}ui.practiceDraft.audioProgress??={};ui.practiceDraft.audioProgress[id]={position:audio.currentTime||0,played:true,ended:false};queuePracticeSave();syncPracticeAudioControl(id,audio,session);}
 catch{if(!current())return;ui.practiceError='صوت پخش نشد. اتصال یا دسترسی فایل را بررسی کن و دوباره پخش را بزن.';render();}
}

document.addEventListener('input',event=>{if(event.target.id==='practice-query'){ui.practiceQuery=event.target.value;document.querySelector('#practice-catalog-cards').innerHTML=practiceCatalogCards(ui.practiceCatalog?.exams||[]);}if(event.target.form?.id==='practice-form')capturePractice(event.target.form);if(event.target.dataset.practiceSeek&&ui.practiceSession?.mode==='practice'){const id=event.target.dataset.practiceSeek,session=ui.practiceSession,audio=ui.practiceAudioPlayers?.get(session.id+':'+session.section.id+':'+id);if(audio&&Number.isFinite(audio.duration)){audio.currentTime=Math.max(0,Math.min(audio.duration,Number(event.target.value)||0));ui.practiceDraft.audioProgress??={};ui.practiceDraft.audioProgress[id]={position:audio.currentTime,played:true,ended:false};queuePracticeSave();}}if(event.target.dataset.practiceVolume){ui.practiceVolume=Number(event.target.value);for(const audio of (ui.practiceAudioPlayers||new Map()).values())audio.volume=ui.practiceVolume;}});
document.addEventListener('change',event=>{if(['practice-skill-filter','practice-collection-filter','practice-status-filter'].includes(event.target.id)){ui[{'practice-skill-filter':'practiceSkillFilter','practice-collection-filter':'practiceCollectionFilter','practice-status-filter':'practiceStatusFilter'}[event.target.id]]=event.target.value;document.querySelector('#practice-catalog-cards').innerHTML=practiceCatalogCards(ui.practiceCatalog?.exams||[]);}if(event.target.form?.id==='practice-start-form'){if(event.target.name==='skill')ui.practiceSkill=event.target.value;if(event.target.name==='adjustment')ui.practiceAdjustment=Number(event.target.value);}if(event.target.form?.id==='practice-form')capturePractice(event.target.form);if(event.target.hasAttribute?.('data-practice-speed')&&ui.practiceSession?.mode==='practice'){const rate=Number(event.target.value);if([.4,.6,.8,1,1.2,1.4,1.6,1.8,2].includes(rate)){ui.practicePlaybackRate=rate;for(const audio of (ui.practiceAudioPlayers||new Map()).values())audio.playbackRate=rate;}}if(event.target.dataset.practiceResultAudio&&event.target.files?.[0]){const file=event.target.files[0];if(file.size>8*1024*1024)return toast('حجم فایل صوتی باید حداکثر ۸ مگابایت باشد.',true);ui.practiceAudio??={};ui.practiceAudio[event.target.dataset.practiceResultAudio]=file;render();}});
document.addEventListener('submit',event=>{if(event.target.id==='practice-start-form')event.preventDefault();if(event.target.id==='practice-form'){event.preventDefault();capturePractice(event.target);}});
setInterval(updatePracticeClock,1000);
document.addEventListener('pointerdown',event=>{
 if(event.target.closest?.('.exam-selection-menu,[data-action="practice-highlight"]')){event.preventDefault();return;}
 const splitter=event.target.closest?.('[data-exam-splitter]');if(!splitter)return;event.preventDefault();const workspace=splitter.closest('.exam-workspace'),bounds=workspace.getBoundingClientRect();
 const move=e=>{const width=Math.max(32,Math.min(68,Math.round((e.clientX-bounds.left)/bounds.width*100)));ui.practiceSplit=width;document.querySelector('.exam-player')?.style.setProperty('--paper-width',width+'%');splitter.setAttribute('aria-valuenow',String(width));};
 const end=()=>{document.removeEventListener('pointermove',move);document.removeEventListener('pointerup',end);document.removeEventListener('pointercancel',end);};document.addEventListener('pointermove',move);document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
});
document.addEventListener('keydown',event=>{const splitter=event.target.closest?.('[data-exam-splitter]');if(!splitter||!['ArrowLeft','ArrowRight','Home'].includes(event.key))return;event.preventDefault();ui.practiceSplit=event.key==='Home'?50:Math.min(68,Math.max(32,(ui.practiceSplit||50)+(event.key==='ArrowLeft'?-2:2)));document.querySelector('.exam-player')?.style.setProperty('--paper-width',ui.practiceSplit+'%');splitter.setAttribute('aria-valuenow',String(ui.practiceSplit));});
document.addEventListener('click',event=>{const mark=event.target.closest?.('[data-practice-mark]');if(!mark||!ui.practiceDraft)return;const h=ui.practiceDraft.highlights?.find(h=>h.materialId===mark.dataset.practiceMark&&h.start===Number(mark.dataset.start));if(h?.note)return practiceNoteDialog(h);capturePractice(document.querySelector('#practice-form'));ui.practiceDraft.highlights=(ui.practiceDraft.highlights||[]).filter(h=>h.materialId!==mark.dataset.practiceMark||h.start!==Number(mark.dataset.start));queuePracticeSave();renderPracticeKeepingPosition();});

async function loadStudyResources(){
 if(account.demo||ui.resourceLoading)return;
 const exam=state.profile.exam;ui.resourceLoading=true;ui.resourceError='';if(routeName()==='resources'&&!currentBook())render();
 try{const result=await api('/api/resources');if(state.profile.exam===exam){ui.resourceEntries=result.entries;ui.resourceProfileExam=exam;}}
 catch(error){ui.resourceError=error.message;ui.resourceEntries=[];ui.resourceProfileExam=exam;}
 finally{ui.resourceLoaded=true;ui.resourceLoading=false;if(routeName()==='resources'&&!currentBook())render();}
}
const bookIndexes=new Map();
const bookRequests=new Map();
const bookErrors=new Set();
const bookVoiceOwner=()=>account.demo?'demo':account.user?.userId;
const bookVoiceController=createBookVoiceController({api,getOwner:bookVoiceOwner,notify:toast});
function currentBook(){
 const slug=routeParams().get('book');
 return STUDY_BOOKS.find(book=>book.book===slug&&book.exams.includes(state.profile.exam));
}
function showBookReader(){
 const book=currentBook();
 const index=bookIndexes.get(book.book);
 const page=index?bookPage(index,routeParams().get('page')):null;
 const failed=bookErrors.has(book.book);
 document.querySelector('#app').innerHTML=renderBookReader({
  book,index,page,answers:state.bookAnswers||{},demo:account.demo,
  status:failed?'بازکردن صفحه‌های کتاب ممکن نشد. دوباره تلاش کن.':'',failed
 },{esc,num,I});
 document.title=book.title+' | maseera';
 updateSyncStatus();
 if(page?.exercises.some(exercise=>exercise.speaking)){
  void bookVoiceController.mount(document.querySelector('.book-reader'),{book:book.book,page:page.sourcePage??page.number,demo:account.demo,owner:bookVoiceOwner()});
 }
 if(!index&&!failed)loadBookIndex(book);
}
async function loadBookIndex(book){
 if(bookRequests.has(book.book))return;
 bookRequests.set(book.book,true);
 try {
  const response=await fetch('/study-books/'+book.book+'/index.json');
  if(!response.ok)throw new Error('Book unavailable');
  const data=await response.json();
  if(!Array.isArray(data.pages)||data.pages.length!==book.pageCount||!Array.isArray(data.tracks))throw new Error('Invalid book index');
  bookIndexes.set(book.book,data);
  bookErrors.delete(book.book);
 }catch{
  bookErrors.add(book.book);
 }finally{
  bookRequests.delete(book.book);
  if(account.registered&&routeName()==='resources'&&currentBook()?.book===book.book)render();
 }
}
function saveBookAnswer(control){
 const key=control.dataset.bookAnswer;
 if(!key||!account.registered)return;
 const answers=state.bookAnswers??={};
 const previous=control.dataset.bookPrevious;
 const value=control.type==='checkbox'?(control.checked?'1':''):control.value;
 if((answers[key]||answers[previous]||'')===value)return;
 if(previous)delete answers[previous];
 if(value.trim())answers[key]=value.slice(0,10000);
 else delete answers[key];
 save();
}
document.addEventListener('submit',event=>{
 const form=event.target;
 if(form.id!=='book-page-form')return;
 event.preventDefault();
 const page=Number(decimal(new FormData(form).get('page')||''));
 const book=currentBook();
 if(!book||!Number.isInteger(page)||page<1||page>book.pageCount){
  toast('شمارهٔ صفحه را در محدودهٔ کتاب وارد کن.',true);
  return;
 }
 go(bookRoute(book.book,page));
});
document.addEventListener('input',event=>{
 if(event.target.dataset?.bookAnswer){
  resetBookFeedback(event.target);
  saveBookAnswer(event.target);
 }
});
document.addEventListener('change',event=>{
 const control=event.target;
 if(control.dataset.bookAnswer){
  resetBookFeedback(control);
  saveBookAnswer(control);
 }
 if(control.dataset.bookJump&&control.value)go(bookRoute(control.dataset.bookJump,Number(control.value)));
 if(control.hasAttribute('data-book-track')){
  closeBookTranscript(control.closest('.book-audio'));
  const audio=document.querySelector('[data-book-audio-player]');
  const message=document.querySelector('[data-book-audio-error]');
  message.hidden=true;
  if(!control.value){audio.removeAttribute('src');audio.hidden=true;audio.load();return;}
  audio.src=control.value;
  audio.hidden=false;
  audio.load();
 }
});
document.addEventListener('error',event=>{
 if(event.target.matches?.('[data-book-audio-player]')&&event.target.getAttribute('src')){
  const message=document.querySelector('[data-book-audio-error]');
  if(message)message.hidden=false;
 }
},true);
function selectBookPane(reader,pane){
 reader.dataset.pane=pane;
 for(const tab of reader.querySelectorAll('[data-book-pane]'))tab.setAttribute('aria-pressed',String(tab.dataset.bookPane===pane));
}
document.addEventListener('click',event=>{
 const record=event.target.closest?.('[data-book-record]');
 if(record){void bookVoiceController.handle(record);return;}
 const check=event.target.closest?.('[data-book-check]');
 if(check){void checkBookAnswer(check,{api,demo:account.demo});return;}
 const transcript=event.target.closest?.('[data-book-transcript]');
 if(transcript){void toggleBookTranscript(transcript,{api,demo:account.demo});return;}
 const button=event.target.closest?.('[data-book-zoom],[data-book-pane],[data-book-retry],[data-book-show-audio]');
 if(!button)return;
 const reader=button.closest('.book-reader');
 if(button.hasAttribute('data-book-retry')){
  const book=currentBook();
  if(book){bookErrors.delete(book.book);showBookReader();}
  return;
 }
 if(button.dataset.bookPane){
  selectBookPane(reader,button.dataset.bookPane);
  return;
 }
 if(button.hasAttribute('data-book-show-audio')){
  const panel=reader.querySelector('#book-audio-panel');
  if(!panel)return;
  if(panel.closest('.book-response-pane'))selectBookPane(reader,'exercises');
  panel.scrollIntoView({block:'nearest'});
  panel.querySelector('[data-book-track]').focus({preventScroll:true});
  return;
 }
 const scale=Math.min(220,Math.max(80,Number(reader.dataset.zoom||100)+20*Number(button.dataset.bookZoom)));
 reader.dataset.zoom=String(scale);
 reader.style.setProperty('--book-zoom',scale+'%');
 reader.style.setProperty('--book-enlarge',String(scale/100));
 reader.querySelector('[data-book-zoom-label]').textContent=num(scale)+'٪';
});
function hostedStudyResource(id){return studyResourceEntries().find(resource=>resource.id===id);}
async function openStudyResource(id){
 let resource=hostedStudyResource(id);
 if(!resource&&!account.demo){await loadStudyResources();resource=hostedStudyResource(id);}
 if(!resource)return toast('این منبع دیگر برای آزمون تو منتشر نیست؛ کتابخانه را تازه کن.',true);
 if(resource.book){go(bookRoute(resource.book,resource.firstExercise));return;}
 openDialog(resource.title,`<div class="row wrap">${tag(state.profile.exam,'green')}${tag(resource.skill==='all'?'همه مهارت‌ها':SKILLS[resource.skill])}</div><p class="small mt">${esc(resource.description)}</p><p class="small muted">${esc(resource.publisher||'')}</p>${(resource.assets||[]).map(file=>`<section class="study-resource-file mt"><div class="row spread"><strong>${esc(file.filename)}</strong><a class="text-btn small" href="${esc(file.url)}?download=1" target="_blank" rel="noopener">دریافت فایل ${I('download')}</a></div>${file.kind==='pdf'?`<iframe class="study-resource-pdf mt" src="${esc(file.url)}#toolbar=0" title="${esc(file.filename)}"></iframe>`:file.kind==='audio'?`<audio class="mt" controls preload="none" src="${esc(file.url)}"></audio>`:`<a class="text-btn mt" href="${esc(file.url)}" target="_blank" rel="noopener">باز کردن متن</a>`}</section>`).join('')}${resource.sourceUrl?`<a class="text-btn mt" href="${esc(resource.sourceUrl)}" target="_blank" rel="noopener noreferrer">رفتن به وب‌سایت منبع ${I('external')}</a>`:''}<div class="mt">${btn('انتخاب برای برنامه مطالعه','select-resource','calendar','primary',`data-id="${esc(resource.id)}"`)}</div>`);
}
function studyResourceDialog(id){
 const resource=hostedStudyResource(id);if(!resource)return toast('منبع در کتابخانه فعلی پیدا نشد.',true);
 const skills=['reading','listening','writing','speaking'];
 const options=skills.includes(resource.skill)?[[resource.skill,SKILLS[resource.skill]]]:skills.map(skill=>[skill,SKILLS[skill]]);
 openDialog('انتخاب محدوده مطالعه',`<p>${esc(resource.title)}</p><p class="small mt">محدوده‌ای را انتخاب کن که می‌خواهی در برنامه روزانه بخوانی.${resource.pageCount?' تعداد صفحات ثبت‌شده: '+num(resource.pageCount):''}</p><form id="resource-study-form" data-resource-id="${esc(id)}" class="form-grid mt">${selectField('مهارت برنامه','skill',options,resource.skill==='all'?'reading':resource.skill)}${accountField('صفحه شروع','from','۱','مثلاً ۱','text','required inputmode="numeric" maxlength="5"')}${accountField('صفحه پایان','to',resource.pageCount?String(resource.pageCount):'','صفحه پایان محدوده','text','required inputmode="numeric" maxlength="5"')}${accountField('زمان هر صفحه (دقیقه)','minutesPerPage',num(resource.minutesPerPage),'مثلاً ۱۰','text','required inputmode="numeric"')}${errorSlot()}<button class="btn primary" type="submit">افزودن به منابع برنامه</button></form>`);
}
function addStudySource(form){
 const data=Object.fromEntries(new FormData(form)),resource=form.dataset.resourceId?hostedStudyResource(form.dataset.resourceId):null;
 if(form.dataset.resourceId&&!resource)throw new Error('منبع در کتابخانه فعلی پیدا نشد.');
 if((state.studySources||[]).length>=40)throw new Error('حداکثر ۴۰ محدوده مطالعه را می‌توانی انتخاب کنی.');
 const source={...data,id:uid(),title:resource?resource.title:data.title,exam:state.profile.exam,from:Number(decimal(data.from)),to:Number(decimal(data.to)),minutesPerPage:Number(decimal(data.minutesPerPage)),...(resource?{libraryId:resource.id}:{})};
 if(resource&&['reading','listening','writing','speaking'].includes(resource.skill)&&source.skill!==resource.skill)throw new Error('مهارت برنامه با این منبع سازگار نیست.');
 const normalized=normalizeSources([source]);if(!normalized.length)throw new Error('محدوده صفحات و زمان هر صفحه را معتبر وارد کن؛ زمان ۵ تا ۱۲۰ دقیقه است.');
 if(resource?.pageCount&&source.to>resource.pageCount)throw new Error('صفحه پایان از تعداد صفحات ثبت‌شده بیشتر است.');
 state.studySources=[...(state.studySources||[]),normalized[0]];save();if(resource)closeDialog();render();toast('منبع به برنامه اضافه شد.');
}
function practiceRichText(id,value,section,draft,questions=[],answerSlots=[]){
 return practiceTextSegments(id,value,answerSlots).map(piece=>piece.id?`<span class="exam-selectable" data-highlight-material="${esc(piece.id)}">${practiceHighlightedText({id:piece.id,text:piece.text},draft)}</span>`:(()=>{const q=piece.number>0&&questions.find(q=>practiceSlotNumber(section,q)===piece.number&&(!piece.part||q.answerFieldCount===piece.part));return q?`${esc(piece.prefix.replace(/^\(?\d+\)?\s*/,''))}${practiceInlineAnswer(q,practiceQuestionIndex(section,q)+1,draft,piece.part)}`:esc(piece.raw);})()).join('');
}

function practiceInlineGroup(prompt,group,section){
 if(!prompt||prompt.image&&!prompt.table&&!prompt.answerSlots?.length)return [];
 const body=practiceTextSegments('context-'+prompt.id,prompt.text,prompt.answerSlots);
 const cells=prompt.table?[prompt.table.caption,...prompt.table.headers,...prompt.table.rows.flat()]:[];
 const fragments=body.concat(cells.flatMap(cell=>practiceTextSegments('cell',cell)),(prompt.flow||[]).flatMap(step=>practiceTextSegments('step',step)),practiceTextSegments('after',prompt.after));
 const inline=group.filter(q=>['text','matching'].includes(q.type)&&fragments.filter(p=>p.number===practiceSlotNumber(section,q)&&!p.part).length===1);
 const allCompletionFieldsLocated=group.every(q=>!['text','matching'].includes(q.type)||inline.includes(q));
 return prompt.table||prompt.flow||allCompletionFieldsLocated?inline:[];
}

function practiceInlineAnswer(q,number,draft,part=1){
 const saved=draft.answers?.[q.id]??'',answer=q.answerFieldCount===2&&Array.isArray(saved)?saved[part-1]:part===1?saved:'',matching=q.type==='matching';
 if(part===2)return `<span class="exam-inline-answer"><input name="${q.id}-part2" value="${esc(answer)}" maxlength="500" autocomplete="off" spellcheck="false" aria-label="Answer ${number}, second blank"></span>`;
 const field=matching?`<select name="${q.id}" aria-label="Answer ${number}"><option value="">${number}</option>${q.options.map(o=>`<option value="${esc(practiceOptionValue(o))}" ${answer===practiceOptionValue(o)?'selected':''}>${esc(practiceOptionLabel(o))}</option>`).join('')}</select>`:`<input name="${q.id}" value="${esc(answer)}" placeholder="${number}" maxlength="500" autocomplete="off" spellcheck="false" aria-label="Answer ${number}${q.answerFieldCount===2?', first blank':''}">`;
 return `<span class="exam-inline-answer${matching?' exam-drop-target':''}" id="practice-q-${q.id}" ${matching?`data-practice-drop="${q.id}"`:''}>${field}<label class="exam-inline-flag" title="Flag question ${number}"><input type="checkbox" data-practice-flag="${q.id}" aria-label="Flag question ${number}" ${draft.flags?.[q.id]?'checked':''}><span aria-hidden="true">⚑</span></label></span>`;
}

function practiceSourceReferences(images=[],open=false){
 return '';
}

function practiceTaskIntro(g,questions=[]){
 if(!g||!questions.length)return g;
 const labelled=q=>q.options?.length&&q.options.every(o=>practiceOptionText(o)!==practiceOptionValue(o));
 const paired=practicePairedGroup(questions,g);
 if(paired&&labelled(questions[0])){
  const first=questions[0].options[0],label=practiceOptionText(first),at=g.text.indexOf(label);
  if(at>=0){const start=g.text.lastIndexOf('\n',at)+1;if(g.text.slice(start,at).trim()===practiceOptionValue(first))return {...g,text:g.text.slice(0,start).trimEnd()};}
 }
 if(questions.every(q=>q.sourceAnchor?.kind==='numbered-text'&&(['tfng','ynng'].includes(q.type)||['choice','matching'].includes(q.type)&&labelled(q)))){
  const n=questions[0].sourceAnchor.number,marker=new RegExp('(?:^|\\n)[ \\t]*(?:\\('+n+'\\)|'+n+'[.)]?)[ \\t]+').exec(g.text);
  if(marker&&marker.index<questions[0].sourceAnchor.start)return {...g,text:g.text.slice(0,marker.index).trimEnd()};
 }
 return g;
}

function practiceTaskContext(g,section,draft,questions=[]){
 if(!g)return '';const rich=(id,value,slots)=>practiceRichText(id,value,section,draft,questions,slots),table=g.table;
 const tableMarkup=table?`<div class="exam-table-wrap"><table class="exam-native-table"><caption>${rich('caption-'+g.id,table.caption)}</caption><thead><tr>${table.headers.map((v,i)=>`<th>${rich('header-'+g.id+'-'+i,v)}</th>`).join('')}</tr></thead><tbody>${table.rows.map((row,i)=>`<tr>${row.map((v,j)=>`<td>${rich('cell-'+g.id+'-'+i+'-'+j,v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:'';
 const graphic=g.figure?renderNativeFigure(g.figure):g.image?`<img src="${esc(g.image)}" alt="${esc(g.imageAlt||'Source task illustration')}">`:'';
 const flow=g.flow?`${g.flowTitle?`<h4>${esc(g.flowTitle)}</h4>`:''}<ol class="exam-flow" aria-label="${esc(g.flowTitle||'Flow chart')}">${g.flow.map((step,i)=>`<li>${rich('flow-'+g.id+'-'+i,step)}</li>`).join('')}</ol>`:'';
 return `<section class="exam-task-context ${questions.length?'exam-native-completion':''}"><h3>${esc(g.title)}</h3><div>${rich('context-'+g.id,g.text,g.answerSlots)}</div>${tableMarkup}${flow}${graphic}${g.after?`<div>${rich('after-'+g.id,g.after)}</div>`:''}</section>`;
}

function practicePairedGroup(group,prompt){
 const source=prompt?.text||'';
 if(prompt?.flow||/\b(?:answers?\s+from\s+the\s+(?:box|list)|next\s+to\s+Questions|complete\s+the\s+flow[ -]?chart)\b/i.test(source))return false;
 const printed=/\b(?:Choose|Circle|Select|Tick)\s+(?:the\s+)?(TWO|THREE|FOUR|FIVE|[2-5])\s+(?:(?:other|correct)\s+)?(?:letters|answers|boxes|items)/i.exec(source),listing=/\bWhich\s+(TWO|THREE|FOUR|FIVE|[2-5])\s+of the following\b/i.exec(source),selection=printed||listing,count=selection&&({TWO:2,THREE:3,FOUR:4,FIVE:5}[selection[1].toUpperCase()]||Number(selection[1]));
 return group.length===count&&group.every(q=>['matching','choice'].includes(q.type)&&!q.options?.some(o=>typeof o!=='string'&&o.image)&&JSON.stringify(q.options)===JSON.stringify(group[0].options));
}

function practiceOptionPool(q){return q.options?.length?`<div class="exam-option-pool" aria-label="Answer choices: select a question and then an option">${q.options.map(o=>`<button type="button" draggable="true" data-action="practice-pick-option" data-source="${q.id}" data-value="${esc(practiceOptionValue(o))}">${esc(practiceOptionLabel(o))}</button>`).join('')}</div>`:'';}

function practiceOptions(){return `<aside class="exam-options"><strong>Options</strong><button type="button" data-action="practice-review">Go to submission page</button><label>Text size<select data-practice-setting="font">${[[17,'Regular'],[20,'Large'],[24,'Extra large']].map(([v,label])=>`<option value="${v}" ${Number(ui.practiceFont||17)===v?'selected':''}>${label}</option>`).join('')}</select></label><label>Contrast<select data-practice-setting="theme">${[['light','Black on white'],['dark','White on black'],['yellow','Yellow on black']].map(([v,label])=>`<option value="${v}" ${(ui.practiceTheme||'light')===v?'selected':''}>${label}</option>`).join('')}</select></label>${btn('Clear highlights','practice-clear-highlights','trash','ghost sm')}</aside>`;}

function practiceSelection(){
 const selection=window.getSelection?.();if(!selection?.rangeCount||selection.isCollapsed||!selection.toString().trim())return null;const range=selection.getRangeAt(0),parent=(range.startContainer.nodeType===1?range.startContainer:range.startContainer.parentElement)?.closest('[data-highlight-material]');if(!parent||!parent.contains(range.endContainer))return null;
 const before=document.createRange();before.selectNodeContents(parent);before.setEnd(range.startContainer,range.startOffset);const start=before.toString().length;before.setEnd(range.endContainer,range.endOffset);return {materialId:parent.dataset.highlightMaterial,start,end:before.toString().length};
}

function practiceNoteDialog(selection){
 const s=ui.practiceSession?.section;if(!s||!selection)return;const id=ui.practiceSession.id,sectionId=s.id,existing=ui.practiceDraft.highlights?.find(h=>h.materialId===selection.materialId&&h.start===selection.start),source=practiceTextSources(s).get(selection.materialId)||'';ui.practiceNoteTarget={id,sectionId,selection};
 openDialog('یادداشت روی متن',`<blockquote class="en">${esc(source.slice(selection.start,selection.end))}</blockquote><form id="practice-note-form"><label class="field"><span>یادداشت من</span><textarea name="note" maxlength="2000" rows="5">${esc(existing?.note||'')}</textarea></label><button class="btn primary" type="submit">ذخیره یادداشت</button>${existing?btn('حذف یادداشت','practice-delete-note','trash','ghost'):''}</form>`);
}

const recordingUploads=new Map();
function queuePracticeRecording(file,questionId){
 const session=ui.practiceSession;if(account.demo||!account.user||!session?.section)return;
 const sectionId=session.section.id,key=session.id+'/'+sectionId+'/'+questionId,owner=account.user.userId,previous=recordingUploads.get(key)||Promise.resolve();ui.practiceRecordingErrors??={};delete ui.practiceRecordingErrors[key];
 const work=previous.then(async()=>{
  const body=new FormData();body.set('sectionId',sectionId);body.set('questionId',questionId);body.set('audio',file);
  const result=await api('/api/practice/recordings/'+encodeURIComponent(session.id),{method:'POST',body});
  if(account.user?.userId===owner&&ui.practiceSession?.id===session.id){ui.practiceSession.recordings=result.recordings;delete ui.practiceRecordingErrors[key];}
 }).catch(error=>{if(account.user?.userId===owner){ui.practiceRecordingErrors[key]=error.message;ui.practiceError='صدا روی دستگاه محفوظ است، اما در حساب ذخیره نشد: '+error.message;}}).finally(()=>{if(recordingUploads.get(key)===work)recordingUploads.delete(key);if(account.user?.userId===owner&&isPracticeRoute())render();});
 recordingUploads.set(key,work);
}
async function flushPracticeRecordings(){const id=ui.practiceSession?.id;if(!id||account.demo)return;await Promise.all([...recordingUploads].filter(([key])=>key.startsWith(id+'/')).map(([,work])=>work));if(Object.keys(ui.practiceRecordingErrors||{}).some(key=>key.startsWith(id+'/')))throw new Error('ابتدا ذخیرهٔ صدای پاسخ را دوباره تلاش کن؛ فایل همچنان روی همین دستگاه است.');}
function clearPracticeVoiceClips(){for(const url of Object.values(ui.practiceVoiceUrls||{}))URL.revokeObjectURL(url);ui.practiceVoiceClips={};ui.practiceVoiceUrls={};ui.practiceSelection=null;}
async function pausePractice(pause){
 if(!ui.practiceSession?.section||account.demo){if(account.demo){ui.practiceSession.paused=pause;ui.practiceSession.remainingMs=Math.max(0,ui.practiceSession.deadline-Date.now());render();}return;}
 await stopLanguageRecording();capturePractice(document.querySelector('#practice-form'));stopPracticeAudio();await flushPracticeDraft();ui.practiceBusy=true;
 try{const result=await api('/api/practice',{method:'POST',body:JSON.stringify({action:pause?'pause':'resume',id:ui.practiceSession.id,revision:ui.practiceSession.revision})});applyPractice(result);}finally{ui.practiceBusy=false;render();}
}
function pickPracticeOption(sourceId,value,targetId){
 const s=ui.practiceSession?.section,source=s?.questions.find(q=>q.id===sourceId);if(!source||!source.options?.some(o=>practiceOptionValue(o)===value))return;
 const candidates=s.questions.filter(q=>q.type==='matching'&&JSON.stringify(q.options)===JSON.stringify(source.options)&&document.querySelector(`[name="${q.id}"]`));
 const target=candidates.find(q=>q.id===(targetId||ui.practiceQuestion))||candidates.find(q=>!ui.practiceDraft.answers?.[q.id])||candidates[0];if(!target)return;const field=document.querySelector(`[name="${target.id}"]`);if(field){field.value=value;ui.practiceQuestion=target.id;capturePractice(document.querySelector('#practice-form'));field.focus();}
}
function practiceDictionary(){
 const selected=ui.practiceSelection||practiceSelection(),s=ui.practiceSession?.section;if(!s||!selected||ui.practiceSession.mode!=='practice')return;const term=(practiceTextSources(s).get(selected.materialId)||'').slice(selected.start,selected.end).trim().slice(0,120);if(!term)return;ui.practiceDictionaryTerm=term;
 openDialog('واژه و معنی',`<h3 class="en">${esc(term)}</h3><p class="small mt">برای دیدن معنی و مثال، فرهنگ موردنظر را باز کن.</p><div class="exam-dictionaries">${[['Cambridge','https://dictionary.cambridge.org/dictionary/english/'],['Oxford','https://www.oxfordlearnersdictionaries.com/definition/english/'],['Longman','https://www.ldoceonline.com/dictionary/']].map(([name,url])=>`<a class="btn sm" href="${url+encodeURIComponent(term)}" target="_blank" rel="noopener noreferrer">${name}</a>`).join('')}<a class="btn sm" href="https://translate.google.com/?sl=en&amp;tl=fa&amp;text=${encodeURIComponent(term)}&amp;op=translate" target="_blank" rel="noopener noreferrer">ترجمه فارسی</a></div><form id="practice-vocabulary-form" class="mt"><label class="field"><span>معنی یا مثال من</span><textarea name="meaning" maxlength="2000" rows="4"></textarea></label><button class="btn primary" type="submit">ذخیره در جعبه لایتنر</button></form>`);
}
function practiceVocabulary(){
 const cards=normalizeVocabulary(state.vocabulary),today=new Date().toISOString().slice(0,10),due=cards.filter(c=>c.due<=today);openDialog('واژه‌های من',`<p>${num(cards.length)} واژه · ${num(due.length)} واژه برای مرور امروز</p>${cards.length?cards.map(c=>`<article class="exam-vocabulary-card"><strong class="en">${esc(c.term)}</strong>${tag('جعبه '+num(c.box))}<p dir="auto">${esc(c.meaning||'معنی ثبت نشده')}</p><small>${esc(c.source)} · ${esc(c.due)}</small><div class="row mt">${btn('یادم بود','practice-card','check','sm',`data-id="${esc(c.id)}" data-remembered="1"`)}${btn('دوباره مرور کنم','practice-card','refresh','ghost sm',`data-id="${esc(c.id)}" data-remembered="0"`)}</div></article>`).join(''):'<p class="small mt">در حالت تمرین، واژه‌ای را انتخاب کن و «Dictionary» را بزن.</p>'}`);
}
document.addEventListener('mouseup',event=>{
 if(event.target.closest?.('.exam-selection-menu,dialog')||!ui.practiceSession?.section||ui.practiceSession.paused)return;document.querySelector('.exam-selection-menu')?.remove();const selected=practiceSelection();ui.practiceSelection=selected;if(!selected)return;
 const r=window.getSelection().getRangeAt(0).getBoundingClientRect(),menu=document.createElement('div');menu.className='exam-selection-menu';menu.style.left=Math.min(window.innerWidth-280,Math.max(8,r.left))+'px';menu.style.top=Math.max(70,r.top-45)+'px';menu.innerHTML='<button type="button" data-action="practice-note">Note</button><button type="button" data-action="practice-highlight">Highlight</button>'+(ui.practiceSession.mode==='practice'?'<button type="button" data-action="practice-dictionary">Dictionary</button>':'');document.body.append(menu);
});
document.addEventListener('focusin',event=>{const s=ui.practiceSession?.section;if(!s||event.target.form?.id!=='practice-form')return;const wrapper=event.target.closest('[id^="practice-q-"]'),id=wrapper?.id.slice(11);if(!s.questions.some(q=>q.id===id))return;ui.practiceQuestion=id;for(const nav of document.querySelectorAll('[data-question]')){nav.classList.toggle('current',nav.dataset.question===id);if(nav.dataset.question===id)nav.setAttribute('aria-current','true');else nav.removeAttribute('aria-current');}const review=document.querySelector('[data-practice-review-current]');if(review){review.dataset.practiceReviewCurrent=id;review.checked=!!ui.practiceDraft.flags?.[id];}});
document.addEventListener('change',event=>{
 const target=event.target;if(target.matches?.('input[type=checkbox][name]')){const field=target.closest('[data-max-selections]');if(field&&field.querySelectorAll('input[type=checkbox][name]:checked').length>Number(field.dataset.maxSelections)){target.checked=false;capturePractice(target.form);return toast('حداکثر '+num(Number(field.dataset.maxSelections))+' گزینه انتخاب کن.');}}if(target.matches?.('[data-paired-option]')){const group=target.closest('[data-practice-pair]'),checked=[...group.querySelectorAll('[data-paired-option]:checked')];const limit=group.dataset.practicePair.split(',').length;if(checked.length>limit){target.checked=false;return toast('حداکثر '+num(limit)+' گزینه انتخاب کن.');}group.dataset.practicePair.split(',').forEach((id,i)=>{group.querySelector(`[name="${id}"]`).value=checked[i]?.value||'';});capturePractice(target.form);}
 if(target.dataset.practiceSetting){capturePractice(document.querySelector('#practice-form'));if(target.dataset.practiceSetting==='font')ui.practiceFont=Number(target.value);else ui.practiceTheme=target.value;renderPracticeKeepingPosition();}
 if(target.dataset.practiceReviewCurrent){const id=target.dataset.practiceReviewCurrent;ui.practiceDraft.flags[id]=target.checked;const flag=document.querySelector(`[data-practice-flag="${id}"]`);if(flag)flag.checked=target.checked;queuePracticeSave();updatePracticeProgress();}
 if(target.dataset.reviewSpeed){const audio=target.closest('[data-review-audio]').querySelector('audio');if(audio)audio.playbackRate=Number(target.value);}
});
document.addEventListener('dragstart',event=>{const option=event.target.closest?.('[data-action="practice-pick-option"]');if(!option)return;ui.practiceDrag={id:ui.practiceSession?.id,section:ui.practiceSession?.section?.id,source:option.dataset.source,value:option.dataset.value};event.dataTransfer?.setData('text/plain',option.dataset.value);});
document.addEventListener('dragover',event=>{if(event.target.closest?.('[data-practice-drop]'))event.preventDefault();});
document.addEventListener('drop',event=>{const target=event.target.closest?.('[data-practice-drop]'),drag=ui.practiceDrag;if(!target||!drag)return;event.preventDefault();if(drag.id===ui.practiceSession?.id&&drag.section===ui.practiceSession?.section?.id)pickPracticeOption(drag.source,drag.value,target.dataset.practiceDrop);ui.practiceDrag=null;});
document.addEventListener('submit',event=>{
 if(event.target.id==='practice-note-form'){event.preventDefault();const target=ui.practiceNoteTarget;if(!target||ui.practiceSession?.id!==target.id||ui.practiceSession?.section?.id!==target.sectionId)return;ui.practiceSelection=target.selection;const note=String(new FormData(event.target).get('note')||'');ui.practiceDraft.highlights=ui.practiceDraft.highlights.filter(h=>h.materialId!==target.selection.materialId||h.start!==target.selection.start);closeDialog();addPracticeHighlight(note);}
 if(event.target.id==='practice-vocabulary-form'){event.preventDefault();const term=ui.practiceDictionaryTerm;if(!term)return;state.vocabulary=normalizeVocabulary([{id:uid(),term,meaning:String(new FormData(event.target).get('meaning')||''),source:ui.practiceSession.title,box:1,due:new Date().toISOString().slice(0,10)},...(state.vocabulary||[])]);saveAccount();closeDialog();toast('واژه ذخیره شد.');}
});
function practiceCatalogCards(exams){
 return renderExamCatalog(exams,ui.practiceCatalog?.attempts||[],{query:ui.practiceQuery,skill:ui.practiceSkillFilter,collection:ui.practiceCollectionFilter,status:ui.practiceStatusFilter},examCenterHelpers());
}

function currentSpeakingClock(questionId){
 const session=ui.practiceSession,s=session?.section;if(!s||s.skill!=='speaking')return null;
 const part=sectionParts(s).find(p=>p.id===ui.practicePart)||sectionParts(s)[0],id=questionId||ui.practiceQuestion||part.questions[0]?.id;
 return speakingPartClock(session.exam,s,id,session.speakingClock,Date.now()-(ui.practiceClockOffset||0));
}
function speakingPhaseLabel(clock){return clock.number===2?(clock.phase==='idle'||clock.phase==='preparation'?'آمادگی · Part 2':'زمان پاسخ · Part 2'):'زمان مشترک · '+clock.title;}
function speakingTimingHelp(clock){
 if(clock.expired)return 'زمان پاسخ‌گویی این Part تمام شد. به Part بعد برو یا پاسخ‌ها را ثبت کن.';
 if(clock.number===2)return clock.phase==='response'?'حداکثر دو دقیقه برای پاسخ به کیوکارت؛ با پایان زمان ضبط متوقف می‌شود.':clock.ready?'یک دقیقهٔ آمادگی تمام شد. «شروع ضبط» را بزن؛ دو دقیقه برای پاسخ داری.':'یک دقیقه برای خواندن کیوکارت و یادداشت؛ سپس حداکثر دو دقیقه برای پاسخ.';
 return 'زمان رسمی این Part در مجموع ۴ تا ۵ دقیقه است؛ اینجا سقف ۵ دقیقه بین همهٔ سؤال‌های همین Part مشترک است. برای هر سؤال زمان ثابت جداگانه‌ای وجود ندارد.';
}
async function beginPracticeSpeaking(step,questionId){
 const session=ui.practiceSession;if(!session?.section||ui.practiceTimingBusy||ui.practiceBusy)return false;
 const userId=account.user?.userId,sectionId=session.section.id;ui.practiceTimingBusy=true;
 try{
  await flushPracticeDraft();if(account.user?.userId!==userId||ui.practiceSession?.id!==session.id||ui.practiceSession?.section?.id!==sectionId)return false;
  ui.practiceBusy=true;render();const result=await api('/api/practice',{method:'POST',body:JSON.stringify({action:'speaking-start',id:session.id,revision:ui.practiceSession.revision,questionId,step})});
  if(account.user?.userId!==userId||ui.practiceSession?.id!==session.id||ui.practiceSession?.section?.id!==sectionId)return false;
  applyPractice(result);ui.practiceError='';return true;
 }catch(error){ui.practiceError=error.message;return false;}finally{ui.practiceTimingBusy=false;ui.practiceBusy=false;render();}
}
function updateSpeakingPartClock(){
 const session=ui.practiceSession;if(!session?.section||!isPracticeRoute())return;const clock=currentSpeakingClock();if(!clock)return;
 const display=document.querySelector('[data-speaking-clock]'),phase=document.querySelector('[data-speaking-phase]'),help=document.querySelector('[data-speaking-help]');
 if(display)display.textContent=practiceAudioTime(Math.ceil((clock.phase==='idle'?(clock.preparationSeconds||clock.partSeconds)*1000:clock.remainingMs)/1000));
 if(phase)phase.textContent=speakingPhaseLabel(clock);if(help)help.textContent=speakingTimingHelp(clock);
 const button=document.querySelector('[data-speaking-record]');if(button&&!ui.recording)button.disabled=!!(session.paused||ui.practiceBusy||ui.practiceTimingBusy||clock.expired||clock.number===2&&(clock.phase==='idle'||clock.phase==='preparation'&&!clock.ready));
 const upload=document.querySelector('#language-audio-file');if(upload)upload.disabled=!!(session.paused||ui.practiceBusy||clock.phase==='preparation'&&!clock.ready);
 if(clock.expired&&ui.recording)speakingCapture?.stop().catch(()=>{});
}
bootstrap();
