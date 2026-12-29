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

test('Cambridge 1–21 stays structurally valid and all 182 scored sections grade their stored keys',()=>{
 assert.equal(papers.length,99);
 let scored=0,questions=0;
 for(const p of papers){validateExam(p);for(const s of p.sections){if(!['reading','listening'].includes(s.skill)||s.keyStatus==='unavailable')continue;scored++;questions+=s.questions.length;
  const used=new Map(),answers={};
  for(const q of s.questions){let index=0;if(q.answerGroup){index=used.get(q.answerGroup)||0;used.set(q.answerGroup,index+1);}const pick=q.acceptedAnswers[Math.min(index,q.acceptedAnswers.length-1)];answers[q.id]=pick;}
  const result=markPractice(s,{answers});
  assert.equal(result.correct,s.questions.length,`Stored key self-score failed for ${p.id} ${s.skill}`);
 }}
 assert.equal(scored,182);assert.equal(questions,7285);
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

test('Cambridge 5–7 printed keys are verified against the printed key pages and activate scoring',()=>{
 const verified={
  'cambridge-5-academic-test-1|listening':[153,152],'cambridge-5-academic-test-1|reading':[154,153],
  'cambridge-5-academic-test-2|listening':[155,154],'cambridge-5-academic-test-2|reading':[156,155],
  'cambridge-5-academic-test-3|listening':[157,156],'cambridge-5-academic-test-3|reading':[158,157],
  'cambridge-5-academic-test-4|listening':[159,158],'cambridge-5-academic-test-4|reading':[160,159],
  'cambridge-5-general-test-a|reading':[161,160],'cambridge-5-general-test-b|reading':[162,161],
  'cambridge-6-academic-test-1|listening':[1,151],'cambridge-6-academic-test-1|reading':[1,152],
  'cambridge-6-academic-test-2|listening':[1,null],'cambridge-6-academic-test-2|reading':[1,null],
  'cambridge-6-academic-test-3|listening':[1,null],'cambridge-6-academic-test-3|reading':[1,null],
  'cambridge-6-academic-test-4|listening':[1,null],'cambridge-6-academic-test-4|reading':[1,null],
  'cambridge-7-academic-test-1|listening':[152,152],'cambridge-7-academic-test-1|reading':[153,153],
  'cambridge-7-academic-test-2|listening':[154,154],'cambridge-7-academic-test-2|reading':[155,155],
  'cambridge-7-academic-test-3|listening':[156,156],'cambridge-7-academic-test-3|reading':[157,157],
  'cambridge-7-academic-test-4|listening':[158,158],'cambridge-7-academic-test-4|reading':[159,159],
  'cambridge-7-general-test-a|reading':[160,160],'cambridge-7-general-test-b|reading':[161,161]
 };
 for(const [key,[page,printedPage]] of Object.entries(verified)){
  const [id,skill]=key.split('|'),s=section(id,skill);
  assert.equal(s.keyStatus,undefined,key);
  assert.equal(s.sourceKeyReview.page,page,key);
  assert.equal(s.sourceKeyReview.printedPage,printedPage,key);
  assert.ok(s.questions.every(q=>q.acceptedAnswers?.length),key);
  assert.equal(s.questions.length,40,key);
 }
 assert.ok(!allowlist.groups.some(g=>/^cambridge-[567]-/.test(g.examId)),'C5–C7 allowlist must be empty');
 // C5 Test 1 Listening: printed alternatives, either-order letter pairs, resolved slots
 const c5t1l=section('cambridge-5-academic-test-1','listening');
 assert.equal(mark('cambridge-5-academic-test-1','listening',3,'April the 18th'),true);
 assert.equal(mark('cambridge-5-academic-test-1','listening',3,'April 18th'),true);
 assert.equal(mark('cambridge-5-academic-test-1','listening',15,'put it together'),true);
 assert.equal(mark('cambridge-5-academic-test-1','listening',19,'the best buy'),true);
 assert.equal(mark('cambridge-5-academic-test-1','listening',19,'the best'),true);
 assert.equal(mark('cambridge-5-academic-test-1','listening',40,'low-risk investments'),true);
 assert.equal(markPractice(c5t1l,{answers:{'c5-academic-t1-listening-q5':'D','c5-academic-t1-listening-q6':'B'}}).correct,2);
 assert.equal(markPractice(c5t1l,{answers:{'c5-academic-t1-listening-q5':'B','c5-academic-t1-listening-q6':'B'}}).correct,1);
 assert.equal(markPractice(c5t1l,{answers:{'c5-academic-t1-listening-q24':'D','c5-academic-t1-listening-q25':'B'}}).correct,2);
 assert.equal(groupById('c5-academic-t1-listening-context-7').prompt.answerSlots.length,4);
 assert.equal(groupById('c5-academic-t1-listening-context-36').prompt.answerSlots.length,5);
 // C5 Test 1 Reading: three-letter any-order group
 assert.equal(markPractice(section('cambridge-5-academic-test-1','reading'),{answers:{'c5-academic-t1-reading-q1':'D','c5-academic-t1-reading-q2':'E','c5-academic-t1-reading-q3':'G'}}).correct,3);
 assert.equal(markPractice(section('cambridge-5-academic-test-1','reading'),{answers:{'c5-academic-t1-reading-q1':'D','c5-academic-t1-reading-q2':'D','c5-academic-t1-reading-q3':'E'}}).correct,2);
 // C5 Test 2: any-order three letters, either-order text pair
 assert.equal(markPractice(section('cambridge-5-academic-test-2','listening'),{answers:{'c5-academic-t2-listening-q18':'F','c5-academic-t2-listening-q19':'E','c5-academic-t2-listening-q20':'C'}}).correct,3);
 assert.equal(markPractice(section('cambridge-5-academic-test-2','reading'),{answers:{'c5-academic-t2-reading-q30':'grammatical resources','c5-academic-t2-reading-q31':'technical vocabulary'}}).correct,2);
 assert.equal(markPractice(section('cambridge-5-academic-test-2','reading'),{answers:{'c5-academic-t2-reading-q30':'technical vocabulary','c5-academic-t2-reading-q31':'technical vocabulary'}}).correct,1);
 assert.equal(mark('cambridge-5-academic-test-2','reading',39,"Newton's Principia"),true);
 // C5 Test 3 Reading Q38–40 choice conversion
 for(const n of [38,39,40])assert.equal(question('cambridge-5-academic-test-3','reading',n).type,'choice',n);
 assert.equal(mark('cambridge-5-academic-test-3','reading',38,'B'),true);
 assert.equal(mark('cambridge-5-academic-test-3','reading',39,'A'),true);
 assert.equal(mark('cambridge-5-academic-test-3','reading',40,'D'),true);
 assert.equal(question('cambridge-5-academic-test-3','reading',38).options.length,4);
 // C5 Test 4 Listening: removed parentheses alternatives
 assert.equal(mark('cambridge-5-academic-test-4','listening',7,'real garden'),true);
 assert.equal(mark('cambridge-5-academic-test-4','listening',15,'Wednesday afternoons'),true);
 assert.equal(mark('cambridge-5-academic-test-4','listening',18,'collect the fees'),true);
 assert.equal(mark('cambridge-5-academic-test-4','listening',19,'send out newsletters'),true);
 assert.equal(mark('cambridge-5-academic-test-4','listening',9,'100'),true);
 // C5 General Training A Q28–35: section matching A–G (was TFNG)
 for(const n of [28,35])assert.equal(question('cambridge-5-general-test-a','reading',n).type,'matching',n);
 assert.equal(question('cambridge-5-general-test-a','reading',28).options.length,7);
 assert.equal(mark('cambridge-5-general-test-a','reading',28,'A'),true);
 assert.equal(mark('cambridge-5-general-test-a','reading',29,'C'),true);
 assert.equal(mark('cambridge-5-general-test-a','reading',35,'D'),true);
 // C5 General Training B: two-letter either-order questions Q10/Q13
 assert.equal(question('cambridge-5-general-test-b','reading',10).answerFieldCount,2);
 assert.equal(mark('cambridge-5-general-test-b','reading',10,['C','E']),true);
 assert.equal(mark('cambridge-5-general-test-b','reading',10,['E','C']),true);
 assert.equal(mark('cambridge-5-general-test-b','reading',10,['C','C']),false);
 assert.equal(mark('cambridge-5-general-test-b','reading',13,['D','G']),true);
 // C6 Test 1 Listening: linked blanks, either-order pair, choose THREE group
 assert.equal(mark('cambridge-6-academic-test-1','listening',19,['Monday','Thursday']),true);
 assert.equal(mark('cambridge-6-academic-test-1','listening',19,['Thursday','Monday']),true);
 assert.equal(mark('cambridge-6-academic-test-1','listening',32,['metal','leather']),true);
 assert.equal(mark('cambridge-6-academic-test-1','listening',32,['leather','metal']),true);
 assert.equal(markPractice(section('cambridge-6-academic-test-1','listening'),{answers:{'c6-academic-t1-listening-q26':'printers','c6-academic-t1-listening-q27':'laptops'}}).correct,2);
 assert.equal(markPractice(section('cambridge-6-academic-test-1','listening'),{answers:{'c6-academic-t1-listening-q38':'C','c6-academic-t1-listening-q39':'E','c6-academic-t1-listening-q40':'F'}}).correct,3);
 assert.equal(mark('cambridge-6-academic-test-1','listening',37,'poverty'),true);
 // C6 Test 1 Reading: printed key page 152
 assert.equal(mark('cambridge-6-academic-test-1','reading',12,'a competition model'),true);
 assert.equal(mark('cambridge-6-academic-test-1','reading',13,'2 per cent'),true);
 assert.equal(markPractice(section('cambridge-6-academic-test-1','reading'),{answers:{'c6-academic-t1-reading-q34':'sea mammals','c6-academic-t1-reading-q35':'fish'}}).correct,2);
 assert.equal(mark('cambridge-6-academic-test-1','reading',40,'imported'),true);
 // C6 Test 2 Listening: key sheet numbering corrected (21 catalogues … 30 research)
 assert.equal(mark('cambridge-6-academic-test-2','listening',21,'catalogues'),true);
 assert.equal(mark('cambridge-6-academic-test-2','listening',22,'computer centre'),true);
 assert.equal(mark('cambridge-6-academic-test-2','listening',28,'2000'),true);
 assert.equal(mark('cambridge-6-academic-test-2','listening',30,'research'),true);
 assert.equal(mark('cambridge-6-academic-test-2','listening',37,'A'),true);
 // C6 Test 2 Reading headings use roman numerals
 assert.equal(mark('cambridge-6-academic-test-2','reading',1,'ii'),true);
 assert.equal(mark('cambridge-6-academic-test-2','reading',23,'G'),true);
 assert.equal(mark('cambridge-6-academic-test-2','reading',36,'NOT GIVEN'),true);
 // C6 Test 3 Reading Q33–37: classification A/B/C (was text)
 assert.equal(question('cambridge-6-academic-test-3','reading',33).type,'matching');
 assert.equal(mark('cambridge-6-academic-test-3','reading',33,'A'),true);
 assert.equal(mark('cambridge-6-academic-test-3','reading',34,'B'),true);
 assert.equal(mark('cambridge-6-academic-test-3','reading',35,'C'),true);
 // C6 Test 4 Listening / Reading
 assert.equal(mark('cambridge-6-academic-test-4','listening',5,'10 minutes'),true);
 assert.equal(mark('cambridge-6-academic-test-4','listening',34,'C'),true);
 assert.equal(mark('cambridge-6-academic-test-4','listening',35,'1,450'),true);
 assert.equal(markPractice(section('cambridge-6-academic-test-4','reading'),{answers:{'c6-academic-t4-reading-q25':'E','c6-academic-t4-reading-q26':'C'}}).correct,2);
 assert.equal(mark('cambridge-6-academic-test-4','reading',36,'explicit guidelines'),true);
 assert.equal(mark('cambridge-6-academic-test-4','reading',35,'policy'),true);
 // C7 Test 1 Listening / Reading
 assert.equal(mark('cambridge-7-academic-test-1','listening',5,'reserve a seat'),true);
 assert.equal(mark('cambridge-7-academic-test-1','listening',6,'17th October'),true);
 assert.equal(mark('cambridge-7-academic-test-1','listening',38,'fires'),true);
 assert.equal(question('cambridge-7-academic-test-1','reading',28).type,'choice');
 assert.equal(mark('cambridge-7-academic-test-1','reading',28,'A'),true);
 assert.equal(mark('cambridge-7-academic-test-1','reading',30,'C'),true);
 assert.equal(mark('cambridge-7-academic-test-1','reading',16,'v'),true);
 assert.equal(question('cambridge-7-academic-test-1','reading',16).options.length,11);
 // C7 Test 2 Listening / Reading
 assert.equal(mark('cambridge-7-academic-test-2','listening',8,'travel to work'),true);
 assert.equal(mark('cambridge-7-academic-test-2','listening',18,'7 screen'),true);
 assert.equal(mark('cambridge-7-academic-test-2','listening',27,'1882-1883'),true);
 assert.equal(markPractice(section('cambridge-7-academic-test-2','listening'),{answers:{'c7-academic-t2-listening-q29':'D','c7-academic-t2-listening-q30':'A'}}).correct,2);
 assert.equal(question('cambridge-7-academic-test-2','reading',11).type,'choice');
 assert.equal(mark('cambridge-7-academic-test-2','reading',11,'D'),true);
 assert.equal(mark('cambridge-7-academic-test-2','reading',13,'C'),true);
 assert.equal(question('cambridge-7-academic-test-2','reading',26).answerFieldCount,2);
 assert.equal(mark('cambridge-7-academic-test-2','reading',26,['farmers','consumers']),true);
 assert.equal(mark('cambridge-7-academic-test-2','reading',26,['consumers','farmers']),true);
 assert.equal(mark('cambridge-7-academic-test-2','reading',28,'v'),true);
 assert.equal(mark('cambridge-7-academic-test-2','reading',29,'x'),true);
 assert.equal(question('cambridge-7-academic-test-2','reading',28).options.length,11);
 // C7 Test 3 Listening / Reading
 assert.equal(mark('cambridge-7-academic-test-3','listening',3,'Sports Centre'),true);
 assert.equal(mark('cambridge-7-academic-test-3','listening',24,'50 km'),true);
 assert.equal(mark('cambridge-7-academic-test-3','reading',7,'C'),true);
 assert.equal(mark('cambridge-7-academic-test-3','reading',16,'x'),true);
 assert.equal(mark('cambridge-7-academic-test-3','reading',26,'A'),true);
 assert.equal(question('cambridge-7-academic-test-3','reading',16).options.length,10);
 // C7 Test 4 Listening / Reading
 assert.equal(mark('cambridge-7-academic-test-4','listening',37,'fifth taste'),true);
 assert.equal(markPractice(section('cambridge-7-academic-test-4','listening'),{answers:{'c7-academic-t4-listening-q35':'cheese','c7-academic-t4-listening-q36':'meat'}}).correct,2);
 assert.equal(question('cambridge-7-academic-test-4','reading',28).type,'choice');
 assert.equal(mark('cambridge-7-academic-test-4','reading',28,'C'),true);
 assert.equal(mark('cambridge-7-academic-test-4','reading',29,'A'),true);
 assert.equal(mark('cambridge-7-academic-test-4','reading',8,'wooden pulleys'),true);
 assert.equal(mark('cambridge-7-academic-test-4','reading',35,'A'),true);
 // C7 General Training A / B
 assert.equal(question('cambridge-7-general-test-a','reading',28).type,'choice');
 assert.equal(mark('cambridge-7-general-test-a','reading',28,'B'),true);
 assert.equal(mark('cambridge-7-general-test-a','reading',30,'B'),true);
 assert.equal(mark('cambridge-7-general-test-a','reading',8,'v'),true);
 assert.equal(question('cambridge-7-general-test-a','reading',8).options.length,10);
 assert.equal(markPractice(section('cambridge-7-general-test-a','reading'),{answers:{'c7-general-tA-reading-q33':'D','c7-general-tA-reading-q34':'E','c7-general-tA-reading-q35':'F','c7-general-tA-reading-q36':'I'}}).correct,4);
 assert.equal(question('cambridge-7-general-test-b','reading',1).type,'matching');
 assert.equal(mark('cambridge-7-general-test-b','reading',1,'C'),true);
 assert.equal(mark('cambridge-7-general-test-b','reading',5,'C'),true);
 assert.equal(mark('cambridge-7-general-test-b','reading',7,'A'),true);
 assert.equal(mark('cambridge-7-general-test-b','reading',40,'H'),true);
 // repaired prompt groups carry the rebuilt tables / slots
 assert.equal(groupById('c5-academic-t3-listening-context-21').prompt.answerSlots.length,10);
 assert.equal(groupById('c6-academic-t1-listening-context-1').prompt.answerSlots.length,10);
 assert.equal(groupById('c7-academic-t2-listening-context-11').prompt.table.rows.length,4);
 assert.equal(groupById('c7-academic-t3-listening-context-23').prompt.table.rows.length,3);
 assert.equal(groupById('c7-academic-t4-listening-context-15').prompt.table.rows.length,3);
 assert.equal(groupById('c5-academic-t2-listening-context-21').prompt.table.rows.length,4);
 assert.equal(groupById('c7-academic-t3-reading-context-7').prompt.answerSlots.length,7);
});

test('Cambridge 8–11 printed keys are verified against the printed key pages and activate scoring',()=>{
 const verified={
  'cambridge-8-academic-test-1|listening':[151,152],'cambridge-8-academic-test-1|reading':[152,153],
  'cambridge-8-academic-test-2|listening':[153,154],'cambridge-8-academic-test-2|reading':[154,155],
  'cambridge-8-academic-test-3|listening':[155,156],'cambridge-8-academic-test-3|reading':[156,157],
  'cambridge-8-academic-test-4|reading':[158,159],'cambridge-8-general-test-a|reading':[159,160],
  'cambridge-8-general-test-b|reading':[160,161],
  'cambridge-9-academic-test-2|reading':[147,155],'cambridge-9-academic-test-3|reading':[149,157],
  'cambridge-9-academic-test-4|reading':[151,159],'cambridge-9-general-test-a|reading':[152,160],
  'cambridge-9-general-test-b|reading':[153,161],
  'cambridge-10-academic-test-1|listening':[152,151],'cambridge-10-academic-test-1|reading':[153,152],
  'cambridge-10-academic-test-2|listening':[154,153],'cambridge-10-academic-test-2|reading':[155,154],
  'cambridge-10-academic-test-3|listening':[156,155],'cambridge-10-academic-test-3|reading':[157,156],
  'cambridge-10-academic-test-4|listening':[158,157],'cambridge-10-academic-test-4|reading':[159,158],
  'cambridge-10-general-test-a|reading':[160,159],'cambridge-10-general-test-b|reading':[161,160],
  'cambridge-11-academic-test-1|listening':[124,124],
  'cambridge-11-academic-test-2|listening':[126,126],'cambridge-11-academic-test-2|reading':[127,127],
  'cambridge-11-academic-test-3|listening':[128,128],'cambridge-11-academic-test-3|reading':[129,129],
  'cambridge-11-academic-test-4|listening':[130,130],'cambridge-11-academic-test-4|reading':[131,131]
 };
 for(const [key,[page,printedPage]] of Object.entries(verified)){
  const [id,skill]=key.split('|'),s=section(id,skill);
  assert.equal(s.keyStatus,undefined,key);
  assert.equal(s.sourceKeyReview.page,page,key);
  assert.equal(s.sourceKeyReview.printedPage,printedPage,key);
  assert.ok(s.questions.every(q=>q.acceptedAnswers?.length),key);
  assert.equal(s.questions.length,40,key);
 }
 assert.ok(!allowlist.groups.some(g=>/^cambridge-(8|9|10|11|12|13|14|15|16|17|18|19)-/.test(g.examId)),'C8–C19 allowlist must be empty');
 assert.equal(allowlist.groups.length,0,'Cambridge 1–21 allowlist must be empty');
 // C8 Test 1 Listening: any-order groups and printed alternatives
 assert.equal(mark('cambridge-8-academic-test-1','listening',3,'48 North Avenue'),true);
 assert.equal(mark('cambridge-8-academic-test-1','listening',6,'free drinks'),true);
 assert.equal(mark('cambridge-8-academic-test-1','listening',7,'piano player'),true);
 assert.equal(mark('cambridge-8-academic-test-1','listening',7,'a pianist'),true);
 assert.equal(mark('cambridge-8-academic-test-1','listening',10,'50%'),true);
 const c8t1l=section('cambridge-8-academic-test-1','listening');
 assert.equal(markPractice(c8t1l,{answers:{'c8-academic-t1-listening-q16':'C','c8-academic-t1-listening-q17':'F','c8-academic-t1-listening-q18':'G'}}).correct,3);
 assert.equal(markPractice(c8t1l,{answers:{'c8-academic-t1-listening-q16':'F','c8-academic-t1-listening-q17':'C','c8-academic-t1-listening-q18':'G'}}).correct,3);
 assert.equal(markPractice(c8t1l,{answers:{'c8-academic-t1-listening-q16':'C','c8-academic-t1-listening-q17':'C','c8-academic-t1-listening-q18':'G'}}).correct,2);
 assert.equal(markPractice(c8t1l,{answers:{'c8-academic-t1-listening-q19':'B','c8-academic-t1-listening-q20':'E'}}).correct,2);
 assert.equal(markPractice(c8t1l,{answers:{'c8-academic-t1-listening-q19':'E','c8-academic-t1-listening-q20':'B'}}).correct,2);
 // C8 Test 1 Reading: heading list restored (incl. heading v)
 assert.deepEqual(question('cambridge-8-academic-test-1','reading',16).options.map(o=>o.value),['i','ii','iii','iv','v','vi','vii','viii','ix','x']);
 assert.deepEqual([14,15,16,17,18,19].map(n=>question('cambridge-8-academic-test-1','reading',n).acceptedAnswers[0]),['ii','iii','v','iv','viii','vii']);
 assert.equal(mark('cambridge-8-academic-test-1','reading',34,'outright fraud'),true);
 assert.equal(mark('cambridge-8-academic-test-1','reading',35,'sensory leakage'),true);
 assert.equal(mark('cambridge-8-academic-test-1','reading',9,'the anchor'),true);
 // C8 Test 2 Reading heading list restored
 assert.equal(question('cambridge-8-academic-test-2','reading',27).options.length,8);
 assert.equal(mark('cambridge-8-academic-test-2','reading',27,'viii'),true);
 assert.equal(mark('cambridge-8-academic-test-2','reading',32,'v'),true);
 // C8 Test 3 Reading any-order five letters and either-order two words
 const c8t3r=section('cambridge-8-academic-test-3','reading');
 assert.equal(markPractice(c8t3r,{answers:{'c8-academic-t3-reading-q14':'B','c8-academic-t3-reading-q15':'C','c8-academic-t3-reading-q16':'F','c8-academic-t3-reading-q17':'H','c8-academic-t3-reading-q18':'J'}}).correct,5);
 assert.equal(markPractice(c8t3r,{answers:{'c8-academic-t3-reading-q33':'thermodynamics','c8-academic-t3-reading-q34':'physical chemistry'}}).correct,2);
 // C8 Test 4 Listening already-scored key fixes from the printed key page
 assert.deepEqual(question('cambridge-8-academic-test-4','listening',7).acceptedAnswers,['28 June']);
 assert.equal(mark('cambridge-8-academic-test-4','listening',9,'noon'),true);
 assert.equal(mark('cambridge-8-academic-test-4','listening',9,'12.00 pm'),true);
 // C8 Test 4 Reading heading list (Section B–F) restored
 assert.equal(question('cambridge-8-academic-test-4','reading',3).options.length,9);
 assert.equal(mark('cambridge-8-academic-test-4','reading',3,'v'),true);
 assert.equal(question('cambridge-8-academic-test-4','reading',1).text,'Section B');
 // C8 GT A/B
 assert.equal(mark('cambridge-8-general-test-a','reading',5,['tennis','canoeing']),true);
 assert.equal(mark('cambridge-8-general-test-a','reading',5,['canoeing']),false);
 assert.equal(question('cambridge-8-general-test-a','reading',28).options.length,11);
 assert.equal(mark('cambridge-8-general-test-a','reading',28,'v'),true);
 assert.equal(markPractice(section('cambridge-8-general-test-b','reading'),{answers:{'c8-general-tB-reading-q39':['A','C'],'c8-general-tB-reading-q40':['B','F']}}).correct,2);
 // C9 Test 1 Reading already-scored key fixes from the printed key page
 assert.deepEqual(question('cambridge-9-academic-test-1','reading',14).acceptedAnswers,['iv']);
 assert.deepEqual(question('cambridge-9-academic-test-1','reading',15).acceptedAnswers,['vii']);
 assert.deepEqual(question('cambridge-9-academic-test-1','reading',17).acceptedAnswers,['ii']);
 assert.deepEqual(question('cambridge-9-academic-test-1','reading',20).acceptedAnswers,['1000 stars']);
 assert.deepEqual(question('cambridge-9-academic-test-1','reading',27).acceptedAnswers,['plants']);
 assert.equal(mark('cambridge-9-academic-test-1','reading',28,['breathing','reproduction']),true);
 assert.equal(mark('cambridge-9-academic-test-1','reading',28,['reproduction','breathing']),true);
 // C9 Test 1 Listening two-blank item preserved
 assert.equal(mark('cambridge-9-academic-test-1','listening',33,['plants','fish']),true);
 // C9 Test 2/3 Reading heading list and any-order group
 assert.equal(mark('cambridge-9-academic-test-2','reading',4,'I'),true);
 assert.equal(markPractice(section('cambridge-9-academic-test-2','reading'),{answers:{'c9-academic-t2-reading-q11':'A','c9-academic-t2-reading-q12':'C'}}).correct,2);
 assert.equal(markPractice(section('cambridge-9-academic-test-3','reading'),{answers:{'c9-academic-t3-reading-q18':'A','c9-academic-t3-reading-q19':'D','c9-academic-t3-reading-q20':'E','c9-academic-t3-reading-q21':'F','c9-academic-t3-reading-q22':'J'}}).correct,5);
 assert.equal(mark('cambridge-9-academic-test-3','reading',33,['Jupiter','Saturn']),true);
 // C9 Test 4 Listening already-scored: two-blank rationalised, diagram items labelled
 assert.equal(mark('cambridge-9-academic-test-4','listening',5,'B'),true);
 assert.equal(mark('cambridge-9-academic-test-4','listening',6,'E'),true);
 for(const n of [11,12,13])assert.match(question('cambridge-9-academic-test-4','listening',n).text,/diagram/i);
 assert.equal(mark('cambridge-10-academic-test-1','listening',20,'photo cards'),true);
 // C10 Test 1 Reading heading list restored (ii included)
 assert.equal(question('cambridge-10-academic-test-1','reading',14).options.length,11);
 assert.equal(mark('cambridge-10-academic-test-1','reading',14,'viii'),true);
 assert.equal(mark('cambridge-10-academic-test-1','reading',20,'ii'),true);
 // C10 Test 2 Reading heading list 8 options; two-blank q23
 assert.equal(question('cambridge-10-academic-test-2','reading',2).options.length,8);
 assert.equal(mark('cambridge-10-academic-test-2','reading',2,'viii'),true);
 assert.equal(mark('cambridge-10-academic-test-2','reading',23,['activities','books']),true);
 // C10 Test 3 Reading heading list restored; q3 v reachable
 assert.equal(mark('cambridge-10-academic-test-3','reading',3,'v'),true);
 assert.equal(mark('cambridge-10-academic-test-3','reading',29,'I'),true);
 // C10 GT B heading list restored (10 headings)
 assert.equal(question('cambridge-10-general-test-b','reading',8).options.length,10);
 assert.equal(mark('cambridge-10-general-test-b','reading',8,'ii'),true);
 assert.equal(mark('cambridge-10-general-test-b','reading',14,'iv'),true);
 assert.equal(mark('cambridge-10-general-test-b','reading',39,'iodine vapour'),true);
 // C11 Test 1 Listening/Reading
 assert.equal(mark('cambridge-11-academic-test-1','listening',15,'F'),true);
 assert.equal(mark('cambridge-11-academic-test-1','listening',20,'A'),true);
 assert.equal(question('cambridge-11-academic-test-1','listening',15).text,'Scarecrow');
 assert.equal(groupById('c11-academic-t1-reading-context-20').prompt.table.rows.length,7);
 // C11 Test 2 Reading heading list restored (9 headings)
 assert.equal(question('cambridge-11-academic-test-2','reading',14).options.length,9);
 assert.equal(mark('cambridge-11-academic-test-2','reading',16,'viii'),true);
 assert.equal(markPractice(section('cambridge-11-academic-test-2','reading'),{answers:{'c11-academic-t2-reading-q25':'B','c11-academic-t2-reading-q26':'C'}}).correct,2);
 // C11 Test 4 Reading: printed reprint key cannot hold (q19–26); official key applied
 assert.equal(mark('cambridge-11-academic-test-4','reading',9,'B'),true);
 assert.equal(mark('cambridge-11-academic-test-4','reading',19,'TRUE'),true);
 assert.equal(mark('cambridge-11-academic-test-4','reading',21,'NOT GIVEN'),true);
 assert.equal(mark('cambridge-11-academic-test-4','reading',23,'FALSE'),true);
 assert.equal(mark('cambridge-11-academic-test-4','reading',24,'C'),true);
 assert.equal(mark('cambridge-11-academic-test-4','reading',25,'A'),true);
 assert.equal(mark('cambridge-11-academic-test-4','reading',26,'E'),true);
 assert.equal(question('cambridge-11-academic-test-4','reading',18).type,'choice');
});

test('Cambridge 12–15 printed keys are verified against the printed key pages and activate scoring',()=>{
 const verified={
  'cambridge-12-academic-test-5|listening':[116,116],'cambridge-12-academic-test-5|reading':[117,117],
  'cambridge-12-academic-test-6|listening':[118,118],'cambridge-12-academic-test-6|reading':[119,119],
  'cambridge-12-academic-test-7|listening':[120,120],'cambridge-12-academic-test-7|reading':[121,121],
  'cambridge-12-academic-test-8|listening':[122,122],'cambridge-12-academic-test-8|reading':[123,123],
  'cambridge-13-academic-test-1|listening':[116,118],'cambridge-13-academic-test-1|reading':[117,119],
  'cambridge-13-academic-test-2|listening':[118,120],'cambridge-13-academic-test-2|reading':[119,121],
  'cambridge-13-academic-test-3|listening':[120,122],'cambridge-13-academic-test-3|reading':[121,123],
  'cambridge-13-academic-test-4|listening':[122,124],'cambridge-13-academic-test-4|reading':[123,125],
  'cambridge-14-academic-test-1|reading':[89,120],'cambridge-14-academic-test-2|reading':[91,122],
  'cambridge-14-academic-test-3|reading':[93,124],'cambridge-14-academic-test-4|listening':[94,125],
  'cambridge-15-academic-test-1|listening':[119,119],'cambridge-15-academic-test-1|reading':[120,120],
  'cambridge-15-academic-test-2|listening':[121,121],'cambridge-15-academic-test-2|reading':[122,122],
  'cambridge-15-academic-test-3|listening':[123,123],'cambridge-15-academic-test-3|reading':[124,124],
  'cambridge-15-academic-test-4|listening':[125,125],'cambridge-15-academic-test-4|reading':[126,126]
 };
 for(const [key,[page,printedPage]] of Object.entries(verified)){
  const [id,skill]=key.split('|'),s=section(id,skill);
  assert.equal(s.keyStatus,undefined,key);
  assert.equal(s.sourceKeyReview.page,page,key);
  assert.equal(s.sourceKeyReview.printedPage,printedPage,key);
  assert.ok(s.questions.every(q=>q.acceptedAnswers?.length),key);
  assert.equal(s.questions.length,40,key);
 }
 assert.ok(!allowlist.groups.some(g=>/^cambridge-(12|13|14|15)-/.test(g.examId)),'C12–C15 allowlist must be empty');
 // C14 already-scored sections repaired from the printed key pages
 assert.deepEqual(question('cambridge-14-academic-test-1','listening',10).acceptedAnswers,['87954 82361']);
 assert.equal(mark('cambridge-14-academic-test-1','listening',10,'87954 82361'),true);
 assert.equal(mark('cambridge-14-academic-test-1','listening',10,'987954 82361'),false);
 assert.equal(mark('cambridge-14-academic-test-2','listening',6,'3 weeks'),true);
 assert.equal(mark('cambridge-14-academic-test-2','listening',6,'3weeks'),true);
 assert.equal(mark('cambridge-14-academic-test-3','listening',23,'carnival'),true);
 assert.equal(mark('cambridge-14-academic-test-3','listening',23,'camival'),false);
 assert.equal(mark('cambridge-14-academic-test-4','reading',35,'microplastic'),true);
 assert.equal(mark('cambridge-14-academic-test-4','reading',35,'micropiastic'),false);
 // C12 Test 5 Listening: either-order choose-TWO pair and cost slot
 const c12t5l=section('cambridge-12-academic-test-5','listening');
 assert.equal(markPractice(c12t5l,{answers:{'c12-academic-t5-listening-q15':'A','c12-academic-t5-listening-q16':'E'}}).correct,2);
 assert.equal(markPractice(c12t5l,{answers:{'c12-academic-t5-listening-q15':'E','c12-academic-t5-listening-q16':'A'}}).correct,2);
 assert.equal(markPractice(c12t5l,{answers:{'c12-academic-t5-listening-q15':'A','c12-academic-t5-listening-q16':'A'}}).correct,1);
 assert.equal(mark('cambridge-12-academic-test-5','listening',10,'267'),true);
 assert.equal(mark('cambridge-12-academic-test-5','listening',3,'gardens'),true);
 assert.equal(mark('cambridge-12-academic-test-5','reading',37,'NOT GIVEN'),true);
 assert.equal(mark('cambridge-12-academic-test-5','reading',32,'vii'),true);
 // C12 Test 6: heading list restored (heading v) and either-order pairs
 assert.equal(question('cambridge-12-academic-test-6','reading',14).options.length,8);
 assert.equal(mark('cambridge-12-academic-test-6','reading',17,'v'),true);
 assert.equal(mark('cambridge-12-academic-test-6','reading',10,'D'),true);
 assert.equal(mark('cambridge-12-academic-test-6','reading',11,'E'),true);
 assert.equal(markPractice(section('cambridge-12-academic-test-6','reading'),{answers:{'c12-academic-t6-reading-q10':'D','c12-academic-t6-reading-q11':'E'}}).correct,2);
 assert.equal(markPractice(section('cambridge-12-academic-test-6','reading'),{answers:{'c12-academic-t6-reading-q10':'E','c12-academic-t6-reading-q11':'D'}}).correct,2);
 assert.equal(mark('cambridge-12-academic-test-6','listening',37,'visions'),true);
 // C12 Test 7: heading list restored (heading v); Q33 choice conversion
 assert.equal(question('cambridge-12-academic-test-7','reading',1).options.length,8);
 assert.equal(mark('cambridge-12-academic-test-7','reading',1,'v'),true);
 assert.equal(question('cambridge-12-academic-test-7','reading',33).type,'choice');
 assert.equal(mark('cambridge-12-academic-test-7','reading',33,'C'),true);
 assert.equal(question('cambridge-12-academic-test-7','reading',7).text,'Paragraph G');
 assert.equal(mark('cambridge-12-academic-test-7','reading',7,'ii'),true);
 assert.equal(mark('cambridge-12-academic-test-7','listening',1,'travel'),true);
 assert.equal(mark('cambridge-12-academic-test-7','listening',1,'travelling'),true);
 assert.equal(mark('cambridge-12-academic-test-7','listening',40,'costs'),true);
 // C12 Test 8: heading list restored (heading ii)
 assert.equal(question('cambridge-12-academic-test-8','reading',27).options.length,8);
 assert.equal(mark('cambridge-12-academic-test-8','reading',28,'ii'),true);
 assert.equal(mark('cambridge-12-academic-test-8','reading',33,'iii'),true);
 assert.equal(mark('cambridge-12-academic-test-8','listening',7,'Arbuthnot'),true);
 assert.equal(mark('cambridge-12-academic-test-8','reading',40,'investors'),true);
 // C13 Test 1: Q22 choice conversion; heading list restored (heading v)
 assert.equal(question('cambridge-13-academic-test-1','listening',22).type,'choice');
 assert.equal(mark('cambridge-13-academic-test-1','listening',22,'C'),true);
 assert.equal(question('cambridge-13-academic-test-1','reading',17).options.length,8);
 assert.equal(mark('cambridge-13-academic-test-1','reading',17,'v'),true);
 assert.equal(mark('cambridge-13-academic-test-1','reading',28,'C'),true);
 assert.equal(question('cambridge-13-academic-test-1','reading',28).type,'choice');
 assert.equal(mark('cambridge-13-academic-test-1','listening',3,'20%'),true);
 assert.equal(mark('cambridge-13-academic-test-1','listening',3,'twenty percent'),true);
 // C13 Test 2: either-order pairs and choice conversions
 assert.equal(markPractice(section('cambridge-13-academic-test-2','listening'),{answers:{'c13-academic-t2-listening-q17':'C','c13-academic-t2-listening-q18':'E'}}).correct,2);
 assert.equal(markPractice(section('cambridge-13-academic-test-2','listening'),{answers:{'c13-academic-t2-listening-q19':'D','c13-academic-t2-listening-q20':'B'}}).correct,2);
 assert.equal(question('cambridge-13-academic-test-2','reading',27).type,'choice');
 assert.equal(mark('cambridge-13-academic-test-2','reading',27,'D'),true);
 assert.equal(mark('cambridge-13-academic-test-2','reading',31,'D'),true);
 assert.equal(mark('cambridge-13-academic-test-2','listening',38,'color'),true);
 // C13 Test 3: matching box rebuilt; sentence completion slots
 assert.equal(mark('cambridge-13-academic-test-3','listening',11,'F'),true);
 assert.equal(question('cambridge-13-academic-test-3','listening',11).type,'matching');
 assert.equal(question('cambridge-13-academic-test-3','listening',11).options.length,7);
 assert.equal(question('cambridge-13-academic-test-3','listening',11).options.find(o=>o.value==='G').text,'motivating');
 assert.equal(mark('cambridge-13-academic-test-3','listening',14,'B'),true);
 assert.equal(question('cambridge-13-academic-test-3','listening',14).text,'cycling');
 assert.equal(question('cambridge-13-academic-test-3','listening',15).text,'doing yoga');
 assert.equal(mark('cambridge-13-academic-test-3','reading',22,'vests'),true);
 assert.equal(groupById('c13-academic-t4-reading-context-9').prompt.answerSlots.length,5);
 assert.equal(mark('cambridge-13-academic-test-4','reading',9,'wool'),true);
 assert.equal(mark('cambridge-13-academic-test-4','reading',13,'fire'),true);
 // C14 Test 1 Reading: notes slots, either-order pairs, choose-TWO conversion
 assert.equal(groupById('c14-academic-t1-reading-context-1').prompt.answerSlots.length,8);
 assert.equal(mark('cambridge-14-academic-test-1','reading',1,'creativity'),true);
 assert.equal(markPractice(section('cambridge-14-academic-test-1','reading'),{answers:{'c14-academic-t1-reading-q4':'traffic','c14-academic-t1-reading-q5':'crime'}}).correct,2);
 assert.equal(markPractice(section('cambridge-14-academic-test-1','reading'),{answers:{'c14-academic-t1-reading-q4':'crime','c14-academic-t1-reading-q5':'traffic'}}).correct,2);
 assert.equal(markPractice(section('cambridge-14-academic-test-1','reading'),{answers:{'c14-academic-t1-reading-q4':'traffic','c14-academic-t1-reading-q5':'traffic'}}).correct,1);
 assert.equal(question('cambridge-14-academic-test-1','reading',21).type,'choice');
 assert.equal(question('cambridge-14-academic-test-1','reading',21).options.length,5);
 assert.equal(markPractice(section('cambridge-14-academic-test-1','reading'),{answers:{'c14-academic-t1-reading-q21':'D','c14-academic-t1-reading-q22':'E'}}).correct,2);
 assert.equal(markPractice(section('cambridge-14-academic-test-1','reading'),{answers:{'c14-academic-t1-reading-q21':'E','c14-academic-t1-reading-q22':'D'}}).correct,2);
 assert.equal(mark('cambridge-14-academic-test-1','reading',32,'YES'),true);
 // C14 Test 2 Reading: heading list (i–ix) restored and section labels cleaned
 assert.equal(question('cambridge-14-academic-test-2','reading',27).options.length,9);
 assert.equal(mark('cambridge-14-academic-test-2','reading',27,'vi'),true);
 assert.equal(mark('cambridge-14-academic-test-2','reading',31,'ix'),true);
 assert.equal(mark('cambridge-14-academic-test-2','reading',33,'iv'),true);
 assert.equal(question('cambridge-14-academic-test-2','reading',29).text,'Section C');
 assert.equal(question('cambridge-14-academic-test-2','reading',34).text,'Section H');
 assert.equal(mark('cambridge-14-academic-test-2','reading',19,'designs'),true);
 // C14 Test 3/4 remaining sections
 assert.equal(markPractice(section('cambridge-14-academic-test-3','reading'),{answers:{'c14-academic-t3-reading-q21':'B','c14-academic-t3-reading-q22':'C'}}).correct,2);
 assert.equal(mark('cambridge-14-academic-test-3','reading',23,'ecology'),true);
 assert.equal(markPractice(section('cambridge-14-academic-test-4','listening'),{answers:{'c14-academic-t4-listening-q17':'B','c14-academic-t4-listening-q18':'D'}}).correct,2);
 assert.equal(mark('cambridge-14-academic-test-4','listening',37,'cameras'),true);
 // C15 Test 1: notes slots, car-sharing alternative, either-order pairs
 assert.equal(groupById('c15-academic-t1-listening-context-1').prompt.answerSlots.length,10);
 assert.equal(mark('cambridge-15-academic-test-1','listening',1,'Jamieson'),true);
 assert.equal(mark('cambridge-15-academic-test-1','listening',5,'10'),true);
 assert.equal(mark('cambridge-15-academic-test-1','reading',20,'car-sharing'),true);
 assert.equal(mark('cambridge-15-academic-test-1','reading',20,'car sharing'),true);
 assert.equal(markPractice(section('cambridge-15-academic-test-1','reading'),{answers:{'c15-academic-t1-reading-q23':'C','c15-academic-t1-reading-q24':'D'}}).correct,2);
 assert.equal(mark('cambridge-15-academic-test-1','reading',29,'C'),true);
 assert.equal(question('cambridge-15-academic-test-1','reading',29).type,'choice');
 // C15 Test 2: table rebuilt, notes slots, choice conversions
 assert.equal(groupById('c15-academic-t2-listening-context-1').prompt.table.rows.length,4);
 assert.equal(mark('cambridge-15-academic-test-2','listening',1,'Eustatis'),true);
 assert.equal(mark('cambridge-15-academic-test-2','listening',4,'Chat'),true);
 assert.equal(groupById('c15-academic-t2-listening-context-31').prompt.answerSlots.length,10);
 assert.equal(mark('cambridge-15-academic-test-2','listening',31,'Irrigation'),true);
 assert.equal(question('cambridge-15-academic-test-2','reading',27).type,'choice');
 assert.equal(mark('cambridge-15-academic-test-2','reading',27,'C'),true);
 assert.equal(mark('cambridge-15-academic-test-2','reading',31,'D'),true);
 // C15 Test 3/4
 assert.equal(mark('cambridge-15-academic-test-3','listening',5,'1 year'),true);
 assert.equal(mark('cambridge-15-academic-test-3','listening',4,'details'),true);
 assert.equal(mark('cambridge-15-academic-test-3','reading',8,'resignation'),true);
 assert.equal(mark('cambridge-15-academic-test-4','listening',3,'Staunfirth'),true);
 assert.equal(groupById('c15-academic-t4-listening-context-1').prompt.answerSlots.length,10);
 assert.equal(mark('cambridge-15-academic-test-4','reading',6,'branches'),true);
 assert.equal(mark('cambridge-15-academic-test-4','reading',6,'huarango branches'),true);
 assert.equal(mark('cambridge-15-academic-test-4','reading',7,['leaves','bark']),true);
 assert.equal(mark('cambridge-15-academic-test-4','reading',7,['bark','leaves']),true);
 assert.equal(mark('cambridge-15-academic-test-4','reading',7,['leaves','leaves']),false);
 assert.equal(question('cambridge-15-academic-test-4','reading',32).type,'choice');
 assert.equal(mark('cambridge-15-academic-test-4','reading',32,'C'),true);
 assert.equal(mark('cambridge-15-academic-test-4','reading',40,'D'),true);
});

test('Cambridge 16–19 printed keys are verified against the printed key pages and activate scoring',()=>{
 const verified={
  'cambridge-16-academic-test-3|listening':[126,125],'cambridge-16-academic-test-4|listening':[128,127],'cambridge-16-academic-test-4|reading':[129,128],
  'cambridge-17-academic-test-2|listening':[114,121],'cambridge-17-academic-test-2|reading':[115,122],
  'cambridge-17-academic-test-3|listening':[116,123],'cambridge-17-academic-test-3|reading':[117,124],
  'cambridge-17-academic-test-4|listening':[118,125],'cambridge-17-academic-test-4|reading':[119,126],
  'cambridge-18-academic-test-1|listening':[121,119],'cambridge-18-academic-test-1|reading':[122,120],
  'cambridge-18-academic-test-2|listening':[123,121],
  'cambridge-18-academic-test-3|listening':[125,123],'cambridge-18-academic-test-3|reading':[126,124],
  'cambridge-18-academic-test-4|listening':[127,125],'cambridge-18-academic-test-4|reading':[128,126],
  'cambridge-19-academic-test-1|listening':[119,120],'cambridge-19-academic-test-1|reading':[120,121],
  'cambridge-19-academic-test-2|listening':[121,122],'cambridge-19-academic-test-2|reading':[122,123],
  'cambridge-19-academic-test-3|listening':[123,124],'cambridge-19-academic-test-3|reading':[124,125],
  'cambridge-19-academic-test-4|listening':[125,126],'cambridge-19-academic-test-4|reading':[126,127]
 };
 for(const [key,[page,printedPage]] of Object.entries(verified)){
  const [id,skill]=key.split('|'),s=section(id,skill);
  assert.equal(s.keyStatus,undefined,key);
  assert.equal(s.sourceKeyReview.page,page,key);
  assert.equal(s.sourceKeyReview.printedPage,printedPage,key);
  assert.ok(s.questions.every(q=>q.acceptedAnswers?.length),key);
  assert.equal(s.questions.length,40,key);
 }
 // C16 Test 3 Listening: notes slots and choice conversion
 assert.equal(groupById('c16-academic-t3-listening-context-1').prompt.answerSlots.length,10);
 assert.equal(mark('cambridge-16-academic-test-3','listening',1,'park'),true);
 assert.equal(question('cambridge-16-academic-test-3','listening',25).type,'choice');
 assert.equal(mark('cambridge-16-academic-test-3','listening',25,'C'),true);
 assert.equal(question('cambridge-16-academic-test-3','listening',30).options[2].text,'decide on its content and organisation');
 // C16 Test 4: Holiday rental notes and diagram label table
 assert.equal(groupById('c16-academic-t4-listening-context-1').prompt.answerSlots.length,10);
 assert.equal(mark('cambridge-16-academic-test-4','listening',2,'550'),true);
 assert.equal(groupById('c16-academic-t4-reading-context-1').prompt.table.rows.length,6);
 assert.equal(mark('cambridge-16-academic-test-4','reading',1,'posts'),true);
 assert.equal(mark('cambridge-16-academic-test-4','reading',12,"the architect's name"),true);
 assert.equal(mark('cambridge-16-academic-test-4','reading',13,'harbor'),true);
 // C17 Test 3 Reading: Q31 choice conversion; C17 Test 4 Listening notes
 assert.equal(question('cambridge-17-academic-test-3','reading',31).type,'choice');
 assert.equal(mark('cambridge-17-academic-test-3','reading',31,'C'),true);
 assert.equal(mark('cambridge-17-academic-test-3','reading',24,'Sumatran orangutan'),true);
 assert.equal(mark('cambridge-17-academic-test-3','reading',24,'orang-utan'),true);
 assert.equal(groupById('c17-academic-t4-listening-context-1').prompt.answerSlots.length,10);
 assert.equal(mark('cambridge-17-academic-test-4','listening',1,'floor'),true);
 assert.equal(mark('cambridge-17-academic-test-4','listening',40,'liter'),true);
 // C18 Test 2 Listening: notes, table
 assert.equal(groupById('c18-academic-t2-listening-context-1').prompt.answerSlots.length,5);
 assert.equal(groupById('c18-academic-t2-listening-context-6').prompt.table.rows.length,2);
 assert.equal(mark('cambridge-18-academic-test-2','listening',6,'Wivenhoe'),true);
 assert.equal(mark('cambridge-18-academic-test-2','listening',8,'9.75'),true);
 // C18 Test 3 Listening: form, table and choice conversions
 assert.equal(groupById('c18-academic-t3-listening-context-1').prompt.answerSlots.length,4);
 assert.equal(groupById('c18-academic-t3-listening-context-5').prompt.table.rows.length,3);
 assert.equal(question('cambridge-18-academic-test-3','listening',15).type,'choice');
 assert.equal(mark('cambridge-18-academic-test-3','listening',15,'C'),true);
 assert.equal(mark('cambridge-18-academic-test-3','listening',18,'C'),true);
 assert.equal(mark('cambridge-18-academic-test-3','listening',5,'Domestic Life'),true);
 assert.equal(mark('cambridge-18-academic-test-3','listening',3,'socialize'),true);
 // C18 Test 3 Reading: heading list restored (i–viii) and Q22 choice conversion
 assert.equal(question('cambridge-18-academic-test-3','reading',16).options.length,8);
 assert.equal(question('cambridge-18-academic-test-3','reading',16).options.find(o=>o.value==='iv').text,'A possible solution to the issues of today');
 assert.equal(mark('cambridge-18-academic-test-3','reading',16,'vi'),true);
 assert.equal(mark('cambridge-18-academic-test-3','reading',20,'iv'),true);
 assert.equal(question('cambridge-18-academic-test-3','reading',22).type,'choice');
 assert.equal(mark('cambridge-18-academic-test-3','reading',22,'C'),true);
 // C18 Test 4: listening notes and reading choice conversions
 assert.equal(groupById('c18-academic-t4-listening-context-1').prompt.answerSlots.length,10);
 assert.equal(mark('cambridge-18-academic-test-4','listening',9,'1.15'),true);
 assert.equal(question('cambridge-18-academic-test-4','reading',37).type,'choice');
 assert.equal(mark('cambridge-18-academic-test-4','reading',37,'B'),true);
 assert.equal(question('cambridge-18-academic-test-4','reading',38).options.length,4);
 assert.equal(mark('cambridge-18-academic-test-4','reading',40,'C'),true);
 // C19 Test 2 Listening notes; C19 Test 3 Reading Q29 choice conversion; either-order pair
 assert.equal(groupById('c19-academic-t2-listening-context-31').prompt.answerSlots.length,10);
 assert.equal(mark('cambridge-19-academic-test-2','listening',31,'move'),true);
 assert.equal(mark('cambridge-19-academic-test-2','listening',5,'11'),true);
 assert.equal(question('cambridge-19-academic-test-3','reading',29).type,'choice');
 assert.equal(mark('cambridge-19-academic-test-3','reading',29,'C'),true);
 assert.equal(markPractice(section('cambridge-19-academic-test-1','listening'),{answers:{'c19-academic-t1-listening-q21':'B','c19-academic-t1-listening-q22':'D'}}).correct,2);
 assert.equal(markPractice(section('cambridge-19-academic-test-1','listening'),{answers:{'c19-academic-t1-listening-q21':'D','c19-academic-t1-listening-q22':'B'}}).correct,2);
});
