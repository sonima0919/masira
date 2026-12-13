import {execFile} from 'node:child_process';
import {request as httpRequest} from 'node:http';
import {Agent,request as httpsRequest} from 'node:https';
import {Readable} from 'node:stream';
import {connect as tlsConnect} from 'node:tls';
import {promisify} from 'node:util';

const geminiOrigin='https://generativelanguage.googleapis.com';
const systemProxyScript=`
 $destination=[uri]'https://generativelanguage.googleapis.com/v1beta/models'
 $proxy=[Net.WebRequest]::GetSystemWebProxy().GetProxy($destination)
 if($proxy -and $proxy.IsLoopback -and $proxy.Scheme -eq 'http' -and !$proxy.UserInfo){
  [Console]::Write($proxy.GetLeftPart([UriPartial]::Authority))
 }
`;

async function windowsProxy(){
 if(process.platform!=='win32')return null;
 try{
  const {stdout}=await promisify(execFile)('powershell.exe',['-NoProfile','-NonInteractive','-Command',systemProxyScript],{windowsHide:true,timeout:5000});
  const proxy=new URL(stdout.trim());
  return proxy.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(proxy.hostname)&&!proxy.username&&!proxy.password?proxy:null;
 }catch{return null;}
}

function openTunnel(proxy,destination,signal){
 return new Promise((resolve,reject)=>{
  const tunnel=httpRequest({
   host:proxy.hostname.replace(/^\[|\]$/g,''),port:proxy.port||80,method:'CONNECT',
   path:destination.hostname+':443',headers:{host:destination.hostname+':443'},signal
  });
  tunnel.once('connect',(response,socket,head)=>{
   if(response.statusCode!==200){
    socket.destroy();
    reject(new Error('The system proxy refused the Gemini HTTPS tunnel.'));
    return;
   }
   if(head.length)socket.unshift(head);
   resolve(socket);
  });
  tunnel.once('error',reject);
  tunnel.end();
 });
}

async function requestThroughTunnel(proxy,destination,init){
 const tunnel=await openTunnel(proxy,destination,init.signal);
 const agent=new Agent();
 const requestHeaders=new Headers(init.headers);
 requestHeaders.set('content-length',String(Buffer.byteLength(init.body)));
 // Keep certificate and hostname verification on when using the CONNECT tunnel.
 agent.createConnection=()=>tlsConnect({socket:tunnel,host:destination.hostname,servername:destination.hostname,rejectUnauthorized:true});
 try{
  return await new Promise((resolve,reject)=>{
   const request=httpsRequest(destination,{method:init.method,headers:Object.fromEntries(requestHeaders),signal:init.signal,agent},response=>{
    const headers=new Headers();
    for(let i=0;i<response.rawHeaders.length;i+=2)headers.append(response.rawHeaders[i],response.rawHeaders[i+1]);
    const body=[204,205,304].includes(response.statusCode)?null:Readable.toWeb(response);
    if(!body)response.resume();
    resolve(new Response(body,{status:response.statusCode,headers}));
   });
   request.once('error',reject);
   request.once('close',()=>agent.destroy());
   request.end(init.body);
  });
 }catch(error){tunnel.destroy();throw error;}
}

export async function useWindowsGeminiProxy(){
 const proxy=await windowsProxy();
 if(!proxy)return;
 const directFetch=globalThis.fetch;
 globalThis.fetch=(input,init)=>{
  if(typeof input==='string'&&input.startsWith(geminiOrigin+'/v1beta/models/')&&input.endsWith(':generateContent')&&init?.method==='POST'&&typeof init.body==='string'){
   return requestThroughTunnel(proxy,new URL(input),init);
  }
  return directFetch(input,init);
 };
}
