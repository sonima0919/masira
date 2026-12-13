// Reviewed transcription of the owner's Cambridge 21 question PDFs. No generated keys.
// Run after import-cambridge21.py; only presentation and the full speaking prompts change.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
const speech=[
 ['What are the most popular kinds of holidays for people from your country to go on?','Do you think most people prefer to have a holiday abroad rather than in their own country?','Why do some people want to do absolutely nothing when they go away on holiday?','What are the kinds of tourist attraction that visitors to your country like to see?','Do you think tourist attractions such as museums should be free for local people to visit?','What can make a tourist attraction disappointing for visitors?'],
 ['Do you think children are more honest than adults?',"Why do adults tell children it’s important to be honest?",'Do you think there are sometimes good reasons for adults not to tell children the truth?','Are there any claims in advertisements that are sometimes not true?',"Why do people still buy things even when they know advertisements aren’t completely accurate?",'Do you think advertisements that are dishonest should be banned?'],
 ['What are the advantages of having a home with a garden?','How could people living in apartment blocks grow plants and vegetables?','How interested are people in your country in TV shows and magazines about gardens?','Do you think that gardening is a hobby mainly for older people?','What are the benefits for people of gardening as a hobby?','Will gardening be a more popular hobby in the future?'],
 ['What kinds of competitions do people like to enter in your country?','What do you think is the best kind of prize to win in a competition?','Why do people like watching quiz shows and other competitions on TV?','How important is it to be very competitive at sport?','Do you think sportspeople perform better when they play against competitors who are stronger than they are?','Why do some people think that taking part in sport is more important than winning?']
];
const tables={
 't1-listening-group1':{caption:'Oyster Bay Sailing Club Courses',headers:['Name of course','What you learn','Cost','Other information'],rows:[['Taster day','introduction to sailing','£120 if booking one place','small groups (max 1 ............ people)'],['Level 1','basic theory e.g. understanding the 2 ............ and tides\nbasic sailing skills including 3 ............ information','£200\n4 ............ available for club members\nall inclusive (plus a useful 5 ............)','a 6 ............ at the end of the course for all participants']]},
 't2-listening-group1':{caption:'One-day classes at Steynford College',headers:['Course','Date','Cost','Notes'],rows:[['Vietnamese food','1 ............','£59','It provides information on the use of herbs.\nThere are no places at present.'],['Bread making','20 March','2 £ ............','There is also an extra charge for ingredients.\nParticipants make white bread, sourdough and 3 ............'],['Face massage','23 February','£35','The teacher trained in 4 ............\nBring a 5 ............'],['Candle making','6 ............','£52','Only 7 ............ ingredients are used.\nThe candles can be used as presents.'],['Silk painting','18 May','8 £ ............','Bring an apron or old 9 ............'],['DIY for beginners','24 February','£125','Learn how to\n• use a drill, saw and 10 ............\n• put up a shelf.']]},
 't2-reading-group1':{caption:'Research into sleep and dreaming',headers:['','Research findings','Comment'],rows:[['Humans','• humans experience REM sleep and non-REM sleep\n• in REM sleep, the eyes and muscles move',''],['1 ............','• similar brain patterns were observed when active and sleeping','indicative of dreaming'],['Pigeons','• when sleeping, pigeons displayed activity in parts of the brain that deal with 2 ............ input','may have been dreaming of flying'],['Whales and dolphins','• still have 3 ............ their brain awake when they sleep\n• don’t experience REM sleep, as this could affect their sensitivity to 4 ............','their dreams are probably not very 5 ............']]}
};
export function nativeCambridge21(papers,pages){
 for(const [index,paper] of papers.entries()){
  const n=index+1;
  for(const section of paper.sections){
   if(section.skill==='listening')section.materials=section.materials.filter(m=>m.audio).concat(section.parts.map((p,i)=>({id:p.materialIds[0],title:p.title,text:'Listen to the recording and answer the questions below.'})));
   for(const q of section.questions){const g=q.promptGroup;if(!g)continue;delete g.image;if(tables[g.id])g.table=tables[g.id];if(g.id==='t2-listening-group15')g.figure='c21-coal-mine';if(g.id==='t4-listening-group1')g.text='Complete the form below.\nWrite ONE WORD ONLY for each answer.\n\nSurvey about shopping in Broadbeach\nName: Martyn 1 ............\nToday’s journey to Broadbeach town centre: used his 2 ............\nPurpose of today’s trip:\n• has visited the 3 ............\n• looking for a new 4 ............\n• collecting 5 ............ (after repair)\nPreferred day for shopping: 6 ............\n\nOpinions about shopping in the town centre\nFinds the service in shops is excellent.\nThinks there are too many places selling 7 ............\nWould like more places to buy 8 ............\n\nOpinions about new out-of-town Shopping Centre\nLikes the 9 ............ best.\nBelieves the 10 ............ is unnecessary.';}
   if(section.skill==='listening')for(const part of section.parts)part.materialIds=[part.materialIds[0]];
   if(section.skill==='writing'){
    const m=section.materials[0];delete m.image;m.figure=['c21-jobs','c21-cafe','c21-rain-shadow','c21-library'][index];
    for(const q of section.questions)q.text='Write your response to the task.';
   }
  }
  const s=paper.sections.find(s=>s.skill==='speaking');if(s.questions.length===11)continue;
  const cue=s.materials[0],cueQuestion=s.questions[0],raw=pages[index].at(-1),part1=raw.split('PART 1')[1].split('PART 2')[0];
  const initial=part1.split('•').slice(1).map(t=>t.replace(/\s+/g,' ').trim());if(initial.length!==4)throw Error('Incomplete source speaking questions');
  const q1=initial.map((text,i)=>({id:`t${n}-speaking-part1-q${i+1}`,type:'speaking',text})),q3=speech[index].map((text,i)=>({id:`t${n}-speaking-part3-q${i+1}`,type:'speaking',text}));
  s.title='Speaking';s.seconds=840;s.instructions='Three parts: familiar topics, a Part 2 cue card and a Part 3 discussion. Record an answer to each question. You may prepare for one minute before the Part 2 response.';s.questions=[...q1,cueQuestion,...q3];s.materials=[cue];
  s.parts=[{id:'speaking-part-1',title:'Part 1',instructions:'Introduction and familiar topics · about 4–5 minutes.',materialIds:[],questionIds:q1.map(q=>q.id)},{id:'speaking-part-2',title:'Part 2',instructions:'One minute to prepare; then speak for 1–2 minutes.',materialIds:[cue.id],questionIds:[cueQuestion.id]},{id:'speaking-part-3',title:'Part 3',instructions:'Discuss the following questions · about 4–5 minutes.',materialIds:[],questionIds:q3.map(q=>q.id)}];
 }
 return papers;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const path=root+'content/cambridge21-academic.mjs',raw=readFileSync(path,'utf8'),data=JSON.parse(raw.slice(raw.indexOf('export default ')+15).trim().replace(/;$/,''));
 const pages=JSON.parse(execFileSync('python',['-c',"import fitz,json,sys; print(json.dumps([[p.get_text() for p in fitz.open(sys.argv[1]+'/public/exam-assets/cambridge21/test-'+str(n)+'-questions.pdf')] for n in range(1,5)]))",root],{maxBuffer:4*1024*1024}));
 writeFileSync(path,'// Server-only source questions and reviewed printed keys. Distribution permission declared by the Site owner.\nexport default '+JSON.stringify(nativeCambridge21(data,pages),null,2)+';\n');
}
