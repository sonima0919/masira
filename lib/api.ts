import {env} from 'cloudflare:workers';
import {resolveRequestIdentity} from './request-identity.mjs';
import {headers} from 'next/headers';
import {AppError,assertIdentity} from './workspace.mjs';
import {GUEST_COOKIE, readSessionCookie, sessionUser} from './accounts.mjs';
export function json(data:unknown,status=200){return Response.json(data,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff'}});}
export function failure(error:unknown){
  if(error instanceof AppError){const response=json({error:error.message,code:error.code,...(error.retryAfter?{retryAfter:error.retryAfter}:{})},error.status);if(error.retryAfter)response.headers.set('Retry-After',String(error.retryAfter));return response;}
  console.error('Masira server request failed');
  return json({error:'سرویس موقتاً در دسترس نیست؛ دوباره تلاش کن.',code:'server_error'},500);
}
export async function currentUser(legacy=false,includeGuest=true){
  const incoming=await headers();
  const user=await resolveRequestIdentity(incoming,env,(token:string)=>sessionUser(env.DB,token),{legacy});
  const cookie=incoming.get('cookie')||'';
  if(user||legacy||!includeGuest||readSessionCookie(cookie)||/(?:^|;\s*)masira_auth_method=password(?:;|$)/.test(cookie))return user;
  return sessionUser(env.DB,readSessionCookie(cookie,GUEST_COOKIE),Date.now(),true);
}
export async function context(){
  const user=await currentUser();assertIdentity(user);
  const expected=(await headers()).get('x-masira-workspace');
  if(expected&&expected!==user!.userId)throw new AppError(409,'نشست مرورگر تغییر کرده است. برای ادامه صفحه را تازه کن.','session_changed');
  if(!env.DB)throw new AppError(503,'ذخیره‌سازی حساب هنوز آماده نیست.');
  return {user:user!,db:env.DB};
}
