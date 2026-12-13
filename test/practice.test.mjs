import test from 'node:test';
import assert from 'node:assert/strict';
import {validateExam,publicSection,markPractice,cleanPracticeDraft,practicePublic,gradePractice} from '../lib/practice.mjs';
const source={id:'reviewed',title:'Authorized fixture',exam:'IELTS Academic',collection:'Test fixture',sourceUrl:'https://example.edu/source',permissionConfirmed:true,sections:[{id:'reading',skill:'reading',title:'Reading',seconds:3600,materials:[{id:'passage',text:'Original authorized fixture text.'}],questions:[{id:'q1',text:'Choice',type:'choice',options:['A','B'],acceptedAnswers:['A'],explanation:'Reviewed explanation'},{id:'q2',text:'Text',type:'text',acceptedAnswers:['city library','town library'],maxWords:2},{id:'q3',text:'Select two',type:'multi',options:['A','B','C'],acceptedAnswers:[['A','C']]},{id:'q4',text:'Order',type:'order',options:['First','Second'],acceptedAnswers:[['First','Second']]}]}]};
test('only reviewed authorized source tests enter the library; no traversal or invented keys',()=>{
 assert.equal(validateExam(source).id,'reviewed');assert.throws(()=>validateExam({...source,permissionConfirmed:false}));assert.throws(()=>validateExam({...source,sections:[{...source.sections[0],materials:[{image:'/exam-assets/../secret'}]}]}));assert.throws(()=>validateExam({...source,sections:[{...source.sections[0],questions:[{id:'missing',type:'text',text:'No key'}]}]}));
});
test('active tests never reveal keys and objective marks honor alternatives, word limits and ordered versus unordered answers',()=>{
 const section=source.sections[0],visible=JSON.stringify(publicSection(section));assert.ok(!visible.includes('acceptedAnswers'));assert.ok(!visible.includes('Reviewed explanation'));
 const draft=cleanPracticeDraft(section,{answers:{q1:'A',q2:'  TOWN   LIBRARY ',q3:['C','A'],q4:['Second','First'],unknown:'injected'},flags:{q1:true},notes:'My notes'});
 const marked=markPractice(section,draft);assert.equal(marked.correct,3);assert.equal(marked.total,4);assert.equal(draft.answers.unknown,undefined);assert.equal(draft.flags.q1,true);assert.equal(marked.details[3].correct,false);
});
test('the player uses a saved server deadline and only exposes the current section',()=>{
 const session=practicePublic({id:'attempt',sections:['reading'],current_section:0,deadline_at:123456,revision:3,drafts:{reading:{answers:{q1:'A'}}},results:{},reports:{}},source,100000);assert.equal(session.deadline,123456);assert.equal(session.serverNow,100000);assert.equal(session.draft.answers.q1,'A');assert.equal(session.complete,false);assert.equal(session.section.questions[0].acceptedAnswers,undefined);
});
test('practice writing grades actual user input and cannot create an official TOEFL score',async()=>{
 const section={...source.sections[0],skill:'writing',questions:[{id:'essay',type:'writing',text:'Authorized task'}]};let sent;
 const r=await gradePractice({key:'test-only',bank:{...source,exam:'TOEFL iBT'},section,draft:{answers:{essay:'My actual written answer.'}},fetcher:async(url,options)=>{sent=JSON.parse(options.body);return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({summary:'Feedback',assessable:true,score:90,cefr:'B1',criteria:[],strengths:[],gaps:[],nextSteps:[],corrections:[],improvedAnswer:'',transcript:''})}]}}]});}});assert.ok(sent.contents[0].parts[0].text.includes('My actual written answer.'));assert.equal(r.score,null);assert.match(r.scale,/۰ تا ۵/);
});
test('source speaking assessment sends the real recording and refuses to score inaudible evidence',async()=>{
 const section={id:'speaking',title:'Short speaking',skill:'speaking',seconds:120,materials:[],questions:[{id:'cue',type:'speaking',text:'Describe a place where you study.'}]},audio={mimeType:'audio/webm',data:Buffer.from('actual audio bytes').toString('base64')};let sent;
 const result=await gradePractice({key:'test-only',bank:source,section,draft:{answers:{}},audio,fetcher:async(url,options)=>{sent=JSON.parse(options.body);return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({summary:'صدا شنیده نمی‌شود.',assessable:false,score:8,cefr:'C1',criteria:[{name:'Pronunciation',score:8,feedback:'صدای کافی نیست.',evidence:''}],strengths:[],gaps:[],nextSteps:[],corrections:[],improvedAnswer:'',transcript:''})}]}}]});}});
 assert.deepEqual(sent.contents[0].parts[1].inlineData,audio);assert.equal(JSON.parse(sent.contents[0].parts[0].text).sectionSeconds,120);assert.equal(result.score,null);assert.equal(result.criteria[0].score,null);assert.equal(result.cefr,'');assert.match(JSON.parse(sent.contents[0].parts[0].text).tasks[0].text,/where you study/);
});
