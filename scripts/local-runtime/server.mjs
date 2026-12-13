import {byteRange} from '../../lib/http-range.mjs';
export {byteRange};
import http from 'node:http';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFile,readdir,stat,realpath,mkdir,writeFile} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import path from 'node:path';
import {Readable} from 'node:stream';
import {randomBytes,createHash} from 'node:crypto';
import {openLocalDatabase} from './database.mjs';
import {LocalBucket} from './bucket.mjs';
import {configureBindings} from './env.mjs';
import {withRequest} from './request-context.mjs';
const PROJECT_ROOT=fileURLToPath(new URL('../../',import.meta.url));
const MAX_REQUEST_BYTES=32*1024*1024;
const mime={'.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.ico':'image/x-icon','.ttf':'font/ttf','.woff':'font/woff','.woff2':'font/woff2','.pdf':'application/pdf','.mp3':'audio/mpeg','.wav':'audio/wav','.m4a':'audio/mp4','.mp4':'video/mp4','.webm':'audio/webm','.ogg':'audio/ogg','.txt':'text/plain; charset=utf-8'};
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export function parseEnvironment(source){
 const entries={};for(const line of source.split(/\r?\n/)){
  const match=line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);if(!match)continue;
  let value=match[2];if(value.startsWith('"')&&value.endsWith('"')){try{value=JSON.parse(value);}catch{throw new Error('Invalid double-quoted environment value: '+match[1]);}}
  else if(value.startsWith("'")&&value.endsWith("'"))value=value.slice(1,-1);
  else value=value.replace(/\s+#.*$/,'');entries[match[1]]=value;
 }return entries;
}
async function routeFiles(directory){const files=[];for(const entry of await readdir(directory,{withFileTypes:true})){const filename=path.join(directory,entry.name);if(entry.isDirectory())files.push(...await routeFiles(filename));else if(entry.name==='route.ts'||entry.name==='route.mjs')files.push(filename);}return files;}
async function loadRoutes(projectRoot,quiet){
 const base=path.join(projectRoot,'app/api'),routes=[];
 // A source-only checkout may omit the exam bank and textbook datasets.
 // Keep independent routes usable, but never mask missing application code.
 const missing=new Set();
 async function load(url){
  try{return await import(url);}
  catch(error){
   if(error.code!=='ERR_MODULE_NOT_FOUND'||!error.url?.startsWith('file:'))throw error;
   const relative=path.relative(projectRoot,fileURLToPath(error.url)).split(path.sep).join('/');
   if(!relative.startsWith('content/')&&!relative.startsWith('public/study-books/'))throw error;
   missing.add(relative);
   return null;
  }
 }
 const audit=await load(new URL('../audit-source-assets.mjs',import.meta.url));
 audit?.auditSourceAssets();
 for(const filename of await routeFiles(base)){
  const parts=path.relative(base,path.dirname(filename)).split(path.sep).filter(Boolean),names=[];
  const expression=parts.map(part=>{const match=part.match(/^\[([A-Za-z0-9_]+)\]$/);if(match){names.push(match[1]);return '([^/]+)';}return part.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}).join('/');
  // An old manifest cannot establish readiness when the audit could not run.
  const handlers=!audit&&expression==='health'?null:await load(pathToFileURL(filename));
  routes.push({expression:new RegExp('^/api/'+expression+'/?$'),names,handlers,dynamic:names.length});
 }
 if(!quiet&&missing.size)console.warn('Missing study content. Affected local API routes return 503:',[...missing].join(', '));
 return routes.sort((a,b)=>a.dynamic-b.dynamic);
}
function page(admin=false){return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${admin?'مدیریت maseera':'مسیرا | زبان و پذیرش تحصیلی'}</title><meta name="description" content="برنامه شخصی زبان، منابع، آزمون و مسیر تحصیلی"><link rel="icon" href="/assets/masira.svg">${['styles','theme','exam-player','ux-refresh','exam-center-refresh','cambridge-library','cambridge-player',...(admin?['admin','exam-builder']:[])].map(name=>`<link rel="stylesheet" href="/${name}.css">`).join('')}</head><body><a class="skip-link" href="#main">رفتن به محتوای اصلی</a><div id="app"><div class="boot-screen" role="status">در حال آماده‌سازی مسیرا…</div></div><div id="toasts" aria-live="polite"></div><div id="dialog-root"></div><script type="module" src="/${admin?'admin':'app'}.mjs"></script></body></html>`;}
async function publicResponse(request,publicRoot){
 let pathname;try{pathname=decodeURIComponent(new URL(request.url).pathname);}catch{return json({error:'Invalid path'},400);}
 if(pathname.includes('\\')||pathname.split('/').some(part=>part==='..'||part.startsWith('.'))||pathname.includes('\0'))return json({error:'Not found'},404);
 const candidate=path.resolve(publicRoot,'.'+pathname);if(!candidate.startsWith(publicRoot+path.sep))return json({error:'Not found'},404);
 let filename,info;try{filename=await realpath(candidate);info=await stat(filename);}catch(error){if(['ENOENT','ENOTDIR'].includes(error.code))return json({error:'Not found'},404);throw error;}
 if(!filename.startsWith(publicRoot+path.sep)||!info.isFile())return json({error:'Not found'},404);
 const headers={'Content-Type':mime[path.extname(filename).toLowerCase()]||'application/octet-stream','Content-Length':String(info.size),'Accept-Ranges':'bytes','Cache-Control':'no-cache','Last-Modified':info.mtime.toUTCString(),'X-Content-Type-Options':'nosniff'};
 const range=byteRange(request.headers.get('range'),info.size);if(range===false)return new Response(null,{status:416,headers:{...headers,'Content-Length':'0','Content-Range':'bytes */'+info.size}});
 if(range){headers['Content-Range']=`bytes ${range.start}-${range.end}/${info.size}`;headers['Content-Length']=String(range.length);}
 const body=request.method==='HEAD'||!info.size?null:Readable.toWeb(createReadStream(filename,range?{start:range.start,end:range.end}:undefined));
 return new Response(body,{status:range?206:200,headers});
}
async function incomingBody(incoming){
 if(Number(incoming.headers['content-length'])>MAX_REQUEST_BYTES){const error=new Error('Request too large');error.status=413;throw error;}
 const chunks=[];let size=0;for await(const chunk of incoming){size+=chunk.length;if(size>MAX_REQUEST_BYTES){const error=new Error('Request too large');error.status=413;throw error;}chunks.push(chunk);}return Buffer.concat(chunks);
}
async function writeResponse(outgoing,response,head=false){
 outgoing.statusCode=response.status;for(const [key,value] of response.headers)if(key!=='set-cookie')outgoing.setHeader(key,value);
 const cookies=response.headers.getSetCookie();if(cookies.length)outgoing.setHeader('Set-Cookie',cookies);
 outgoing.setHeader('X-Content-Type-Options','nosniff');outgoing.setHeader('Referrer-Policy','same-origin');
 if(head||!response.body){outgoing.end();return;}
 const stream=Readable.fromWeb(response.body);outgoing.on('close',()=>stream.destroy());stream.on('error',()=>outgoing.destroy());stream.pipe(outgoing);
}
async function activation(dataDirectory,settings){
 if(settings.ADMIN_SETUP_TOKEN_SHA256)return {digest:settings.ADMIN_SETUP_TOKEN_SHA256,path:null};
 const filename=path.join(dataDirectory,'admin-activation.json');let data;
 try{data=JSON.parse(await readFile(filename,'utf8'));if(!/^[a-f0-9]{64}$/.test(data.token))throw new Error('Invalid local activation file');}
 catch(error){if(error.code!=='ENOENT')throw error;data={token:randomBytes(32).toString('hex'),purpose:'One-time activation of the local Masira owner administration. Open /admin and choose your administrator username and password.'};await writeFile(filename,JSON.stringify(data,null,2),{mode:0o600,flag:'wx'});}
 return {digest:createHash('sha256').update(data.token).digest('hex'),path:filename};
}
export async function startServer({projectRoot=PROJECT_ROOT,dataDirectory=process.env.MASIRA_DATA_DIR,port=Number(process.env.MASIRA_PORT||5182),host='127.0.0.1',quiet=false,environment=process.env}={}){
 if(host!=='127.0.0.1'&&host!=='::1')throw new Error('The local backend binds to loopback only. Use the Worker deployment for public hosting.');
 projectRoot=await realpath(projectRoot);dataDirectory=path.resolve(dataDirectory||path.join(projectRoot,'.private/local'));
 const publicRoot=await realpath(path.join(projectRoot,'public'));if(dataDirectory===publicRoot||dataDirectory.startsWith(publicRoot+path.sep))throw new Error('Private data cannot be placed in public');
 await mkdir(dataDirectory,{recursive:true,mode:0o700});
 let privateSettings={};try{privateSettings=parseEnvironment(await readFile(path.join(projectRoot,'.dev.vars'),'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
 const settings=Object.fromEntries(['AI_PROVIDER','AI_TRIAL_ENABLED','OPENAI_API_KEY','OPENAI_MODEL','GEMINI_API_KEY','GEMINI_MODEL','GEMINI_ASSESSMENT_MODEL','ADMIN_SETUP_TOKEN_SHA256'].map(key=>[key,environment[key]??privateSettings[key]??'']));
 // This runner has no authenticated proxy, so forwarded identity cannot be trusted.
 settings.TRUST_CHATGPT_AUTH_HEADERS='false';
 settings.AI_PROVIDER ||= 'openai';settings.AI_TRIAL_ENABLED ||= 'true';
 const db=openLocalDatabase(path.join(dataDirectory,'masira.sqlite'),path.join(projectRoot,'drizzle'));
 try{
  const ownerActivation=await activation(dataDirectory,settings);settings.ADMIN_SETUP_TOKEN_SHA256=ownerActivation.digest;
  const bucket=new LocalBucket(path.join(dataDirectory,'objects'));configureBindings({...settings,DB:db,BUCKET:bucket});
  const routes=await loadRoutes(projectRoot,quiet);
  const server=http.createServer(async(incoming,outgoing)=>{
   try{
    const address=server.address(),actualPort=typeof address==='object'?address.port:port;
    const requestHost=incoming.headers.host||`127.0.0.1:${actualPort}`;
    if(![`127.0.0.1:${actualPort}`,`localhost:${actualPort}`,`[::1]:${actualPort}`].includes(requestHost)){await writeResponse(outgoing,json({error:'Invalid host'},400));return;}
    const headers=new Headers();for(const [name,value] of Object.entries(incoming.headers))if(value!==undefined&&!name.startsWith('oai-authenticated-')&&!['cf-connecting-ip','x-forwarded-for','x-forwarded-host','x-forwarded-proto'].includes(name))headers.set(name,Array.isArray(value)?value.join(', '):value);
    headers.set('cf-connecting-ip',incoming.socket.remoteAddress||'127.0.0.1');
    const method=incoming.method||'GET',url=new URL(incoming.url||'/',`http://${requestHost}`);
    const body=['GET','HEAD'].includes(method)?undefined:await incomingBody(incoming);
    const request=new Request(url,{method,headers,...(body?{body}:{} )});
    const response=await withRequest(request,async()=>{
     if(url.pathname==='/api'||url.pathname.startsWith('/api/')){
      const route=routes.find(route=>route.expression.test(url.pathname));if(!route)return json({error:'مسیر API پیدا نشد.',code:'not_found'},404);
      if(!route.handlers)return json({error:'فایل‌های آموزشی مورد نیاز این بخش در دسترس نیستند.',code:'study_content_unavailable'},503);
      const handler=route.handlers[method==='HEAD'?'GET':method];if(typeof handler!=='function')return new Response(null,{status:405,headers:{Allow:Object.keys(route.handlers).filter(key=>/^(GET|POST|PUT|DELETE|PATCH|OPTIONS)$/.test(key)).join(', ')}});
      const match=url.pathname.match(route.expression),params=Object.fromEntries(route.names.map((name,index)=>[name,decodeURIComponent(match[index+1])]));
      return handler(request,{params:Promise.resolve(params)});
     }
     if(!['GET','HEAD'].includes(method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
     if(url.pathname==='/'||url.pathname==='/admin'||url.pathname==='/admin/')return new Response(page(url.pathname.startsWith('/admin')),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
     return publicResponse(request,publicRoot);
    });
    if(!(response instanceof Response))throw new Error('Route did not return a Response');await writeResponse(outgoing,response,method==='HEAD');
   }catch(error){if(outgoing.headersSent){outgoing.destroy();return;}if(error.redirect){await writeResponse(outgoing,new Response(null,{status:307,headers:{Location:error.redirect}}));return;}const status=error.status===413?413:500;if(status===500)console.error('Local Masira request failed:',error.name);await writeResponse(outgoing,json({error:status===413?'حجم درخواست بیش از حد مجاز است.':'سرویس موقتاً در دسترس نیست؛ دوباره تلاش کن.',code:status===413?'request_too_large':'server_error'},status));}
  });
  server.requestTimeout=120000;server.headersTimeout=15000;server.keepAliveTimeout=5000;
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve);});
  const actualPort=server.address().port,url=`http://${host==='::1'?'[::1]':host}:${actualPort}`;
  const close=async()=>{server.closeIdleConnections();await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));db.close();};
  if(!quiet)console.log(`Masira backend: ${url}\nDatabase: ${path.join(dataDirectory,'masira.sqlite')}\nMigrations applied: ${db.migrationCount}\nOwner activation file: ${ownerActivation.path||'configured via private settings'}\nAI provider: ${settings.AI_PROVIDER}; API: ${(settings.AI_PROVIDER==='openai'?settings.OPENAI_API_KEY:settings.GEMINI_API_KEY)?'configured':'not configured'}; explicit trial: ${settings.AI_TRIAL_ENABLED}\nThis server uses real accounts and persistent local storage.`);
  return {server,url,db,bucket,dataDirectory,activationPath:ownerActivation.path,close};
 }catch(error){db.close();throw error;}
}
