import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {cleanNativePaper,makeNativeExam} from '../lib/exam-import.mjs';
import {createLibraryEntry,saveLibraryEntry,publishLibraryEntry,publishedExamBank,savePracticeAsset} from '../lib/practice-library.mjs';
import {publicSection,cleanPracticeDraft,markPractice} from '../lib/practice.mjs';
import {sectionParts,mergePracticeForm,practiceProgress,cleanHighlights} from '../public/practice-core.mjs';
const uploadedExamBank=async db=>(await publishedExamBank(db)).filter(p=>!p.id.startsWith('cambridge-'));

const template=JSON.parse(readFileSync(new URL('../public/exam-template.json',import.meta.url),'utf8'));
const copy=value=>JSON.parse(JSON.stringify(value));
function database(){const sql=new DatabaseSync(':memory:');for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));return {prepare(query){const statement=sql.prepare(query);let args=[];return {bind(...p){args=p;return this;},async first(){return statement.get(...args)||null;},async run(){return statement.run(...args);},async all(){return {results:statement.all(...args)};}};},async batch(statements){sql.exec('BEGIN');try{const result=await Promise.all(statements.map(s=>s.run()));sql.exec('COMMIT');return result;}catch(error){sql.exec('ROLLBACK');throw error;}}};}
test('native full-source papers require explicit review and preserve all parts in the private published snapshot',async()=>{
 const db=database();let entry=await createLibraryEntry(db,{...template,nativePaper:template});
 await assert.rejects(publishLibraryEntry(db,entry.id,entry.revision),error=>error.code==='paper_review_required');
 entry=await saveLibraryEntry(db,entry.id,entry.revision,{...entry.draft,paperReviewed:true});entry=await publishLibraryEntry(db,entry.id,entry.revision);
 const bank=(await uploadedExamBank(db))[0];assert.equal(bank.sections.length,2);assert.equal(bank.sections[0].parts.length,2);assert.equal(bank.sections[1].questions.length,2);assert.equal(entry.draft.minutes,120);
 const visible=publicSection(bank.sections[0]);assert.equal(visible.parts[1].questionIds[0],'demo-q4');assert.equal(visible.questions[0].acceptedAnswers,undefined);assert.ok(!JSON.stringify(visible).includes('acceptedAnswers'));
 const bad=copy(template);bad.sections[0].questions[0].acceptedAnswers=[];assert.throws(()=>cleanNativePaper(bad),error=>error.code==='invalid_paper_key');
});
test('a native paper cannot publish audio aliases without its own files or expose private answer PDFs',()=>{
 const paper=copy(template);paper.sections[0].skill='listening';paper.sections[0].materials[0].audio='audio:1';
 const entry={id:'test',draft:{...template,nativePaper:paper,paperReviewed:true}};
 assert.throws(()=>makeNativeExam(entry,[]),error=>error.code==='paper_media_missing');
 const asset={id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',kind:'audio',filename:'audio.mp3',url:'/api/practice/files/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'};
 assert.equal(makeNativeExam(entry,[asset]).sections[0].materials[0].audio,asset.url);
 entry.draft.nativePaper.sections[0].materials[0].audio='/api/practice/files/ffffffff-bbbb-cccc-dddd-eeeeeeeeeeee';assert.throws(()=>makeNativeExam(entry,[asset]),error=>error.code==='paper_media_missing');
 entry.draft.nativePaper.sections[0].materials[0].audio=asset.url;assert.throws(()=>makeNativeExam(entry,[{...asset,kind:'key'}]),error=>error.code==='paper_media_missing');
});
test('changing a native paper attachment revokes review before republishing',async()=>{
 const db=database(),bucket={async put(){},async delete(){}};let entry=await createLibraryEntry(db,{...template,nativePaper:template,paperReviewed:true});
 entry=await savePracticeAsset(db,bucket,entry.id,entry.revision,'audio',{filename:'audio.mp3',mime:'audio/mpeg',bytes:new Uint8Array(30)});assert.equal(entry.draft.paperReviewed,false);
 await assert.rejects(publishLibraryEntry(db,entry.id,entry.revision),error=>error.code==='paper_review_required');
});
test('native imports reject traversal, duplicate question assignments and incomplete part coverage',()=>{
 let paper=copy(template);paper.sections[0].materials[0].image='/exam-assets/../secret';assert.throws(()=>cleanNativePaper(paper));
 paper=copy(template);paper.sections[0].parts[1].questionIds.push('demo-q1');assert.throws(()=>cleanNativePaper(paper));
 paper=copy(template);paper.sections[0].parts[0].questionIds.pop();assert.throws(()=>cleanNativePaper(paper));
 paper=copy(template);paper.sections[1].questions[0].id='demo-q1';assert.throws(()=>cleanNativePaper(paper));
 paper=copy(template);paper.sections[0].questions[0].materialId='missing';assert.throws(()=>cleanNativePaper(paper));
 paper=copy(template);paper.sections[0].questions[0].id='__proto__';assert.throws(()=>cleanNativePaper(paper));
});
test('letter-valued options score against the actual key without exposing arbitrary option fields',()=>{
 const paper=copy(template),q=paper.sections[0].questions[2];q.options=[{value:'A',text:'Repeat the comparison',secret:'private'},{value:'B',text:'Buy equipment'}];q.acceptedAnswers=['A'];
 const section=cleanNativePaper(paper).sections[0],visible=publicSection(section);assert.deepEqual(visible.questions[2].options,[{value:'A',text:'Repeat the comparison'},{value:'B',text:'Buy equipment'}]);assert.equal(markPractice(section,{answers:{'demo-q3':'A'}}).details[2].correct,true);
});
test('part changes preserve hidden answers, flags, notes and annotations while allowing a visible answer to be cleared',()=>{
 const section=template.sections[0],previous={answers:{'demo-q1':'roof','demo-q4':'C'},flags:{'demo-q1':true,'demo-q4':true},notes:'Keep my note',highlights:[{materialId:'garden',start:0,end:5}],audioProgress:{}};
 const data=new FormData();data.set('demo-q1','');const merged=mergePracticeForm(section,previous,data,['demo-q1'],{'demo-q1':false});
 assert.equal(merged.answers['demo-q4'],'C');assert.equal(merged.flags['demo-q4'],true);assert.equal(merged.answers['demo-q1'],'');assert.equal(merged.notes,'Keep my note');assert.equal(merged.highlights.length,1);assert.equal(practiceProgress(section,merged).answered,1);
 const parts=sectionParts(publicSection(section));assert.equal(parts[1].materials[0].id,'sound');assert.deepEqual(parts[1].questions.map(q=>q.id),['demo-q4','demo-q5','demo-q6']);
});
test('highlights and audio progress are bounded, survive saves, and never import arbitrary draft fields',()=>{
 const section=copy(template.sections[0]);section.materials[0].audio='/exam-assets/audio.mp3';
 const highlights=cleanHighlights(section,[{materialId:'garden',start:1,end:5},{materialId:'garden',start:3,end:8},{materialId:'missing',start:0,end:2},{materialId:'sound',start:-1,end:5},{materialId:'garden',start:0,end:100000}]);assert.deepEqual(highlights,[{materialId:'garden',start:1,end:8}]);
 const saved=cleanPracticeDraft(section,{answers:{'demo-q1':'roof',unknown:'bad'},flags:{'demo-q1':true},notes:'My note',highlights,audioProgress:{garden:{position:90000,played:true,ended:false},missing:{position:10,played:true}},admin:true});
 assert.equal(saved.audioProgress.garden.position,7200);assert.equal(saved.audioProgress.missing,undefined);assert.equal(saved.admin,undefined);assert.equal(saved.answers.unknown,undefined);assert.deepEqual(saved.highlights,highlights);
});
