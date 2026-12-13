import {AppError,assertIdentity} from './workspace.mjs';

// Completed operations share a daily safety budget, but unrelated workflows never
// impose a waiting period on each other. Failed calls refund their reservation.
export const USER_DAILY_LIMIT=60,SITE_DAILY_LIMIT=600;
const scopes=(user,now)=>{const day=new Date(now).toISOString().slice(0,10);return [`v2:${day}:user:${assertIdentity(user)}`,`v2:${day}:site`];};
export async function reserveQuota(db,user,now=Date.now()){
 const [personal,site]=scopes(user,now);
 const row=await db.prepare('INSERT INTO ai_usage (scope,count,last_at) VALUES (?,1,?) ON CONFLICT(scope) DO UPDATE SET count=count+1,last_at=excluded.last_at WHERE count < ? RETURNING count').bind(personal,now,USER_DAILY_LIMIT).first();
 if(!row)throw new AppError(429,'سهمیه روزانه پردازش این حساب تمام شده است. گزارش‌های ذخیره‌شده همچنان در دسترس‌اند.','user_daily_limit');
 const global=await db.prepare('INSERT INTO ai_usage (scope,count,last_at) VALUES (?,1,?) ON CONFLICT(scope) DO UPDATE SET count=count+1,last_at=excluded.last_at WHERE count < ? RETURNING count').bind(site,now,SITE_DAILY_LIMIT).first();
 if(!global){await db.prepare('UPDATE ai_usage SET count=MAX(0,count-1) WHERE scope=?').bind(personal).run();throw new AppError(429,'ظرفیت روزانه پردازش برنامه تکمیل شده است. گزارش‌های ذخیره‌شده همچنان در دسترس‌اند.','site_daily_limit');}
 return {used:row.count,limit:USER_DAILY_LIMIT};
}
export async function withModelQuota(db,user,operation,work,now=Date.now()){
 const lock=`v2:active:${assertIdentity(user)}:${operation}`;
 const lease=await db.prepare('INSERT INTO ai_usage (scope,count,last_at) VALUES (?,1,?) ON CONFLICT(scope) DO UPDATE SET last_at=excluded.last_at WHERE last_at < ? RETURNING last_at').bind(lock,now,now-120000).first();
 if(!lease)throw new AppError(409,'همین پردازش در حال انجام است؛ منتظر نتیجه بمان.','operation_in_progress');
 let reserved=false;
 try{await reserveQuota(db,user,now);reserved=true;return await work();}
 catch(error){if(reserved)await db.batch(scopes(user,now).map(scope=>db.prepare('UPDATE ai_usage SET count=MAX(0,count-1) WHERE scope=?').bind(scope)));throw error;}
 finally{await db.prepare('DELETE FROM ai_usage WHERE scope=? AND last_at=?').bind(lock,now).run();}
}
