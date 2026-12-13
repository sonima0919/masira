import {randomBytes,createHash} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
const output=resolve(process.argv[2]||'.sites-runtime/admin-activation.txt'),url=process.argv[3]||'http://localhost:5173/admin';
const parsed=new URL(url);if(!['https:','http:'].includes(parsed.protocol))throw new Error('Expected an HTTP(S) admin URL');
const token=randomBytes(32).toString('hex');mkdirSync(dirname(output),{recursive:true});
writeFileSync(output,'فعال‌سازی یک‌باره پنل مدیریت مسیرا\n\nآدرس پنل:\n'+url+'\n\nکد فعال‌سازی:\n'+token+'\n\nدر اولین مراجعه به پنل، این کد را وارد و نام کاربری و رمز مدیریت خودت را تعیین کن. بعد از اولین فعال‌سازی موفق، کد قابل استفاده دوباره نیست. این فایل را در مخزن عمومی یا پوشه عمومی سایت قرار نده.\n',{mode:0o600,flag:'wx'});
console.log(JSON.stringify({output,sha256:createHash('sha256').update(token).digest('hex')}));
