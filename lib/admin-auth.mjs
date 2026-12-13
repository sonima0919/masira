import {AppError} from './workspace.mjs';
import {validUsername} from '../public/onboarding.mjs';
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
export const ADMIN_COOKIE='masira_admin',ADMIN_SESSION_SECONDS=8*60*60;
export const digest=async value=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
function equal(a,b){let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0;}
async function passwordHash(password,salt){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:100000},key,256));}
function validateCredentials(username,password){if(!validUsername(username)||typeof password!=='string'||password.length<12||password.length>128)throw new AppError(400,'نام کاربری معتبر و رمز حداقل ۱۲ کاراکتری وارد کن.','invalid_admin_credentials');}
export function adminToken(cookie=''){return cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith(ADMIN_COOKIE+'='))?.slice(ADMIN_COOKIE.length+1)||'';}
export function adminCookie(token,url,clear=false){return `${ADMIN_COOKIE}=${clear?'':token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${clear?0:ADMIN_SESSION_SECONDS}${new URL(url).protocol==='https:'?'; Secure':''}`;}
export async function adminSession(db,cookie,now=Date.now()){
 const token=adminToken(cookie);if(!db||!/^[a-f0-9]{64}$/.test(token))return null;
 const row=await db.prepare('SELECT a.id,a.username FROM admin_sessions s JOIN admin_credentials a ON a.id=s.admin_id WHERE s.token_hash=? AND s.expires_at>?').bind(await digest(token),now).first();
 return row?{id:row.id,userId:'admin:'+row.id,username:row.username}:null;
}
export async function requireAdmin(db,cookie){const user=await adminSession(db,cookie);if(!user)throw new AppError(401,'برای مدیریت محتوا وارد پنل مدیریت شو.','admin_authentication_required');return user;}
export async function hasAdmin(db){return !!await db.prepare("SELECT id FROM admin_credentials WHERE id='owner'").first();}
async function sessionStatement(db,token,now){return db.prepare('INSERT INTO admin_sessions (token_hash,admin_id,expires_at,created_at) VALUES (?,\'owner\',?,?)').bind(await digest(token),now+ADMIN_SESSION_SECONDS*1000,now);}
export async function setupAdmin(db,input,expectedHash,now=Date.now()){
 if(await hasAdmin(db))throw new AppError(409,'پنل مدیریت قبلاً فعال شده است. با نام کاربری و رمز مدیریت وارد شو.','admin_already_configured');
 if(!/^[a-f0-9]{64}$/.test(expectedHash||''))throw new AppError(503,'فعال‌سازی مدیریت هنوز پیکربندی نشده است.','admin_setup_unavailable');
 const activation=String(input.activationKey||'');if(!/^[a-f0-9]{64}$/.test(activation)||!equal(await digest(activation),expectedHash))throw new AppError(403,'کد فعال‌سازی درست نیست.','invalid_admin_activation');
 const username=String(input.username||'').trim().toLowerCase(),password=input.password;validateCredentials(username,password);
 const salt=random(),hash=await passwordHash(password,salt),token=random();
 try{await db.batch([db.prepare("INSERT INTO admin_credentials (id,username,password_hash,password_salt,created_at) VALUES ('owner',?,?,?,?)").bind(username,hash,salt,now),await sessionStatement(db,token,now)]);}catch(error){if(await hasAdmin(db))throw new AppError(409,'مدیریت در صفحه دیگری فعال شده است.','admin_already_configured');throw error;}
 return {token,user:{id:'owner',username}};
}
export async function loginAdmin(db,input,now=Date.now()){
 const username=String(input.username||'').trim().toLowerCase(),password=typeof input.password==='string'?input.password:'';
 const row=await db.prepare("SELECT * FROM admin_credentials WHERE id='owner'").first();
 const hash=await passwordHash(password.slice(0,128),row?.password_salt||'00000000000000000000000000000000');
 if(!row||!equal(username,String(row.username))||!equal(hash,row.password_hash)||password.length>128)throw new AppError(401,'نام کاربری یا رمز مدیریت درست نیست.','invalid_admin_login');
 const token=random();await (await sessionStatement(db,token,now)).run();return {token,user:{id:'owner',username:row.username}};
}
export async function logoutAdmin(db,cookie){const token=adminToken(cookie);if(token)await db.prepare('DELETE FROM admin_sessions WHERE token_hash=?').bind(await digest(token)).run();}
export async function changeAdminPassword(db,cookie,currentPassword,newPassword,now=Date.now()){
 const user=await requireAdmin(db,cookie),row=await db.prepare("SELECT * FROM admin_credentials WHERE id='owner'").first();
 if(typeof currentPassword!=='string'||currentPassword.length>128||!equal(await passwordHash(currentPassword,row.password_salt),row.password_hash))throw new AppError(401,'رمز فعلی مدیریت درست نیست.');validateCredentials(user.username,newPassword);
 const salt=random(),hash=await passwordHash(newPassword,salt),token=random();await db.batch([db.prepare("UPDATE admin_credentials SET password_hash=?,password_salt=? WHERE id='owner'").bind(hash,salt),db.prepare("DELETE FROM admin_sessions WHERE admin_id='owner'"),await sessionStatement(db,token,now)]);return {token,user};
}
export async function limitAdminAuth(db,request,now=Date.now()){
 const scope=await digest('admin-auth:'+(request.headers.get('cf-connecting-ip')||'local-preview'));
 const row=await db.prepare('INSERT INTO auth_limits (scope,count,expires_at) VALUES (?,1,?) ON CONFLICT(scope) DO UPDATE SET count=CASE WHEN expires_at<=? THEN 1 ELSE count+1 END,expires_at=CASE WHEN expires_at<=? THEN ? ELSE expires_at END RETURNING count').bind(scope,now+900000,now,now,now+900000).first();
 if(Number(row.count)>12)throw new AppError(429,'تلاش‌های ورود زیاد شده؛ ۱۵ دقیقه بعد دوباره امتحان کن.','admin_rate_limit');
}
