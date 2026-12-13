import {env} from 'cloudflare:workers';
import {json,failure} from '../../../../lib/api';
import {AppError,assertSameOrigin,readBody} from '../../../../lib/workspace.mjs';
import {adminSession,hasAdmin,setupAdmin,loginAdmin,logoutAdmin,changeAdminPassword,adminCookie,limitAdminAuth} from '../../../../lib/admin-auth.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{if(!env.DB)throw new AppError(503,'ذخیره‌سازی آماده نیست.');const user=await adminSession(env.DB,request.headers.get('cookie')||'');return json({authenticated:!!user,user,setupRequired:!await hasAdmin(env.DB),setupEnabled:!!env.ADMIN_SETUP_TOKEN_SHA256});}catch(error){return failure(error);}}
export async function POST(request:Request){try{
 assertSameOrigin(request);if(!env.DB)throw new AppError(503,'ذخیره‌سازی آماده نیست.');const body=await readBody(request,4000),cookie=request.headers.get('cookie')||'';
 if(body.action==='logout'){await logoutAdmin(env.DB,cookie);const r=json({signedOut:true});r.headers.append('Set-Cookie',adminCookie('',request.url,true));return r;}
 await limitAdminAuth(env.DB,request);
 const result=body.action==='setup'?await setupAdmin(env.DB,body,env.ADMIN_SETUP_TOKEN_SHA256):body.action==='login'?await loginAdmin(env.DB,body):body.action==='password'?await changeAdminPassword(env.DB,cookie,body.currentPassword,body.newPassword):null;
 if(!result)throw new AppError(400,'درخواست معتبر نیست.');const response=json({authenticated:true,user:result.user});response.headers.append('Set-Cookie',adminCookie(result.token,request.url));return response;
}catch(error){return failure(error);}}
