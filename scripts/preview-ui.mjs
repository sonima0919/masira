// UI-only preview. No real account, database, model or production service is connected.
import http from 'node:http';
import {createReadStream} from 'node:fs';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {EXAM_BANK} from '../content/exam-bank.mjs';
import {examMetadata,practicePublic} from '../lib/practice.mjs';
import {MASIRA_FOR_NIMA} from '../public/cambridge-focus.mjs';
import {isSuppliedCambridge,selectCambridgeExam} from '../content/cambridge-selection.mjs';
import {EXAM_SKILL_ORDER} from '../public/exam-center.mjs';
import {byteRange} from './local-runtime/server.mjs';
const root=fileURLToPath(new URL('../public/',import.meta.url));
const port=Number(process.env.MASIRA_PREVIEW_PORT||5180);
const papers=EXAM_BANK.filter(isSuppliedCambridge);
const paperById=new Map(papers.map(paper=>[paper.id,paper]));
const catalogFor=exam=>({exams:papers.filter(paper=>paper.exam===exam).map(examMetadata),attempts:[]});
const types={'.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.svg':'image/svg+xml','.png':'image/png','.ttf':'font/ttf','.json':'application/json','.mp3':'audio/mpeg','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.pdf':'application/pdf'};
const html=`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>پیش‌نمایش رابط مسیرا</title><link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/exam-player.css"><link rel="stylesheet" href="/ux-refresh.css"><link rel="stylesheet" href="/exam-center-refresh.css"><link rel="stylesheet" href="/cambridge-library.css"><link rel="stylesheet" href="/cambridge-player.css"></head><body><a class="skip-link" href="#main">رفتن به محتوای اصلی</a><div id="app"><div class="boot-screen">در حال آماده‌سازی پیش‌نمایش…</div></div><div id="toasts" aria-live="polite"></div><div id="dialog-root"></div><script type="module" src="/preview-app.mjs"></script></body></html>`;
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/preview-catalog'){
   res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(catalogFor(selectCambridgeExam(url.searchParams.get('exam')))));return;
  }
  if(url.pathname==='/preview-session'){
   const paper=paperById.get(url.searchParams.get('exam'));
   if(!paper){res.writeHead(404);res.end();return;}
   const skill=url.searchParams.get('skill'),sections=paper.sections.filter(s=>!skill||s.skill===skill).sort((a,b)=>EXAM_SKILL_ORDER.indexOf(a.skill)-EXAM_SKILL_ORDER.indexOf(b.skill));
   if(!sections.length){res.writeHead(404);res.end();return;}
   const session=practicePublic({id:'source-preview-'+paper.id,sections:sections.map(s=>s.id),current_section:0,drafts:{},results:{},reports:{},deadline_at:0,revision:1},paper);
   res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(session));return;
  }
  if(url.pathname.startsWith('/api/')){res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'این پیش‌نمایش فقط برای بررسی رابط است. ورود و ذخیرهٔ واقعی به اجرای بک‌اند نیاز دارد.'}));return;}
  if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});if(url.searchParams.get('builder')==='1'){res.end(html.replace('</head>','<link rel="stylesheet" href="/admin.css"><link rel="stylesheet" href="/exam-builder.css"></head>').replace('src="/preview-app.mjs"','src="/builder-preview.mjs"'));return;}res.end(html.replace('src="/preview-app.mjs"','src="/preview-app.mjs'+url.search+'"'));return;}

  if(url.pathname==='/builder-preview.mjs'){
   const admin=await readFile(path.join(root,'admin.mjs'),'utf8');
   res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(admin.replace(/boot\(\);\s*$/,"\n document.body.classList.add('builder-demo'); A.previewOnly=true; A.authenticated=true; A.user={username:'پیش‌نمایش'}; A.view='editor'; A.editor={draft:beginVisualBuilder({\"title\":\"نمونهٔ چیدمان — باغ شهری\",\"exam\":\"IELTS Academic\",\"skill\":\"reading\",\"sourceUrl\":\"\",\"visualBuilder\":true,\"nativePaper\":{\"sections\":[{\"id\":\"builder-demo-reading\",\"skill\":\"reading\",\"title\":\"Reading\",\"seconds\":3600,\"instructions\":\"\",\"materials\":[{\"id\":\"city-text\",\"title\":\"An urban garden\",\"text\":\"An urban garden can turn an empty lot into a shared space. Local residents grow vegetables and learn how to conserve water.\",\"builder\":{\"width\":\"half\",\"boxed\":true}},{\"id\":\"garden-text\",\"title\":\"Water and soil\",\"text\":\"A good garden plan can help plants survive dry weather. A layer of compost also improves the soil.\",\"builder\":{\"width\":\"half\",\"boxed\":false}},{\"id\":\"plan-text\",\"title\":\"Plan the space\",\"text\":\"Start with a small raised bed. Place the reading area under a tree.\",\"builder\":{\"width\":\"full\",\"boxed\":false}}],\"questions\":[{\"id\":\"demo-gap\",\"type\":\"text\",\"text\":\"A layer of [[blank]] can improve the soil.\",\"acceptedAnswers\":[],\"builder\":{\"standalone\":true}},{\"id\":\"demo-choice\",\"type\":\"choice\",\"text\":\"Which word is mentioned in the second block?\",\"options\":[{\"value\":\"A\",\"text\":\"Water\"},{\"value\":\"B\",\"text\":\"Snow\"}],\"acceptedAnswers\":[],\"builder\":{\"standalone\":true}}],\"parts\":[{\"id\":\"demo-part\",\"title\":\"Part 1\",\"instructions\":\"Read the passage and answer the questions.\",\"materialIds\":[\"city-text\",\"garden-text\",\"plan-text\"],\"questionIds\":[\"demo-gap\",\"demo-choice\"]}]}]}}),assets:[],status:'draft'}; render();"));return;
  }
  if(url.pathname==='/preview-app.mjs'){
   let source=await readFile(path.join(root,'app.mjs'),'utf8');
   // Demo uses the existing isolated demo implementation. Entry/login are render-only previews.
   source=source.replace(/bootstrap\(\);\s*$/,`const previewEntryUrl=new URL(location.href);
if(previewEntryUrl.searchParams.has('demo')){bootstrap();}else{account.ready=true;account.mode=previewEntryUrl.searchParams.get('screen')==='login'?'login':'choose';renderAuth();}`);
   const previewPaper=paperById.get(url.searchParams.get('paper')),previewSkill=url.searchParams.get('skill')||MASIRA_FOR_NIMA.defaultSkill,exam=previewPaper?.exam||selectCambridgeExam(url.searchParams.get('exam'));
   if(url.searchParams.get('catalog')==='cambridge')source+=`
if(account.demo){if(!account.registered)advanceDemo();ui.practiceSourcePreview=true;ui.cambridgeExam=${JSON.stringify(exam)};ui.practiceCatalogScope=${JSON.stringify('cambridge:'+exam)};ui.practiceSkill=MASIRA_FOR_NIMA.defaultSkill;ui.practiceCatalog=${JSON.stringify(catalogFor(exam))};ui.practiceLoaded=true;if(!previewEntryUrl.hash||${Boolean(previewPaper)})previewEntryUrl.hash='cambridge';history.replaceState(null,'',previewEntryUrl);render();}`;
   else if(url.searchParams.has('catalog'))source+=`
if(account.registered&&account.demo){ui.practiceCatalog=${JSON.stringify(catalogFor(exam))};ui.practiceLoaded=true;location.hash='mock';render();}`;
   else if(url.searchParams.get('demo')==='1')source+=`
if(account.demo&&previewEntryUrl.hash.split('?')[0]==='#cambridge'){
 if(!account.registered)advanceDemo();
 ui.practiceSourcePreview=true;ui.practiceLoaded=false;previewEntryUrl.searchParams.set('catalog','cambridge');history.replaceState(null,'',previewEntryUrl);render();
}`;
   if(previewPaper&&url.searchParams.get('catalog')==='cambridge'){
    const section=previewPaper.sections.find(s=>s.skill===previewSkill);
    if(section){const session=practicePublic({id:'source-preview-'+previewPaper.id,sections:[section.id],current_section:0,drafts:{},results:{},reports:{},deadline_at:0,revision:1},previewPaper),questionIndex=Number(url.searchParams.get('question'))-1,questionId=Number.isInteger(questionIndex)?section.questions[questionIndex]?.id:null;source+=`
ui.practiceSessionOrigin='cambridge';ui.practiceSelectedExam=${JSON.stringify(previewPaper.id)};applyPractice(${JSON.stringify(session)});render();${questionId?'goPracticeQuestion('+JSON.stringify(questionId)+');':''}`;}
   }
   res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end(source);return;
  }
  const target=path.resolve(root,'.'+decodeURIComponent(url.pathname));
  if(!target.startsWith(root)){res.writeHead(404);res.end();return;}
  const info=await stat(target);
  if(!info.isFile()){res.writeHead(404);res.end();return;}
  const range=byteRange(req.headers.range,info.size);
  if(range===false){res.writeHead(416,{'Content-Range':'bytes */'+info.size});res.end();return;}
  const headers={'Content-Type':types[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes','Content-Length':range?.length??info.size};
  if(range)headers['Content-Range']=`bytes ${range.start}-${range.end}/${info.size}`;
  res.writeHead(range?206:200,headers);
  if(req.method==='HEAD'){res.end();return;}
  const stream=createReadStream(target,range?{start:range.start,end:range.end}:undefined);
  res.on('close',()=>stream.destroy());
  stream.on('error',()=>res.destroy());
  stream.pipe(res);
 }catch{res.writeHead(404);res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log(`Masira UI preview: http://127.0.0.1:${port}\nDashboard: http://127.0.0.1:${port}/?demo=1\nSignup: http://127.0.0.1:${port}/?demo=1&signup=1\nUI only; no real backend is connected.`));

