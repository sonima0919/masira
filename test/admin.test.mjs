import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {setupAdmin,loginAdmin,adminSession,adminCookie,logoutAdmin,requireAdmin,hasAdmin,changeAdminPassword,limitAdminAuth,digest,ADMIN_SESSION_SECONDS} from '../lib/admin-auth.mjs';
import {createLibraryEntry,saveLibraryEntry,savePracticeAsset,removePracticeAsset,entryDetail,libraryEntry,makeFileExam,publishLibraryEntry,publishedExamBank,archiveLibraryEntry,practiceAssetFor,parseAnswerKey,readPracticeUpload,extractPracticeKey,examForAttempt} from '../lib/practice-library.mjs';
import {publicSection,markPractice} from '../lib/practice.mjs';
function database(){const sql=new DatabaseSync(':memory:');for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'));return {sql,prepare(query){const statement=sql.prepare(query);let args=[];return {bind(...p){args=p;return this;},async first(){return statement.get(...args)||null;},async run(){return statement.run(...args);},async all(){return {results:statement.all(...args)};}};},async batch(statements){sql.exec('BEGIN');try{const out=await Promise.all(statements.map(s=>s.run()));sql.exec('COMMIT');return out;}catch(error){sql.exec('ROLLBACK');throw error;}}};}
function bucket(){const files=new Map();return {files,async put(key,bytes,options){files.set(key,{bytes:new Uint8Array(bytes),options});},async delete(key){files.delete(key);},async get(key){const item=files.get(key);return item?{size:item.bytes.length,body:item.bytes,async arrayBuffer(){return item.bytes.slice().buffer;}}:null;}};}
const uploadedExamBank=async db=>(await publishedExamBank(db)).filter(p=>!p.id.startsWith('cambridge-'));

const activation='a'.repeat(64),credentials={username:'owner.qa',password:'test-only-admin-password',activationKey:activation},now=Date.now();
const draft={title:'Reviewed source fixture',collection:'Fixture collection',exam:'IELTS Academic',skill:'reading',minutes:60,questionCount:2,answerKey:'1. A\n2. library | town library',keyReviewed:true};
const pdf=new TextEncoder().encode('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF');
const question={bytes:pdf,mime:'application/pdf',filename:'questions.pdf'};
async function ready(db,storage){let e=await createLibraryEntry(db,draft);e=await savePracticeAsset(db,storage,e.id,e.revision,'questions',question);e=await saveLibraryEntry(db,e.id,e.revision,{...e.draft,keyReviewed:true});return e;}
test('admin setup requires the private one-time code and ordinary student sessions grant no admin access',async()=>{
 const db=database();await assert.rejects(setupAdmin(db,credentials,''),e=>e.code==='admin_setup_unavailable');await assert.rejects(setupAdmin(db,{...credentials,activationKey:'b'.repeat(64)},await digest(activation)),e=>e.status===403);
 await assert.rejects(requireAdmin(db,'masira_session='+'a'.repeat(64)),e=>e.code==='admin_authentication_required');assert.equal(await hasAdmin(db),false);
 const result=await setupAdmin(db,credentials,await digest(activation),now),cookie='masira_admin='+result.token;assert.equal((await adminSession(db,cookie,now)).username,'owner.qa');assert.equal((await adminSession(db,cookie,now+ADMIN_SESSION_SECONDS*1000+1)),null);
 assert.equal(JSON.stringify(result.user).includes(credentials.password),false);const row=db.sql.prepare('SELECT * FROM admin_credentials').get();assert.notEqual(row.password_hash,credentials.password);assert.notEqual(db.sql.prepare('SELECT * FROM admin_sessions').get().token_hash,result.token);
 await assert.rejects(setupAdmin(db,{...credentials,username:'attacker'},await digest(activation)),e=>e.code==='admin_already_configured');assert.equal((await hasAdmin(db)),true);
 assert.match(adminCookie(result.token,'https://app.test'),/HttpOnly; SameSite=Strict/);assert.match(adminCookie(result.token,'https://app.test'),/Secure/);
 await logoutAdmin(db,cookie);assert.equal(await adminSession(db,cookie),null);
});
test('admin password changes revoke every old session and cannot authenticate with a student cookie',async()=>{
 const db=database(),first=await setupAdmin(db,credentials,await digest(activation)),second=await loginAdmin(db,credentials);
 await assert.rejects(changeAdminPassword(db,'masira_session='+first.token,credentials.password,'test-only-new-password'),e=>e.status===401);
 await assert.rejects(loginAdmin(db,{...credentials,password:'wrong'}),e=>e.code==='invalid_admin_login');
 const changed=await changeAdminPassword(db,'masira_admin='+second.token,credentials.password,'test-only-new-password');assert.equal(await adminSession(db,'masira_admin='+first.token),null);assert.equal(await adminSession(db,'masira_admin='+second.token),null);assert.ok(await adminSession(db,'masira_admin='+changed.token));
 await assert.rejects(loginAdmin(db,credentials),e=>e.code==='invalid_admin_login');
});
test('admin sign-in has a durable per-IP attempt limit',async()=>{
 const db=database(),request=new Request('https://app.test/api/admin/auth',{headers:{'cf-connecting-ip':'192.0.2.1'}});for(let i=0;i<12;i++)await limitAdminAuth(db,request,now);await assert.rejects(limitAdminAuth(db,request,now),e=>e.code==='admin_rate_limit');await limitAdminAuth(db,request,now+900001);
});
test('answer keys preserve alternatives, Persian numbering and reject missing/duplicate entries',()=>{
 const key=parseAnswerKey('۱. A\n۲. FALSE\n۳. town library | library',3);assert.deepEqual(key.get(3),['town library','library']);assert.throws(()=>parseAnswerKey('1. A\n1. B',2),e=>e.code==='invalid_answer_key');assert.throws(()=>parseAnswerKey('1. A',2),e=>e.code==='incomplete_answer_key');
});
test('uploaded exams stay private until publication; answer PDF remains admin-only after publishing',async()=>{
 const db=database(),storage=bucket();let entry=await createLibraryEntry(db,draft);assert.equal((await uploadedExamBank(db)).length,0);await assert.rejects(publishLibraryEntry(db,entry.id,entry.revision,'https://app.test'),e=>e.code==='questions_required');
 entry=await savePracticeAsset(db,storage,entry.id,entry.revision,'questions',question);const questionId=entry.assets[0].id;
 await assert.rejects(practiceAssetFor(db,questionId,{userId:'student'}),e=>e.status===403);await assert.rejects(publishLibraryEntry(db,entry.id,entry.revision,'https://app.test'),e=>e.code==='answer_key_review_required');
 entry=await savePracticeAsset(db,storage,entry.id,entry.revision,'key',{...question,filename:'answers.pdf'});const keyId=entry.assets.find(a=>a.kind==='key').id;
 entry=await saveLibraryEntry(db,entry.id,entry.revision,{...entry.draft,keyReviewed:true});entry=await publishLibraryEntry(db,entry.id,entry.revision,'https://app.test');const bank=await uploadedExamBank(db);assert.equal(bank.length,1);assert.equal(bank[0].sections[0].questions.length,2);assert.ok((await practiceAssetFor(db,questionId,{userId:'student'})).object_key);
 await assert.rejects(practiceAssetFor(db,keyId,{userId:'student'}),e=>e.status===403);assert.ok(await practiceAssetFor(db,keyId,{admin:true}));await assert.rejects(practiceAssetFor(db,questionId),e=>e.status===403);
 const visible=JSON.stringify(publicSection(bank[0].sections[0]));assert.ok(!visible.includes('acceptedAnswers'));assert.ok(!visible.includes(keyId));assert.equal(markPractice(bank[0].sections[0],{answers:{q1:'A',q2:'town library'}}).correct,2);
});
test('withdrawal and revised PDFs preserve only the owning student attempt snapshot',async()=>{
 const db=database(),storage=bucket();let entry=await ready(db,storage);entry=await publishLibraryEntry(db,entry.id,entry.revision,'https://app.test');const original=(await uploadedExamBank(db))[0],file=entry.assets[0].id;
 db.sql.prepare("INSERT INTO practice_attempts (id,user_id,exam_id,exam_snapshot,sections_json,current_section,drafts_json,results_json,reports_json,deadline_at,revision,created_at,updated_at) VALUES ('attempt','student',?,?,?,0,'{}','{}','{}',1,1,'2026-10-25','2026-10-25')").run(entry.id,JSON.stringify(original),'["section"]');
 entry=await savePracticeAsset(db,storage,entry.id,entry.revision,'questions',{...question,filename:'revision.pdf'});const newFile=entry.assets.find(a=>a.kind==='questions').id;await assert.rejects(practiceAssetFor(db,newFile,{userId:'other'}),e=>e.status===403);assert.ok(await practiceAssetFor(db,file,{userId:'other'}));
 entry=await saveLibraryEntry(db,entry.id,entry.revision,{...entry.draft,answerKey:'1. B\n2. different',keyReviewed:true});entry=await publishLibraryEntry(db,entry.id,entry.revision,'https://app.test');
 const attempt=db.sql.prepare('SELECT * FROM practice_attempts').get(),saved=await examForAttempt(db,attempt);assert.equal(saved.sections[0].questions[0].acceptedAnswers[0],'A');assert.equal((await uploadedExamBank(db))[0].sections[0].questions[0].acceptedAnswers[0],'B');
 entry=await archiveLibraryEntry(db,entry.id,entry.revision);assert.equal((await uploadedExamBank(db)).length,0);assert.ok(await practiceAssetFor(db,file,{userId:'student'}));await assert.rejects(practiceAssetFor(db,file,{userId:'other'}),e=>e.status===403);
});
test('stale admin writes cannot overwrite files and failed metadata writes clean up the new R2 object',async()=>{
 const db=database(),storage=bucket();let entry=await ready(db,storage);const count=storage.files.size;await assert.rejects(savePracticeAsset(db,storage,entry.id,1,'questions',question),e=>e.code==='revision_conflict');assert.equal(storage.files.size,count);
 const broken={...db,async batch(){throw new Error('DB failed');}};await assert.rejects(savePracticeAsset(broken,storage,entry.id,entry.revision,'questions',question));assert.equal(storage.files.size,count);
 const other=await createLibraryEntry(db,draft);await assert.rejects(removePracticeAsset(db,other.id,other.revision,entry.assets[0].id),e=>e.status===404);
});
test('file validation checks actual signatures and size rather than the declared extension',async()=>{
 const request=(bytes,name='q.pdf')=>new Request('https://app.test/api/admin/files',{method:'PUT',headers:{'content-type':'application/pdf','x-file-name':name},body:bytes});assert.equal((await readPracticeUpload(request(pdf),'questions')).mime,'application/pdf');await assert.rejects(readPracticeUpload(request(new TextEncoder().encode('<script>'.repeat(30))),'questions'),e=>e.status===415);
 await assert.rejects(readPracticeUpload(new Request('https://app.test',{method:'PUT',headers:{'content-length':String(13*1024*1024)},body:'x'}),'questions'),e=>e.status===413);
 const audio=new Uint8Array(200);audio.set([0x49,0x44,0x33]);assert.equal((await readPracticeUpload(request(audio,'audio.mp3'),'audio')).mime,'audio/mpeg');
});
test('listening cannot publish without audio and incomplete extracted keys are never silently approved',async()=>{
 const db=database(),storage=bucket();let entry=await createLibraryEntry(db,{...draft,skill:'listening'});entry=await savePracticeAsset(db,storage,entry.id,entry.revision,'questions',question);await assert.rejects(publishLibraryEntry(db,entry.id,entry.revision,'https://app.test'),e=>e.code==='audio_required');
 let sent;const proposal=await extractPracticeKey({db,bucket:storage,id:entry.id,key:'test-only',fetcher:async(url,options)=>{sent=JSON.parse(options.body);return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({answers:[{number:1,alternatives:['A']},{number:2,alternatives:[]}],warnings:['سؤال دوم خوانا نیست']})}]}}]});}});
 assert.equal(sent.tools,undefined);assert.equal(sent.contents[0].parts[1].inlineData.mimeType,'application/pdf');assert.equal(proposal.complete,false);assert.equal(proposal.answerKey,'1. A');assert.equal((await entryDetail(db,entry.id)).draft.keyReviewed,false);assert.equal((await uploadedExamBank(db)).length,0);
});
