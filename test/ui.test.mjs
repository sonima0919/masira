import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as core from '../public/core.mjs';
import * as data from '../public/data.mjs';
import * as onboarding from '../public/onboarding.mjs';
import * as demo from '../public/demo.mjs';
import * as exams from '../public/exams.mjs';
import * as countries from '../public/countries.mjs';
import * as flow from '../public/flow.mjs';
import * as sourcePlan from '../public/source-plan.mjs';
import * as speakingTiming from '../public/speaking-timing.mjs';
import * as practiceCore from '../public/practice-core.mjs';
import * as sourceFigures from '../public/source-figures.mjs';
import * as vocabulary from '../public/vocabulary.mjs';
import * as practiceDemo from '../public/practice-demo.mjs';
import * as examCenter from '../public/exam-center.mjs';
import * as examCenterUi from '../public/exam-center-ui.mjs';
import * as cambridgeLibrary from '../public/cambridge-library.mjs';
import * as cambridgeFocus from '../public/cambridge-focus.mjs';
import * as cambridgeLayout from '../public/cambridge-player-ui.mjs';
import {renderDashboard} from '../public/dashboard.mjs';
import {STUDY_BOOKS} from '../public/study-books/catalog.mjs';
import * as bookLibrary from '../public/book-library.mjs';
import {createBookVoiceController} from '../public/book-voice.mjs';
import EXAM_BANK from '../content/cambridge21-academic.mjs';
import {EXAM_BANK as FULL_EXAM_BANK} from '../content/exam-bank.mjs';
import {isSuppliedCambridge} from '../content/cambridge-selection.mjs';
import {publicSection,examMetadata,practicePublic,markPractice} from '../lib/practice.mjs';
import {practiceEvidence} from '../lib/practice-evidence.mjs';

// Render functions in isolation. No real browser identity or API is simulated.
function renderer(onDraft=()=>{},stored=new Map()){
 const noop=()=>{},network=[],location={hash:'',search:''};
 const container={innerHTML:'',focus:noop,remove:noop,scrollIntoView:noop,setAttribute:noop,classList:{remove:noop,toggle:noop}};
 const history={replaceState(a,b,path){const url=new URL(path,'https://app.test');location.hash=url.hash;location.search=url.search;}};
 const context=vm.createContext({...core,...data,...onboarding,...demo,...exams,...countries,...flow,...sourcePlan,...practiceCore,...practiceDemo,...sourceFigures,...vocabulary,...speakingTiming,...examCenter,...examCenterUi,...cambridgeLibrary,...cambridgeFocus,...cambridgeLayout,...bookLibrary,STUDY_BOOKS,renderDashboard,createBookVoiceController,console,URL,URLSearchParams,Blob,Intl,Date,Map,Set,FormData,
  setInterval:noop,setTimeout:noop,clearTimeout:noop,
  sessionStorage:{getItem:key=>stored.get(key)||null,setItem(key,value){stored.set(key,value);onDraft(key,value);},removeItem:key=>stored.delete(key)},localStorage:{getItem:()=>null,setItem:noop},
  fetch:async(...args)=>{network.push(args);throw new Error('Unexpected server request in UI test');},
  location,history,window:{addEventListener:noop,scrollTo:noop,scrollY:0},
  document:{body:{style:{}},addEventListener:noop,querySelector:selector=>selector==='dialog'?null:container,querySelectorAll:()=>[]}
 });
 const source=readFileSync(new URL('../public/app.mjs',import.meta.url),'utf8').replace(/^import .*?;\n/gm,'').replace(/\nbootstrap\(\);\s*$/,'\n');
 vm.runInContext(source,context);
 const run=expression=>vm.runInContext(expression,context);run.network=network;run.stored=stored;run.mockFetch=fn=>{context.fetch=fn;};return run;
}
test('exam preparation creates no attempt until the final explicit start and preserves the selected mode',async()=>{
 const run=renderer(),bank=EXAM_BANK[0],paper=examMetadata(bank),section=bank.sections.find(s=>s.skill==='reading'),calls=[];
 run(`account.ready=true;account.registered=true;account.user={userId:'qa'};state.profile.service='language';location.hash='mock';ui.practiceLoaded=true;ui.practiceCatalog=${JSON.stringify({exams:[paper],attempts:[]})};ui.practiceSkill='reading';const initialQuery=document.querySelector;document.querySelector=selector=>selector==='#practice-start-form'?null:initialQuery(selector);`);
 run(`preparePractice(${JSON.stringify(paper.id)},'practice')`);
 assert.equal(run('ui.practicePreflight.step'),'identity');assert.equal(run.network.length,0);
 await run("practiceAction({dataset:{action:'practice-preflight-next'}})");
 assert.equal(run('ui.practicePreflight.step'),'instructions');assert.equal(run.network.length,0);
 const now=Date.now(),session=practicePublic({id:'new-attempt',sections:[section.id],current_section:0,drafts:{},results:{},reports:{},deadline_at:0,revision:1},bank,now);
 run.mockFetch(async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return Response.json(session);});
 await run("practiceAction({dataset:{action:'practice-launch'}})");
 assert.equal(calls.length,1);assert.equal(calls[0].body.action,'create');assert.equal(calls[0].body.mode,'practice');assert.equal(calls[0].body.skill,'reading');
 assert.equal(run('ui.practicePreflight'),null);assert.equal(run('ui.practiceSession.id'),'new-attempt');
});
test('review and finish advances a full Cambridge preview one skill at a time and keeps a failed transition retryable',async()=>{
 const run=renderer(),bank=FULL_EXAM_BANK.find(p=>p.id===cambridgeFocus.MASIRA_FOR_NIMA.referencePaperId),calls=[];
 const sections=examCenter.EXAM_SKILL_ORDER.map(skill=>bank.sections.find(s=>s.skill===skill));
 const preview=ids=>practicePublic({id:'source-preview-'+bank.id,sections:ids,current_section:0,drafts:{},results:{},reports:{},deadline_at:0,revision:1},bank);
 let unavailable=true;
 run.mockFetch(async(path,options)=>{
  const url=new URL(path,'https://app.test');assert.equal(url.pathname,'/preview-session');assert.equal(options.method,undefined);
  assert.equal(url.searchParams.get('exam'),bank.id);
  const skill=url.searchParams.get('skill');calls.push(skill);
  if(skill==='reading'&&unavailable){unavailable=false;return new Response(null,{status:503});}
  return Response.json(preview(sections.filter(s=>!skill||s.skill===skill).map(s=>s.id)));
 });
 run(`account.ready=true;account.registered=true;account.demo=true;state.profile.service='language';location.hash='#cambridge?exam=${bank.id}&tab=test';ui.practiceSourcePreview=true;ui.practiceLoaded=true;ui.practiceCatalogScope='cambridge:IELTS Academic';ui.practiceCatalog=${JSON.stringify({exams:[examMetadata(bank)],attempts:[]})};ui.practicePreflight={id:'${bank.id}',skill:'',mode:'exam',adjustment:5,step:'instructions'};
 const initialQuery=document.querySelector;document.querySelector=selector=>['#practice-form','.cambridge-player'].includes(selector)?null:initialQuery(selector);
 let reviewMarkup='';openDialog=(_,body)=>{reviewMarkup=body;};toast=()=>{};`);
 await run("practiceAction({dataset:{action:'practice-launch'}})");
 const attemptId=run('ui.practiceSession.id'),finish=()=>run("practiceAction({dataset:{action:'practice-finish'}})");
 assert.equal(run('ui.practiceSession.section.skill'),'listening');
 run("ui.practiceDraft.notes='Unfinished section';ui.practicePart='part-4';ui.practiceMobilePane='answers';practiceReviewDialog();");
 assert.match(run('reviewMarkup'),/ثبت و ادامه به Reading/);
 await finish();
 assert.equal(run('ui.practiceSession.section.skill'),'listening');
 assert.equal(run('ui.practiceDraft.notes'),'Unfinished section');
 assert.match(run('ui.practiceError'),/دوباره تلاش کن/);
 for(const section of sections.slice(1)){
  await finish();
  assert.equal(run('ui.practiceSession.id'),attemptId);
  assert.equal(run('ui.practiceSession.sections.length'),4);
  assert.equal(run('ui.practiceSession.section.skill'),section.skill);
  assert.equal(run('ui.practiceSession.deadline-ui.practiceSession.serverNow'),(section.seconds+(section.skill==='speaking'?0:300))*1000);
  assert.equal(run('ui.practicePart'),'');assert.equal(run('ui.practiceMobilePane'),'source');
  assert.equal(run('ui.practiceDraft.notes'),'');assert.equal(run('ui.practiceError'),'');
  assert.match(run("document.querySelector('#app').innerHTML"),new RegExp(`data-skill="${section.skill}"`));
  assert.match(run('location.hash'),/&tab=test$/);
 }
 run('practiceReviewDialog()');assert.match(run('reviewMarkup'),/پایان پیش‌نمایش/);
 await finish();assert.equal(run('ui.practiceSession'),null);assert.equal(run('location.hash'),'#cambridge');
 assert.deepEqual(calls,['','reading','reading','writing','speaking']);
});
test('printable exam results include every section and every key regardless of the on-screen review filter',()=>{
 const run=renderer(),bank=EXAM_BANK[0],sections=bank.sections.filter(s=>['reading','listening'].includes(s.skill));
 const results=Object.fromEntries(sections.map(s=>[s.id,markPractice(s,{answers:{[s.questions[0].id]:'<script>unsafe</script>'}})]));
 const session={id:'finished',title:bank.title,complete:true,sections:sections.map(s=>({id:s.id,skill:s.skill,title:s.title,count:s.questions.length})),results,reports:{},review:sections.map(s=>({section:publicSection(s),draft:{answers:{},notes:'',highlights:[]},transcripts:[]}))};
 run(`ui.practiceSession=${JSON.stringify(session)};ui.practiceResultSection='reading';ui.practiceResultFilter='unanswered';`);
 const screen=run('practiceResults(ui.practiceSession)'),print=run('practiceResults(ui.practiceSession,true)');
 assert.match(screen,/data-action="practice-result-key"/);assert.match(screen,/exam-result-section" hidden/);
 assert.doesNotMatch(print,/exam-result-section" hidden|data-action="practice-result-key"|<script>unsafe/);
 assert.match(print,/&lt;script&gt;unsafe&lt;\/script&gt;/);assert.equal((print.match(/class="exam-result-section"/g)||[]).length,2);
});
test('anonymous entry shows only login and signup choices until selected',()=>{
 const run=renderer();const html=run("account.ready=true;render();document.querySelector('#app').innerHTML");
 assert.match(html,/auth-entry-choices/);assert.match(html,/data-action="auth-login"/);assert.match(html,/data-action="auth-signup"/);assert.doesNotMatch(html,/<form|app-sidebar|demo-entry/);
 const login=run("account.mode='login';renderAuth();document.querySelector('#app').innerHTML");assert.match(login,/id="login-form"/);assert.match(login,/autocomplete="current-password"/);assert.doesNotMatch(login,/entry-visual|entry-split/);
 const signup=run("account.mode='signup';renderAuth();document.querySelector('#app').innerHTML");assert.match(signup,/data-signup-panel="identity"/);assert.doesNotMatch(signup,/entry-visual|entry-split/);
});
test('default entry automatically opens a guest workspace and keeps the sign-in page optional',async()=>{
 const run=renderer(),calls=[];
 const profile={...core.freshState().profile,name:'زبان‌آموز مهمان',service:'language'};
 const workspace={state:{...core.freshState(),profile},revision:1};
 run.mockFetch(async(path,options)=>{
  calls.push(path);
  if(path==='/api/auth'){
   assert.equal(JSON.parse(options.body).action,'guest');
   return Response.json({user:{userId:'guest:fixture',provider:'guest'},workspace});
  }
  if(path==='/api/session')return Response.json({user:null,workspace:null});
  return Response.json({});
 });
 await run('bootstrap()');
 assert.deepEqual(calls.slice(0,2),['/api/session','/api/auth']);
 assert.equal(run('account.registered&&isGuest()'),true);
 assert.match(run("document.querySelector('#app').innerHTML"),/href="\/\?account=1"/);
 const optional=renderer();
 optional("location.search='?account=1'");
 optional.mockFetch(async path=>{
  assert.equal(path,'/api/session?account=1');
  return Response.json({user:null,workspace:null});
 });
 await optional('bootstrap()');
 assert.equal(optional('account.registered'),false);
 assert.match(optional("document.querySelector('#app').innerHTML"),/ادامه بدون ورود/);
});
test('registration uses one form with account details and three inline service choices',()=>{
 const run=renderer();const html=run("account.draft.name='<script>bad</script>';signupContent()");
 assert.doesNotMatch(html,/data-step|signup-progress/);assert.match(html,/name="phone"/);assert.match(run("signupPanelFields('credentials',account.draft)"),/autocomplete="new-password"/);assert.equal((run("signupPanelFields('goal',account.draft)").match(/name="service"/g)||[]).length,3);assert.equal((html.match(/<form /g)||[]).length,1);
 assert.ok(html.includes('&lt;script&gt;'));assert.ok(!html.includes('<script>bad'));
});
test('the registration path includes only panels for the selected service',()=>{
 const run=renderer();for(const service of ['language','migration','both']){const panels=Array.from(run(`signupPanels({...account.draft,service:'${service}'})`));assert.equal(panels.includes('exam'),service!=='migration');assert.equal(panels.includes('resume'),service!=='language');assert.equal(panels.includes('finances'),service!=='language');}
});
test('returning to the goal choice preserves the draft and never stores the password',()=>{
 let stored;const run=renderer((key,value)=>{stored=value;});
 const snapshot=run("account.credentials={username:'sample',password:'test-only-password'};account.draft={...account.draft,username:'sample',service:'language',name:'QA Sample',phone:'+12025550123'};storeDraft();JSON.stringify(account.draft)");
 assert.ok(!snapshot.includes('test-only-password'));assert.ok(!stored.includes('test-only-password'));assert.ok(!stored.includes('password'));
 const html=run("account.step=2;account.draft.service='both';languageSignupFields(account.draft)+migrationSignupFields(account.draft)");assert.match(html,/name="exam"/);assert.match(html,/name="field"/);
});
test('level choices reveal an explicitly self-reported level without producing an exam score',()=>{
 const run=renderer();
 const known=run("account.draft={...account.draft,service:'language',levelMethod:'known',selfLevel:'B1'};signupPanelFields('level',account.draft)");
 assert.match(known,/خوداظهاری/);assert.match(known,/name="selfLevel" required/);assert.match(known,/value="B1" selected/);assert.doesNotMatch(known,/data-known-level hidden disabled/);
 const assess=run("account.draft.levelMethod='assess';signupPanelFields('level',account.draft)");assert.match(assess,/data-known-level hidden disabled/);
 assert.equal(run('account.draft.currentScore'),'');
});
test('AI UI shows configuration state and disables execution before a key exists',()=>{
 const run=renderer();const html=run("aiView()");assert.match(html,/در انتظار فعال‌سازی/);assert.match(html,/ai-run.*disabled/);assert.match(html,/جست‌وجوی استاد/);assert.match(html,/بورسیه و فاند/);
});
test('AI report cards escape model text and can save a sourced opportunity',()=>{
 const run=renderer();const html=run("aiReport({id:'report-1',task:'professors',createdAt:'2026-10-23',report:{summary:'<img src=x onerror=alert(1)>',items:[{title:'Professor',url:'https://uni.test/lab',whyFit:'ML',requirements:'Unknown',funding:'Unknown'}],sources:[],strengths:[],gaps:[],nextSteps:[]}})");
 assert.ok(!html.includes('<img src=x'));assert.match(html,/&lt;img/);assert.match(html,/save-ai-opportunity/);assert.match(html,/https:\/\/uni.test\/lab/);
});
test('demo skips the empty inline signup form without account creation or server requests',()=>{
 const run=renderer();
 const html=run("startDemo();advanceDemo();document.querySelector('#app').innerHTML");
 assert.match(html,/app-sidebar/);assert.match(html,/حالت آزمایشی/);assert.match(html,/بخش بعدی/);
 assert.equal(run('account.registered'),true);assert.equal(run('account.user'),null);
 assert.equal(run('location.search'),'?demo=1');assert.equal(run.network.length,0);
 assert.equal(run.stored.has('masira.signup.v3'),false);
});
test('demo blocks real account and AI APIs and saves edits only to its own session',async()=>{
 const run=renderer();run("startDemo();advanceDemo();state.profile.name='Edited Demo';saveAccount();");
 await run('flushSync()');await assert.rejects(run("api('/api/workspace',{method:'DELETE'})"),/آزمایشی/);
 await assert.rejects(run("api('/api/ai',{method:'POST'})"),/آزمایشی/);
 assert.equal(JSON.parse(run.stored.get(demo.DEMO_KEY)).state.profile.name,'Edited Demo');assert.equal(run.network.length,0);
 const html=run('accountSettings()');assert.match(html,/نسخه آزمایشی/);assert.doesNotMatch(html,/delete-account/);
});
test('reloading the demo link restores the local experiment without reading a signed-in account',async()=>{
 const first=renderer();first("startDemo();advanceDemo();state.savedResources=['sample'];saveAccount();");
 const reload=renderer(()=>{},first.stored);reload("location.search='?demo=1';location.hash='#resources';");await reload('bootstrap()');
 assert.equal(reload('account.demo'),true);assert.equal(reload('account.registered'),true);assert.equal(reload('state.savedResources[0]'),'sample');assert.equal(reload.network.length,0);
 assert.equal(reload('state.profile.phone'),'');assert.equal(reload('state.profile.username'),'');
});
test('the signup preview link opens the inline form even after a previous demo visit',async()=>{
 const first=renderer();first('startDemo();advanceDemo();');
 const run=renderer(()=>{},first.stored);run("location.search='?demo=1&signup=1';");await run('bootstrap()');
 assert.equal(run('account.registered'),false);assert.equal(run('account.demo'),true);
 assert.match(run("document.querySelector('#app').innerHTML"),/data-signup-panel="identity"/);assert.equal(run.network.length,0);
});
test('the exam menu offers exactly the three requested exams',()=>{
 const run=renderer();assert.deepEqual(Array.from(run('EXAMS')),['IELTS Academic','IELTS General Training','TOEFL iBT']);
 const html=run("account.draft.service='both';examSelector('آزمون',account.draft)");assert.doesNotMatch(html,/UKVI|Essentials|ITP|PTE|Duolingo/);
});

test('new registration and fresh demo have no preselected goal or expanded questions',()=>{
 const run=renderer();
 for(const expression of ["signupServiceChoices(account.draft)","startDemo();signupServiceChoices(account.draft)"]){const html=run(expression);assert.doesNotMatch(html,/name="service"[^>]*checked/);assert.doesNotMatch(html,/name="exam"|name="field"/);assert.equal((html.match(/class="service-panel"[^>]*hidden/g)||[]).length,3);}
});
test('signup uses a Persian phone example, a 10-hour slider and visible required study days',()=>{
 const run=renderer();const html=run("account.draft.service='language';signupPanelFields('identity',account.draft)+signupPanelFields('study',account.draft)");
 assert.match(html,/placeholder="۰۹۱۲۳۴۵۶۷۸۹"/);assert.doesNotMatch(html,/\+49|currentScore|نمره رسمی فعلی/);
 assert.match(html,/name="dailyMinutes" type="range" min="15" max="600"/);assert.match(html,/حداقل یک روز/);assert.doesNotMatch(html,/روزهای مطالعه.*اختیاری/);
});
test('migration form has three degrees, one complete country selector, matching currency and PDF/text inputs',()=>{
 const run=renderer();const html=run("account.draft={...account.draft,service:'migration',countryCode:'JP',budgetCurrency:'JPY'};migrationSignupFields(account.draft)");
 assert.match(html,/Bachelor’s degree/);assert.match(html,/Master’s degree/);assert.match(html,/PhD/);assert.doesNotMatch(html,/value="other"/);
 assert.match(html,/name="research"[^>]*required/);assert.match(html,/role="combobox"/);assert.match(html,/name="countryCode"/);assert.doesNotMatch(html,/multiple/);assert.match(html,/name="countryCode" value="JP"/);assert.match(html,/value="budgetCurrency"|name="budgetCurrency" value="JPY"/);assert.match(html,/name="budget"[^>]*required/);
 assert.match(html,/id="resume-pdf-file" accept=".pdf,application\/pdf"/);assert.match(html,/id="resume-text-panel"[^>]*hidden/);assert.match(html,/id="resume-txt-file"/);assert.match(run("signupPanelFields('destination',account.draft)"),/داشبورد/);
 assert.equal(run("countryMatches('').length"),249);assert.equal(run("countryMatches('اسرائیل').length"),0);assert.equal(run("countryMatches('Italy')[0].code"),'IT');
});
test('dashboard provides additional destinations while signup keeps a single main destination',()=>{
 const run=renderer();const html=run("state.profile={...state.profile,country:'Italy',countryCode:'IT',additionalCountries:['DE']};destinationCard()");
 assert.match(html,/additional-country/);assert.match(html,/add-destination/);assert.match(html,/remove-destination/);assert.match(html,/data-exclude="IT,DE"/);
});

test('reloading an unfinished demo keeps all goals closed until the user chooses',async()=>{
 const first=renderer();first('startDemo()');
 const reload=renderer(()=>{},first.stored);reload("location.search='?demo=1';");await reload('bootstrap()');
 assert.equal(reload('account.draft.service'),'');assert.equal(reload('account.registered'),false);assert.doesNotMatch(reload("document.querySelector('#app').innerHTML"),/name="service"[^>]*checked/);
});
test('study duration buttons clamp to 10 hours and update the visible value',()=>{
 const run=renderer();const result=run(`(()=>{const output={},attrs={},style={};const input={value:'590',form:{id:'plan-form'},style:{setProperty:(k,v)=>style[k]=v},setAttribute:(k,v)=>attrs[k]=v,closest:()=>({querySelector:()=>output})};setStudyTime(input,605);return {value:input.value,text:output.textContent,aria:attrs['aria-valuetext'],progress:style['--range-progress']};})()`);
 assert.equal(Number(result.value),600);assert.match(result.text,/۱۰ ساعت/);assert.equal(result.aria,result.text);assert.equal(result.progress,'100%');
});
test('changing to a different destination currency clears the old amount',()=>{
 const run=renderer();const result=run(`(()=>{const wrapper={};const form={elements:{countryCode:{value:'JP'},budgetCurrency:{value:'EUR'},budget:{value:'20000'}},querySelector:()=>wrapper};updateCountryForm(form);return {budget:form.elements.budget.value,html:wrapper.innerHTML};})()`);
 assert.equal(result.budget,'');assert.match(result.html,/name="budgetCurrency" value="JPY"/);
});
test('the entry screen has two branded panels and exactly two entry actions',()=>{
 const run=renderer();const html=run("account.mode='choose';renderAuth();document.querySelector('#app').innerHTML");assert.equal((html.match(/data-action=/g)||[]).length,2);assert.match(html,/entry-access/);assert.match(html,/entry-visual/);assert.match(html,/assets\/mark.svg/);assert.doesNotMatch(html,/<form/);
});
test('the sidebar has the same five destinations for all account paths',()=>{
 const run=renderer();
 const destinations=['dashboard','plan','resources','cambridge','migration'];
 for(const service of ['language','migration','both']){
  const html=run(`state.profile.service='${service}';shell('', 'dashboard')`);
  const nav=html.match(/<aside[^>]+id="sidebar"[\s\S]*?<nav>([\s\S]*?)<\/nav>/)[1];
  assert.deepEqual([...nav.matchAll(/href="#([^"]+)"/g)].map(match=>match[1]),destinations);
  assert.deepEqual([...nav.matchAll(/<span>([^<]+)<\/span>/g)].map(match=>match[1]),[
   'داشبورد من','برنامه مطالعه','کتابخانه منابع','تست و تمرین','مهاجرت من'
  ]);
  assert.doesNotMatch(run('dashboard()'),/دستیار هوشمند|کشف و ثبت فرصت/);
 }
});
test('the migration hub shows intake, saved reports and the correct tracking cases',()=>{
 const run=renderer();
 run(`account.ready=true;account.registered=true;account.demo=true;ui.aiLoaded=true;
  Object.assign(state.profile,{service:'both',name:'Candidate <A>',field:'Geology',countryCode:'IT',cv:'Candidate curriculum vitae',visaFunds:'21000',budgetCurrency:'EUR'});
  ui.aiReports=[{id:'analysis-id',task:'dashboard',createdAt:'2026-11-30',report:{summary:'Saved candidate assessment',items:[],sources:[]}}];
  state.opportunities=[
   {id:'application',kind:'program',title:'University application',stage:'saved'},
   {id:'supervisor',kind:'professor',title:'Supervisor follow-up',stage:'preparing'},
   {id:'award',kind:'funding',title:'Merit award',stage:'preparing'},
   {id:'visa',kind:'embassy',title:'Consular appointment',deadline:'2027-01-18',stage:'submitted'}
  ];
  location.hash='#migration';`);
 const intake=run('migrationView()');
 assert.deepEqual([...intake.matchAll(/href="#migration\?tab=([^"]+)"/g)].map(match=>match[1]),['profile','analysis','applications','funding','embassy']);
 assert.match(intake,/Candidate &lt;A&gt;|Geology/);
 assert.match(intake,/Candidate curriculum vitae/);
 assert.match(run("location.hash='#migration?tab=analysis';migrationView()"),/Saved candidate assessment/);
 const applications=run("location.hash='#applications';render();document.querySelector('#app').innerHTML");
 assert.equal(run('location.hash'),'#migration?tab=applications');
 assert.match(applications,/University application/);
 assert.match(applications,/Supervisor follow-up/);
 assert.doesNotMatch(applications,/Merit award|Consular appointment/);
 const funding=run("location.hash='#migration?tab=funding';migrationView()");
 assert.match(funding,/Merit award/);
 assert.doesNotMatch(funding,/University application|Consular appointment/);
 const embassy=run("location.hash='#migration?tab=embassy';migrationView()");
 assert.match(embassy,/Consular appointment/);
 assert.match(embassy,/datetime="2027-01-18"/);
 assert.match(embassy,/value="submitted" selected/);
 assert.doesNotMatch(embassy,/University application|Merit award/);
});
test('separate registration panels preserve earlier credentials without persisting the password',()=>{
 const run=renderer();const result=run(`(()=>{FormData=class{constructor(form){this.values=new Map(form.values)}[Symbol.iterator](){return this.values.entries()}has(k){return this.values.has(k)}get(k){return this.values.get(k)}getAll(k){return this.values.has(k)?[this.values.get(k)]:[]}};const form=values=>({values,dataset:{},querySelector:()=>null});captureSignup(form([['name','Sample User'],['phone','09123456789']]));captureSignup(form([['username','sample.user'],['password','test-only-password']]));captureSignup(form([['service','migration']]));storeDraft();return {name:account.draft.name,phone:account.draft.phone,username:account.credentials.username,password:account.credentials.password,draft:JSON.stringify(account.draft)};})()`);assert.equal(result.name,'Sample User');assert.equal(result.phone,'+989123456789');assert.equal(result.username,'sample.user');assert.equal(result.password,'test-only-password');assert.equal(result.draft.includes('test-only-password'),false);
});
test('four-skill assessment does not present the old grammar quiz as a full Cambridge assessment',()=>{
 const run=renderer();const html=run("state.profile.exam='IELTS General Training';assessmentView()");assert.match(html,/IELTS General Training/);for(const skill of ['Reading','Listening','Writing','Speaking'])assert.match(html,new RegExp(skill));assert.match(html,/language-create/);assert.match(html,/تألیفی/);assert.doesNotMatch(html,/data-action="start-assessment"|۲۰ سؤال/);
});
test('print reports include A4, the member name, provider and logo, and wait for assets',async()=>{
 const run=renderer();const html=run(`var printedReport={html:'',printed:false};window.open=()=>{let onload;return {document:{write:value=>printedReport.html=value,close:()=>onload(),fonts:{ready:Promise.resolve()}},addEventListener:(event,callback)=>onload=callback,focus:()=>{},print:()=>printedReport.printed=true}};location.origin='https://app.test';state.profile.name='Sample User';printDocument('گزارش مسیر','<p>Report body</p>');printedReport.html`);
 assert.match(html,/@page\{size:A4/);assert.match(html,/Sample User/);assert.match(html,/تهیه‌کننده: سامانه مسیرا/);assert.match(html,/assets\/mark.svg/);await Promise.resolve();assert.equal(run('printedReport.printed'),true);
});

test('migration users see preparation before any portal navigation and enter only with the completed dossier',async()=>{
 const run=renderer(),profile={...core.freshState().profile,service:'migration',name:'QA Member',countryCode:'DE',field:'Computer Science',research:'Software',budget:'10000',visaFunds:'20000',cv:'Relevant education and research. '.repeat(5)};let step=0,unblock;
 run.mockFetch(async(path,options)=>{
  if(path==='/api/session')return Response.json({user:{userId:'qa-member'},workspace:{state:{...core.freshState(),profile},revision:1},aiConfigured:true});
  if(path==='/api/resume')return Response.json({resume:null});
  if(path==='/api/preparation'&&!options.method)return Response.json({status:'pending',step:0});
  if(path==='/api/preparation'){step++;if(step===1)await new Promise(resolve=>{unblock=resolve;});return Response.json(step<4?{status:'pending',step}:{status:'complete',step:4,record:{id:'actual-report',task:'dashboard',createdAt:'2026-10-24',report:{summary:'Personalized dossier from the supplied inputs',items:[],sources:[],strengths:[],gaps:[],nextSteps:[]}}});}
  throw new Error('Unexpected '+path);
 });
 const pending=run('bootstrap()');while(!unblock)await new Promise(resolve=>setImmediate(resolve));
 assert.equal(run('account.portalPending'),true);assert.match(run("document.querySelector('#app').innerHTML"),/preparation-screen/);assert.doesNotMatch(run("document.querySelector('#app').innerHTML"),/app-sidebar/);
 run("location.hash='#assessment';render()");assert.match(run("document.querySelector('#app').innerHTML"),/preparation-screen/);unblock();await pending;
 assert.equal(run('account.portalPending'),false);run("location.hash='#dashboard';render()");assert.match(run("document.querySelector('#app').innerHTML"),/Personalized dossier/);assert.equal(step,4);
});
test('provider errors keep the user on preparation with saved progress and no automatic retry loop',async()=>{
 const run=renderer();let calls=0;
 run("account.ready=true;account.registered=true;account.user={userId:'qa'};state.profile.service='migration';");
 run.mockFetch(async(path,options)=>{calls++;return Response.json(options.method?{status:'error',step:2,error:{message:'Provider capacity',code:'provider_quota',retryAt:0}}:{status:'pending',step:2});});
 await run('prepareDashboard()');assert.equal(calls,2);assert.equal(run('account.portalPending'),true);assert.equal(run('ui.preparationStatus.step'),2);const html=run("document.querySelector('#app').innerHTML");assert.match(html,/Provider capacity/);assert.match(html,/preparation-retry/);assert.doesNotMatch(html,/app-sidebar/);
});
test('practice is separate from generated placement and exposes only real source links when the bank is empty',()=>{
 const run=renderer();run("ui.practiceCatalog={exams:[],attempts:[]}");const html=run('mockView()');assert.match(html,/ielts.org/);assert.doesNotMatch(html,/language-create|C18Test|Cambridge 19/);assert.match(html,/practice-bank-empty/);
 run("state.profile.exam='TOEFL iBT'");assert.match(run('mockView()'),/www.ets.org/);
});
test('the management entry appears in account settings for authenticated content administrators',()=>{
 const run=renderer();let html=run("account.ready=true;account.registered=true;account.demo=true;state.profile.service='language';location.hash='#settings';render();document.querySelector('#app').innerHTML");assert.doesNotMatch(html,/href="\/admin"/);
 html=run("account.demo=false;account.adminAccess=true;ui.aiLoaded=true;render();document.querySelector('#app').innerHTML");assert.match(html,/href="\/admin"/);
 const sidebar=html.match(/<aside[^>]+id="sidebar"[\s\S]*?<\/aside>/)[0];
 assert.doesNotMatch(sidebar,/href="\/admin"/);
 html=run("account.adminAccess=false;render();document.querySelector('#app').innerHTML");assert.doesNotMatch(html,/href="\/admin"/);
});
test('uploaded resources follow the exact selected exam, support file viewing and feed the study plan',()=>{
 const run=renderer();run("ui.resourceLoaded=true;ui.resourceEntries=[{id:'resource-1',title:'<img src=x onerror=bad>',exams:['IELTS Academic'],skill:'reading',publisher:'Test publisher',description:'Source text',pageCount:50,minutesPerPage:10,assets:[{id:'file-1',kind:'pdf',filename:'book.pdf',url:'/api/resources/files/file-1'}]},{id:'resource-2',title:'TOEFL only source',exams:['TOEFL iBT'],skill:'all',publisher:'Publisher',description:'Text',assets:[]}];state.profile.exam='IELTS Academic';");
 let html=run('resourcesView()');assert.match(html,/data-action="open-resource"/);assert.match(html,/data-action="select-resource"/);assert.doesNotMatch(html,/<img src=x|TOEFL only source/);
 html=run("state.profile.exam='TOEFL iBT';resourceCards()");assert.match(html,/TOEFL only source/);assert.doesNotMatch(html,/data-id="resource-1"/);
 run("state.profile.exam='IELTS Academic';state.studySources=[{id:'selection',libraryId:'resource-1',exam:state.profile.exam,title:'Book',skill:'reading',from:1,to:5,minutesPerPage:10}]");assert.match(run('sourceLibrary()'),/data-action="open-resource"/);assert.match(run('sourceLibrary()'),/ساخت برنامه از این منابع/);
});
test('the book reader puts the page, associated audio, response fields and lesson in reading order',()=>{
 const run=renderer();
 const index={
  firstExercise:2,chapters:[],tracks:[{id:'03',label:'Track 03',file:'/study-books/example/audio/03.mp3'}],
  pages:[
   {number:1,exercises:[]},
   {number:2,image:'/study-books/example/pages/002.webp',width:1270,height:1800,tracks:['03'],exercises:[
    {id:'e1',label:'تمرین ۱',prompt:'Choose the correct answer.',items:[{label:'1'},{label:'2',options:['A','B','C']}],lesson:{text:'راهنمای همین تمرین'}}
   ]}
  ]
 };
 const html=run(`(() => {const index=${JSON.stringify(index)};return renderBookReader({book:{book:'example',title:'Sample Book',publisher:'Source Publisher'},index,page:bookPage(index,'2'),answers:{'example:2:e1:i1':'<unsafe>'}},{esc,num,I});})()`);
 assert.match(html,/book-reader has-exercises/);
 assert.match(html,/\/study-books\/example\/pages\/002.webp/);
 assert.match(html,/example:2:e1:i1[^>]+value="&lt;unsafe&gt;"/);
 assert.match(html,/<option value="B"/);
 assert.ok(html.indexOf('data-book-audio-player')<html.indexOf('data-book-answer'));
 assert.ok(html.indexOf('راهنمای همین تمرین')>html.indexOf('data-book-answer'));
 assert.deepEqual(core.validateImport({...core.freshState(),bookAnswers:{'example:2:e1:i1':'an answer',unknown:'ignored'}},[]).bookAnswers,{'example:2:e1:i1':'an answer'});
});
test('Foundation follows the printed activity boundaries and offers voice for the actual speaking tasks',()=>{
 const run=renderer();
 const index=JSON.parse(readFileSync(new URL('../public/study-books/mindset-foundation/index.json',import.meta.url),'utf8'));
 const first=index.pages.find(page=>page.sourcePage===11);
 assert.deepEqual(first.exercises.map(exercise=>[exercise.id,exercise.items.length,exercise.speaking||'']),[
  ['e101',5,''],['e102',0,'pair']
 ]);
 assert.notEqual(first.exercises[0].lesson.example,first.exercises[1].lesson.example);
 assert.equal(first.exercises[1].lesson.teacherPage,8);
 const printedPage=index.pages.find(page=>page.sourcePage===14);
 assert.deepEqual(printedPage.exercises.map(exercise=>exercise.items.length),[7,3,4,1]);
 const peerFeedback=index.pages.find(page=>page.sourcePage===17).exercises.find(exercise=>exercise.id==='e120');
 assert.equal(peerFeedback.speaking,'pair');
 assert.equal(peerFeedback.items.length,6);
 assert.deepEqual(peerFeedback.items[0].options,['Yes','No']);
 const example=run(`(() => {const index=${JSON.stringify({pages:[first],chapters:[],tracks:[]})};
  return renderBookReader({book:{book:'mindset-foundation',title:'Foundation',publisher:'Cambridge'},index,page:index.pages[0],answers:{}},{esc,num,I});})()`);
 assert.match(example,/data-book-voice="mindset-foundation:11:e102"/);
 assert.doesNotMatch(example,/data-book-voice="mindset-foundation:11:e101"/);
 assert.equal((example.match(/data-book-answer=/g)||[]).length,5);
 assert.doesNotMatch(example,/mindset-foundation-teacher&amp;page=8/);
});
test('Level 1 distinguishes checklist answers, written blanks and speaking cues',()=>{
 const run=renderer();
 const index=JSON.parse(readFileSync(new URL('../public/study-books/mindset-1/index.json',import.meta.url),'utf8'));
 const at=number=>index.pages.find(page=>page.sourcePage===number);
 const first=at(9);
 assert.deepEqual(first.exercises.map(exercise=>[exercise.id,exercise.items.length,exercise.speaking||'']),[
  ['e101',0,'pair'],['e102',5,'']
 ]);
 assert.equal(at(16).exercises.find(exercise=>exercise.id==='e110').items.length,12);
 assert.equal(at(20).exercises.find(exercise=>exercise.id==='e101').cues.length,6);
 const checklist=at(22).exercises.find(exercise=>exercise.id==='e107');
 assert.equal(checklist.items.length,6);
 assert.match(checklist.items[0].label,/^2\b/);
 assert.deepEqual(at(112).exercises.map(exercise=>exercise.items.map(item=>item.label)),[
  ['1','2','3','4','5','6','7','8'],['9','10','11','12','13','14','15']
 ]);
 assert.equal(at(114).exercises.find(exercise=>exercise.id==='e104').items.length,11);
 assert.equal(at(132).exercises[0].items.length,9);
 assert.equal(at(166).exercises[0].cues.length,8);
 assert.deepEqual(at(37).tracks,['16','17']);
 assert.deepEqual(at(75).tracks,[]);
 assert.deepEqual(at(164).tracks,['70','71']);
 const reading=run(`(() => {const index=${JSON.stringify({pages:[first],chapters:[],tracks:[]})};
  return renderBookReader({book:{book:'mindset-1',title:'Level 1',publisher:'Cambridge'},index,page:index.pages[0],
   answers:{'mindset-1:9:e102:i1':'1'}},{esc,num,I});})()`);
 assert.equal((reading.match(/type="checkbox"/g)||[]).length,5);
 assert.match(reading,/id="mindset-1:9:e102:i1"[^>]+\bchecked\b/);
 assert.match(reading,/data-book-voice="mindset-1:9:e101"/);
 assert.doesNotMatch(reading,/data-book-voice="mindset-1:9:e102"/);
 assert.doesNotMatch(reading,/mindset-1-teacher&amp;page=12/);
});
test('all Mindset levels display only the audio assigned to the open page',()=>{
 const run=renderer();
 for(const [slug,readingPage,listeningPage,expected] of [
  ['mindset-foundation',25,17,['01','02']],
  ['mindset-1',9,18,['03','04','05','06','07']],
  ['mindset-2',9,23,['03','04','05']]
 ]){
  const {pages,tracks,audioByPage}=JSON.parse(readFileSync(new URL('../public/study-books/'+slug+'/index.json',import.meta.url),'utf8'));
  const book={book:slug,title:'Mindset for IELTS',publisher:'Cambridge'};
  const view=number=>{
   const page=pages.find(candidate=>candidate.number===number);
   const props={book,index:{pages:[page],chapters:[],tracks,audioByPage},page,answers:{}};
   return run(`renderBookReader(${JSON.stringify(props)},{esc,num,I})`);
  };
  assert.doesNotMatch(view(readingPage),/data-book-show-audio|data-book-audio-player|data-book-track/);
  const listening=view(listeningPage);
  assert.match(listening,/data-book-show-audio/);
  assert.deepEqual([...listening.matchAll(/<option value="\/study-books\/[^"]+\/audio\/(\d+)\.mp3">/g)].map(match=>match[1]),expected);
  assert.ok(listening.indexOf('data-book-audio-player')<listening.indexOf('data-book-answer'));
  if(slug==='mindset-foundation'){
   for(const [number,ids] of [[51,['06']],[52,['07']],[83,['13']],[106,['17']],[118,['18','19']],[120,['20']]]){
    assert.deepEqual(pages.find(page=>page.number===number).tracks,ids);
   }
  }
 }
});
test('the two student books leave question text on the source page and expose its answer positions',()=>{
 const run=renderer();
 const read=slug=>JSON.parse(readFileSync(new URL('../public/study-books/'+slug+'/index.json',import.meta.url),'utf8'));
 const foundation=read('mindset-foundation');
 const levelOne=read('mindset-1');
 const at=(index,n)=>index.pages.find(page=>page.number===n);
 const activity=(index,n,id)=>at(index,n).exercises.find(exercise=>exercise.id===id);
 assert.deepEqual(at(foundation,25).exercises.map(e=>e.items.length),[12,9,7]);
 assert.deepEqual(activity(foundation,25,'e111').items.map(i=>i.label),['1','2','3','4','5','6a','6b','7','8']);
 assert.equal(activity(foundation,38,'e108').items.length,28);
 assert.equal(activity(foundation,54,'e117').items.length,16);
 assert.equal(activity(foundation,118,'e110').items.length,13);
 assert.deepEqual(at(foundation,123).exercises.map(e=>e.items.length),[10,9]);
 assert.equal(activity(levelOne,41,'e103').items.length,7);
 assert.equal(activity(levelOne,55,'e102').items.length,13);
 assert.equal(activity(levelOne,120,'e107').items.length,4);
 for(const [book,index,n] of [
  ['mindset-foundation',foundation,25],['mindset-1',levelOne,9]
 ]){
  const page=at(index,n);
  const props={book:{book,title:'Mindset for IELTS',publisher:'Cambridge'},
   index:{pages:[page],chapters:[],tracks:[],questionsInBook:index.questionsInBook},page,answers:{}};
  const html=run(`renderBookReader(${JSON.stringify(props)},{esc,num,I})`);
  assert.match(html,/data-questions-in-book/);
  assert.match(html,/book-page-frame/);
  assert.match(html,/book-lesson/);
  assert.match(html,/type="checkbox"/);
  assert.doesNotMatch(html,/book-exercise-prompt|book-item-text|book-speaking-cues/);
 }
});
test('the immersive player shows one part at a time, with part navigation and saved notes',()=>{
 const run=renderer();run("account.demo=true;account.registered=true;applyPractice(demoPracticeSession('IELTS Academic'));ui.practiceDraft.answers['demo-q1']='roof';ui.practiceDraft.flags['demo-q4']=true;ui.practiceDraft.notes='Keep my note';ui.practiceNotesOpen=true;");
 let html=run('practicePlayer()');assert.match(html,/data-exam-splitter/);assert.match(html,/data-action="practice-review"/);assert.match(html,/Keep my note/);assert.match(html,/name="demo-q1" value="roof"/);assert.doesNotMatch(html,/name="demo-q4"/);assert.match(html,/data-part="part-2"/);assert.doesNotMatch(html,/data-question="demo-q4"/);
 html=run("ui.practicePart='part-2';practicePlayer()");assert.match(html,/select name="demo-q4"/);assert.doesNotMatch(html,/name="demo-q1"/);assert.match(html,/1 of 6 answered/);
});
test('highlight rendering escapes source text and keeps only valid character ranges',()=>{
 const run=renderer();const html=run("practiceHighlightedText({id:'p',text:'<script>not executable</script>'},{highlights:[{materialId:'p',start:0,end:8}]})");assert.match(html,/<mark /);assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>/);
});
test('a timed speaking finish waits for final audio then automatically requests its real assessment',async()=>{
 const run=renderer(),calls=[];run("account.ready=true;account.registered=true;account.user={userId:'speaker'};account.aiConfigured=true;state.profile.service='language';location.hash='#mock';ui.practiceLoaded=true;const priorQuery=document.querySelector;document.querySelector=selector=>selector==='#practice-form'?null:priorQuery(selector);ui.practiceSession={id:'attempt',title:'Original speaking task',exam:'IELTS Academic',current:0,revision:1,deadline:Date.now()-1,serverNow:Date.now(),sections:[{id:'speaking',title:'Speaking',skill:'speaking',count:1}],section:{id:'speaking',title:'Speaking',skill:'speaking',seconds:120,materials:[],questions:[{id:'cue',type:'speaking',text:'Describe a place.'}]},draft:{answers:{},flags:{},notes:''},results:{},reports:{}};ui.practiceDraft=ui.practiceSession.draft;let resolveSpeech;speakingCapture={stop:()=>new Promise(resolve=>{resolveSpeech=resolve;}),cancel(){}};");
 run.mockFetch(async(url,options)=>{
  if(!options?.method)return Response.json({exams:[],attempts:[]});
  const multipart=options.body instanceof FormData,data=JSON.parse(multipart?options.body.get('data'):options.body);calls.push(data.action);
  if(data.action==='grade'){assert.equal(await options.body.get('audio').text(),'last spoken words');return Response.json({report:{skill:'speaking',score:6,criteria:[],summary:'Feedback',notice:'Practice'},revision:3});}
  assert.equal(data.action,'finish');return Response.json({id:'attempt',title:'Original speaking task',exam:'IELTS Academic',current:1,complete:true,revision:2,serverNow:Date.now(),deadline:0,section:null,sections:[{id:'speaking',title:'Speaking',skill:'speaking',count:1}],results:{speaking:{total:0}},reports:{}});
 });
 run('const finishing=finishPractice(true);');assert.deepEqual(calls,[]);run("resolveSpeech(new Blob(['last spoken words'],{type:'audio/webm'}));");await run('finishing');assert.deepEqual(calls,['finish','grade']);assert.equal(run("ui.practiceSession.reports.speaking.score"),6);
});
test('source note and summary completions place every answer inside the printed context and escape drafts',()=>{
 const run=renderer(),section=publicSection(EXAM_BANK[0].sections[1]);run('const sourceSection='+JSON.stringify(section)+';');
 const html=run("practiceQuestions(sectionParts(sourceSection)[0].questions,sourceSection,{answers:{'t1-reading-q1':'<img src=x onerror=bad>'},flags:{'t1-reading-q2':true}})");assert.match(html,/exam-native-completion/);assert.doesNotMatch(html,/<img src=x/);assert.match(html,/&lt;img/);
 for(let n=1;n<=13;n++)assert.equal((html.match(new RegExp('id="practice-q-t1-reading-q'+n+'"','g'))||[]).length,1);
 assert.equal((html.match(/class="exam-inline-answer(?: [^"]*)?"/g)||[]).length,7);assert.match(html,/data-practice-flag="t1-reading-q2"[^>]*checked/);
 const summary=run("practiceQuestions(sectionParts(sourceSection)[2].questions,sourceSection,{answers:{'t1-reading-q31':'H'},flags:{}})");assert.equal((summary.match(/class="exam-inline-answer(?: [^"]*)?"/g)||[]).length,6);assert.match(summary,/value="H" selected/);
});
test('all four Cambridge tests render every question exactly once as native controls across all parts',()=>{
 const run=renderer();for(const bank of EXAM_BANK)for(const source of bank.sections){const section=publicSection(source);run('ui.practiceSession={section:'+JSON.stringify(section)+'};');for(const part of practiceCore.sectionParts(section)){const questions=source.skill==='speaking'?part.questions:part.questions;const html=run('practiceQuestions('+JSON.stringify(questions)+','+JSON.stringify(section)+',{answers:{},flags:{}})');for(const q of questions)assert.equal((html.match(new RegExp('id="practice-q-'+q.id+'"','g'))||[]).length,1,q.id);assert.doesNotMatch(html,/<img|<iframe/);}}
});
test('every supplied Cambridge question retains exactly one interactive location after the revised import',()=>{
 const run=renderer();let count=0;
 for(const bank of FULL_EXAM_BANK.filter(isSuppliedCambridge))for(const source of bank.sections){
  const section=publicSection(source);run('ui.practiceSession={section:'+JSON.stringify(section)+'};');
  for(const part of practiceCore.sectionParts(section)){
   const html=run('practiceQuestions('+JSON.stringify(part.questions)+','+JSON.stringify(section)+',{answers:{},flags:{}})');
   for(const q of part.questions){assert.equal((html.match(new RegExp('id="practice-q-'+q.id+'"','g'))||[]).length,1,q.id);count++;}
   assert.doesNotMatch(html,/<iframe|(?:shared|academic|general)-page-\d+\.jpg/);
  }
 }
 assert.ok(count>8000);
});
test('the shared choose-two group keeps two numbered answer slots behind a single checkbox list',()=>{
 const run=renderer(),section=publicSection(EXAM_BANK[0].sections[0]),part=practiceCore.sectionParts(section)[2];const html=run('practiceQuestions('+JSON.stringify(part.questions)+','+JSON.stringify(section)+',{answers:{"t1-listening-q21":"B","t1-listening-q22":"D"},flags:{}})');assert.match(html,/data-practice-pair="t1-listening-q21,t1-listening-q22"/);assert.match(html,/type="hidden" name="t1-listening-q21" value="B"/);assert.match(html,/type="hidden" name="t1-listening-q22" value="D"/);assert.ok((html.match(/data-paired-option/g)||[]).length>=10);
});
test('Cambridge 1 Test 1 pictures select their own letter in printed order',()=>{
 const run=renderer(),paper=FULL_EXAM_BANK.find(p=>p.id==='cambridge-1-academic-test-1');
 const section=publicSection(paper.sections.find(s=>s.skill==='listening')),part=practiceCore.sectionParts(section)[0],q2=part.questions[1];
 const html=run('practiceQuestions('+JSON.stringify(part.questions)+','+JSON.stringify(section)+',{answers:{'+JSON.stringify(q2.id)+':"D"},flags:{}})');
 for(const n of [1,2,4,5]){
  const q=part.questions[n-1],markup=html.split('id="practice-q-'+q.id+'"')[1].split('</fieldset>')[0];
  const options=[...markup.matchAll(/data-picture-option="([A-D])"[\s\S]*?<input type="radio" name="([^"]+)" value="([A-D])"[^>]*>[\s\S]*?<img src="([^"]+)"/g)];
  assert.deepEqual(options.map(([,letter,id,value])=>[letter,id,value]),['A','B','C','D'].map(letter=>[letter,q.id,letter]));
  assert.deepEqual(options.map(match=>match[4]),q.options.map(option=>option.image));
  if(n===2){assert.match(markup,/<legend>.*Which picture shows the distinguishing features\?<\/span><\/legend>/);assert.match(markup,/value="D" checked/);}
 }
 assert.doesNotMatch(html,/<iframe|shared-page-\d+\.jpg/);
 assert.match(html,/wallet, pens and novel/);
});
test('Cambridge 1 renders each printed number once across all nine objective skills',()=>{
 const run=renderer();
 let count=0;
 for(const paper of FULL_EXAM_BANK.filter(p=>p.id.startsWith('cambridge-1-'))){
  for(const s of paper.sections.filter(s=>['reading','listening'].includes(s.skill))){
   const section=publicSection(s);
   for(const part of practiceCore.sectionParts(section)){
    const html=run('practiceQuestions('+JSON.stringify(part.questions)+','+JSON.stringify(section)+',{answers:{},flags:{}})');
    assert.doesNotMatch(html,/\[\[\d+\.2\]\]|\[\[blank\]\]|shared-page-\d+\.jpg|undefined|NaN|cliagiam|whenthey|weelchair/);
    for(const q of part.questions){
     assert.equal(html.split('id="practice-q-'+q.id+'"').length,2,q.id);
     assert.ok(html.includes('name="'+q.id+'"'),q.id);
     if(q.answerFieldCount===2)assert.equal(html.split('name="'+q.id+'-part2"').length,2);
     if(q.promptGroup?.image)assert.ok(html.includes(q.promptGroup.image));
     if(q.image)assert.ok(html.includes(q.image));
     if(q.options)for(const o of q.options)if(o.image)assert.ok(html.includes(o.image));
     count++;
    }
    if(html.includes('c1-academic-t2-listening-q31"'))assert.match(html,/data-practice-pair="c1-academic-t2-listening-q31,c1-academic-t2-listening-q32"/);
   }
  }
 }
 assert.equal(count,365);
});
test('Cambridge 1 printed headlines use one tick-three checklist and leave the example out of responses',()=>{
 const run=renderer(),paper=FULL_EXAM_BANK.find(p=>p.id==='cambridge-1-academic-test-1');
 const section=publicSection(paper.sections.find(s=>s.skill==='listening')),part=practiceCore.sectionParts(section)[1];
 const html=run('practiceQuestions('+JSON.stringify(part.questions)+','+JSON.stringify(section)+',{answers:{},flags:{}})');
 assert.match(html,/data-practice-pair="c1-academic-t1-listening-q11,c1-academic-t1-listening-q12,c1-academic-t1-listening-q13"/);
 assert.deepEqual([...html.matchAll(/data-paired-option value="([A-I])"/g)].slice(0,8).map(match=>match[1]),['A','C','D','E','F','G','H','I']);
});
test('Cambridge 8 Test 2 places the first five answers in the printed table above the separate diagram',()=>{
 const run=renderer(),paper=FULL_EXAM_BANK.find(p=>p.id==='cambridge-8-academic-test-2');
 const section=publicSection(paper.sections.find(s=>s.skill==='reading')),part=practiceCore.sectionParts(section)[0];
 const html=run('practiceQuestions('+JSON.stringify(part.questions)+','+JSON.stringify(section)+',{answers:{},flags:{}})');
 const table=html.split('<table class="exam-native-table">')[1].split('</table>')[0];
 for(const q of part.questions.slice(0,5))assert.ok(table.includes(`name="${q.id}"`),q.id);
 for(const q of part.questions.slice(5,8))assert.ok(!table.includes(`name="${q.id}"`),q.id);
 assert.ok(html.indexOf('</table>')<html.indexOf('<img src="'));
 assert.doesNotMatch(html,/<iframe|(?:shared|academic)-page-\d+\.jpg/);
});
test('Cambridge 1 Test 3 keeps the single-choice stem and visibly distinct A–D codes',()=>{
 const run=renderer(),paper=FULL_EXAM_BANK.find(p=>p.id==='cambridge-1-academic-test-3');
 const section=publicSection(paper.sections.find(s=>s.skill==='reading')),part=practiceCore.sectionParts(section)[0];
 const html=run('practiceQuestions('+JSON.stringify(part.questions)+','+JSON.stringify(section)+',{answers:{},flags:{}})');
 const q12=html.split('id="practice-q-'+part.questions[11].id+'"')[1].split('</fieldset>')[0];
 assert.deepEqual([...q12.matchAll(/type="radio"[^>]+value="([A-D])"[^>]*><b class="exam-option-code">([A-D])<\/b>/g)].map(([,value,code])=>[value,code]),['A','B','C','D'].map(code=>[code,code]));
});
test('Cambridge 21 flow chart uses individual matching controls inside the printed steps',()=>{
 const run=renderer(),paper=FULL_EXAM_BANK.find(p=>p.id==='cambridge-21-academic-test-2');
 const section=publicSection(paper.sections.find(s=>s.skill==='listening')),part=practiceCore.sectionParts(section)[2];
 const html=run('practiceQuestions('+JSON.stringify(part.questions)+','+JSON.stringify(section)+',{answers:{},flags:{}})');
 const chart=html.split('<ol class="exam-flow"')[1].split('</ol>')[0];
 for(const q of part.questions.slice(-4))assert.match(chart,new RegExp('<select name="'+q.id+'"'));
});
test('Cambridge 9 two printed blanks stay interactive and save as one numbered answer',()=>{
 const run=renderer(),paper=FULL_EXAM_BANK.find(p=>p.id==='cambridge-9-academic-test-2');
 const section=publicSection(paper.sections.find(s=>s.skill==='listening')),part=practiceCore.sectionParts(section)[1],q=part.questions[1];
 const html=run('practiceQuestions('+JSON.stringify(part.questions)+','+JSON.stringify(section)+',{answers:{},flags:{}})');
 assert.ok(html.includes(`name="${q.id}"`));
 assert.ok(html.includes(`name="${q.id}-part2"`));
 assert.doesNotMatch(html,/\[\[12\.2\]\]|acceptedAnswers/);
 const data=new FormData();data.set(q.id,'first');data.set(q.id+'-part2','second');
 assert.deepEqual(practiceCore.mergePracticeForm(section,{},data,[q.id],{}).answers[q.id],['first','second']);
});
test('a full speaking finish retains earlier question recordings and the final recording in separate multipart slots',async()=>{
 const run=renderer(),section=publicSection(EXAM_BANK[0].sections[3]),first=section.questions[0].id,last=section.questions.at(-1).id,calls=[];
 run(`account.ready=true;account.registered=true;account.user={userId:'speaker'};account.aiConfigured=true;state.profile.service='language';location.hash='#mock';ui.practiceLoaded=true;const queryBeforeVoice=document.querySelector;document.querySelector=selector=>selector==='#practice-form'?null:queryBeforeVoice(selector);ui.practiceSession={id:'full-speaking',title:'Source interview',exam:'IELTS Academic',current:0,revision:1,deadline:Date.now()+600000,serverNow:Date.now(),sections:[{id:'speaking',title:'Speaking',skill:'speaking',count:11}],section:${JSON.stringify(section)},draft:{answers:{},flags:{},notes:''},results:{},reports:{}};ui.practiceDraft=ui.practiceSession.draft;ui.practiceVoiceClips={'${first}':new Blob(['first answer'],{type:'audio/webm'})};ui.practiceQuestion='${last}';ui.practicePart='speaking-part-3';speakingCapture={stop:async()=>{ui.practiceVoiceClips['${last}']=new Blob(['last answer'],{type:'audio/webm'});return null;},cancel(){}};`);
 run.mockFetch(async(url,options)=>{if(!options?.method)return Response.json({exams:[],attempts:[]});const multipart=options.body instanceof FormData,data=JSON.parse(multipart?options.body.get('data'):options.body);calls.push(data.action);if(data.action==='grade'){assert.equal(await options.body.get('audio:'+first).text(),'first answer');assert.equal(await options.body.get('audio:'+last).text(),'last answer');assert.equal(options.body.get('audio'),null);return Response.json({report:{skill:'speaking',score:null,criteria:[],summary:'Feedback',notice:'Practice'},revision:3});}return Response.json({id:'full-speaking',title:'Source interview',exam:'IELTS Academic',current:1,complete:true,revision:2,serverNow:Date.now(),deadline:0,section:null,sections:[{id:'speaking',title:'Speaking',skill:'speaking',count:11}],results:{speaking:{total:0}},reports:{}});});
 await run('finishPractice()');assert.deepEqual(calls,['finish','grade']);assert.equal(run('Object.keys(ui.practiceVoiceClips).length'),0);
});
test('speaking controls separate cue-card preparation from recording and show one shared Part 1 timer',()=>{
 const run=renderer(),section=publicSection(EXAM_BANK[0].sections[3]);run(`ui.practiceSession={exam:'IELTS Academic',section:${JSON.stringify(section)},speakingClock:{parts:{}},mode:'exam'};ui.practicePart='speaking-part-2';ui.practiceQuestion='${section.questions[4].id}';`);
 let html=run(`practiceRecordingControls('${section.questions[4].id}')`);assert.match(html,/practice-speaking-prepare/);assert.match(html,/data-speaking-record disabled/);assert.match(html,/01:00/);
 run("ui.practiceSession.speakingClock={parts:{'speaking-part-2':{phase:'preparation',deadline:Date.now()-1}}};");html=run(`practiceRecordingControls('${section.questions[4].id}')`);assert.doesNotMatch(html,/data-speaking-record disabled/);assert.match(html,/دو دقیقه برای پاسخ داری/);
 run(`ui.practicePart='speaking-part-1';ui.practiceQuestion='${section.questions[0].id}';`);html=run(`practiceRecordingControls('${section.questions[0].id}')`);assert.match(html,/زمان مشترک/);assert.match(html,/05:00/);assert.doesNotMatch(html,/practice-speaking-prepare/);
});
test('recording a Part 1 answer uses the server remaining part time instead of a uniform two-minute cap',async()=>{
 const run=renderer(),section=publicSection(EXAM_BANK[0].sections[3]),qid=section.questions[0].id;
 run(`account.ready=true;account.registered=true;account.user={userId:'speaker'};account.aiConfigured=true;state.profile.service='language';location.hash='#mock';ui.practiceLoaded=true;ui.practicePart='speaking-part-1';ui.practiceQuestion='${qid}';ui.practiceSession={id:'timed-speaking',title:'Source interview',exam:'IELTS Academic',current:0,revision:1,mode:'exam',deadline:Date.now()+840000,serverNow:Date.now(),sections:[{id:'speaking',title:'Speaking',skill:'speaking',count:11}],section:${JSON.stringify(section)},draft:{answers:{},flags:{},notes:''},results:{},reports:{},speakingClock:{parts:{'speaking-part-1':{phase:'response',deadline:Date.now()+210000}}}};ui.practiceDraft=ui.practiceSession.draft;const beforeTimingQuery=document.querySelector;document.querySelector=selector=>selector==='#practice-form'?null:beforeTimingQuery(selector);navigator={mediaDevices:{getUserMedia:async()=>{}}};MediaRecorder=function(){};let captureDuration;createSpeakingCapture=()=>({cancel(){},start:async(ms)=>{captureDuration=ms;return true;}});`);
 const response=JSON.parse(run('JSON.stringify(ui.practiceSession)'));run.mockFetch(async(url,options)=>{const body=JSON.parse(options.body);assert.equal(body.action,'speaking-start');assert.equal(body.questionId,qid);assert.equal(body.step,'response');return Response.json({...response,revision:2,serverNow:Date.now()});});
 await run('recordLanguageAudio()');const duration=run('captureDuration');assert.ok(duration>209000&&duration<=210000,String(duration));assert.equal(run('ui.practiceSession.revision'),2);
});


test('one-screen dashboard shows candidate data, saved assessment and the tasks of the current date',()=>{
 const run=renderer();run("state.profile.service='language';");
 assert.match(run('dashboard()'),/href="#resources"[^>]*aria-label="انتخاب منبع"/);
 run("state.studySources=[{id:'selected-source',exam:state.profile.exam}];");
 assert.match(run('dashboard()'),/href="#plan"[^>]*aria-label="ساخت برنامهٔ مطالعه"/);
 const html=run(`state.profile.name='Candidate <img>';state.profile.levelMethod='known';state.profile.selfLevel='B1';
 const today=localISO();state.plan={exam:state.profile.exam,days:[{date:addDays(today,-1),tasks:[{id:'before',title:'Yesterday entry',minutes:20}]},{date:today,tasks:[{id:'real-task',title:'Study today',minutes:45}]}]};
 state.completed['real-task']=true;ui.dashboardOverview={exam:state.profile.exam,attempts:{total:9,completed:6,inProgress:3},assessment:{level:'B2',skills:[{skill:'writing',score:6.5,maxScore:9}]}};dashboard()`);
 assert.match(html,/Candidate &lt;img&gt;/);assert.match(html,/B2/);assert.match(html,/برآورد هوش مصنوعی/);
 assert.match(html,/Study today/);assert.match(html,/data-task="real-task" checked/);assert.match(html,/<progress[^>]+value="1" max="1"/);
 assert.match(html,/نوبت ثبت‌شده<\/dt><dd>۹<\/dd>/);assert.doesNotMatch(html,/Yesterday entry|<img>|B1/);
 run("state.profile.service='migration';");
 const migration=run('dashboard()');assert.match(migration,/href="#migration\?tab=applications"/);assert.doesNotMatch(migration,/href="#mock"|data-task="real-task"/);
});

test('quick navigation gives every account the same five accessible destinations',()=>{
 const run=renderer();
 for(const service of ['language','migration','both']){
  const nav=run(`state.profile.service='${service}';shell('', 'cambridge')`).match(/<nav class="bottom-nav"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/href="#([^"]+)"/g)].map(match=>match[1]),['dashboard','plan','resources','cambridge','migration']);
  assert.match(nav,/<a[^>]+href="#cambridge"[^>]+aria-label="تست و تمرین"[^>]+aria-current="page"/);
 }
});

test('the Masira for Nima catalog keeps its reference paper and opens other papers with the same setup',async()=>{
 const run=renderer(),paper=examMetadata(FULL_EXAM_BANK.find(p=>p.id===cambridgeFocus.MASIRA_FOR_NIMA.referencePaperId)),other=examMetadata(FULL_EXAM_BANK.find(p=>p.id==='cambridge-18-academic-test-1'));
 run(`account.ready=true;account.registered=true;account.demo=true;state.profile.service='language';state.profile.exam='TOEFL iBT';location.hash='#cambridge';ui.practiceCatalogScope='cambridge:IELTS Academic';ui.practiceLoaded=true;ui.practiceCatalog=${JSON.stringify({exams:[other,paper],attempts:[]})};`);
 const html=run("render();document.querySelector('#app').innerHTML");
 assert.match(html,/مسیرا برای نیما/);assert.match(html,/data-action="practice-cambridge-exam"/);assert.match(html,/باز کردن تست نمونه/);assert.match(html,/Cambridge IELTS 21 Academic · Test 3/);assert.match(html,/Cambridge IELTS 18 Academic · Test 1/);
 await run("practiceAction({dataset:{action:'practice-detail',id:'cambridge-18-academic-test-1'}})");
 const detail=run("document.querySelector('#app').innerHTML");
 assert.match(detail,/id="practice-start-form" data-exam="cambridge-18-academic-test-1"/);assert.match(detail,/name="skill" value="reading" checked/);assert.match(detail,/data-mode="practice"/);assert.match(detail,/data-mode="exam"/);
 await run("practiceAction({dataset:{action:'practice-detail-tab',tab:'statistics'}})");
 assert.match(run('location.hash'),/exam=cambridge-18-academic-test-1&tab=statistics/);
 assert.match(run("document.querySelector('#app').innerHTML"),/آمار تمرین‌های خودت/);
 assert.equal(run('state.profile.exam'),'TOEFL iBT');
});
test('Cambridge 1 highlights a requested clue only in practice and preserves the student’s own highlights',()=>{
 const run=renderer(),paper=FULL_EXAM_BANK.find(p=>p.id==='cambridge-1-academic-test-1');
 for(const section of paper.sections.slice(0,2)){
  const q=section.questions[0],evidence=practiceEvidence(paper,section,q.id);
  const check={sectionId:section.id,acceptedAnswers:q.acceptedAnswers,correct:true,evidence};
  run(`account.demo=false;location.hash='#cambridge';ui.practiceSession={mode:'practice',section:${JSON.stringify(publicSection(section))}};ui.practiceEvidenceId='${q.id}';ui.practiceChecks={'${q.id}':${JSON.stringify(check)}}`);
  const render="practiceCheckControls(ui.practiceSession.section.questions[0])";
  const html=run(render);
  assert.match(html,/class="cambridge-clue"/);
  assert.match(html,section.skill==='listening'?/buckles/:/stored fire/);
  if(section.skill==='reading'){
   const m=section.materials[0],start=evidence.ranges[0].start+3;
   const source=run(`practiceHighlightedText(ui.practiceSession.section.materials[0],{highlights:[{materialId:'${m.id}',start:${start},end:${start+6},note:'my note'}]})`);
   assert.match(source,/cambridge-clue/);assert.match(source,/data-practice-mark/);
  }
  run("ui.practiceSession.mode='exam'");
  assert.equal(run(render),'');assert.equal(run('activePracticeEvidence()'),undefined);
 }
});
test('Cambridge answer hints are absent in exam mode and context-only questions use source instructions',()=>{
 const run=renderer(),section=publicSection(EXAM_BANK[0].sections.find(s=>s.skill==='reading'));
 const question={...section.questions[0],id:'source-q',type:'text',text:'Enter the answer for this numbered item in the source task',sourceAnchor:{kind:'context-only',number:1},promptGroup:{id:'source-group',title:'Questions 1–4',text:'Complete the notes below. Write ONE WORD ONLY.'}};
 run(`location.hash='#cambridge';ui.practiceSession={mode:'practice',section:{...${JSON.stringify(section)},keyStatus:'available'}};`);
 let html=run(`practiceQuestion(${JSON.stringify(question)},0,{answers:{},flags:{},highlights:[]})`);
 assert.match(html,/Complete the notes/);assert.doesNotMatch(html,/Enter the answer for this numbered/);assert.match(html,/practice-check-answer/);
 html=run(`ui.practiceSession.mode='exam';practiceQuestion(${JSON.stringify(question)},0,{answers:{},flags:{},highlights:[]})`);assert.doesNotMatch(html,/practice-check-answer|practice-check-analysis/);
});

test('account reset clears Cambridge catalog and revealed-key caches before another login',()=>{
 const run=renderer();
 run("ui.practiceCatalogScope='cambridge:IELTS Academic';ui.practiceSessionOrigin='cambridge';ui.practiceLoading=true;ui.practiceChecks={q1:{acceptedAnswers:['private key']}};ui.practiceSourcePreview=true;resetAccountState();");
 assert.equal(run('ui.practiceCatalogScope'),'');assert.equal(run('ui.practiceLoading'),false);assert.equal(run('Object.keys(ui.practiceChecks).length'),0);assert.equal(run('ui.practiceSourcePreview'),false);
});

test('the source preview loads General Training when switching from Academic',async()=>{
 const run=renderer(),paper=examMetadata(FULL_EXAM_BANK.find(p=>p.id==='cambridge-5-general-test-a'));
 run("account.demo=true;location.hash='#cambridge';ui.cambridgeExam='IELTS General Training';ui.practiceSourcePreview=true;ui.practiceCatalogScope='cambridge:IELTS General Training';");
 const requests=[];run.mockFetch(async url=>{requests.push(url);return Response.json({exams:[paper],attempts:[]});});
 await run('loadPractice()');
 assert.deepEqual(requests,['/preview-catalog?exam=IELTS%20General%20Training']);
 assert.equal(run('ui.practiceCatalog.exams[0].id'),paper.id);
 assert.equal(run('ui.practiceError'),'');
});

test('mobile passage and answer tabs retain independent scroll positions without changing answers',async()=>{
 const run=renderer();
 run(`account.demo=true;ui.practiceSession=demoPracticeSession('IELTS Academic');ui.practiceDraft=ui.practiceSession.draft;ui.practiceDraft.answers['demo-q1']='roof';ui.practicePart='part-1';ui.practiceMobilePane='source';
 let sourcePane,answerPane,paneFocus='',renderedPane='source';
 const makePane=(name,initial=0)=>{let top=initial;const visible=()=>renderedPane===name;return {get scrollTop(){return visible()?top:0;},set scrollTop(value){if(visible())top=value;},getClientRects:()=>visible()?[{}]:[]};};
 sourcePane=makePane('source',420);answerPane=makePane('answers');
 render=()=>{renderedPane=ui.practiceMobilePane;sourcePane=makePane('source');answerPane=makePane('answers');};
 document.querySelector=selector=>selector==='.exam-source'?sourcePane:selector==='.exam-answers'?answerPane:selector.startsWith('.exam-mobile-switch ')?{focus(){paneFocus=ui.practiceMobilePane;}}:null;`);
 await run("practiceAction({dataset:{action:'practice-pane',pane:'answers'}})");
 run('answerPane.scrollTop=275;');
 await run("practiceAction({dataset:{action:'practice-pane',pane:'source'}})");
 assert.equal(run('sourcePane.scrollTop'),420);assert.equal(run('paneFocus'),'source');
 await run("practiceAction({dataset:{action:'practice-pane',pane:'answers'}})");
 assert.equal(run('answerPane.scrollTop'),275);assert.equal(run("ui.practiceDraft.answers['demo-q1']"),'roof');
});

test('question navigation preserves the passage within a part and focuses visible answer controls',()=>{
 const run=renderer();
 run(`account.demo=true;ui.practiceSession=demoPracticeSession('IELTS Academic');ui.practiceDraft=ui.practiceSession.draft;ui.practicePart='part-1';ui.practiceMobilePane='answers';
 let sourcePane={scrollTop:620},answerPane={scrollTop:160},answerFocused=false,pairedFocused=false,focusedSelector='';
 const pair={querySelector:()=>({focus(){pairedFocused=true;}})};
 const questionTarget={scrollIntoView(){},querySelector(selector){focusedSelector=selector;return ui.practiceQuestion==='demo-q3'?null:{focus(){answerFocused=true;}};},closest:()=>pair};
 render=()=>{sourcePane={scrollTop:0};answerPane={scrollTop:0};};
 document.querySelector=selector=>selector==='.exam-source'?sourcePane:selector==='.exam-answers'?answerPane:selector.startsWith('#practice-q-')?questionTarget:null;`);
 run("goPracticeQuestion('demo-q2')");assert.equal(run('sourcePane.scrollTop'),620);assert.equal(run('answerFocused'),true);
 assert.match(run('focusedSelector'),/type=hidden/);
 run("goPracticeQuestion('demo-q3')");assert.equal(run('pairedFocused'),true);assert.equal(run('sourcePane.scrollTop'),620);
 run("goPracticeQuestion('demo-q4')");assert.equal(run('sourcePane.scrollTop'),0);assert.equal(run('ui.practicePart'),'part-2');
});

test('real reviewed source sections offer practice checks without an invented available key-status flag',()=>{
 const run=renderer(),source=EXAM_BANK[0].sections.find(s=>s.skill==='reading'),available=publicSection(source),unavailable=publicSection({...source,keyStatus:'unavailable'});
 assert.equal(available.keyStatus,undefined);assert.ok(source.questions[0].acceptedAnswers.length);
 run(`account.demo=false;location.hash='#cambridge';ui.practiceSession={mode:'practice',section:${JSON.stringify(available)}};`);
 let html=run(`practiceQuestion(ui.practiceSession.section.questions[0],0,{answers:{},flags:{},highlights:[]})`);
 assert.match(html,/data-action="practice-check-answer"/);assert.match(html,/data-action="practice-check-analysis"/);
 assert.doesNotMatch(html,/acceptedAnswers|answerGroup/);
 html=run(`ui.practiceSession.section=${JSON.stringify(unavailable)};practiceQuestion(ui.practiceSession.section.questions[0],0,{answers:{},flags:{},highlights:[]})`);
 assert.doesNotMatch(html,/practice-check-answer|practice-check-analysis/);
 html=run(`ui.practiceSession={mode:'exam',section:${JSON.stringify(available)}};practiceQuestion(ui.practiceSession.section.questions[0],0,{answers:{},flags:{},highlights:[]})`);
 assert.doesNotMatch(html,/practice-check-answer|practice-check-analysis/);
});

test('choose-two source groups use one checkbox list for choice controls as well as matching controls',()=>{
 const run=renderer(),source=structuredClone(EXAM_BANK[1].sections.find(s=>s.skill==='reading')),first=source.questions.find(q=>q.answerGroup),group=source.questions.filter(q=>q.answerGroup===first.answerGroup);
 assert.equal(group.length,2);for(const q of group)q.type='choice';
 const section=publicSection(source),questions=section.questions.filter(q=>group.some(original=>original.id===q.id)),selected=questions[0].options.slice(0,2).map(o=>typeof o==='string'?o:o.value);
 run(`account.demo=true;ui.practiceSession={mode:'practice',section:${JSON.stringify(section)}};`);
 const html=run(`practiceQuestions(${JSON.stringify(questions)},ui.practiceSession.section,{answers:${JSON.stringify(Object.fromEntries(questions.map((q,i)=>[q.id,selected[i]])))},flags:{},highlights:[]})`);
 assert.equal((html.match(/data-practice-pair=/g)||[]).length,1);
 assert.equal((html.match(/data-paired-option/g)||[]).length,questions[0].options.length);
 assert.equal((html.match(/data-paired-option value="[^"]+" checked/g)||[]).length,2);
 assert.equal((html.match(/type="hidden" name=/g)||[]).length,2);
 assert.doesNotMatch(html,/type="radio"|acceptedAnswers|answerGroup/);
});

test('the Cambridge player presents selectable source text and native diagrams without book-page previews',()=>{
 const run=renderer(),section=publicSection(EXAM_BANK[0].sections.find(s=>s.skill==='reading'));
 section.materials[0].referenceImages=['/exam-assets/book-page.jpg'];section.materials[0].referenceOpen=true;section.materials[0].sourceLayout='original';
 section.questions[0].promptGroup={id:'source-text-only',title:'Questions 1–5',text:'Read the typed question and choose the answer.',sourceLayout:'original',referenceImages:['/exam-assets/book-question-page.jpg'],figure:Object.keys(sourceFigures.SOURCE_FIGURES)[0]};
 run(`account.demo=true;location.hash='#cambridge';applyPractice({...demoPracticeSession('IELTS Academic'),section:${JSON.stringify(section)}});`);
 const html=run('practicePlayer()');
 assert.match(html,/Read the typed question and choose the answer\./);assert.match(html,/<svg/);assert.match(html,/data-highlight-material=/);
 assert.doesNotMatch(html,/book-page\.jpg|book-question-page\.jpg|Original source pages|Selectable text|exam-source-references/);
});
