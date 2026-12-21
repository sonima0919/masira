// Server only. Corrections for the supplied Cambridge 1 edition, after the shared import repairs.
import source from './cambridge-1-text.json' with {type:'json'};
import {keys} from './cambridge-1-keys.mjs';

const image=name=>'/exam-assets/native-figures/c1-reviewed-'+name+'.png';
const abc='ABCDEFGHIJKL'.split('');
const roman='i ii iii iv v vi vii viii ix x xi xii'.split(' ');
const pages={
 '1l':[18,19,20,21,22,23,24,24,25], '1r':[28,29,32,32,33,35,36],
 '2l':[40,41,42,43,43,44,44,45], '2r':[48,49,49,52,53,53,55,56,56],
 '3l':[60,61,61,62,63,63,64,65], '3r':[68,69,72,73,76,76,77],
 '4l':[81,82,82,83,84,84,85], '4r':[88,89,89,92,92,92,95,95,96,96],
 ar:[101,101,103,104,106,110,110]
};
const readings={1:[26,30,34],2:[46,50,54],3:[66,70,74],4:[86,90,93],a:[100,105,108]};
const figures={26:'match',50:'migration',86:'glass',90:'race',100:'iron'};
const written={1:37,2:57,3:78,4:97,a:111};
const ref=n=>'/exam-assets/cambridge1/shared-page-'+n+'.jpg';

function objective(s,id){
 const {rows,pages:keyPages,groups=[],capitals=[]}=keys[id];
 const items=s.questions;
 const ordered=rows.flatMap((row,i)=>{
  const values=row.split(';');
  if(values.length!==s.parts[i].questionIds.length)throw Error('Cambridge 1 count mismatch '+id+' part '+(i+1));
  return values;
 });
 if(ordered.length!==items.length)throw Error('Cambridge 1 question mismatch '+id);
 delete s.keyStatus;
 delete s.sourceKeyHold;
 delete s.sourceNotice;
 s.sourceKeyReview={page:keyPages[0],pages:keyPages,printedPage:keyPages[0]-6};
 let index=0;
 const q=n=>items[n-1], g=n=>q(n).promptGroup;
 for(const [i,item] of items.entries()){
  const n=i+1;
  if(!item.id.endsWith('-q'+n))throw Error('Unexpected question order '+item.id);
  if(item.promptGroup){
   const page=pages[id][index++];
   item.promptGroup.referenceImages=[ref(page)];
   if((id==='1l'&&n===1)||(id==='3l'&&n===1)||(id==='4l'&&n===1)||(id==='1r'&&n===23))item.promptGroup.referenceImages.push(ref(page+1));
   item.promptGroup.title=item.promptGroup.title.replace(/^Questions (\d+)–\1$/,'Question $1');
  }
  const group=groups.find(([a,b])=>n>=a&&n<=b);
  item.acceptedAnswers=group?ordered.slice(group[0]-1,group[1]):ordered[i].split('/');
  if(group)item.answerGroup=item.id.replace(/-q\d+$/,'-source-group-'+group[0]);
  if(capitals.includes(n))item.caseSensitive=true;
 }
 if(index!==pages[id].length)throw Error('Unexpected prompt structure '+id);
 function prompt(n,text,extra={}){
  delete g(n).answerSlots;
  if(extra.image&&/\(\d+\)\s*\.{3}/.test(text)){
   text=text.replace(/(\(\d+\))\s*\.{3,}/g,'$1');
   extra.answerSlots=[...text.matchAll(/\((\d+)\)/g)].map(m=>({number:Number(m[1]),start:m.index,end:m.index+m[0].length}));
  }
  Object.assign(g(n),{text},extra);
 }
 function range(lo,hi,fn){for(let n=lo;n<=hi;n++)fn(q(n),n);}
 function fields(lo,hi){range(lo,hi,item=>{item.text='';});}
 function options(lo,hi,labels,codes=abc,type='matching'){
  const values=labels.split('|').map((text,i)=>({text,value:codes[i]}));
  range(lo,hi,item=>{
   if(item.type!==type)item.presentationTypeRepair=true;
   item.type=type;
   item.options=values;
  });
 }
 function choice(n,stem,labels){
  options(n,n,labels,abc,'choice');
  q(n).text=stem;
 }
 function paragraph(n,letters,labels){
  options(n,n+letters.length-1,labels,roman);
  [...letters].forEach((letter,i)=>{q(n+i).text='Paragraph '+letter;});
 }
 function intro(n,example=''){
  const head=g(n).text.split(new RegExp('\\n\\s*'+n+'(?:\\s|$)'))[0].trim();
  prompt(n,head.split(/\n\s*Example\b/)[0].trim().replace(/\s*\n\s*/g,' ').replace(/ (YES|NO|TRUE|FALSE|NOT GIVEN) if /g,'\n$1   if ')+(example?'\n\nExample: '+example:''));
 }
 function diagram(name,alt){return {image:image(name),imageAlt:alt};}
 const circle='Circle the appropriate letter.';
 const notes='Complete the notes. Write NO MORE THAN THREE WORDS for each answer.';
 switch(id){
 case '1l':
  prompt(22,circle+'\n\nExample\nThe student is looking for the School of\nA  Fine Arts.\nB  Economic History.\nC  Economics. (example answer)\nD  Accountancy.');
  prompt(32,circle);
  prompt(34,'Complete the notes in NO MORE THAN THREE WORDS.\n\nThe subjects taken in the first semester in this course are psychology, sociology, (34) ........ and [[34.2]] .\n\nStudents may have problems with (35) ........ and (36) ........ .');
  Object.assign(q(34),{answerFieldCount:2,answerOrder:'printed',acceptedAnswers:[['history','economics']]});
  prompt(37,circle);
  break;
 case '2l':
  prompt(1,'Complete the notes. Use NO MORE THAN THREE WORDS for each answer.',{table:{
   headers:['KATE',''],rows:[
    ['Her first impressions of the town','Example: Quiet'],['Type of accommodation','(1) ....'],['Her feelings about the accommodation','(2) ....'],['Her feelings about the other students','(3) ....'],['Name of course','Environmental Studies'],['Difficulties experienced on the course','(4) ....'],['Suggestions for improving the course','(5) ....'],
    ['LUKI',''],['First type of accommodation','(6) ....'],['Problem with the first accommodation','(7) ....'],['Second type of accommodation','(8) ....'],['Name of course','(9) ....'],['Comments about the course','Computer room busy'],['Suggestions for improving the course','(10) ....']
   ]}});
  fields(1,10);
  prompt(11,g(11).text,diagram('bicycle','Bicycle'));
  prompt(21,'Circle the correct answer.');
  choice(21,'At first Fiona thinks that Martin’s tutorial topic is','inappropriate.|dull.|interesting.|fascinating.');
  choice(22,'According to Martin, the banana','has only recently been cultivated.|is economical to grow.|is good for your health.|is his favourite food.');
  choice(23,'Fiona listens to Martin because she','wants to know more about bananas.|has nothing else to do today.|is interested in the economy of Australia.|wants to help Martin.');
  choice(24,'According to Martin, bananas were introduced into Australia from','India.|England.|China.|Africa.');
  prompt(25,g(25).text.replace('notes Use','notes. Use'),diagram('plant','Commercially grown banana plant'));
  prompt(31,'Circle the TWO correct boxes.\n\nConsumption of Australian bananas',diagram('australia','Outline of Australia'));
  options(31,32,'Europe|Asia|New Zealand|Australia|Other',abc,'choice');
  break;
 case '3l':
  prompt(5,'Complete the application form using NO MORE THAN THREE WORDS.\n\nApplication for parking sticker\nName (5) ........\nAddress: Flat 13 (6) ........\nSuburb (7) ........\nFaculty (8) ........\nRegistration number (9) ........\nMake of car (10) ........');
  prompt(11,'');
  choice(11,'Cashier’s office opens at','12.15|2.00|2.15|4.30');
  q(12).text='Where must the sticker be displayed?';
  prompt(13,'Complete the notes below using NO MORE THAN THREE WORDS for each answer.',{table:{
   headers:['',''],rows:[
    ['Date the museum was opened','(13) ....'],['The museum consists of a building and','(14) ....'],['Handicapped toilet door shows','Example: a wheelchair'],['The Education Centre is signposted by','(15) ....'],['If you lose your friends, meet at the','(16) ....'],['Warning about The Vampire','(17) ....'],['How often are the tours of The Vampire?','(18) ....'],['Person featured in today’s video','(19) ....'],['The Leisure Gallery shows how Australian culture is influenced by','(20) ....'],['The Picture Gallery contains pictures by','(21) ....'],['Cost of family membership of the museum','(22) ....'],['“Passengers and the Sea” includes a collection of','(23) ....']
   ]}});
  prompt(24,'Click the correct answer.');
  choice(24,'Mark is going to talk briefly about','marketing new products.|pricing strategies.|managing large companies.|setting sales targets.');
  choice(25,'According to Susan, air fares are lowest when they','include weekend travel.|are booked well in advance.|are non-refundable.|are for business travel only.');
  choice(26,'Mark thinks revenue management is','interesting.|complicated.|time-consuming.|reasonable.');
  choice(27,'The airline companies want to','increase profits.|benefit the passenger.|sell cheap seats.|improve the service.');
  fields(28,32);
  prompt(28,'Complete the notes using NO MORE THAN THREE WORDS for each answer.\n\nTwo reasons for the new approach to pricing are:\n(28) ........ and (29) ........ .\nIn future people will be able to book airline tickets (30) ........ .\nAlso being marketed in this way are (31) ........ and (32) ........ .');
  prompt(38,'Label the diagram. Write NO MORE THAN THREE WORDS for each answer.',diagram('aisle','A supermarket aisle, from entrance to checkout'));
  break;
 case '4l':
  prompt(6,'Complete the registration form using NO MORE THAN THREE WORDS.\n\nName of student: (6) ........\nAddress: Flat 5/ (7) ........\nTown: (8) ........\nTel: (9) ........\nCourse: (10) ........');
  prompt(13,notes,{table:{
   caption:'STUDENT BANKING', headers:['Recommended Banks','Location'],rows:[
    ['Barclays','Realty Square'],['National Westminster','Example: Preston Park'],['Lloyds','City Plaza'],['Midland','(13) ....']
   ]},after:'Note: May not be allowed all facilities given to resident students.\n\nFunding\n• Must provide (14) ........ I can support myself.\n• Services will depend on personal circumstances and discretion of Bank Manager.\n\nOpening an account\n• Take with me: (15) ........ and letter of enrolment.\n• Recommended account: (16) ........\n• Bank supplies: (17) ........ and chequecard which guarantees cheques.\n\nOther services\n• Cashcard: (you can (18) ........ cash at any time.)\n• Switch/Delta cards: (take the money (19) ........ the account.)\n\nOverdraft\n• Must have (20) ........\n• Sometimes must pay interest.\n\nOpening times\n• Most banks open until (21) ........ during the week.\n• Some open for a limited time on Saturdays.'});
  fields(22,42);
  // PDF p.84 prints 26 twice. Q26 and Q31 are identified by the script on pp.132–133 and the key on p.148.
  prompt(26,'Label the aluminium can. Write NO MORE THAN THREE WORDS for each answer.\n\nThe number at the top left of the printed diagram is 31. The number beside “Body” is 26.',diagram('can','Aluminium can. Top left: 31. Body: 26. Other labels: 27 to 30.'));
  prompt(32,'Complete the lecture notes. Use NO MORE THAN THREE WORDS for each answer.',{table:{
   caption:'Purpose of the mini lecture',headers:['To experience','To find out about'],rows:[['(32) ....','(33) ....']]},
   after:'The three strands of Sports Studies are:\na   Sports psychology\nb   Sports (34) ........\nc   Sports physiology\n\na   The psychologists work with (35) ........\n     They want to discover what (36) ........\n\nb   Sports marketing looks at (37) ........\n     Sport now competes with (38) ........\n     Spectators want (39) ........\n\nc   Sports physiology is also known as (40) ........\n     Macro levels look at (41) ........\n     Micro level looks at (42) ........'});
  break;
 case '1r':
  prompt(1,g(1).text.split('List of Words')[0].replace(/\.\.\. \((\d)\) \.\.\./g,'($1) ....').replace('boxes 1 8','boxes 1–8').replace('all You','all. You').trim()+'\n\nList of Words\nMexicans    random    rotating\ndespite    preserve    realising\nsunlight    lacking    heavenly\npercussion    chance    friction\nunaware    without    make\nheating    Eskimos    surprised\nuntil    smoke');
  prompt(9,'Look at the following notes that have been made about the matches described in Reading Passage 1. Decide which type of match (A–H) corresponds with each description and write your answers in boxes 9–15 on your answer sheet.\nNB There are more matches than descriptions so you will not use them all. You may use any match more than once.\n\nExample: could be lit after soaking in water — H\n\nTypes of Matches');
  options(9,15,'the Ethereal Match|the Instantaneous Lightbox|Congreves|Lucifers|the first strike-anywhere match|Lundstrom’s safety match|book matches|waterproof matches');
  q(15).text='made with the help of an army design';
  intro(16,'London Zoo’s advertisements are poorly presented. — NOT GIVEN');
  prompt(36,'Reading Passage 3 describes a number of cause and effect relationships. Match each Cause (36–40) in List A, with its Effect (A–H) in List B.\nWrite your answers (A–H) in boxes 36–40 on your answer sheet.\nNB There are more effects in List B than you will need, so you will not use all of them. You may use any effect more than once if you wish.\n\nList A — CAUSES     List B — EFFECTS');
  options(36,40,'The quality of life is improved.|Architecture reflects the age.|A number of these have been knocked down.|Light steel frames and lifts are developed.|Historical buildings are preserved.|All decoration is removed.|Parts of cities become slums.|Modernist ideas cannot be put into practice until the second half of the 20th century.');
  q(36).text='A rapid movement of people from rural areas to cities is triggered by technological advance.';
  q(40).text='Less land must be used for building.';
  break;
 case '2r':
  intro(1,'Monkeys do not show a species specific preference for left or right-handedness. — B');
  options(1,7,'Dr Broca|Dr Brinkman|Geschwind and Galaburda|Charles Moore|Professor Turner');
  q(1).text=q(1).text.replace('whenthey','when they');
  q(4).text=q(4).text.replace('right- handed','right-handed');
  q(7).text='Asymmetry is a common feature of the human body.';
  prompt(13,'The flow chart below outlines the movements of the migratory beekeeper as described in Reading Passage 2.\nComplete the flow chart. Choose your answers from the box at the bottom of the page and write your answers in boxes 13–19 on your answer sheet.',{
   flowTitle:'BEEKEEPER MOVEMENTS',flow:[
    'Example: In February, Californian farmers hire bees to help pollinate almond trees.',
    'In March, beekeepers (13) .... for migration at night when the hives are (14) .... and the bees are generally tranquil. A little (15) .... can ensure that this is the case.',
    'They transport their hives to orange groves where farmers (16) .... beekeepers for placing them on their land. Here the bees make honey.',
    'After three weeks, the supers can be taken to a warehouse where (17) .... are used to remove the wax and extract the honey from the (18) .... .',
    'After the honey collection, the old hives are rejected. Good double hives are (19) .... and re-queened and the beekeeper transports them to their summer base.'
   ],after:'List of Words/Phrases\nsmoke    chemicals    pay\nbarrels    protection    charge\nset off    light    split\npollinate    machines    supers\ncombs    screen    prepare\nfull    empty    queens'});
  intro(24);
  q(27).text='The honey is spun to make it liquid.';
  prompt(28,'Reading Passage 3 has 6 paragraphs (A–F). Choose the most suitable heading for each paragraph from the list of headings below. Write the appropriate numbers (i–ix) in boxes 28–32 on your answer sheet. Paragraph D has been done for you as an example.\nNB There are more headings than paragraphs so you will not use all of them. You may use any heading more than once.\n\nExample: Paragraph D — ix');
  paragraph(28,'ABCEF','The politics of tourism|The cost of tourism|Justifying the study of tourism|Tourism contrasted with travel|The essence of modern tourism|Tourism versus leisure|The artificiality of modern tourism|The role of modern tour guides|Creating an alternative to the everyday experience');
  intro(33,'People who can’t afford to travel watch films and TV. — NOT GIVEN');
  prompt(38,'Choose one phrase (A–H) from the list of phrases to complete each key point below. Write the appropriate letters (A–H) in boxes 38–41 on your answer sheet.\nThe information in the completed sentences should be an accurate summary of points made by the writer.\nNB There are more phrases A–H than sentences so you will not use them all. You may use any phrase more than once.');
  q(41).text='Group tours encourage participants to look at ...';
  options(38,41,'local people and their environment.|the expectations of tourists.|the phenomena of holidaymaking.|the distinction we make between work and leisure.|the individual character of travel.|places seen in everyday life.|photographs which recapture our holidays.|sights designed specially for tourists.');
  break;
 case '3r':
  prompt(1,'Reading Passage 1 has seven paragraphs (A–G). Choose the most suitable heading for each paragraph from the list of headings below. Write the appropriate numbers (i–xi) in boxes 1–6 on your answer sheet. Paragraph C has been done for you as an example.\nNB There are more headings than paragraphs so you will not use all of them. You may use any heading more than once.\n\nExample: Paragraph C — xi');
  paragraph(1,'ABDEFG','Grammar is corrected|New method of research|Technology learns from dictionaries|Non-verbal content|The first study of spoken language|Traditional lexicographical methods|Written English tells the truth|New phrases enter dictionary|A cooperative research project|Accurate word frequency counts|Alternative expressions provided');
  fields(7,11);
  prompt(7,g(7).text.split('\n\n')[0],{...diagram('language','Language Activator diagram, with Research as the example.'),after:'Example: Current, real-life data collected during Research.'});
  q(12).promptGroup={id:g(7).id.replace(/-7$/,'-12'),title:'Question 12',text:'Choose the appropriate letter A–D and write it in box 12 on your answer sheet.',referenceImages:[ref(69)]};
  prompt(13,'Reading Passage 2 has nine paragraphs (A–I). Choose the most suitable heading for each paragraph from the list of headings below. Write the appropriate numbers (i–xii) in boxes 13–20 on your answer sheet. Paragraph A has been done for you as an example.\nNB There are more headings than paragraphs so you will not use all of them.\n\nExample: Paragraph A — xii');
  paragraph(13,'BCDEFGHI','A designer describes his houses|Most people prefer conventional housing|Simulating a natural environment|How an underground family home developed|Demands on space and energy are reduced|The plans for future homes|Worldwide examples of underground living accommodation|Some buildings do not require natural light|Developing underground services around the world|Underground living improves health|Homes sold before completion|An underground home is discovered');
  intro(21);
  range(21,26,item=>{item.text=item.text.replace('...','[[blank]]');});
  intro(27,'During the industrial revolution people worked harder. — NOT GIVEN');
  break;
 case '4r':
  prompt(1,'Reading Passage 1 has six paragraphs (A–F). Choose the most suitable heading for each paragraph from the list of headings below. Write the appropriate numbers (i–x) in boxes 1–5 on your answer sheet. Paragraph A has been done for you as an example.\nNB There are more headings than paragraphs so you will not use all of them. You may use any heading more than once.\n\nExample: Paragraph A — x');
  paragraph(1,'BCDEF','Growth in the market for glass crafts|Computers and their dependence on glass|What makes glass so adaptable|Historical development of glass|Scientists’ dreams cost millions|Architectural experiments with glass|Glass art galleries flourish|Exciting innovations in fibre optics|A former glass technology|Everyday uses of glass');
  prompt(9,'Look at the list below of the uses of glass. According to the passage, state whether these uses exist today, will exist in the future or are not mentioned by the writer. In boxes 9–13 write');
  options(9,13,'if the uses exist today|if the uses will exist in the future|if the uses are not mentioned by the writer');
  intro(14,'The salary range studied in the NB Selection survey. — B');
  prompt(20,'The author makes reference to three consultants in the Reading Passage. Which of the list of points below do these consultants make? In boxes 20–23 write');
  options(20,23,'if the point is made by Dr Marx|if the point is made by Hilary Sears|if the point is made by Ariane Berthoin Antal',['M','S','A']);
  intro(24);
  q(24).text='What change has there been in the number of women in top management positions detailed in the annual survey?';
  intro(28,'A link exists between the consequences of decisions and the decision making process itself. — YES');
  prompt(32,g(32).text.split('\nProcesses')[0].replace('boxes 32-35','boxes 32–35'));
  paragraph(32,'ABCD','Loss of ability to adapt|Natural disasters|An imbalance of the sexes|Human disasters|Evolution|The haphazard nature of reproduction');
  break;
 case 'ar':
  intro(5);
  prompt(15,'Look at the article Clubs for Students. Which club would you contact for each of the requirements below? Write the appropriate letter A–G in boxes 15–21 on your answer sheet. You may use each letter more than once.\nThe first one has been done for you as an example.\n\nExample: You wish to go swimming at 7am every morning. — G');
  q(21).text='You want to meet some English people who have started their careers.';
  options(15,21,'Commonwealth Trust|Charles Peguy Centre|Kensington Committee of Friendship for Overseas Students|Royal Overseas League|YMCA London Central|London Inter-Varsity Club (IVC)|Central Club');
  intro(22,'The club is for overseas students only. — FALSE');
  prompt(30,g(30).text+'\n\nSUMMARY\nExample: From the point of view of recycling, paper has two advantages over minerals and oil\n\nin that firstly it comes from a resource which is (30) .... and secondly it is less threatening to our environment when we throw it away because it is (31) .... . Although Australia’s record in the re-use of waste paper is good, it is still necessary to use a combination of recycled fibre and (32) .... to make new paper. The paper industry has contributed positively and people have also been encouraged by (33) .... to collect their waste on a regular basis. One major difficulty is the removal of ink from used paper but (34) .... are being made in this area. However, we need to learn to accept paper which is generally of a lower (35) .... than before and to sort our waste paper by removing (36) .... before discarding it for collection.');
  prompt(37,'Look at paragraphs C, D, and E and, using the information in the passage, complete the flow chart below. Write your answers in boxes 37–41 on your answer sheet. Use ONE OR TWO WORDS for each answer.',{flow:[
   'Waste paper collected from:\nFactories\nRetail stores\n(37) ....\nPaper converters and printers\nHouseholds',
   'The paper is then (38) ....','and (39) .... by adding water','Chemicals are added in order to (40) ....','The fibres are then (41) ....'
  ]});
  break;
 }
 let groupId;
 for(const [i,item] of items.entries()){
  if(item.promptGroup)groupId=item.promptGroup.id;
  item.sourceAnchor={kind:item.text?'numbered-text':'context-only',number:i+1,groupId};
  if(item.options&&!item.acceptedAnswers.every(v=>item.options.some(o=>(o.value??o)===v)))throw Error('Unreachable Cambridge 1 key '+item.id);
 }
}

function applyReview(original){
 if(!original.id.startsWith('cambridge-1-'))return original;
 const paper=structuredClone(original);
 const t=paper.id.slice(-1);
 if(paper.provenance.sourcePdfSha256!=='cd3117c8fda27821693147e0d90326ebf67376dcdfcb8837c27050baaf5a7ba9'||!written[t])throw Error('Different Cambridge 1 edition');
 delete paper.sourceNotice;
 paper.provenance.bookReview='cambridge-1-source-v1';
 for(const s of paper.sections){
  if(['reading','listening'].includes(s.skill))objective(s,t+s.skill[0]);
  if(s.skill==='reading'){
   s.materials.forEach((m,i)=>{
    const n=readings[t][i];
    m.text=source.reading[n];
    m.referenceImages=[ref(n),ref(n===100?102:n===105?107:n+1)];
    if(figures[n])m.image=image(figures[n]);
   });
  }
  if(s.skill==='listening'){
   for(const tr of s.transcripts){
    tr.text=tr.text.replace(/Q41 tests\s*\n(.*) global\s*\n(.*) under-\s*\n\s*standing of the talk/,'Q41\n$1\n$2')
     .replace(/PARTicular/g,'particular').replace(/\bPART\b/g,'part').replace(/\bSECTION\b/g,'section')
     .replace(/It”s/g,'It’s').replace('co-ordmator','co-ordinator').replace('lifesavmg','lifesaving')
     .replace('watching for my tram','watching for my train').replace('four m the afternoon','four in the afternoon')
     .replace('ram for years','rain for years').replace('pleasurecraft','pleasure craft').replace('there s to be','there’s to be')
     .replace('Examph','Example').replace('It s a Ford','It’s a Ford').replace('E-N-M-0-R-E','E-N-M-O-R-E').replace('N-E-W-P-0-R-T','N-E-W-P-O-R-T');
    tr.text=tr.text.replace(/^[ \t]*(?:Practice Test \d|Tapescripts)[ \t]*\r?$/gmi,'').replace(/\n{3,}/g,'\n\n').replace(/QI9/g,'Q19').replace('Qs 7 and 8','Q7 and Q8').replace(/\u0092/g,'’').replace(/\u0085/g,'…').replace(/\u0097/g,'—').replace(/\u0093/g,'“').replace(/\u0094/g,'”').trim();
   }
   for(const [i,part] of s.parts.entries()){
    const m=s.materials[i];
    // The player renders the interactive groups. Do not present an additional garbled OCR copy in review.
    m.text='';
    m.referenceImages=[...new Set(s.questions.filter(q=>part.questionIds.includes(q.id)).flatMap(q=>q.promptGroup?.referenceImages||[]))];
   }
  }
  if(s.skill==='writing'){
   s.materials.forEach((m,i)=>{
    const n=written[t]+i;
    m.text=source.writing[n]; m.referenceImages=[ref(n)];
    s.questions[i].text=m.text;
   });
   const first=t==='3'?155:t==='a'?157:0;
   if(first)s.reviewNotes=[0,1].map(i=>({title:'Writing Task '+(i+1)+' · Model answer',text:source.models[first+i],sourcePage:first+i}));
  }
  if(s.skill==='speaking'){
   const n=written[t]+2;
   const [card,notes]=source.speaking[n];
   s.materials[0].text=card;
   s.materials[0].referenceImages=[];
   s.questions[0].text=card;
   s.reviewNotes=[{title:'Interviewer’s notes',text:notes,sourcePage:n}];
  }
 }
 return paper;
}

export const reviewCambridgeOne=papers=>papers.map(applyReview);
