// Server-only edition overlay. Page numbers refer to the complete, single-page scan.
import data from './cambridge-2-text.json' with {type:'json'};
import keys from './cambridge-2-keys.json' with {type:'json'};
const abc=Array.from('ABCDEFGHIJKLM');
const roman='i ii iii iv v vi vii viii ix x xi xii'.split(' ');
const fig=name=>'/exam-assets/native-figures/c2-reviewed-'+name+'.png';
const ref=n=>'/exam-assets/cambridge2/review-page-'+n+'.jpg';
const anyOrder={'1l':[[6,8],[16,18],[19,20]],'1r':[[10,11]],'2r':[[21,24]],'3l':[[11,14],[15,16],[38,40]],'4l':[[16,18],[19,20]],ar:[[6,7],[8,9],[10,11],[12,13]]};
function objective(s,id){
 const rows=keys[id];
 if(rows.length!==40||s.questions.length!==40)throw Error('Incorrect source size '+id);
 const q=n=>s.questions[n-1];
 const clean=v=>v.replace(/\s*www\.z.*$/i,'').replace(/\s+/g,' ').trim();
 delete s.keyStatus;
 delete s.sourceNotice;
 delete s.sourceKeyHold;
 const page=data.keyPages[id];
 s.sourceKeyReview={page,pages:[page,page,page],printedPage:page-1};
 for(let i=1;i<=40;i++){
  const item=q(i),original=item.promptGroup;
  if(!item.id.endsWith('-q'+i))throw Error(item.id);
  if(original)item.promptGroup={id:original.id,text:original.text,title:original.title};
  item.text=clean(item.text);
  for(const field of ['answerGroup','maxWords','image','imageAlt','answerFieldCount','answerOrder','maxSelections','answerPrefix','caseSensitive','explanation'])delete item[field];
  if(item.options)item.options=item.options.map(o=>typeof o==='string'?o:{...o,text:clean(o.text)});
  const pair=anyOrder[id]?.find(([a,b])=>i>=a&&i<=b);
  item.acceptedAnswers=rows[i-1].split('/');
  if(pair){
   const alternatives=rows.slice(pair[0]-1,pair[1]).map(v=>v.split('/'));
   item.answerGroup=item.id.replace(/-q\d+$/,'-group-'+pair[0]);
   item.acceptedAnswers=alternatives.map(v=>v[0]);
   if(alternatives.some(v=>v.length>1))item.answerAliases=alternatives;
  }
 }
 const range=(a,b,fn)=>{for(let n=a;n<=b;n++)fn(q(n),n);};
 function group(n,end,page,text,extra={}){
  const id=q(n).id.replace(/-q\d+$/,'-context-'+n);
  range(n,end,(item,i)=>{
   delete item.promptGroup;
   item.sourceAnchor={number:i,groupId:id,kind:'context-only'};
  });
  q(n).promptGroup={id,title:n===end?'Question '+n:'Questions '+n+'–'+end,text,referenceImages:[ref(page)],...extra};
 }
 function fields(a,b){range(a,b,item=>{item.text='';item.type='text';delete item.options;});}
 function options(a,b,labels,codes=abc,type='matching'){
  const options=labels.split('|').map((text,i)=>({text,value:codes[i]}));
  range(a,b,item=>Object.assign(item,{type,options}));
 }
 function choice(n,stem,labels){options(n,n,labels,abc,'choice');q(n).text=stem;}
 function linked(n,values){Object.assign(q(n),{answerFieldCount:2,acceptedAnswers:values,answerOrder:'printed'});}
 function table(caption,headers,...rows){return {table:{caption,headers:headers.split('|'),rows:rows.map(r=>r.split('|'))}};}
 const words='Write NO MORE THAN THREE WORDS for each answer.';
 const fill='Complete the table below.\n'+words;
 const circle='Circle the correct letters A–C.';
 const choose='Choose the appropriate letters A–D and write them on your answer sheet.';
 function statements(a,b,page,subject,example='',claims=false){
  const [yes,no]=q(a).type==='tfng'?['TRUE','FALSE']:['YES','NO'];
  group(a,b,page,subject+'\n'+yes+'   if the statement agrees with the '+(claims?'claims of the writer':'information')+'\n'+no+'   if the statement contradicts the '+(claims?'claims of the writer':'information')+'\nNOT GIVEN   '+(claims?'if it is impossible to say what the writer thinks about this':'if there is no information on this in the passage')+(example?'\n\nExample: '+example:''));
 }
 function headings(a,b,page,paras,example,list){
  const items=list.split('|');
  group(a,b,page,'Choose the most suitable headings for paragraphs '+[...paras].join(', ')+' from the list below. There are more headings than paragraphs, so you will not use them all.\n\nList of Headings\n'+items.map((v,i)=>roman[i]+'   '+v).join('\n')+'\n\n'+example);
  range(a,b,(item,n)=>Object.assign(item,{type:'matching',options:roman.slice(0,items.length),text:'Paragraph '+paras[n-a]}));
 }
 const lists=(a,b,page)=>group(a,b,page,q(a).text);
 const jobs='Physical Fitness Instructor|Sports Administrator|Sports Psychologist|Physical Education Teacher|Recreation Officer'.split('|');
 switch(id){
 case '1l':
  fields(1,5);
  group(1,5,8,'Complete the form below.\nWrite NO MORE THAN ONE WORD OR A NUMBER for each answer.\n\nVIDEO LIBRARY APPLICATION FORM\nExample    Surname: Jones\nFirst names: Louise Cynthia\nAddress: Apartment 1, 72 (1) ........ Street, Highbridge\nPost code: (2) ........\nTelephone: 9835 6712 (home)\n(3) ........ (work)\nDriver’s licence number: (4) ........\nDate of birth: Day 25th   Month (5) ........   Year 1977');
  lists(6,8,9);group(9,10,9,words);
  group(11,13,9,'Complete the form below.\n'+words+'\n\nExpedition Across Attora Mountains\nLeader: Charles Owen\nPrepared a (11) ........ for the trip\nTotal length of trip (12) ........\nClimbed highest peak in (13) ........');
  group(14,15,10,circle);lists(16,18,10);lists(19,20,10);
  group(21,25,11,fill,table('','|TIM|JANE','Day of arrival|Sunday|(21) ........','Subject|History|(22) ........','Number of books to read|(23) ........|(24) ........','Day of first lecture|Tuesday|(25) ........'));
  group(26,30,11,words);q(27).text="What is Tim's study strategy for reading?";
  group(31,35,12,fill,table('','Course|Type of course: duration and level|Entry requirements',jobs[0]+'|Example: Six-month certificate|None',jobs[1]+'|(31) ........|(32) ........ in sports administration',jobs[2]+'|(33) ........|Degree in psychology',jobs[3]+'|Four-year degree in education|(34) ........',jobs[4]+'|(35) ........|None'));
  group(36,40,13,'Complete the table below. Write the appropriate letters A–G against Questions 36–40.\n\nMAIN ROLES\n'+q(36).options.map(o=>o.value+'   '+o.text).join('\n'),table('','Job|Main role',...jobs.map((j,i)=>j+'|('+(36+i)+') ........')));
  break;
 case '2l':
  fields(1,40);
  group(1,2,29,circle+'\n\nExample\nGavin moved into his apartment ...\nA   two days ago.\n(B)   two weeks ago.\nC   two months ago.');
  choice(1,"Gavin's apartment is located on the ...",'ground floor.|second floor.|third floor.');
  choice(2,"The monthly rent for Gavin's apartment is ...",'$615.|$650.|$655.');
  group(3,6,29,fill,table('','ITEM|VALUE','(3) ........|$450','(4) ........|$1,150','Watches|$2,000','CDs and (5) ........|$400','Total annual cost of insurance|$ (6) ........'));
  group(7,10,30,'Complete the form below.\n'+words+'\n\nINSURANCE APPLICATION FORM\nName: Mr Gavin (7) ........\nAddress: (8) ........ Biggins Street\n(9) ........\nDate of Birth: 12th November 1980\nTelephone: Home 9872 4855\nNationality: (10) ........');
  group(11,11,31,'Circle the correct letter A–D.');
  choice(11,'Smith House was originally built as ...','a residential college.|a family house.|a university.|an office block.');
  group(12,14,31,'Complete the explanation of the room number.\n'+words,{image:fig('room'),imageAlt:'Room N 2 34, with arrows to the three labels.'});
  group(15,17,31,'Complete the sentences below.\n'+words+'\n\nStudents need a front door key between (15) ........ AND [[15.2]] .\nIn an emergency, students should use (16) ........ .\nFees also cover some (17) ........ charges.');
  linked(15,[['8 pm','7 am'],['8pm','7am'],['8 pm','7am'],['8pm','7 am'],['8 pm',''],['8pm','']]);
  group(18,20,32,'Complete the sentences below.\n'+words+'\n\nHOUSE RULES\n• No noise after 9 pm.\n• Smoking only allowed on (18) ........\n• No changes can be made to (19) ........\nIf you have any questions, ask the (20) ........');
  group(21,25,32,fill,table('','Forms of media|Examples','Print|• books\n• (21) ........','Pictures|• (22) ........','Audio (listening)|• CDs\n• (23) ........','Audio-visual|• film\n• (24) ........\n• videos','Electronic|(25) ........'));
  group(26,30,33,'Write the appropriate letters A–C against Questions 26–30.\nAccording to the speakers, in which situation are the following media most useful?\nA   individual children\nB   five or six children\nC   whole class\n\nExample: pictures — A');
  options(26,30,'individual children|five or six children|whole class');
  range(26,30,(item,n)=>item.text=['tapes','computers','videos','books','wall maps'][n-26]);
  group(31,31,33,'Circle the correct letter A–D.');
  // The scan prints 30%. The recording and transcript both say 3%, and the key is A.
  choice(31,'What percentage of the workforce were employed in agriculture in the mid 1900s?','3%|10%|20%|50%');
  q(31).explanation='The printed 30% is a misprint. The speaker says 3% by the middle of the twentieth century.';
  group(32,33,33,'Complete the notes below.\n'+words+'\n\nThree factors contributing to the efficiency of the agricultural sector are ...\n• 50–60 years of intelligent state support\n• the quality of (32) ........ among those employed\n• the farmers’ investment in (33) ........');
  group(34,39,34,fill,table('','Region|North|East|West','Land|hilly with thin soil|flat with (36) ........|rich soil','Climate|(34) ........ and [[34.2]]|mixed|(38) ........ and [[38.2]]','Farm type|small, family-run|commercial|average size (39) ........ hectares','Produce|(35) ........ and [[35.2]]|cereals and (37) ........|milk, cheese and meat'));
  for(const n of [34,35,38]){linked(n,[rows[n-1].split(' and ')]);q(n).answerOrder='any';}
  group(40,40,34,'Circle the correct letter A–C.');
  choice(40,'Farmers have a strong sense of solidarity because ...','the media supports them.|they have a strong Union.|they have countrywide interests.');
  break;
 case '3l':
  group(1,4,51,circle+'\n\nExample\nThe respondent is ...\nA   20–33 years old\n(B)   34–54 years old\nC   over 54 years old');
  q(2).options[1].text='£15,000–£35,000 a year.';
  group(5,7,52,'Choose TWO letters A–E.');
  choice(7,'The respondent would advise the new channel to ...','spend more money on drama.|train their broadcasters to higher standards.|improve sound quality.|broadcast interviews with famous people.|talk more to customers.');
  range(5,7,(item,n)=>Object.assign(item,{type:'multi',maxSelections:2,acceptedAnswers:[Array.from(rows[n-1])]}));
  group(8,10,52,circle);lists(11,14,53);lists(15,16,53);
  group(17,20,54,'Write the appropriate letters A–C against Questions 17–20.\nWhat are the locations of the following places in Radford?\nA   part of the Metro Tower building\nB   in the main square in the centre of the town\nC   some distance from the centre of the town\n\nExample: the swimming pool — C');
  group(21,23,55,'Complete the notes below.\nWrite NO MORE THAN THREE WORDS or A NUMBER for each answer.\n\nDISSERTATION INFORMATION\nHand-in date: (21) ........\nLength: (22) ........ to [[22.2]] words\nExtra programme offered on: (23) ........');
  linked(22,['18,000','18000','18','eighteen thousand'].flatMap(a=>['20,000','20000','twenty thousand'].map(b=>[a,b])));
  group(24,26,55,'Complete the table below.',table('DISSERTATION TIMETABLE','Date|Action','31 January|Basic bibliography','7 February|(24) ........','February–March|(25) ........','(26) ........ to [[26.2]]|Write up work','21 May|Hand in work'));
  linked(26,[['March','May']]);
  group(27,30,56,'What is Dr Simon’s opinion on the following points?\nTick column A if he is in favour\nTick column B if he has no strong opinion either way\nTick column C if he is against');
  options(27,30,'in favour|no strong opinion either way|against');
  q(28).text="Reading previous year's dissertations";
  group(31,37,57,circle);q(31).promptGroup.referenceImages.push(ref(58));
  q(37).options[1].text="48% of Australia's water.";
  lists(38,40,58);
  break;
 case '4l':
  group(1,2,73,'Complete the notes below.\n'+words+'\n\nMIC HOUSE AGENCY — REPAIRS\nExample    Name: Paul SMILEY\nAddress: Apartment 2, (1) ........ , Newton\nLength of lease: one year\nDate moved in: (2) ........');
  group(3,9,73,'Complete the table below.\nWrite A if the repair will be done immediately.\nB if the repair will be done during the following week.\nC if the repair will be done in two or more weeks.',table('','Item|Problem|When to be done','washing machine|leaking|Example: A','cooker|(3) ........|(4) ........','windows|(5) ........|B','(6) ........|flickers|(7) ........','(8) ........|torn|(9) ........'));
  for(const n of [4,7,9])options(n,n,'A|B|C');
  group(10,10,73,'Write NO MORE THAN THREE WORDS or A NUMBER for each answer.\nWorkman to call between (10) ........ and [[10.2]] .');
  linked(10,['1','1 pm','1pm'].flatMap(a=>['5','5 pm','5pm'].map(b=>[a,b])));
  group(11,12,74,circle);
  group(13,15,74,fill,table('','TOUR NAME|DETAILS','Orchid and Fungi|walking tour','Four-Wheel-Drive|tour to the (13) ........','Fishing|to catch lunch','Crocodile Cruise|departs at (14) ........ daily','(15) ........|departs at sundown'));
  group(16,18,75,words+'\nWhat THREE items of clothing does the speaker recommend for the rainforest?\n(16) ........\n(17) ........\n(18) ........');
  group(19,20,75,words+'\nWhich TWO things in the rainforest does the speaker give a warning about?\n(19) ........\n(20) ........');
  group(21,25,76,circle);
  group(26,30,77,'Complete the notes below.\n'+words+'\n\nWRITING\n• Pay careful attention to the question\n• Leave time to (26) ........\n\nLISTENING\n• Try to (27) ........ lectures\n• Check notes with (28) ........\n\nREADING\n• Choose topics of (29) ........\n• Buy a good (30) ........');
  group(31,35,78,circle);
  group(36,40,79,'Which group gave the following advice?\nTick Column A if it was mainly women.\nTick Column B if it was mainly men.\nTick Column C if it was both men and women.\n\nExample: Don’t stop to ask directions. — A');
  options(36,40,'mainly women|mainly men|both men and women');
  break;
 case '1r':
  group(1,5,16,'Classify the following statements as applying to\nA   Chek Lap Kok airport only\nB   Kansai airport only\nC   Both airports\nWrite the appropriate letters A–C in boxes 1–5 on your answer sheet.\n\nExample: built on a man-made island — C');
  group(6,9,17,'Complete the labels on Diagram B below. Choose your answers from the box below the diagram and write them in boxes 6–9 on your answer sheet.\nNB There are more words/phrases than spaces, so you will not use them all.',{image:fig('airport'),imageAlt:'Chek Lap Kok, cross-sections before and during construction',after:'granite     runways and taxiways\nmud     water\nterminal building site     stiff clay\nsand'});
  q(6).promptGroup.referenceImages.unshift(ref(16));
  group(10,13,17,'Complete the summary below. Choose your answers from the box below the summary. There are more words than spaces, so you will not use them all.\n\nExample: When the new Chek Lap Kok airport has been completed, the raised area and the motorway will be removed.\n\nThe island will be partially protected from storms by (10) ........ and also by (11) ........ . Further settlement caused by (12) ........ will be prevented by the use of (13) ........ .\n\nconstruction workers     coastline     dump-trucks\ngeotextile     Lantau Island     motorway\nrainfall     rock and sand     rock voids\nsea walls     typhoons');
  headings(14,18,18,'BCDEF','Example: Paragraph A — v','Ottawa International Conference on Health Promotion|Holistic approach to health|The primary importance of environmental factors|Healthy lifestyles approach to health|Changes in concepts of health in Western society|Prevention of diseases and illness|Ottawa Charter for Health Promotion|Definition of health in medical terms|Socio-ecological view of health');
  group(19,22,21,'Using NO MORE THAN THREE WORDS from the passage, answer the following questions.');
  q(19).text+=' physical and social well-being?';q(20).text+=' health?';q(21).text+='ecological view of health?';q(22).text='During which decade were lifestyle risks seen as the major contributors to poor health?';
  statements(23,27,21,'Do the following statements agree with the information in Reading Passage 2?');
  q(24).text=q(24).text.replace('aware programs','awareness programs');q(25).text=q(25).text.replace('provision adequate','provision of adequate');
  group(28,35,24,'Classify the following descriptions as referring to\nClark Hull   CH\nHoward and Tracey Kendler   HTK\nMichael Cole and colleagues   MC\nSimon Hewson   SH\n\nWrite the appropriate letters in boxes 28–35 on your answer sheet. You may use any answer more than once.');
  options(28,35,'CH|HTK|MC|SH',['CH','HTK','MC','SH']);
  range(28,35,(item,n)=>item.text=[
   'is cited as famous in the field of psychology.',
   'demonstrated that the two-stage experiment involving button-pressing and inserting a marble into a hole poses problems for certain adults as well as children.',
   'devised an experiment that investigated deductive reasoning without the use of any marbles.',
   'appears to have proved that a change in the apparatus dramatically improves the performance of children of certain ages.',
   'used a machine to measure inductive reasoning that replaced button-pressing with drawer-opening.',
   'experimented with things that the subjects might have been expected to encounter in everyday life, rather than with a machine.',
   'compared the performance of five-year-olds with college students, using the same apparatus with both sets of subjects.',
   'is cited as having demonstrated that earlier experiments into children’s ability to reason deductively may have led to the wrong conclusions.'
  ][n-28]);
  statements(36,40,25,'Do the following statements agree with the information given in Reading Passage 3?');
  q(37).text=q(37).text.replace('experiment not','experiment, but not');q(38).text=q(38).text.replace('inductiv reasoning','inductive reasoning');
  break;
 case '2r':
  group(1,5,37,choose);
  fields(6,17);
  group(6,13,38,'Complete the following summary of the last four paragraphs of Reading Passage 1 using ONE OR TWO words from the Reading Passage for each answer.\n\nWHAT THEY DID AT SAH\n\nTeams of employees were selected from different hotel departments to participate in a (6) ........ exercise.\n\nThe information collected was used to compare (7) ........ processes which, in turn, led to the development of (8) ........ that would be used to increase the hotel’s capacity to improve (9) ........ as well as quality.\n\nAlso, an older program known as (10) ........ was introduced at SAH. In this program, (11) ........ is sought from customers and staff. Wherever possible (12) ........ suggestions are implemented within 48 hours. Other suggestions are investigated for their feasibility for a period of up to (13) ........ .');
  group(14,17,41,'Complete each of the following statements with words taken from Reading Passage 2.\n'+words+'\n\nLanguage problems may come to the attention of the public when they have (14) ........ , such as fatal accidents or social problems.\nEvidence of the extent of the language barrier has been gained from (15) ........ of materials used by scientists such as books and periodicals.\nAn example of British linguistic insularity is the use of English for materials such as (16) ........ .\nAn example of a part of the world where people may have difficulty in negotiating English is (17) ........ .');
  group(18,20,41,choose);
  choice(18,"According to the passage, 'They don’t talk the same language' (paragraph 1), can refer to problems in ...",'understanding metaphor.|learning foreign languages.|understanding dialect or style.|dealing with technological change.');
  group(21,24,42,'List the FOUR main ways in which British companies have tried to solve the problem of the language barrier since the 1960s.\n'+words+'\n(21) ........\n(22) ........\n(23) ........\n(24) ........');
  group(25,26,42,choose);
  headings(27,30,43,'BCDE','Example: Paragraph A — vii','A truly international environment|Once a port city, always a port city|Good ports make huge profits|How the port changes a city’s infrastructure|Reasons for the decline of ports|Relative significance of trade and service industry|Ports and harbours|The demands of the oil industry');
  group(31,34,46,'Look at the following descriptions of some port cities mentioned in Reading Passage 3. Match the pairs of cities listed below with the descriptions. There are more pairs of port cities than descriptions, so you will not use them all.');
  options(31,34,'Bombay and Buenos Aires|Hong Kong and Salem|Istanbul and Jakarta|Madras and Colombo|New York and Bristol|Plymouth and Melaka|Singapore and Yokohama|Surat and London');
  q(32).text='began as ports but other facilities later dominated';
  statements(35,40,47,'Do the following statements agree with the information given in Reading Passage 3?');
  break;
 case '3r':
  statements(1,7,61,'Do the following statements agree with the information given in Reading Passage 1?');
  fields(8,13);
  group(8,13,62,'Complete the notes below. Choose ONE OR TWO WORDS from the passage for each answer.\n\nIn the first strategy, wards with the lowest absenteeism in different periods would win prizes donated by (8) ........ .\nIn the second strategy, staff were given more control over their (9) ........ .\nIn the third strategy, nurses who appeared to be taking (10) ........ sick leave or (11) ........ were identified and counselled.\nInitially, there was a (12) ........ per cent decrease in absenteeism.\nThe first strategy was considered ineffective and stopped. The second and third strategies generally resulted in better (13) ........ among staff.');
  group(14,19,64,'Reading Passage 2 has eight paragraphs (A–H). Which paragraphs concentrate on the following information? Write the appropriate letters A–H. You need only write ONE letter for each answer.');
  q(19).text='the impact of the car on city development';
  statements(20,26,65,'Do the following statements agree with the information given in Reading Passage 2?');
  headings(27,33,66,'BCDEFGH','Example: Paragraph A — vi','Common objections|Who’s planning what|This type sells best in the shops|The figures say it all|Early trials|They can’t get in without these|How does it work?|Fighting fraud|Systems to avoid|Accepting the inevitable');
  group(34,40,69,'Match the groups of people to the biometric system associated with them in Reading Passage 3. You may use any biometric system more than once.\n\nList of Biometric Systems\nA   fingerprint scanner\nB   hand scanner\nC   body odour\nD   voiceprint\nE   face scanner\nF   typing pattern');
  q(40).text='bank customers';
  break;
 case '4r':
  statements(1,6,81,'Do the following statements agree with the claims of the writer of Reading Passage 1?','',true);
  group(7,9,82,choose);
  fields(10,13);
  group(10,13,83,'Complete the summary using words from the box below. There are more answers than spaces, so you will not use them all.\n\nThe Mintel report suggests that in future companies will be forced to practise greater (10) ........ in their dealings because of the increased awareness amongst (11) ........ of ethical issues. This prediction is supported by the growth in the number of (12) ........ identified in the most recent survey published. As a consequence, it is felt that companies will have to think more carefully about their (13) ........ .\n\nenvironmental research     armchair ethicals\nhonesty and openness     environmentalists\nethical spenders     consumers\npoliticians     political beliefs\nsocial awareness     financial constraints\nsocial record');
  group(14,17,86,choose);
  choice(16,'University academics are concerned because ...','young people are showing less interest in higher education.|students cannot understand modern academic texts.|academic books are too childish for their undergraduates.|there has been a significant change in student literacy.');
  choice(17,'The youngest readers will quickly develop good reading skills if they ...','learn to associate the words in a text with pictures.|are exposed to modern teaching techniques.|are encouraged to ignore pictures in the text.|learn the art of telling stories.');
  statements(18,21,87,'Do the following statements agree with the information given in Reading Passage 2?');
  group(22,25,87,'Reading Passage 2 has ten paragraphs, A–J. Which paragraphs state the following information? There are more paragraphs than summaries, so you will not use them all.');
  q(23).text='Reading methods currently in use go against research findings.';
  group(26,26,87,'Write the appropriate letter A–E in box 26 on your answer sheet.');
  choice(26,'From the list below choose the most suitable title for the whole of Reading Passage 2.','The global decline in reading levels|Concern about recent educational developments|The harm that picture books can cause|Research carried out on children’s literature|An examination of modern reading styles');
  fields(27,32);
  group(27,32,90,'Complete the sentences below with words taken from Reading Passage 3. Use NO MORE THAN THREE WORDS OR A NUMBER for each answer.\n\nExample: The passage compares the genetic instructions in DNA to chemical letters.\n\nThe passage compares the Project in scale to the (27) ........ .\nThe possible completion date of the Project is (28) ........ .\nTo write out the human genome on paper would require (29) ........ books.\nA genetic problem cannot be treated with drugs because strictly speaking it is not a (30) ........ .\nResearch into genetic defects had its first success in the discovery of the cause of one form of (31) ........ .\nThe second success of research into genetic defects was to find the cause of (32) ........ .');
  group(33,40,91,'Classify the following statements as representing\nA   the writer’s fears about the Human Genome Project\nB   other people’s fears about the Project reported by the writer\nC   the writer’s reporting of facts about the Project\nD   the writer’s reporting of the long-term hopes for the Project');
  break;
 case 'ar':
  statements(1,5,95,'Look at the information about the use of vehicles in the University grounds.','The campus roads are not open to general members of the public. — TRUE');
  q(5).text='Students living in Hall do not need permission to park in Hall car parks.';
  for(const [i,stem] of ['Borodine tablets might be used to treat ...','You must ask your doctor before taking Borodine tablets if you are already being treated for ...','You do not need to consult your doctor immediately if Borodine tablets give you ...','You must consult your doctor at once if you find Borodine tablets cause ...'].entries()){
   const n=6+2*i;
   group(n,n+1,97,'Look at the patient information leaflet. Match each sentence with TWO possible endings A–M.\nExample: Borodine tablets should not be given to ... — A and M\n\nChoose TWO letters A–M.\n'+stem);
   options(n,n+1,'children under 12 years of age.|a headache.|an uncomfortable feeling in your stomach.|symptoms similar to a cold.|a change in your skin colour.|anything treated by a prescription medicine.|a kidney complaint.|a whitening of the eyes.|sore or broken skin.|a fungal infection.|a feeling of sadness.|shortness of breath.|a woman expecting a child.',abc,'choice');
   q(n).text=q(n+1).text=stem;
  }
  statements(14,20,99,'Look at the introduction to West Thames College and at the statements below.');
  headings(21,26,101,'ACEFGH','Examples: Paragraph B — xi, Paragraph D — i','A shop for the books and stationery needed to study|Counselling and welfare willing to listen, offer advice or arrange a referral|An Examinations Office arranging exams and issuing certificates|A Registrar’s Office handling all fee payments and related enquiries|A Medical Service offering on-site assistance with health-related problems|A tutorial system for regular one-to-one guidance, support and feedback|Careers Advice helping students into employment|An Admissions Service providing assistance in choosing and applying for higher education courses|A Student Union representing students on college committees|Clubs and societies for students’ free time|A Learning Support Service supporting students in studying, presenting information and handling numbers');
  group(27,31,105,'Complete the table below. Write a date for each answer.',table('','Event|Date','Example: William Herschel was born|1738','Herschel began investigating astronomy|(27) ........','Discovery of the planet Uranus|(28) ........','Discovery of the moons Titania and Oberon|(29) ........','First discovery of Uranus’ rings|(30) ........','Discovery of the last 10 moons of Uranus|(31) ........'));
  statements(32,36,106,'Do the following statements reflect the claims of the writer of the Reading Passage?','Herschel was multi-talented. — YES',true);
  q(36).text=q(36).text.replace(' •','');
  group(37,40,106,'Complete each of the following statements with a name from the Reading Passage.\n\nThe suggested names of the new planet started with (37) ........ , then (38) ........ before finally settling on Uranus.\nThe first five rings around Uranus were discovered by (39) ........ .\nFrom 1948 until 1986, the moon (40) ........ was believed to be the moon closest to the surface of Uranus.');
  break;
 case 'br':
  group(1,7,108,'Look at the three restaurant advertisements. Answer the questions below by writing the letters of the appropriate restaurants (A–C).\n\nExample: It stops serving lunch at 2.30 pm. — B');
  q(7).text='It only opens at weekends.';
  statements(8,13,110,'Read the information given in ‘New Electricity Account Payment Facilities’ and look at the statements below.','You must pay your account by mail. — FALSE');
  q(13).text='There is a reduction for prompt payment.';
  statements(14,20,112,'Read the passage about personal computers and look at the statements below.');
  headings(21,26,114,'BCDEFG','Example: Paragraph A — ii','Recognition of your achievements|Courses start every week|Other services/Pastoral care/Personal arrangements|A personal approach|Two meals every day|First-class staff|Up-to-date classroom practice|Discovering a new language|Monitored achievement');
  headings(27,32,116,'ABDEFG','Example: Paragraph C — ix','Robots working together|Preparing LGVs for take-over|Looking ahead|The LGVs’ main functions|Split location for newspaper production|Newspapers superseded by technology|Getting the newspaper to the printing centre|Controlling the robots|Beware of robots!');
  fields(33,40);
  group(33,40,119,'Using the information in the passage, complete the flow chart below. Use NO MORE THAN THREE WORDS from the passage for each answer.',{flowTitle:'The Production Process',flow:['Example: The newspaper is compiled at the editorial headquarters by the journalists.','The final version of the text is (33) ........ to the printing centre.','The pages arrive by facsimile.','The pages are converted into (34) ........ .','(35) ........ are made for use in the printing presses.','The LGVs are (36) ........ by computer.','The LGVs collect the reels of paper.','The LGVs remove the (37) ........ from the reel.','The reel is (38) ........ .','The reel is trimmed and prepared by the (39) ........ .','The reel is taken to the press.     |     The reel is taken to the (40) ........ .']});
  break;
 }
 for(const item of s.questions)if(item.text)item.sourceAnchor.kind='native-text';
}
const passagePages={1:[[14,15],[19,20],[22,23]],2:[[35,36],[39,40],[44,45]],3:[[59,60],[63,64],[67,68]],4:[[80,81],[84,85],[88,89]],a:[[96,98],[100,102],[103,104]],b:[[109,111],[113,115],[117,118]]};
const illustrations={11:'pier',23:'port',a2:'college',a3:'uranus',b1:'dining',b3:'plant'};
export function reviewCambridgeTwo(papers){
 const model=papers.find(p=>p.id==='cambridge-2-academic-test-1').sections[0];
 return papers.map(original=>{
  if(!original.id.startsWith('cambridge-2-'))return original;
  const p=structuredClone(original),t=p.id.at(-1),idx='1234ab'.indexOf(t);
  if(t==='2'){
   // The two editions have the same four listening parts. Reuse the IDs/layout only.
   const s=JSON.parse(JSON.stringify(model).replaceAll('c2-academic-t1-','c2-academic-t2-').replace('test-1-listening.mp3','test-2-listening.mp3'));
   s.questions=s.questions.map(({id,materialId})=>({id,materialId,text:'',type:'text'}));
   p.sections.unshift(s);
  }
  delete p.sourceNotice;
  Object.assign(p.provenance,{bookReview:'cambridge-2-source-v1',missingSourceSkills:[],completeScanSha256:'85948f0aae23be716e1a50a4779c9470f771e76cc86efeae9607c27e3077f76d',sourceText:'Owner-supplied searchable PDF and complete single-page scan. Numbering of review pages follows the complete PDF.',sourceQuestionPages:Array.from({length:[21,22,22,22,13,13][idx]},(_,i)=>[8,29,51,73,95,108][idx]+i),sourceKeyPages:[data.keyPages[t+'l'],data.keyPages[t+'r']].filter(Boolean)});
  for(const s of p.sections){
   if(['listening','reading'].includes(s.skill))objective(s,t+s.skill[0]);
   if(s.skill==='listening'){
    s.transcripts=s.parts.map((part,i)=>{
     Object.assign(s.materials[i],{text:'',referenceImages:[...new Set(s.questions.filter(q=>part.questionIds.includes(q.id)).flatMap(q=>q.promptGroup?.referenceImages||[]))]});
     return {partId:part.id,title:part.title,text:data.transcripts[t][i]};
    });
   }
   if(s.skill==='reading')s.materials.forEach((m,i)=>{
    const key=t+(i+1);
    m.text=data.reading[key];m.referenceImages=passagePages[t][i].map(ref);
    if(illustrations[key])m.image=fig(illustrations[key]);
   });
   if(s.skill==='writing'){
    s.reviewNotes=s.materials.map((m,i)=>{
     const n=[26,48,70,92,107,120][idx]+(idx<4?i:0);
     m.text=s.questions[i].text=data.writing[t][i];
     delete m.tables;delete m.image;delete m.figure;
     m.referenceImages=[ref(n)];m.assessmentSource=ref(n);m.referenceOpen=false;
     if(!i&&idx<4)m.image=fig('writing-'+n);
     return {title:'Writing Task '+(i+1)+(idx===2||idx===5?' · Sample answer':' · Model answer'),text:data.models[2*idx+i],sourcePage:155+2*idx+i};
    });
   }
   if(s.skill==='speaking'){
    const [card,notes]=data.speaking[t];
    s.materials[0].text=s.questions[0].text=card;
    s.materials[0].referenceImages=[];
    s.reviewNotes=[{title:'Information for the Examiner',text:notes,sourcePage:[28,50,72,94][idx]}];
   }
  }
  return p;
 });
}
