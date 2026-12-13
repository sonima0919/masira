import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {cleanResourceDraft,createResource,resourceDetail,saveResource,publishResource,archiveResource,publishedResources,saveResourceAsset,removeResourceAsset,resourceAssetFor,readResourceUpload} from '../lib/resource-library.mjs';
import {publishedExamBank} from '../lib/practice-library.mjs';
import {normalizeSources,makeSourcePlan} from '../public/source-plan.mjs';
import {freshState,validateImport} from '../public/core.mjs';

function database(){const sql=new DatabaseSync(':memory:');for(const f of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'));return {sql,prepare(query){const statement=sql.prepare(query);let args=[];return {bind(...p){args=p;return this;},async first(){return statement.get(...args)||null;},async run(){return statement.run(...args);},async all(){return {results:statement.all(...args)};}};},async batch(statements){sql.exec('BEGIN');try{const out=await Promise.all(statements.map(s=>s.run()));sql.exec('COMMIT');return out;}catch(error){sql.exec('ROLLBACK');throw error;}}};}
function bucket(){const files=new Map();return {files,async put(key,bytes){files.set(key,new Uint8Array(bytes));},async delete(key){files.delete(key);}};}
const academic='IELTS Academic',general='IELTS General Training',toefl='TOEFL iBT';
const draft={title:'Authorized test resource',exams:[academic,general],skill:'all',publisher:'Test author',description:'Resource description',pageCount:100,minutesPerPage:10};
const pdf=new TextEncoder().encode('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF');
const file={bytes:pdf,mime:'application/pdf',filename:'resource.pdf'};

test('a resource is independent of practice and publishes only with an exam and actual content',async()=>{
 const db=database();let e=await createResource(db,{...draft,exams:[]});
 assert.deepEqual(await publishedResources(db,academic),[]);
 await assert.rejects(publishResource(db,e.id,e.revision),error=>error.code==='resource_exam_required');
 e=await saveResource(db,e.id,e.revision,draft);await assert.rejects(publishResource(db,e.id,e.revision),error=>error.code==='resource_content_required');
 e=await saveResource(db,e.id,e.revision,{...draft,sourceUrl:'https://publisher.example/resource'});e=await publishResource(db,e.id,e.revision);
 assert.equal((await publishedResources(db,academic)).length,1);assert.equal((await publishedResources(db,general)).length,1);assert.equal((await publishedResources(db,toefl)).length,0);assert.equal((await publishedExamBank(db)).filter(p=>!p.id.startsWith('cambridge-')).length,0);
 e=await archiveResource(db,e.id,e.revision);assert.equal(e.status,'archived');assert.deepEqual(await publishedResources(db,academic),[]);
});
test('published snapshots do not expose draft changes or new files and withdrawals revoke access',async()=>{
 const db=database(),storage=bucket();let e=await createResource(db,draft);e=await saveResourceAsset(db,storage,e.id,e.revision,'pdf',file);const old=e.assets[0].id;
 await assert.rejects(resourceAssetFor(db,old,{userId:'student',exam:academic}),error=>error.status===403);assert.ok(await resourceAssetFor(db,old,{admin:true}));
 e=await publishResource(db,e.id,e.revision);assert.ok(await resourceAssetFor(db,old,{userId:'student',exam:academic}));
 await assert.rejects(resourceAssetFor(db,old),error=>error.status===403);await assert.rejects(resourceAssetFor(db,old,{userId:'student',exam:toefl}),error=>error.status===403);
 e=await saveResource(db,e.id,e.revision,{...e.draft,title:'Revised title',exams:[toefl]});e=await saveResourceAsset(db,storage,e.id,e.revision,'pdf',{...file,filename:'revision.pdf'});const added=e.assets.find(a=>a.id!==old).id;
 assert.equal((await publishedResources(db,academic))[0].title,draft.title);await assert.rejects(resourceAssetFor(db,added,{userId:'student',exam:academic}),error=>error.status===403);
 e=await removeResourceAsset(db,e.id,e.revision,old);assert.ok(await resourceAssetFor(db,old,{userId:'student',exam:academic}));
 e=await publishResource(db,e.id,e.revision);assert.equal((await publishedResources(db,academic)).length,0);assert.equal((await publishedResources(db,toefl))[0].title,'Revised title');
 await assert.rejects(resourceAssetFor(db,old,{userId:'student',exam:toefl}),error=>error.status===403);assert.ok(await resourceAssetFor(db,added,{userId:'student',exam:toefl}));
 e=await archiveResource(db,e.id,e.revision);await assert.rejects(resourceAssetFor(db,added,{userId:'student',exam:toefl}),error=>error.status===403);
});
test('resource edits, upload rollback and asset removal enforce revision and ownership',async()=>{
 const db=database(),storage=bucket();let e=await createResource(db,draft),other=await createResource(db,draft);
 e=await saveResourceAsset(db,storage,e.id,e.revision,'pdf',file);
 await assert.rejects(saveResource(db,e.id,1,{...draft,title:'stale'}),error=>error.code==='revision_conflict');
 await assert.rejects(saveResourceAsset(db,storage,e.id,1,'pdf',file),error=>error.code==='revision_conflict');
 await assert.rejects(removeResourceAsset(db,other.id,other.revision,e.assets[0].id),error=>error.status===404);
 const count=storage.files.size,broken={...db,async batch(){throw new Error('storage metadata failed');}};
 await assert.rejects(saveResourceAsset(broken,storage,e.id,e.revision,'pdf',file));assert.equal(storage.files.size,count);assert.equal((await resourceDetail(db,e.id)).assets.length,1);
});
test('resource input accepts only the three supported exams and safe HTTPS links',()=>{
 const d=cleanResourceDraft({...draft,exams:[academic,academic,'UKVI','PTE'],sourceUrl:'javascript:alert(1)',skill:'unknown',pageCount:100000,minutesPerPage:0});
 assert.deepEqual(d.exams,[academic]);assert.equal(d.sourceUrl,'');assert.equal(d.pageCount,10000);assert.equal(d.skill,'all');
 assert.equal(cleanResourceDraft({...draft,sourceUrl:'https://user:secret@host.test'}).sourceUrl,'');assert.equal(cleanResourceDraft({...draft,sourceUrl:'https://publisher.example/book'}).sourceUrl,'https://publisher.example/book');
});
test('resource uploads validate PDF, real audio and UTF-8 TXT and enforce streamed size caps',async()=>{
 const req=bytes=>new Request('https://site.test/api/admin/resource-files',{method:'PUT',headers:{'content-type':'application/octet-stream','x-file-name':encodeURIComponent('../Book.pdf')},body:bytes});
 const pdfFile=await readResourceUpload(req(pdf),'pdf');assert.equal(pdfFile.mime,'application/pdf');assert.equal(pdfFile.filename,'.._Book.pdf');
 assert.equal((await readResourceUpload(req(new TextEncoder().encode('متن منبع آموزشی')),'text')).mime,'text/plain; charset=utf-8');
 const mp3=new Uint8Array(80);mp3.set([73,68,51]);assert.equal((await readResourceUpload(req(mp3),'audio')).mime,'audio/mpeg');
 await assert.rejects(readResourceUpload(req(new Uint8Array([255,0,254])),'text'),error=>error.status===415);
 await assert.rejects(readResourceUpload(req(new TextEncoder().encode('not a real PDF file content')),'pdf'),error=>error.status===415);
 await assert.rejects(readResourceUpload(req(pdf),'key'),error=>error.status===400);
 await assert.rejects(readResourceUpload(new Request('https://site.test',{method:'PUT',headers:{'content-length':String(26*1048576)},body:'x'}),'pdf'),error=>error.status===413);
 await assert.rejects(readResourceUpload(req(new Uint8Array(2*1048576+1)),'text'),error=>error.status===413);
});
test('selected library sources survive workspace restore and produce bounded study plans',()=>{
 const id='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',state=freshState();state.profile.exam=academic;
 state.studySources=[{id:'selection',title:draft.title,libraryId:id,exam:academic,skill:'reading',from:5,to:8,minutesPerPage:10}];
 const sources=normalizeSources(validateImport(state).studySources);assert.equal(sources[0].libraryId,id);
 const plan=makeSourcePlan(state.profile,sources,'2026-10-25');assert.ok(plan.days.some(d=>d.tasks.length));for(const day of plan.days)for(const task of day.tasks){assert.equal(task.sourceId,'selection');assert.ok(task.pageFrom>=5);assert.ok(task.pageTo<=8);}
});
