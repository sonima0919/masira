import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EXAM_BANK} from '../content/exam-bank.mjs';
import {CAMBRIDGE_SOURCE_IDS} from '../content/cambridge-selection.mjs';
import {markPractice,validateExam} from '../lib/practice.mjs';
import {cleanAnswerSlots,practiceOptionSupportsKey,practiceTextSegments} from '../public/practice-core.mjs';
import allowlist from '../content/cambridge-1-21-allowlist.json' with {type:'json'};

const suppliedIds=new Set(CAMBRIDGE_SOURCE_IDS);
const papers=EXAM_BANK.filter(paper=>suppliedIds.has(paper.id));
const paper=id=>EXAM_BANK.find(candidate=>candidate.id===id);
const section=(id,skill)=>paper(id).sections.find(candidate=>candidate.skill===skill);
const question=(id,skill,number)=>section(id,skill).questions.find(q=>(q.sourceAnchor?.number??Number(/-q(\d+)$/.exec(q.id)?.[1]))===number);
const groupsOf=s=>{const out=[];const questions=s.questions;for(let i=0;i<questions.length;){const group=[questions[i++]];while(i<questions.length&&!questions[i].promptGroup&&!questions[i].builder?.standalone)group.push(questions[i++]);out.push({prompt:group[0].promptGroup,group});}return out;};
const groupById=id=>{for(const candidate of papers)for(const s of candidate.sections)if(['reading','listening'].includes(s.skill))for(const g of groupsOf(s))if(g.prompt?.id===id)return {...g,section:s,paper:candidate};throw new Error('Group not found '+id);};
const mark=(id,skill,number,value)=>{const s=section(id,skill),q=question(id,skill,number);return markPractice(s,{answers:{[q.id]:value}}).details.find(item=>item.id===q.id).correct;};

test('Cambridge 1–21 stays structurally valid and all 71 scored sections grade their stored keys',()=>{
 assert.equal(papers.length,99);
 let scored=0,questions=0;
 for(const p of papers){validateExam(p);for(const s of p.sections){if(!['reading','listening'].includes(s.skill)||s.keyStatus==='unavailable')continue;scored++;questions+=s.questions.length;
  const used=new Map(),answers={};
  for(const q of s.questions){let index=0;if(q.answerGroup){index=used.get(q.answerGroup)||0;used.set(q.answerGroup,index+1);}const pick=q.acceptedAnswers[Math.min(index,q.acceptedAnswers.length-1)];answers[q.id]=pick;}
  const result=markPractice(s,{answers});
  assert.equal(result.correct,s.questions.length,`Stored key self-score failed for ${p.id} ${s.skill}`);
 }}
 assert.equal(scored,71);assert.equal(questions,2845);
});

test('scored keys keep no OCR annotations, case duplicates or unreachable options',()=>{
 for(const p of papers)for(const s of p.sections){
  if(!['reading','listening'].includes(s.skill)||s.keyStatus==='unavailable')continue;
  for(const q of s.questions){
   const keys=(q.acceptedAnswers||[]).flat().filter(value=>typeof value==='string');
   for(const value of keys){
    assert.doesNotMatch(value,/\/\//,q.id);
    assert.doesNotMatch(value,/\bOR\b/,q.id);
    if(/\bNOT\b/.test(value))assert.match(value,/\bNOT GIVEN\b/i,q.id);
    if(/[()]/.test(value))assert.match(value,/\bNOT GIVEN\b/i,q.id);
    assert.ok(value.length<=70,q.id);
   }
   if(!q.answerFieldCount){const normalized=keys.map(value=>value.toLowerCase().replace(/\s+/g,' ').trim());assert.equal(new Set(normalized).size,normalized.length,q.id);}
   if(q.options&&['choice','multi','matching','tfng','ynng'].includes(q.type))for(const key of keys)assert.ok(q.options.some(option=>practiceOptionSupportsKey(option,key)),`Unreachable key ${key} for ${q.id}`);
  }
 }
});

test('Cambridge 1 Test 4 Reading headings and processes use printed roman-numeral keys',()=>{
 const c1='cambridge-1-academic-test-4';
 for(const [n,letter] of [[1,'viii'],[2,'i'],[3,'ix'],[4,'iii'],[5,'vi']]){const q=question(c1,'reading',n);assert.equal(q.type,'matching',q.id);assert.deepEqual(q.acceptedAnswers,[letter]);assert.ok(q.options.some(o=>o.value===letter));assert.equal(mark(c1,'reading',n,letter),true);assert.equal(mark(c1,'reading',n,'viii The future of fibre optics the excitement felt about'),false);}
 for(const [n,letter] of [[32,'vi'],[33,'iii'],[34,'i'],[35,'ii']]){const q=question(c1,'reading',n);assert.equal(q.type,'matching',q.id);assert.deepEqual(q.acceptedAnswers,[letter]);assert.equal(mark(c1,'reading',n,letter),true);}
 assert.deepEqual(question(c1,'reading',2).options.map(o=>o.value),['i','ii','iii','iv','v','vi','vii','viii','ix','x']);
 assert.deepEqual(question(c1,'reading',33).options.map(o=>o.value),['i','ii','iii','iv','v','vi']);
});

test('Cambridge 3 Test 3 Listening printed annotations are parsed into clean accepted answers',()=>{
 const id='cambridge-3-academic-test-3';
 assert.deepEqual(question(id,'listening',12).acceptedAnswers,['year','annum']);
 assert.equal(mark(id,'listening',12,'annum'),true);assert.equal(mark(id,'listening',12,'annual'),false);
 assert.deepEqual(question(id,'listening',13).acceptedAnswers,['reception']);
 assert.equal(mark(id,'listening',13,'reception'),true);assert.equal(mark(id,'listening',13,'Sports Centre'),false);
 assert.deepEqual(question(id,'listening',23).acceptedAnswers,['Blind Puzzle','Blind Jigsaw Puzzle']);
 assert.equal(mark(id,'listening',23,'Blind Puzzle'),true);assert.equal(mark(id,'listening',23,'Jigsaw'),false);
 for(const n of [25,26,27]){
  const keys=question(id,'listening',n).acceptedAnswers;
  assert.deepEqual(keys,question(id,'listening',25).acceptedAnswers);
  for(const value of ['safe for children','educational',"it's educational",'price is good','price good','inexpensive','not expensive','cheap','cheap price','good price','is good price'])assert.ok(keys.includes(value),value);
 }
 for(const value of ['educational','inexpensive','price is good'])assert.equal(mark(id,'listening',25,value),true,value);
 assert.equal(mark(id,'listening',25,'safe for children'),true);
 assert.deepEqual(question(id,'listening',28).acceptedAnswers,['electrics']);assert.equal(mark(id,'listening',28,'electric'),false);
 assert.deepEqual(question(id,'listening',29).acceptedAnswers,['plastic pieces','in plastic']);assert.equal(mark(id,'listening',29,'pieces'),false);
 for(const value of ['20 50 2.5','20 cm 50 cm 2 and a half cm','20 50 2 and a half','20 cm 50 cm 2.5 cm'])assert.equal(mark(id,'listening',24,value),true,value);
});

test('OCR-truncated choice keys and letter-only matching groups are repaired',()=>{
 assert.deepEqual(question('cambridge-16-academic-test-2','reading',15).acceptedAnswers,['C']);
 assert.equal(question('cambridge-16-academic-test-2','reading',15).type,'choice');
 assert.equal(mark('cambridge-16-academic-test-2','reading',15,'C'),true);
 assert.equal(mark('cambridge-16-academic-test-2','reading',15,'Cc'),false);
 for(const [id,number] of [['cambridge-14-academic-test-1',17],['cambridge-14-academic-test-2',30],['cambridge-14-academic-test-3',20]]){
  const q=question(id,'listening',number);assert.deepEqual(q.acceptedAnswers,['C'],q.id);assert.equal(q.type,'matching',q.id);assert.equal(mark(id,'listening',number,'C'),true,q.id);
 }
 assert.deepEqual(question('cambridge-2-general-test-b','reading',33).acceptedAnswers,['transmitted','transmitted electronically']);
 assert.deepEqual(question('cambridge-20-academic-test-3','listening',8).acceptedAnswers,['space']);
});

test('printed answer slots are valid, unique and align one-to-one with their group questions',()=>{
 let groups=0,slots=0;
 for(const p of papers)for(const s of p.sections){
  if(!['reading','listening'].includes(s.skill))continue;
  for(const {prompt,group} of groupsOf(s)){
   if(!prompt?.answerSlots)continue;
   groups++;slots+=prompt.answerSlots.length;
   assert.equal(cleanAnswerSlots(prompt.answerSlots,prompt.text).length,prompt.answerSlots.length,prompt.id);
   const numbers=prompt.answerSlots.map(slot=>slot.number);
   assert.equal(new Set(numbers).size,numbers.length,prompt.id);
   const expected=group.map(q=>q.sourceAnchor?.number??Number(/-q(\d+)$/.exec(q.id)?.[1])).sort((a,b)=>a-b);
   assert.deepEqual([...numbers].sort((a,b)=>a-b),expected,prompt.id);
  }
 }
 assert.ok(groups>=370,`expected repaired slot coverage, got ${groups}`);assert.ok(slots>=2100,`expected repaired slot count, got ${slots}`);
});

test('every un-slotted text group is explicitly tracked in the reviewed allowlist and scored sections have none',()=>{
 const allowed=new Set(allowlist.groups.map(group=>`${group.examId}|${group.skill}|${group.groupId}`));
 const seen=new Set();
 for(const p of papers)for(const s of p.sections){
  if(!['reading','listening'].includes(s.skill))continue;
  for(const {prompt,group} of groupsOf(s)){
   if(!prompt)continue;
   const textQuestions=group.filter(q=>q.type==='text');
   if(!textQuestions.length)continue;
   const fragments=practiceTextSegments('context-'+prompt.id,prompt.text,prompt.answerSlots)
    .concat(prompt.table?[prompt.table.caption,...prompt.table.headers,...prompt.table.rows.flat()].flatMap(value=>practiceTextSegments('cell',value)):[],(prompt.flow||[]).flatMap(step=>practiceTextSegments('step',step)),practiceTextSegments('after',prompt.after));
   const missing=textQuestions.filter(q=>{const number=q.sourceAnchor?.number??Number(/-q(\d+)$/.exec(q.id)?.[1]??s.questions.indexOf(q)+1);return fragments.filter(part=>part.number===number&&!part.part).length!==1;});
   const key=`${p.id}|${s.skill}|${prompt.id}`;
   if(prompt.image&&!prompt.table){assert.ok(allowed.has(key),'image-only group not allowlisted: '+key);seen.add(key);continue;}
   if(missing.length){
    assert.ok(allowed.has(key),'un-slotted group not allowlisted: '+key);seen.add(key);
    assert.equal(s.keyStatus,'unavailable','Scored section still has un-slotted text questions: '+key);
   }
  }
 }
 for(const key of allowed)assert.ok(seen.has(key),'stale allowlist entry '+key);
});

test('Cambridge 1–21 prompt-text defects are repaired with source-backed content',()=>{
 const c1t4=groupById('c1-academic-t4-listening-context-26').prompt;
 assert.equal((c1t4.text.match(/\(26\)/g)||[]).length,1);assert.equal((c1t4.text.match(/\(31\)/g)||[]).length,1);
 const c1t3=groupById('c1-academic-t3-listening-context-5').prompt;
 assert.equal((c1t3.text.match(/Application for parking sticker/g)||[]).length,1);
 const c6t2=groupById('c6-academic-t2-listening-context-21').prompt;
 assert.doesNotMatch(c6t2.text,/Context26/);assert.match(c6t2.text,/\(26\)/);assert.doesNotMatch(c6t2.text,/^SECTION3/);
 for(const id of ['c11-academic-t1-listening-context-1','c15-academic-t1-listening-context-31','c18-academic-t2-listening-context-31','c18-academic-t3-listening-context-31']){
  const {prompt,section:s}=groupById(id);assert.ok(!(s.materials||[]).some(m=>m.text===prompt.text),id);
 }
 const c4a=groupById('c4-academic-t3-reading-context-27').prompt;
 assert.match(c4a.text,/Which paragraph contains the following information/);assert.doesNotMatch(c4a.text,/READING PASSAGE 3/);
 const c4b=groupById('c4-academic-t3-reading-context-32');
 assert.ok(c4b.prompt.table);assert.equal(c4b.prompt.table.rows.length,4);assert.doesNotMatch(c4b.prompt.text,/READING PASSAGE 3/);
 const c4c=groupById('c4-academic-t3-reading-context-37').prompt;
 assert.match(c4c.text,/Complete the summary of paragraph G/);assert.doesNotMatch(c4c.text,/READING PASSAGE 3/);
 const c6r=groupById('c6-academic-t1-reading-context-27');
 assert.match(c6r.prompt.text,/List of Headings/);assert.doesNotMatch(c6r.prompt.text,/Test J|·'--~·~/);
 assert.deepEqual(question('cambridge-6-academic-test-1','reading',27).options.map(o=>o.value),['i','ii','iii','iv','v','vi','vii','viii','ix']);
 assert.equal(question('cambridge-6-academic-test-1','reading',29).text,'Paragraph D');
 const gta30=groupById('c1-general-tA-reading-context-30').prompt;
 assert.match(gta30.text,/SUMMARY/);assert.match(gta30.text,/\(30\)/);
 const gta37=groupById('c1-general-tA-reading-context-37').prompt;
 assert.match(gta37.text,/complete the flow/);assert.doesNotMatch(gta37.text,/SUMMARY/);
 const c13=groupById('c13-academic-t2-reading-context-1').prompt;
 assert.doesNotMatch(c13.text,/Questions 10\.\.\.13/);
 const c14t3=groupById('c14-academic-t3-listening-context-13');
 assert.match(c14t3.prompt.text,/Which TWO ways that volunteers/);assert.doesNotMatch(c14t3.prompt.text,/iMIich/);
 assert.ok(c14t3.group.every(q=>q.type==='choice'&&JSON.stringify(q.options)===JSON.stringify(c14t3.group[0].options)));
 for(const m of ['cambridge-14-academic-test-1','cambridge-14-academic-test-2','cambridge-14-academic-test-4','cambridge-17-academic-test-1','cambridge-18-academic-test-2','cambridge-20-academic-test-3']){
  for(const s of paper(m).sections)for(const q of s.questions)if(q.promptGroup?.text&&s.materials?.some(x=>x.text===q.promptGroup.text))assert.fail('Prompt text duplicates material: '+q.promptGroup.id);
 }
 const c9=groupById('c9-academic-t4-listening-context-26').prompt;
 assert.match(c9.text,/26 How did the students do their practical sessions\?/);assert.equal(c9.answerSlots.length,5);
 const c20=question('cambridge-20-academic-test-3','reading',24);
 assert.match(groupById('c20-academic-t3-reading-context-24').prompt.text,/24\.\s+Corals/);
 assert.equal(c20.sourceAnchor.number,24);
});

test('practiceTextSegments accepts a dot leader separated from its number by a line break',()=>{
 const parts=practiceTextSegments('g','Must have own ………...\n                  (7) Larch');
 assert.deepEqual(parts.filter(part=>part.number).map(part=>part.number),[7]);
});

test('Cambridge 4 printed keys are verified against the printed key pages and activate scoring',()=>{
 for(let t=1;t<=4;t++)for(const skill of ['listening','reading']){
  const id='cambridge-4-academic-test-'+t,s=section(id,skill);
  assert.equal(s.keyStatus,undefined,id+' '+skill);
  assert.equal(s.sourceKeyReview.page,98+t*2-(skill==='listening'?1:0),id+' '+skill);
  assert.equal(s.sourceKeyReview.printedPage,151+t*2-(skill==='listening'?1:0),id+' '+skill);
  assert.ok(s.questions.every(q=>q.acceptedAnswers?.length),id+' '+skill);
  assert.equal(s.questions.length,40,id+' '+skill);
 }
 assert.ok(!allowlist.groups.some(g=>g.examId.startsWith('cambridge-4-')),'C4 allowlist must be empty');
 // T1 Listening Q11: both blanks required, either order, one mark
 assert.equal(mark('cambridge-4-academic-test-1','listening',11,['coal','firewood']),true);
 assert.equal(mark('cambridge-4-academic-test-1','listening',11,['firewood','coal']),true);
 assert.equal(mark('cambridge-4-academic-test-1','listening',11,['coal','coal']),false);
 assert.equal(question('cambridge-4-academic-test-1','listening',11).answerFieldCount,2);
 // T1 Reading Q17/Q21: two linked blanks
 assert.equal(mark('cambridge-4-academic-test-1','reading',17,['forward','downward']),true);
 assert.equal(mark('cambridge-4-academic-test-1','reading',17,['downward','forward']),true);
 assert.equal(mark('cambridge-4-academic-test-1','reading',21,['humpback','bowhead']),true);
 // T2 Listening Q25/26 and Q39/40: choose TWO letters in either order (39/40 printed E is the official key; scanned glyph misreads as I)
 const c4t2l=section('cambridge-4-academic-test-2','listening');
 assert.equal(markPractice(c4t2l,{answers:{'c4-academic-t2-listening-q25':'B','c4-academic-t2-listening-q26':'C'}}).correct,2);
 assert.equal(markPractice(c4t2l,{answers:{'c4-academic-t2-listening-q25':'B','c4-academic-t2-listening-q26':'B'}}).correct,1);
 assert.equal(mark('cambridge-4-academic-test-2','listening',39,'D'),true);
 assert.equal(mark('cambridge-4-academic-test-2','listening',40,'E'),true);
 assert.equal(mark('cambridge-4-academic-test-2','listening',39,'I'),false);
 // T3 Listening Q38/Q40: single-number choose-TWO multi questions
 assert.equal(mark('cambridge-4-academic-test-3','listening',38,['D','F']),true);
 assert.equal(mark('cambridge-4-academic-test-3','listening',38,['F','D']),true);
 assert.equal(mark('cambridge-4-academic-test-3','listening',38,['D','D']),false);
 assert.equal(mark('cambridge-4-academic-test-3','listening',40,['C','A']),true);
 assert.equal(question('cambridge-4-academic-test-3','listening',38).type,'multi');
 // T3 Reading Q14–17 and T4 Reading Q28–31 headings have the full printed lists
 assert.deepEqual(question('cambridge-4-academic-test-3','reading',14).options.map(o=>o.value),['i','ii','iii','iv','v','vi']);
 assert.deepEqual([14,15,16,17].map(n=>question('cambridge-4-academic-test-3','reading',n).acceptedAnswers[0]),['iii','i','iv','vi']);
 assert.deepEqual(question('cambridge-4-academic-test-4','reading',28).options.map(o=>o.value),['i','ii','iii','iv','v','vi','vii','viii']);
 assert.deepEqual([28,29,30,31].map(n=>question('cambridge-4-academic-test-4','reading',n).acceptedAnswers[0]),['iv','i','iii','v']);
 // T4 Listening Q8/9 and Q39/40 choose-TWO; Q2/3 either order
 const c4t4l=section('cambridge-4-academic-test-4','listening');
 assert.equal(markPractice(c4t4l,{answers:{'c4-academic-t4-listening-q2':'students','c4-academic-t4-listening-q3':'office staff'}}).correct,2);
 assert.equal(markPractice(c4t4l,{answers:{'c4-academic-t4-listening-q8':'music','c4-academic-t4-listening-q9':'photos'}}).correct,2);
 assert.equal(markPractice(c4t4l,{answers:{'c4-academic-t4-listening-q39':'B','c4-academic-t4-listening-q40':'E'}}).correct,2);
 // T4 Reading Q25/26 either order; T2 Reading Q33–35 any order
 assert.equal(markPractice(section('cambridge-4-academic-test-4','reading'),{answers:{'c4-academic-t4-reading-q25':'historical discipline','c4-academic-t4-reading-q26':'humanistic study'}}).correct,2);
 assert.equal(markPractice(section('cambridge-4-academic-test-2','reading'),{answers:{'c4-academic-t2-reading-q33':'F','c4-academic-t2-reading-q34':'A','c4-academic-t2-reading-q35':'C'}}).correct,3);
 // T1 Listening Section 2 plan answers are place names from the printed key; T1 Reading 27–32 letters
 assert.equal(mark('cambridge-4-academic-test-1','listening',14,'Woodside'),true);
 assert.equal(mark('cambridge-4-academic-test-1','listening',15,'Ticket Office'),true);
 assert.equal(mark('cambridge-4-academic-test-1','listening',16,'Gift Shop'),true);
 assert.equal(mark('cambridge-4-academic-test-1','listening',17,'main Workshop'),true);
 assert.equal(mark('cambridge-4-academic-test-1','listening',18,'Showroom'),true);
 assert.equal(mark('cambridge-4-academic-test-1','listening',19,'Café'),true);
 assert.equal(mark('cambridge-4-academic-test-1','listening',20,'cottages'),true);
 for(const [n,letter] of [[27,'C'],[28,'C'],[29,'A'],[30,'E'],[31,'C'],[32,'A']])assert.equal(mark('cambridge-4-academic-test-1','reading',n,letter),true,'c4 t1 reading q'+n);
 // T1 Listening chart matching questions now carry readable labels
 for(const n of [28,29,30])assert.match(question('cambridge-4-academic-test-1','listening',n).text,/bar/i);
 // T2 Reading Q1 is a text answer, not YNNG
 assert.equal(question('cambridge-4-academic-test-2','reading',1).type,'text');
});

test('Cambridge 1–3 printed keys are verified against the printed key pages and activate scoring',()=>{
 const verified={
  'cambridge-1-academic-test-2|listening':[140,134],'cambridge-1-academic-test-2|reading':[141,135],
  'cambridge-1-academic-test-3|listening':[144,138],'cambridge-1-academic-test-4|listening':[148,142],
  'cambridge-1-general-test-a|reading':[152,146],
  'cambridge-2-academic-test-1|listening':[71,71],'cambridge-2-academic-test-1|reading':[71,71],
  'cambridge-2-academic-test-2|reading':[72,72],'cambridge-2-academic-test-3|listening':[73,73],
  'cambridge-2-academic-test-3|reading':[73,73],'cambridge-2-academic-test-4|listening':[74,74],
  'cambridge-2-academic-test-4|reading':[74,74],'cambridge-2-general-test-a|reading':[75,75],
  'cambridge-3-academic-test-1|listening':[154,149],'cambridge-3-academic-test-1|reading':[155,150],
  'cambridge-3-academic-test-2|listening':[156,151],'cambridge-3-academic-test-2|reading':[157,152],
  'cambridge-3-academic-test-3|reading':[159,154],'cambridge-3-academic-test-4|listening':[160,155],
  'cambridge-3-academic-test-4|reading':[161,156],'cambridge-3-general-test-a|reading':[162,157],
  'cambridge-3-general-test-b|reading':[163,158]
 };
 for(const [key,[page,printedPage]] of Object.entries(verified)){
  const [id,skill]=key.split('|'),s=section(id,skill);
  assert.equal(s.keyStatus,undefined,key);
  assert.equal(s.sourceKeyReview.page,page,key);
  assert.equal(s.sourceKeyReview.printedPage,printedPage,key);
  assert.ok(s.questions.every(q=>q.acceptedAnswers?.length),key);
 }
 assert.ok(!allowlist.groups.some(g=>/^cambridge-[123]-/.test(g.examId)),'C1–C3 allowlist must be empty');
 // printed alternatives and accepted annotations
 assert.equal(mark('cambridge-1-academic-test-2','listening',3,'not friendly'),true);
 assert.equal(mark('cambridge-1-academic-test-2','listening',3,'lonely'),false);
 assert.equal(mark('cambridge-1-academic-test-2','listening',30,'ones to ripen'),true);
 assert.equal(mark('cambridge-1-academic-test-2','listening',40,'eat in moderation'),true);
 assert.equal(mark('cambridge-1-academic-test-2','listening',40,'not too much'),true);
 assert.equal(mark('cambridge-1-academic-test-2','reading',20,'hexagonal cells'),true);
 assert.equal(mark('cambridge-1-academic-test-4','listening',20,'permission from bank'),true);
 assert.equal(mark('cambridge-1-general-test-a','reading',30,'replaceable'),true);
 assert.equal(mark('cambridge-1-general-test-a','reading',39,'repulped'),true);
 assert.equal(mark('cambridge-2-academic-test-1','listening',33,'1-year diploma'),true);
 assert.equal(mark('cambridge-2-academic-test-1','listening',12,'900'),false);
 assert.equal(mark('cambridge-2-academic-test-1','listening',12,'nine hundred miles'),true);
 assert.equal(mark('cambridge-2-academic-test-1','reading',20,'the wealthy members of society'),true);
 assert.equal(mark('cambridge-2-academic-test-4','listening',10,'1 pm and 5 pm'),true);
 assert.equal(mark('cambridge-3-academic-test-1','listening',7,'Wednesday afternoon'),true);
 assert.equal(mark('cambridge-3-academic-test-1','listening',10,"one month's rent"),true);
 assert.equal(mark('cambridge-3-academic-test-1','listening',10,'one month'),false);
 assert.equal(mark('cambridge-3-academic-test-2','listening',37,'white, grey, brown'),true);
 assert.equal(mark('cambridge-3-academic-test-2','listening',37,'brown gray white'),true);
 assert.equal(mark('cambridge-3-academic-test-2','listening',37,'white, grey'),false);
 assert.equal(mark('cambridge-3-academic-test-4','listening',31,'7.30pm to 5.30am'),true);
 assert.equal(mark('cambridge-3-academic-test-4','listening',34,'25,000'),false);
 assert.equal(mark('cambridge-3-academic-test-4','listening',34,'$25,000'),true);
 // paired / grouped printed answers (either order; each letter usable once)
 const c1t2l=section('cambridge-1-academic-test-2','listening');
 assert.equal(markPractice(c1t2l,{answers:{'c1-academic-t2-listening-q31':'C','c1-academic-t2-listening-q32':'D'}}).correct,2);
 assert.equal(markPractice(c1t2l,{answers:{'c1-academic-t2-listening-q31':'D','c1-academic-t2-listening-q32':'C'}}).correct,2);
 assert.equal(markPractice(c1t2l,{answers:{'c1-academic-t2-listening-q31':'C','c1-academic-t2-listening-q32':'C'}}).correct,1);
 const c2t1l=section('cambridge-2-academic-test-1','listening');
 assert.equal(markPractice(c2t1l,{answers:{'c2-academic-t1-listening-q6':'B','c2-academic-t1-listening-q7':'D','c2-academic-t1-listening-q8':'F'}}).correct,3);
 assert.equal(markPractice(c2t1l,{answers:{'c2-academic-t1-listening-q19':'B','c2-academic-t1-listening-q20':'D'}}).correct,2);
 assert.equal(markPractice(c2t1l,{answers:{'c2-academic-t1-listening-q19':'D','c2-academic-t1-listening-q20':'B'}}).correct,2);
 const c2t3l=section('cambridge-2-academic-test-3','listening');
 assert.equal(markPractice(c2t3l,{answers:{'c2-academic-t3-listening-q5':['A','E']}}).correct,1);
 assert.equal(markPractice(c2t3l,{answers:{'c2-academic-t3-listening-q5':['E','A']}}).correct,1);
 assert.equal(markPractice(c2t3l,{answers:{'c2-academic-t3-listening-q5':['A']}}).correct,0);
 assert.equal(markPractice(c2t3l,{answers:{'c2-academic-t3-listening-q26':['May','March']}}).correct,1);
 assert.equal(markPractice(c2t3l,{answers:{'c2-academic-t3-listening-q38':'B','c2-academic-t3-listening-q39':'D','c2-academic-t3-listening-q40':'E'}}).correct,3);
 const c2ga=section('cambridge-2-general-test-a','reading');
 assert.equal(markPractice(c2ga,{answers:{'c2-general-tA-reading-q6':'D','c2-general-tA-reading-q7':'I'}}).correct,2);
 assert.equal(markPractice(c2ga,{answers:{'c2-general-tA-reading-q6':'I','c2-general-tA-reading-q7':'D'}}).correct,2);
 assert.equal(markPractice(c2ga,{answers:{'c2-general-tA-reading-q6':'D','c2-general-tA-reading-q7':'D'}}).correct,1);
 const c3t1l=section('cambridge-3-academic-test-1','listening');
 assert.equal(markPractice(c3t1l,{answers:{'c3-academic-t1-listening-q19':['E','B']}}).correct,1);
 assert.equal(markPractice(c3t1l,{answers:{'c3-academic-t1-listening-q19':['B']}}).correct,0);
 const c2t2r=section('cambridge-2-academic-test-2','reading');
 assert.equal(markPractice(c2t2r,{answers:{'c2-academic-t2-reading-q21':'translation services','c2-academic-t2-reading-q22':'industrial training','c2-academic-t2-reading-q23':'technical glossaries','c2-academic-t2-reading-q24':'part-time language courses'}}).correct,4);
 const c3t3r=section('cambridge-3-academic-test-3','reading');
 assert.equal(markPractice(c3t3r,{answers:{'c3-academic-t3-reading-q35':'B','c3-academic-t3-reading-q36':'D','c3-academic-t3-reading-q37':'E'}}).correct,3);
 // diagram/table and heading-list repairs
 assert.equal(question('cambridge-3-academic-test-1','reading',29).options.length,10);
 assert.equal(question('cambridge-3-academic-test-2','reading',14).options.length,9);
 assert.equal(question('cambridge-3-general-test-b','reading',14).options.length,10);
 assert.equal(groupById('c1-academic-t2-listening-context-40').prompt.table.rows.length,3);
 assert.equal(groupById('c2-academic-t3-listening-context-24').prompt.table.rows[1][1],'(24) ........');
});
