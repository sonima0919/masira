import test from 'node:test';
import assert from 'node:assert/strict';
import EXAM_BANK from '../content/cambridge21-academic.mjs';
import {publicSection,practicePublic,practicePauseState,practicePauseTransition,shortSpeakingSection,gradePractice,cleanPromptTable} from '../lib/practice.mjs';
import {cleanHighlights,practiceTextSources,mergePracticeForm} from '../public/practice-core.mjs';
import {SOURCE_FIGURES,renderNativeFigure} from '../public/source-figures.mjs';
import {readPracticeVoices} from '../lib/practice-media.mjs';
import {refreshSourcePresentation} from '../lib/practice-library.mjs';
import {normalizeVocabulary,reviewVocabulary} from '../public/vocabulary.mjs';
import {freshState,validateImport} from '../public/core.mjs';
test('every Cambridge question is native text, including source tables and diagrams; assessment images stay server-only',()=>{
 let tables=0,figures=0;for(const bank of EXAM_BANK)for(const s of bank.sections){const safe=publicSection(s);assert.ok(safe.materials.every(m=>!m.image&&!m.pdf));assert.ok(safe.questions.every(q=>!q.promptGroup?.image));assert.doesNotMatch(JSON.stringify(safe),/assessmentImage|acceptedAnswers|answerGroup|transcripts/);tables+=safe.questions.filter(q=>q.promptGroup?.table).length;figures+=safe.materials.filter(m=>m.figure).length+safe.questions.filter(q=>q.promptGroup?.figure).length;}
 assert.equal(tables,3);assert.equal(figures,5);for(const id of Object.keys(SOURCE_FIGURES)){const html=renderNativeFigure(id);assert.match(html,/<svg/);assert.match(html,/<text/);assert.doesNotMatch(html,/<img|<script|(?:src|href)="https?:/);}assert.equal(renderNativeFigure('__proto__'),'');
 assert.throws(()=>cleanPromptTable({headers:['a'],rows:[['b','extra']]}));
});
test('annotations on questions, options and individual table fragments retain their notes across part saves',()=>{
 const section=publicSection(EXAM_BANK[1].sections[1]),sources=practiceTextSources(section),id=[...sources.keys()].find(id=>id.startsWith('header-')&&sources.get(id).includes('Research')),text=sources.get(id);
 const clean=cleanHighlights(section,[{materialId:id,start:0,end:8,note:'Review this result'},{materialId:'question-'+section.questions[0].id,start:0,end:3},{materialId:id,start:0,end:99999},{materialId:'missing',start:0,end:1}]);assert.equal(clean.length,2);assert.equal(clean.find(v=>v.note).note,'Review this result');
 const data=new FormData();data.set(section.questions[1].id,'visual');const next=mergePracticeForm(section,{answers:{[section.questions[0].id]:'rats'},highlights:clean,notes:'My notes'},data,[section.questions[1].id],{});assert.equal(next.answers[section.questions[0].id],'rats');assert.equal(next.answers[section.questions[1].id],'visual');assert.equal(next.highlights.find(v=>v.note).note,'Review this result');assert.ok(text.length>8);
});
test('server pause stores remaining time and resume after days cannot consume paused time or revive an expired test',()=>{
 const initial={deadline_at:160000,drafts:{reading:{answers:{a:'kept'}}}},change=practicePauseTransition(initial,true,100000),paused={...initial,drafts:change.drafts,deadline_at:change.deadline};assert.equal(practicePauseState(paused,9999999).remainingMs,60000);
 const resumed=practicePauseTransition(paused,false,9999999);assert.equal(resumed.deadline,10059999);assert.equal(resumed.drafts.reading.answers.a,'kept');assert.throws(()=>practicePauseTransition(initial,true,170000),e=>e.code==='practice_expired');assert.equal(practicePauseState({deadline_at:0,drafts:{}},900000).mode,'practice');
});
test('completed review exposes only the owning attempt draft and safe source sections, while active attempts have no review or transcript',()=>{
 const bank=structuredClone(EXAM_BANK[0]),s=bank.sections[0];s.transcripts=[{partId:'p1',title:'Part 1',text:'Source transcript',audio:s.materials.find(m=>m.audio).audio,start:0}];const attempt={id:'a',sections:['listening'],current_section:0,drafts:{listening:{notes:'Private note',answers:{[s.questions[0].id]:'ten'}}},results:{},reports:{},deadline_at:123,revision:1};assert.equal(practicePublic(attempt,bank).review,undefined);const done=practicePublic({...attempt,current_section:1},bank);assert.equal(done.review[0].draft.notes,'Private note');assert.equal(done.review[0].transcripts[0].text,'Source transcript');assert.doesNotMatch(JSON.stringify(done.review),/acceptedAnswers|assessmentImage/);
});
test('new interviews include 4 familiar questions, one cue card and 6 discussion questions; short mode retains the same source cue',()=>{
 for(const b of EXAM_BANK){const s=b.sections[3];assert.equal(s.questions.length,11);assert.equal(s.seconds,840);assert.deepEqual(s.parts.map(p=>p.questionIds.length),[4,1,6]);const short=shortSpeakingSection(s);assert.equal(short.questions[0].id,s.questions[4].id);assert.equal(short.questions.length,1);assert.equal(short.seconds,180);assert.match(short.materials[0].text,/You should say/);}
});
test('snapshot presentation updates only exact source question/key matches and never silently expands an old short speaking attempt',()=>{
 const original=structuredClone(EXAM_BANK[0]);original.sections[1].materials[0].image='/exam-assets/old.jpg';const short=shortSpeakingSection(original.sections[3]);original.sections[3]=short;const next=refreshSourcePresentation(original);assert.equal(next.sections[1].materials[0].image,undefined);assert.equal(next.sections[3].questions.length,1);assert.deepEqual(next.sections[1].questions.map(q=>q.acceptedAnswers),original.sections[1].questions.map(q=>q.acceptedAnswers));original.sections[1].questions[0].acceptedAnswers=['custom'];assert.equal(refreshSourcePresentation(original).sections[1].materials[0].image,'/exam-assets/old.jpg');
});
test('per-question voice packets contain real validated audio and reject foreign, duplicate and ambiguous slots',async()=>{
 const s=EXAM_BANK[0].sections[3],bytes=new Uint8Array(200);bytes.set([0x1a,0x45,0xdf,0xa3]);const file=new Blob([bytes],{type:'audio/webm'}),form=new FormData();form.append('audio:'+s.questions[0].id,file,'answer.webm');form.append('audio:'+s.questions[1].id,file,'answer2.webm');const voices=await readPracticeVoices(form,s);assert.equal(voices.length,2);assert.equal(voices[0].questionId,s.questions[0].id);assert.deepEqual(Buffer.from(voices[0].data,'base64'),Buffer.from(bytes));
 const bad=new FormData();bad.append('audio:foreign-question',file);await assert.rejects(readPracticeVoices(bad,s));form.append('audio',file);await assert.rejects(readPracticeVoices(form,s));
 let called=false;await assert.rejects(gradePractice({bank:EXAM_BANK[0],section:EXAM_BANK[0].sections[2],draft:{answers:{}},fetcher:async()=>{called=true;}}),e=>e.code==='writing_required');assert.equal(called,false);
});
test('vocabulary is bounded, deduplicated, persisted and schedules a real five-box review',()=>{
 const cards=normalizeVocabulary([{id:'one',term:'Review',meaning:'مرور',box:1,due:'2026-10-26'},{term:'review'}]);assert.equal(cards.length,1);const state=freshState();state.vocabulary=cards;assert.equal(validateImport(state).vocabulary[0].term,'Review');const advanced=reviewVocabulary(cards[0],true,new Date('2026-10-26T12:00:00Z'));assert.equal(advanced.box,2);assert.equal(advanced.due,'2026-10-27');const forgotten=reviewVocabulary({...cards[0],box:5},false,new Date('2026-10-26T12:00:00Z'));assert.equal(forgotten.box,1);assert.equal(forgotten.due,'2026-10-27');
});
