import {aiSessionStatus} from '../../../lib/ai-provider.mjs';
import {env} from 'cloudflare:workers';
import {currentUser,json,failure} from '../../../lib/api';
import {AppError,assertSameOrigin,readBody,deleteWorkspace,getWorkspace} from '../../../lib/workspace.mjs';
import {GUEST_COOKIE,createGuest,createAccount,loginAccount,revokeSession,limitAuth,readSessionCookie,sessionCookie,sessionUser} from '../../../lib/accounts.mjs';
import {readSignupMultipart,saveResume} from '../../../lib/resumes.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){
  try{
    assertSameOrigin(request,['application/json','multipart/form-data']);
    if(!env.DB)throw new AppError(503,'ذخیره‌سازی حساب هنوز آماده نیست.');
    const parsed=request.headers.get('content-type')?.startsWith('multipart/form-data')?await readSignupMultipart(request):{body:await readBody(request,260000),resume:null};const {body,resume}=parsed;
    if(body.action==='logout'){
      await revokeSession(env.DB,readSessionCookie(request.headers.get('cookie')||''));
      const response=json({signedOut:true});response.headers.append('Set-Cookie',sessionCookie('',request.url,true));return response;
    }
    if(body.action==='guest'){
      const signedIn=await currentUser(false,false);
      const guestToken=readSessionCookie(request.headers.get('cookie')||'',GUEST_COOKIE);
      const existing=signedIn||await sessionUser(env.DB,guestToken,Date.now(),true);
      let data;
      let token='';
      if(existing){
        data={user:existing,workspace:await getWorkspace(env.DB,existing)};
      }else{
        await limitAuth(env.DB,request,'guest');
        const created=await createGuest(env.DB);
        token=created.token;
        data={user:created.user,workspace:created.workspace};
      }
      const response=json({...data,...aiSessionStatus(env)},token?201:200);
      if('provider' in data.user&&data.user.provider==='guest'){
        if(token)response.headers.append('Set-Cookie',sessionCookie(token,request.url,false,GUEST_COOKIE));
        if(readSessionCookie(request.headers.get('cookie')||''))response.headers.append('Set-Cookie',sessionCookie('',request.url,true));
        response.headers.append('Set-Cookie',`masira_auth_method=guest; Path=/; HttpOnly; SameSite=Lax; Max-Age=7776000${new URL(request.url).protocol==='https:'?'; Secure':''}`);
      }
      return response;
    }
    if(!['signup','login'].includes(body.action))throw new AppError(400,'درخواست معتبر نیست.');
    await limitAuth(env.DB,request,body.action,String(body.username||'').trim().toLowerCase());
    const result=body.action==='signup'?await createAccount(env.DB,body,Date.now(),{resumeProvided:!!resume}):await loginAccount(env.DB,body);
    let resumeSaved=null;if(body.action==='signup'&&resume){try{resumeSaved=await saveResume(env.DB,env.BUCKET,result.user,resume);}catch(error){await deleteWorkspace(env.DB,result.user);throw error;}}
    const {token,...data}=result;
    const response=json({...data,...aiSessionStatus(env),...(resumeSaved?{resume:resumeSaved}:{})},body.action==='signup'?201:200);
    response.headers.append('Set-Cookie',sessionCookie(token,request.url));
    response.headers.append('Set-Cookie',`masira_auth_method=password; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${new URL(request.url).protocol==='https:'?'; Secure':''}`);
    return response;
  }catch(e){return failure(e);}
}
