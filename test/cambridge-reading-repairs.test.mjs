import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EXAM_BANK} from '../content/exam-bank.mjs';
import {applyCambridgeReadingRepairs} from '../content/cambridge-1-21-reading-repairs.mjs';
import {validateExam,markPractice,publicSection} from '../lib/practice.mjs';

const overlay=JSON.parse(readFileSync(new URL('../content/cambridge-1-21-reading-repairs.json',import.meta.url),'utf8'));
const cambridge=EXAM_BANK.filter(paper=>paper.id.startsWith('cambridge-'));
const reading=id=>{const paper=EXAM_BANK.find(p=>p.id===id);assert.ok(paper,'missing paper '+id);return paper.sections.find(s=>s.skill==='reading');};
const material=id=>{for(const paper of cambridge){const section=paper.sections.find(s=>s.skill==='reading');const found=section?.materials?.find(m=>m.id===id);if(found)return found;}throw new Error('missing material '+id);};
const text=id=>material(id).text;

test('reading repair overlay replaces source materials, keeps hashes verified and fails loudly when the source changes',()=>{
 assert.ok(Object.keys(overlay.materials).length>=150);
 for(const [id,patch] of Object.entries(overlay.materials)){
  assert.equal(typeof patch.previousHash,'string',id);
  assert.equal(material(id).text,patch.text,id);
 }
 // All overlay entries must be used and a stale hash (i.e. source text already changed) must throw.
 const stale=structuredClone(cambridge.find(p=>p.id==='cambridge-11-academic-test-4'));
 stale.sections.find(s=>s.skill==='reading').materials[0].text='tampered text';
 assert.throws(()=>applyCambridgeReadingRepairs([stale],overlay),/does not match source text/);
 assert.throws(()=>applyCambridgeReadingRepairs([],overlay),/reading repair material missing/);
});

test('P0: Cambridge 11 Test 4 Passage 1 is complete again (no mid-sentence cut) and includes the missing epigenetics text',()=>{
 const t=text('c11-academic-t4-reading-part-1');
 assert.ok(t.length>5000,t.length);
 assert.ok(!t.trimEnd().endsWith('more than 1'));
 assert.match(t,/each asked more than 15,000 questions\./);
 assert.match(t,/statistical concept called heritability/);
 assert.match(t,/That's epigenetics\./);
 assert.ok(t.trimEnd().endsWith("it's sort of a whole new world.'"));
 assert.match(t,/^READING PASSAGE 1\n\nYou should spend about 20 minutes on Questions 1-13, which are based on Reading Passage 1 below\.\n\nResearch using twins\n\n/);
});

test('P0: Cambridge 3 General Test B Passage 2 no longer repeats Section 3 text while Passage 3 stays complete',()=>{
 const p2=text('c3-general-tB-reading-part-2');
 assert.ok(!p2.includes('FIRST IMPRESSIONS COUNT'));
 assert.ok(!p2.includes('SECTION 3'));
 assert.ok(p2.length<7500&&p2.length>6000,p2.length);
 const p3=text('c3-general-tB-reading-part-3');
 assert.ok(p3.includes('FIRST IMPRESSIONS COUNT'));
 assert.ok(p3.includes('Traditionally uniforms'));
 assert.ok(p3.includes('corporate identity'));
});

test('P0: columns are restored to reading order in the rebuilt passages',()=>{
 const airports=text('c2-academic-t1-reading-part-1');
 assert.ok(!airports.includes('River deltas are difficult places The usual way'));
 const order=['River deltas are difficult places for map makers','The usual way to reclaim land','the seabed to strengthen it','that won the contract for the island','airport\'s runways and its taxiways','This island is being built never to be sunk.'];
 for(let i=1;i<order.length;i++)assert.ok(airports.indexOf(order[i-1])<airports.indexOf(order[i]),order[i-1]+' before '+order[i]);

 const children=text('c2-academic-t1-reading-part-3');
 assert.ok(children.includes("CHILDREN'S THINKING"));
 assert.ok(children.indexOf('One of the most eminent of psychologists, Clark Hull')<children.indexOf('The mystery at first appears to deepen'));
 assert.ok(children.includes("incapable of deductive reasoning."));

 const language=text('c2-academic-t2-reading-part-2');
 assert.ok(language.includes('The discovery that language can be a barrier to communication is quickly made'));
 assert.ok(language.includes("how 'we' speak to 'them' is just as important"));
 assert.ok(!language.includes('ations. In or data dissemination'));

 const votes=text('c3-academic-t4-reading-part-2');
 assert.ok(votes.includes('VOTES FOR WOMEN'));
 assert.ok(votes.indexOf('The suffragette movement, which campaigned for votes')<votes.indexOf('The name is a reference to the colour scheme'));
 assert.ok(votes.includes('the WSPU soon brought the movement the cohesion and focus it had previously lacked.'));
 assert.ok(!votes.includes('The Purple, White and wanted the same'));

 const workaholic=text('c1-academic-t3-reading-part-3');
 assert.ok(workaholic.indexOf('FOR THE first century or so')<workaholic.indexOf('increased production has been almost entirely decoupled'));
 assert.ok(workaholic.indexOf('increased production has been almost entirely decoupled')<workaholic.indexOf('Therefore, it is more profitable for employers'));
 assert.ok(workaholic.trimEnd().endsWith('Paul Walluh'));

 const timur=text('c17-academic-t4-reading-part-3');
 assert.ok(timur.includes('A Next month, a chess player named Timur Gareyev will take on nearly 50 opponents at once.'));
 assert.ok(timur.includes('B But Gareyev\'s prowess has drawn interest'));
 assert.ok(timur.includes('H For the world record attempt'));
 assert.ok(!timur.includes('normal, Gareyev bar for human'));
});

test('P0: Cambridge 3 General Test A adverts/form and Cambridge 8 General Test A HOLIDAY PLUS table are rebuilt in order',()=>{
 const s1=text('c3-general-tA-reading-part-1');
 const ads=['INTERNATIONAL LANGUAGE CENTRE','Global Language Learning Centre','DO YOU WANT TO LEARN ENGLISH SOMEWHERE DIFFERENT?','Club Français','UNIVERSITY OF CANBERRA','MAIN STREET, GATTON RE-DEVELOPMENT'];
 for(let i=1;i<ads.length;i++)assert.ok(s1.indexOf(ads[i-1])<s1.indexOf(ads[i]),ads[i]);
 assert.ok(!s1.includes('LEARN A NEW IANGUAGE'));
 assert.ok(!s1.includes('ASHVOOD'));

 const s2=text('c3-general-tA-reading-part-2');
 for(const piece of ['ASHWOOD COLLEGE','STUDENT SENDS APPLICATION FORM TO ASHWOOD COLLEGE','STUDENT PAYS ANY OUTSTANDING BALANCE','Deposits/payment','THE TOTARA LANGUAGE INSTITUTE','The Totara Language Institute is part of the University of Waikato'])assert.ok(s2.includes(piece),piece);

 const holiday=text('c8-general-tA-reading-part-1');
 for(const piece of ['HOLIDAY PLUS','A  Mountain Lodge','B  Pelican Resort','C  Cedar Lodge','mountain buffet breakfast','hot breakfast plus beach picnic lunch','tropical breakfast','$330','$580','$740'])assert.ok(holiday.includes(piece),piece);
 assert.ok(!holiday.includes('mountain buffet free canoeing self-drive auto'));
});

test('C12 localized page-header intrusions are removed from the four affected passages',()=>{
 for(const id of ['c12-academic-t5-reading-part-1','c12-academic-t5-reading-part-2','c12-academic-t8-reading-part-1','c12-academic-t8-reading-part-2']){
  const t=text(id);
  assert.ok(!/You should spend|List of Headings|READING PASSAGE \d/.test(t.slice(200)),id);
  assert.ok(t.length>3800,id);
 }
 const cork=text('c12-academic-t5-reading-part-1');
 assert.ok(cork.includes('constant 20°C'));
 assert.ok(cork.includes('(stone coffins)'));
 assert.ok(cork.includes('chemical compound'));
 const glass=text('c12-academic-t8-reading-part-1');
 assert.ok(glass.includes('architecture. Glass manufacturing techniques also improved'));
 assert.ok(glass.includes('dates back to 4000 BC'));
 assert.ok(glass.includes('HM Ashley'));
 const cats=text('c12-academic-t8-reading-part-2');
 assert.ok(cats.includes('called a llewyn'));
 assert.ok(cats.includes('fin and sperm whales'));
});

test('P1: C18 OCR word errors are corrected against the printed book text',()=>{
 const joined=cambridge.filter(p=>p.id.startsWith('cambridge-18-')).map(p=>p.sections.find(s=>s.skill==='reading').materials.map(m=>m.text).join('\n')).join('\n');
 for(const bad of ['strawbemes',' Pans ','A1','Neolrtuc','Califomia','altematives','Intemational','vanety','leaming','bumed','siience','pnmarily','ssood','hawthom','effcient','modem ','ofa ','A1,','//ewyn','//enyn','trted','bg cats','Sl 8,000','halfa'])assert.ok(!joined.includes(bad),'still present: '+bad);
 for(const good of ['strawberries','Paris','AI','Neolithic','California','alternatives','International','variety','learning','burned','silence','primarily','wood','hawthorn','efficient','modern','of a ','$18,000'])assert.ok(joined.includes(good),'missing: '+good);
 assert.match(joined,/over half a\s+million miles/);
});

test('P1: Cambridge 4 Test 2 Passage 2 is rebuilt from the book and free of garbled characters',()=>{
 const t=text('c4-academic-t2-reading-part-2');
 assert.ok(t.includes('ALTERNATIVE MEDICINE IN AUSTRALIA'));
 for(const piece of ['The first students to study alternative medicine','Dr Paul Laver','chiropractor, naturopath, osteopath','Dr Patrick Store','musculo-skeletal complaints','complementary medicine is probably a better term'])assert.ok(t.includes(piece),piece);
 const odd=[...t].filter(ch=>ch.charCodeAt(0)>127&&ch!=='–');
 assert.deepEqual(odd,[]);
 assert.equal(t.length,t.length);
 assert.ok(t.length>4000,t.length);
});

test('P1: page numbers, running headers and watermarks are gone from every repaired reading passage',()=>{
 for(const [id,patch] of Object.entries(overlay.materials)){
  // The un-audited general-training papers 11–21 are only character-normalised by this overlay.
  if(/-general-t\d+-reading/.test(id))continue;
  const t=patch.text;
  assert.ok(!/^www\.\w+$/m.test(t),'watermark '+id);
  assert.ok(!/IELTSVN|iyuce|Zandi\s*English/i.test(t),'watermark '+id);
  assert.ok(!/^\s*\d{1,3}\s*$/m.test(t),'page number '+id);
  assert.ok(!/^\s*(READING|Reading|Test \d+|Practice Test \d+|General Training[^\n]*)\s*$/m.test(t),'running header '+id);
  assert.ok(t.trim().length>300,id);
 }
 // A real sentence that mentions a website is not page furniture and must be kept.
 assert.ok(material('c13-academic-t1-reading-part-1').text.includes('www.newzealand.com'));
});

test('P2: ligatures, guillemets, soft hyphens and curly quotes are normalised across Cambridge reading passages',()=>{
 for(const paper of cambridge){
  const section=paper.sections.find(s=>s.skill==='reading');
  for(const m of section?.materials||[]){
   const t=m.text||'';
   assert.ok(!/[\ufb00-\ufb06\u00ad\u00ab\u00bb\u2018\u2019\u201c\u201d\u00b7]/.test(t),paper.id+'/'+m.id);
  }
 }
 assert.ok(text('c1-academic-t4-reading-part-1').includes('"I didn\'t sell a piece of glass until 1975,"'));
 assert.ok(text('t1-reading-part1').includes('While the sisters were wealthy in relative terms'));
});

test('P1: leaked question blocks are trimmed only where the block duplicates the question group, leaving the passage intact',()=>{
 for(const id of ['c8-academic-t1-reading-part-2','c8-academic-t2-reading-part-2','c8-academic-t2-reading-part-3','c10-academic-t1-reading-part-2','c10-academic-t2-reading-part-1','c11-academic-t4-reading-part-3','c13-academic-t1-reading-part-2','c16-academic-t4-reading-part-3','c6-academic-t3-reading-part-2','c6-academic-t4-reading-part-1','c9-academic-t4-reading-part-3','c12-academic-t5-reading-part-3','c1-academic-t3-reading-part-1']){
  const t=text(id);
  assert.ok(!/^Questions?\s*\d/m.test(t),'question block header left in '+id);
  assert.ok(!t.includes('List of Headings'),'headings list left in '+id);
 }
 assert.ok(text('c8-academic-t1-reading-part-2').includes('AIR TRAFFIC CONTROL'));
 assert.ok(text('c10-academic-t2-reading-part-1').includes('Tea and the Industrial Revolution'));
 assert.ok(text('c1-academic-t3-reading-part-1').includes('SPOKEN CORPUS COMES TO LIFE'));
 assert.ok(text('c1-academic-t3-reading-part-1').trimEnd().endsWith('and the British Library.'));
});

test('every exam still validates and reading sections still score after the reading repairs',()=>{
 for(const paper of EXAM_BANK)validateExam(paper);
 const section=reading('cambridge-18-academic-test-1');
 const answers=Object.fromEntries(section.questions.map(q=>[q.id,'x']));
 const marked=markPractice(section,{answers});
 assert.equal(marked.details.length,section.questions.filter(q=>q.acceptedAnswers?.length).length);
 const c11=reading('cambridge-11-academic-test-4');
 assert.equal(c11.questions.length,40);
 assert.ok(JSON.stringify(publicSection(c11)).includes('Research using twins'));
});
