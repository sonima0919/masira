import {AppError,validateProfile} from './workspace.mjs';
import {freshState} from '../public/core.mjs';
import {accountInputError,normalizePhone,validUsername,selectedProfile} from '../public/onboarding.mjs';

export const SESSION_COOKIE='masira_session';
export const GUEST_COOKIE='masira_guest';
export const SESSION_SECONDS=60*60*24*14;
const GUEST_SECONDS=60*60*24*90;
const ITERATIONS=100000;
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const randomHex=length=>hex(crypto.getRandomValues(new Uint8Array(length)));
const sha256=async value=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
async function derive(password,salt){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:ITERATIONS},key,256));
}
function equals(a,b){let diff=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)diff|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return diff===0;}
const isGuest=row=>row.user_id.startsWith('guest:');
const safeUser=row=>({userId:row.user_id,username:isGuest(row)?'':row.username,phone:row.phone,fullName:row.name,displayName:row.name,email:'',provider:isGuest(row)?'guest':'password'});
export function readSessionCookie(header='',name=SESSION_COOKIE){
  return header.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||'';
}
export function sessionCookie(token,url,clear=false,name=SESSION_COOKIE){
  const duration=name===GUEST_COOKIE?GUEST_SECONDS:SESSION_SECONDS;
  return `${name}=${clear?'':token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${clear?0:duration}${new URL(url).protocol==='https:'?'; Secure':''}`;
}
async function newSession(userId,now,duration=SESSION_SECONDS){const token=randomHex(32);return {token,hash:await sha256(token),userId,expires:now+duration*1000};}
function sessionStatement(db,session,now){return db.prepare('INSERT INTO account_sessions (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)').bind(session.hash,session.userId,session.expires,now);}
export async function sessionUser(db,token,now=Date.now(),guest=false){
  if(!db||!/^\w{64}$/.test(token))return null;
  const row=await db.prepare('SELECT a.user_id,a.username,a.name,a.phone FROM account_sessions s JOIN account_credentials a ON a.user_id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').bind(await sha256(token),now).first();
  return row&&isGuest(row)===guest?safeUser(row):null;
}
export async function revokeSession(db,token){if(token)await db.prepare('DELETE FROM account_sessions WHERE token_hash=?').bind(await sha256(token)).run();}
export async function limitAuth(db,request,action,username='',now=Date.now()){
  const ip=request.headers.get('cf-connecting-ip')||'local-preview';
  const duration=action==='login'?900000:3600000;
  const scopes=action==='guest'?[[`guest:${ip}`,30]]:action==='signup'?[[`signup:${ip}`,8]]:[[`login:${ip}`,80],[`login:${ip}:${username}`,12]];
  for(const [scope,max] of scopes){
    const key=await sha256(scope);
    const row=await db.prepare('INSERT INTO auth_limits (scope,count,expires_at) VALUES (?,1,?) ON CONFLICT(scope) DO UPDATE SET count=CASE WHEN expires_at<=? THEN 1 ELSE count+1 END,expires_at=CASE WHEN expires_at<=? THEN ? ELSE expires_at END RETURNING count').bind(key,now+duration,now,now,now+duration).first();
    if(row.count>max)throw new AppError(429,'تعداد تلاش‌ها زیاد شده؛ کمی بعد دوباره تلاش کن.','auth_rate_limit');
  }
  await db.batch([db.prepare('DELETE FROM account_sessions WHERE expires_at<=?').bind(now),db.prepare('DELETE FROM auth_limits WHERE expires_at<=?').bind(now)]);
}
export async function createGuest(db,now=Date.now()){
  const userId='guest:'+crypto.randomUUID();
  const name='زبان‌آموز مهمان';
  const state=freshState();
  state.profile=validateProfile({...state.profile,name,service:'language'});
  const session=await newSession(userId,now,GUEST_SECONDS);
  const date=new Date(now).toISOString();
  // The internal username contains a colon, which the password form never accepts.
  await db.batch([
    db.prepare('INSERT INTO account_credentials (user_id,username,name,phone,password_hash,password_salt,created_at) VALUES (?,?,?,?,?,?,?)').bind(userId,userId,name,'','','',date),
    db.prepare('INSERT INTO user_workspaces (user_id,state_json,revision,created_at,updated_at) VALUES (?,?,1,?,?)').bind(userId,JSON.stringify(state),date,date),
    sessionStatement(db,session,now)
  ]);
  return {user:safeUser({user_id:userId,username:userId,name,phone:''}),workspace:{state,revision:1,updatedAt:date},token:session.token};
}
export async function createAccount(db,input,now=Date.now(),{resumeProvided=false}={}){
  const profile={...input?.profile,username:String(input?.username||'').trim().toLowerCase()};
  const error=accountInputError(profile,{username:profile.username,password:input?.password});
  if(error)throw new AppError(400,error,'invalid_signup');
  profile.name=profile.name.trim().replace(/\s+/g,' ');profile.phone=normalizePhone(profile.phone);
  const state=freshState();state.profile=validateProfile(selectedProfile(profile),{registration:true,resumeProvided});
  const username=profile.username;
  if(await db.prepare('SELECT user_id FROM account_credentials WHERE username=?').bind(username).first())throw new AppError(409,'این نام کاربری قبلاً انتخاب شده؛ نام دیگری بنویس.','username_taken');
  const userId='local:'+crypto.randomUUID(),salt=randomHex(16),hash=await derive(input.password,salt),session=await newSession(userId,now),date=new Date(now).toISOString();
  try{await db.batch([
    db.prepare('INSERT INTO account_credentials (user_id,username,name,phone,password_hash,password_salt,created_at) VALUES (?,?,?,?,?,?,?)').bind(userId,username,profile.name,profile.phone,hash,salt,date),
    db.prepare('INSERT INTO user_workspaces (user_id,state_json,revision,created_at,updated_at) VALUES (?,?,1,?,?)').bind(userId,JSON.stringify(state),date,date),
    sessionStatement(db,session,now)
  ]);}catch(e){
    if(await db.prepare('SELECT user_id FROM account_credentials WHERE username=?').bind(username).first())throw new AppError(409,'این نام کاربری قبلاً انتخاب شده؛ نام دیگری بنویس.','username_taken');
    throw e;
  }
  return {user:safeUser({user_id:userId,username,name:profile.name,phone:profile.phone}),workspace:{state,revision:1,updatedAt:date},token:session.token};
}
export async function loginAccount(db,input,now=Date.now()){
  const username=String(input?.username||'').trim().toLowerCase(),password=typeof input?.password==='string'?input.password:'';
  if(!validUsername(username)||!password||password.length>128)throw new AppError(401,'نام کاربری یا رمز عبور درست نیست.','invalid_credentials');
  const row=await db.prepare('SELECT * FROM account_credentials WHERE username=?').bind(username).first();
  const hash=await derive(password,row?.password_salt||'00000000000000000000000000000000');
  if(!row||!equals(hash,row.password_hash))throw new AppError(401,'نام کاربری یا رمز عبور درست نیست.','invalid_credentials');
  const session=await newSession(row.user_id,now);await sessionStatement(db,session,now).run();
  return {user:safeUser(row),token:session.token};
}
