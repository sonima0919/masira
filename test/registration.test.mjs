import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {COUNTRIES,countryInfo,countryCurrency,budgetNumber,migrationInputError} from '../public/countries.mjs';
import {normalizeProfile,freshState,makeWeeklyPlan,validateImport} from '../public/core.mjs';
import {validateProfile,registerWorkspace} from '../lib/workspace.mjs';
import {assertResumeOrigin,readResume,saveResume,resumeMetadata,downloadResume,deleteResume,MAX_RESUME_BYTES,readSignupMultipart} from '../lib/resumes.mjs';

function database(){
 const sql=new DatabaseSync(':memory:');for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 return {prepare(query){let params=[];const s=sql.prepare(query);return {bind(...values){params=values;return this;},async first(){return s.get(...params)||null;},async run(){return s.run(...params);}};}};
}
function bucket(){const objects=new Map();return {objects,async put(key,bytes){objects.set(key,bytes);},async delete(key){objects.delete(key);},async get(key){return objects.has(key)?{body:objects.get(key)}:null;}};}
const profile={...freshState().profile,name:'QA Sample',service:'migration',field:'Computer science',research:'Machine learning research',country:'Italy',budget:'۱۵٬۰۰۰',visaFunds:'20000',cv:'Relevant education and research background. '.repeat(5)};
const pdf=new TextEncoder().encode('%PDF-1.7\n1 0 obj << /Type /Catalog >> endobj\n%%EOF');
const request=(body=pdf,headers={})=>new Request('https://app.test/api/resume',{method:'PUT',headers:{origin:'https://app.test','content-type':'application/pdf','x-file-name':encodeURIComponent('رزومه.pdf'),...headers},body});

test('country catalog covers ISO countries and normalizes legacy country names and destination currency',()=>{
 assert.equal(COUNTRIES.length,249);assert.equal(new Set(COUNTRIES.map(c=>c.code)).size,249);
 for(const value of ['Italy','ایتالیا','IT'])assert.equal(countryInfo(value).code,'IT');
 assert.equal(countryCurrency('IT','USD'),'EUR');assert.equal(countryCurrency('GB'),'GBP');assert.equal(countryCurrency('US'),'USD');assert.equal(countryCurrency('JP'),'JPY');assert.equal(countryCurrency('BG'),'EUR');assert.equal(countryCurrency('PS','JOD'),'JOD');
 assert.equal(budgetNumber('۱۵٬۰۰۰٫۵۰'),'15000.50');
 const p=normalizeProfile({...profile,budgetCurrency:'USD',additionalCountries:['Germany','DE','FR','IT','invalid']});
 assert.equal(p.countryCode,'IT');assert.equal(p.budgetCurrency,'EUR');assert.equal(p.budget,'15000');assert.deepEqual(p.additionalCountries,['DE','FR']);
});
test('migration registration requires one of three degrees, relevant background, one country and a numeric annual budget',()=>{
 const p=normalizeProfile(profile);assert.equal(migrationInputError(p),'');assert.doesNotThrow(()=>validateProfile(p,{registration:true}));
 for(const changes of [{degree:'other'},{field:''},{research:''},{country:'',countryCode:''},{budget:''},{budget:'-100'},{budget:'not a number'}])assert.throws(()=>validateProfile({...p,...changes},{registration:true}));
 assert.doesNotThrow(()=>validateProfile({...p,budget:'۰'},{registration:true}));
});
test('ten-hour schedules preserve their duration through storage and reload',()=>{
 const state=freshState();state.profile={...state.profile,dailyMinutes:600};state.plan=makeWeeklyPlan(state.profile,null,'2026-10-24');
 assert.equal(normalizeProfile({dailyMinutes:9999}).dailyMinutes,600);
 for(const d of validateImport(state).plan.days.filter(d=>d.tasks.length))assert.equal(d.tasks.reduce((sum,t)=>sum+t.minutes,0),600);
});
test('PDF uploads reject cross-origin writes, oversized payloads and non-PDF content',async()=>{
 assert.doesNotThrow(()=>assertResumeOrigin(request()));assert.throws(()=>assertResumeOrigin(request(pdf,{origin:'https://elsewhere.test'})),e=>e.status===403);
 await assert.rejects(readResume(request('not a pdf')),e=>e.status===400);
 await assert.rejects(readResume(request(pdf,{'content-type':'text/plain'})),e=>e.status===400);
 await assert.rejects(readResume(request(pdf,{'content-length':String(MAX_RESUME_BYTES+1)})),e=>e.status===413);
 await assert.rejects(readResume(request(new Uint8Array(MAX_RESUME_BYTES+1))),e=>e.status===413);
 assert.equal((await readResume(request())).filename,'رزومه.pdf');
});
test('uploaded resumes remain private to each account and replacement removes the old object',async()=>{
 const db=database(),files=bucket(),alice={userId:'alice'},bob={userId:'bob'};await registerWorkspace(db,alice,profile);await registerWorkspace(db,bob,profile);
 const parsed=await readResume(request());await saveResume(db,files,alice,parsed);assert.equal(files.objects.size,1);
 assert.equal(await resumeMetadata(db,bob),null);await assert.rejects(downloadResume(db,files,bob),e=>e.status===404);await assert.rejects(resumeMetadata(db,null),e=>e.status===401);
 const response=await downloadResume(db,files,alice);assert.match(response.headers.get('content-disposition'),/attachment/);assert.match(response.headers.get('cache-control'),/no-store/);assert.deepEqual(new Uint8Array(await response.arrayBuffer()),pdf);
 await saveResume(db,files,alice,{...parsed,filename:'new.pdf'});assert.equal(files.objects.size,1);assert.equal((await resumeMetadata(db,alice)).filename,'new.pdf');
 await deleteResume(db,files,bob);assert.equal(files.objects.size,1);await deleteResume(db,files,alice);assert.equal(files.objects.size,0);assert.equal(await resumeMetadata(db,alice),null);
});
test('failed file metadata writes clean up new objects and cannot create files without a workspace',async()=>{
 const db=database(),files=bucket(),user={userId:'alice'};
 await assert.rejects(saveResume(db,files,user,{bytes:pdf,filename:'cv.pdf'}),e=>e.status===404);assert.equal(files.objects.size,0);
 await registerWorkspace(db,user,profile);
 const broken={prepare(sql){if(sql.startsWith('INSERT INTO resume_files'))return {bind(){return this;},async run(){throw new Error('write failed');}};return db.prepare(sql);}};
 await assert.rejects(saveResume(broken,files,user,{bytes:pdf,filename:'cv.pdf'}),/write failed/);assert.equal(files.objects.size,0);
});


test('multipart signup rejects primitive and array metadata with a client error',async()=>{
 for(const value of [null,[],true,'text',123]){
  const form=new FormData();form.set('data',JSON.stringify(value));
  await assert.rejects(readSignupMultipart(new Request('https://app.test/api/auth',{method:'POST',body:form})),e=>e.status===400&&e.code==='invalid_signup_payload');
 }
});
