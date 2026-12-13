import {env} from 'cloudflare:workers';
import {failure,context} from '../../../../../lib/api';
import {AppError,getWorkspace} from '../../../../../lib/workspace.mjs';
import {adminSession} from '../../../../../lib/admin-auth.mjs';
import {resourceAssetFor} from '../../../../../lib/resource-library.mjs';
import {includesLanguage} from '../../../../../public/onboarding.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{
 const {id}=await params,admin=await adminSession(env.DB,request.headers.get('cookie')||'');
 let userId=null,exam='';
 if(!admin){const {user,db}=await context(),workspace=await getWorkspace(db,user);userId=user.userId;if(workspace&&includesLanguage(workspace.state.profile.service))exam=workspace.state.profile.exam;}
 const row=await resourceAssetFor(env.DB,id,{admin:!!admin,userId,exam});if(!env.BUCKET)throw new AppError(503,'ذخیره فایل آماده نیست.');
 const disposition=new URL(request.url).searchParams.get('download')==='1'?'attachment':'inline';
 const headers:Record<string,string>={'Content-Type':row.mime_type,'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Content-Disposition':`${disposition}; filename="resource-file"; filename*=UTF-8''${encodeURIComponent(row.filename).replace(/'/g,'%27')}`,'Content-Security-Policy':"frame-ancestors 'self'"};
 let range:{offset:number;length:number}|undefined;const requested=request.headers.get('range');
 if(requested){const m=requested.match(/^bytes=(\d*)-(\d*)$/);if(!m||!m[1]&&!m[2])return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+row.size}});const start=m[1]?Number(m[1]):Math.max(0,row.size-Number(m[2])),end=m[1]&&m[2]?Math.min(row.size-1,Number(m[2])):row.size-1;if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=row.size||end<start)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+row.size}});range={offset:start,length:end-start+1};headers['Content-Range']=`bytes ${start}-${end}/${row.size}`;}
 const file=await env.BUCKET.get(row.object_key,range?{range}:undefined);if(!file)throw new AppError(404,'فایل پیدا نشد.');headers['Content-Length']=String(range?.length||file.size);return new Response(file.body,{status:range?206:200,headers});
}catch(error){return failure(error);}}
