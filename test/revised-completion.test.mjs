import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanAnswerSlots,practiceTextSegments,practiceTextSources,cleanHighlights} from '../public/practice-core.mjs';
import {publicSection,validateExam} from '../lib/practice.mjs';

test('revised form markers become inline fields without consuming adjacent source words',()=>{
 const text='Postcode: 1\nTravelled by bus because cost of 2 too high';
 const second=text.indexOf('2'),slots=[{number:1,start:10,end:11},{number:2,start:second,end:second+1}];
 const parts=practiceTextSegments('form',text,slots);
 assert.deepEqual(parts.filter(p=>p.number).map(p=>p.number),[1,2]);
 assert.equal(parts.filter(p=>p.id).map(p=>p.text).join(''),'Postcode: \nTravelled by bus because cost of  too high');
 assert.equal(cleanAnswerSlots([{...slots[0],answer:'secret'},slots[1]],text)[0].answer,undefined);
});

test('slots reject mismatched markers, duplicate numbers, overlap and out-of-range positions',()=>{
 const text='Name: 1 Date: 2';
 for(const invalid of [
  [{number:2,start:6,end:7}],
  [{number:1,start:6,end:7},{number:1,start:14,end:15}],
  [{number:1,start:6,end:15}],
  [{number:1,start:6,end:1000}],
  [{number:2,start:14,end:15},{number:1,start:6,end:7}],
 ])assert.deepEqual(cleanAnswerSlots(invalid,text),[]);
});

test('both printed blank conventions preserve question numbers and immutable highlight fragments',()=>{
 const text='fish 1 ........ and drinks ........ (2) then 3 £ ........';
 const parts=practiceTextSegments('context',text);
 assert.deepEqual(parts.filter(p=>p.number).map(p=>p.number),[1,2,3]);
 assert.equal(parts.at(-1).prefix,'3 £ ');
 const section={materials:[],questions:[{id:'q1',type:'text',text:'',promptGroup:{id:'form',text:'Postcode: 1',answerSlots:[{number:1,start:10,end:11}]}}]};
 assert.equal(practiceTextSources(section).get('context-form-text-0'),'Postcode: ');
 assert.deepEqual(cleanHighlights(section,[{materialId:'context-form-text-0',start:0,end:8}]),[{materialId:'context-form-text-0',start:0,end:8}]);
});

test('parenthesized prefix slots take precedence and retain the printed currency and raw blanks',()=>{
 const parts=practiceTextSegments('form','Option (7) .... (8) ____ Road\nPrice (9) € …\nEnd ___ (10)');
 assert.deepEqual(parts.filter(p=>p.number).map(({number,raw})=>[number,raw]),[[7,'(7) ....'],[8,'(8) ____'],[9,'(9) € …'],[10,'___ (10)']]);
 assert.equal(parts.find(p=>p.number===9).prefix,'(9) € ');
});

test('native source tables and printed slots are public while answers and import evidence remain private',()=>{
 const table={caption:'Source data',headers:['Year','Value'],rows:[['2020','12']]};
 const section={id:'reading',title:'Reading',skill:'reading',seconds:3600,materials:[{id:'passage',text:'Source passage',tables:[table],privateEvidence:'hidden'}],questions:[{id:'q1',type:'text',text:'',materialId:'passage',acceptedAnswers:['private-key'],sourceAnchor:{kind:'context-only',number:1,groupId:'form'},promptGroup:{id:'form',text:'Postcode: 1',answerSlots:[{number:1,start:10,end:11,answer:'private-key'}],privateEvidence:'hidden'}}]};
 const source={id:'native-fixture',title:'Authorized source',exam:'IELTS Academic',sourceUrl:'/exam-assets/fixture.pdf',permissionConfirmed:true,sections:[section]};
 assert.doesNotThrow(()=>validateExam(source));
 const result=publicSection(section);
 assert.deepEqual(result.materials[0].tables,[table]);
 assert.deepEqual(result.questions[0].promptGroup.answerSlots,[{number:1,start:10,end:11}]);
 assert.doesNotMatch(JSON.stringify(result),/private-key|privateEvidence|acceptedAnswers/);
 source.sections[0].questions[0].promptGroup.answerSlots[0].end=1000;
 assert.throws(()=>validateExam(source),/printed answer slots/);
});
