#!/usr/bin/env python3
"""Rebuild the owner's authorized Cambridge 21 pack from the exact supplied source files.
No model-generated questions or answer keys are used. Source assets omit answer pages.
"""
import argparse, base64, hashlib, json, math, pathlib, re, subprocess, zipfile
import fitz
from pypdf import PdfReader

PDF_SHA='b326f23607ef7745e79dfff65522c11e37422c5a46a353da04fac75f282fd24b'
AUDIO_SHA='ad1c47edac5b9129db6f3b9fe52a6e7dadb740b240ad9ecd327ee21eef5f6c8a'

def G(page,a,b,kind,part,**more):return dict(page=page,a=a,b=b,kind=kind,part=part,**more)
def opts(labels):return [{ 'value':chr(65+i),'text':v } for i,v in enumerate(labels)]

SUGAR=['national governments','agricultural developments','less wealthy nations','untrained workers','small-scale cultivation','outdated methods','financial controls','migrant workers','powerful individuals and businesses']
AI=['reliability','funding','skills','prejudices','computers','equality','framework','confidentiality','approval']
DELHI=['basic outlook','employment opportunities','wealthy visitors','distant country','primary objective','similar advantages','thriving economy','nearby district','dense population','new immigrants']
GLOBE=['educational use','rare materials','inferior makes','product exchange markets','necessary skills','international markets','challenging task','memorable object','internet purchase','numerous problems']
PREHISTORY=['Homo sapiens emerged at an earlier point in time than experts previously believed.','previous assumptions about who had power in the prehistoric world were inaccurate.','gender roles in extinct hominin species were different from those in Homo sapiens societies.','experts may have been mistaken about who looked for food in early human communities.','Homo sapiens was probably not the only species capable of sophisticated workmanship.','other species managed to survive in harsh environments before the arrival of Homo sapiens.']
GROUPS={
1:{'listening':[
 G(12,1,6,'text',1,image=True),G(12,7,10,'text',1,maxWords=1),G(13,11,16,'choice',2),
 G(14,17,20,'matching',2,options=['being well-organised','being flexible','working quickly']),
 G(15,21,22,'either',3),G(15,23,24,'either',3),
 G(16,25,30,'matching',3,options=['This is aimed at a very specialist audience.','This is now rather outdated.','This was an effective description of a new danger.','This suggests possible ways to improve the situation.','This does not give a balanced account.','This is too predictable to be useful.','This gives insufficient evidence for its claims.','This gives a clear explanation of the problems.']),
 G(17,31,40,'text',4,maxWords=1)],
 'reading':[
 G(20,1,7,'text',1,maxWords=1),G(21,8,13,'tfng',1),G(24,14,17,'matching',2,letters='ABCDEFG'),G(25,18,21,'text',2,maxWords=1),G(26,22,26,'matching',2,options=['Nick Antonio','Justin Feinstein','Tai Dotan Ben-Soussan','Eric Pfeifer']),G(29,27,30,'choice',3),G(30,31,36,'summary',3,options=SUGAR),G(30,37,40,'ynng',3)]},
2:{'listening':[
 G(34,1,10,'text',1,image=True),G(35,11,12,'either',2),G(35,13,14,'either',2),G(36,15,20,'matching',2,letters='ABCDEFGHI',image=True,stems=['Exhibition','Baths','Tools','Vehicles','Ponies','Education centre']),
 G(37,21,22,'either',3),G(37,23,24,'either',3),G(37,25,26,'either',3),G(38,27,30,'matching',3,options=['This was challenging but enjoyable.','This led to some disagreement.','This was easy to decide on.','This was helped by the guidelines provided.','This seemed like an unnecessary stage.','This involved selecting a new ingredient.'],stems=['Initial aim','Literature review','Product development','Product production']),G(39,31,40,'text',4,maxWords=1)],
 'reading':[
 G(42,1,5,'text',1,maxWords=1,image=True),G(43,6,13,'tfng',1),G(46,14,19,'matching',2,letters='ABCDEFG'),G(46,20,21,'either',2),G(47,22,26,'text',2,maxWords=1),G(50,27,29,'choice',3),G(51,30,35,'summary',3,options=AI),G(52,36,39,'ynng',3),G(52,40,40,'choice',3)]},
3:{'listening':[
 G(56,1,10,'text',1),G(57,11,12,'either',2),G(57,13,14,'either',2),G(58,15,16,'choice',2),G(58,17,20,'matching',2,options=['Some ingredients were too expensive.','The meals took a long time to prepare.','They had no money for marketing.','It was difficult to get a permit to sell food.','A competitor was selling similar food in their area.','They worked very long hours.']),G(59,21,22,'either',3),G(59,23,24,'either',3),G(60,25,30,'matching',3,options=['The production process is fuel efficient.','It is the least sustainable of alternative fabrics.','Production costs are high.','It provides additional health benefits.','It is not durable in the long-term.','It needs to be produced in a certain way to be sustainable.','Chemicals required for production can be reused.','This is from a wholly sustainable source.']),G(61,31,40,'text',4,maxWords=1)],
 'reading':[
 G(64,1,7,'text',1,maxWords=1),G(65,8,13,'tfng',1),G(68,14,18,'tfng',2),G(69,19,26,'text',2,maxWords=1),G(72,27,30,'choice',3),G(72,31,34,'matching',3,options=PREHISTORY),G(73,35,40,'ynng',3)]},
4:{'listening':[
 G(77,1,10,'text',1,maxWords=1,image=True),G(78,11,12,'either',2),G(78,13,14,'either',2),G(79,15,20,'matching',2,options=['Supporting job seekers','Dealing with personal problems','Effects of an unexpectedly rapid expansion','A global range of business experiences','Coping with financial set-backs','Developing a company in response to changing markets','Combining business success with contributions to charities']),G(80,21,23,'choice',3),G(81,24,30,'matching',3,options=['This could cause unnecessary anxiety.','This would be especially beneficial for city residents.','This would be challenging for young people.','This would have environmental benefits.','This could encourage creativity.','This could lead to social problems.','This could enable retired people to share a project.','This would help some people but cause problems for others.','This would suit both existing and new members of a household.']),G(82,31,40,'text',4,maxWords=1)],
 'reading':[
 G(85,1,7,'tfng',1),G(86,8,10,'text',1,maxWords=2),G(86,11,13,'text',1,maxWords=1),G(89,14,19,'summary',2,options=DELHI),G(89,20,23,'ynng',2),G(90,24,26,'choice',2),G(93,27,32,'summary',3,options=GLOBE),G(94,33,36,'ynng',3),G(95,37,40,'choice',3)]}}

KEYS={
1:{'listening':['10|ten','weather','safety','discount','dictionary','certificate','towel','cafe|café','videos','lockers','A','B','A','A','A','C','C','A','B','C','B','D','C','E','G','B','F','H','A','E','metal|metals','slow','demand','equator','recycle','fungus','weather','strong','roots','soil'],
'reading':['mining','education','notes','journals','Venice','canteen','friends','TRUE','NOT GIVEN','FALSE','NOT GIVEN','TRUE','TRUE','C','B','A','G','breath','questionnaire','wellbeing','depression','C','A','B','D','C','B','A','C','A','H','E','I','A','G','C','YES','NOT GIVEN','NO','YES']},
2:{'listening':['13 January|13th January|January 13|January 13th|13.01|13.1|13/01|13/1','48|forty-eight|forty eight','pizza','India','mirror','6 April|6th April|April 6|April 6th|06.04|6.4|06/04|6/4','natural','67.50|67.5|sixty-seven fifty|sixty seven fifty','shirt','hammer','B','E','C','D','F','B','D','A','H','E','B','E','C','D','A','C','C','D','F','A','pollution','tax','chocolate','timing','cost','rules','diving','vegan','wifi','videos'],
'reading':['rats','visual','half','temperature','vivid','TRUE','FALSE','NOT GIVEN','FALSE','TRUE','FALSE','NOT GIVEN','NOT GIVEN','E','G','C','D','B','A','B','D','prosperity','whistles','bodies','ancestors','jewellery|jewelry','B','A','C','F','G','I','C','A','D','NO','NOT GIVEN','NO','YES','B']},
3:{'listening':['Northern','week','250|two hundred and fifty','voucher','window','books','blanket','dolphins','Drum','Italian','C','E','B','E','B','C','F','A','B','D','B','D','D','E','G','B','F','A','H','D','disease','ecosystem','holiday|holidays','pets','sugar','light','virus','behaviour|behavior','database','photograph'],
'reading':['dust','blood','coat','horns','habitat','routes','streams','FALSE','FALSE','TRUE','NOT GIVEN','TRUE','NOT GIVEN','NOT GIVEN','FALSE','NOT GIVEN','TRUE','FALSE','lanes','boarding','wheelchairs','fuel','flood','smartcards','gates','queues','A','A','D','A','E','F','D','B','NO','NOT GIVEN','NOT GIVEN','YES','YES','NO']},
4:{'listening':['Leigh','motorbike','hairdresser','suit','laptop','Monday','coffee','books','plants','cinema','C','E','A','B','C','G','D','A','F','B','B','A','B','B','E','I','A','D','H','G','routine','trials','calming','pillows','anxiety','medication','awake','distraction','nature','volume'],
'reading':['TRUE','FALSE','TRUE','NOT GIVEN','NOT GIVEN','FALSE','TRUE','cow dung','fermentation|fermentation process','pipes','time','money','price','I','J','H','B','E','F','NO','NOT GIVEN','YES','NO','C','D','D','G','J','I','C','A','E','NO','NOT GIVEN','NOT GIVEN','YES','B','C','D','A']}}

RANGES={1:dict(all=(12,33),reading=[(18,19),(22,23),(27,28)],writing=[31,32],speaking=33),2:dict(all=(34,55),reading=[(40,41),(44,45),(48,49)],writing=[53,54],speaking=55),3:dict(all=(56,76),reading=[(62,63),(66,67),(70,71)],writing=[74,75],speaking=76),4:dict(all=(77,98),reading=[(83,84),(87,88),(91,92)],writing=[96,97],speaking=98)}
CUES={1:'Describe a time when you used information for tourists, for example from a guidebook or online.\n\nYou should say:\n• where you got this information\n• what place this information was about\n• what information you got\nand explain whether this information was very helpful for you.',2:'Describe a time when you read or heard something that you thought was not true.\n\nYou should say:\n• where you read/heard this\n• what you read/heard\n• why you thought it was not true\nand explain how you felt about reading/hearing this thing that you thought was not true.',3:'Describe an interesting garden or park you have seen.\n\nYou should say:\n• where this garden or park is\n• how big it is\n• what you saw in this garden/park\nand explain why you think this garden/park is interesting.',4:'Describe a person you know who is very competitive.\n\nYou should say:\n• who this person is\n• what this person is competitive about\n• how successful this person is\nand explain why you think this person is so competitive.'}


def compact(s):return re.sub(r'\s+',' ',s).strip()
def clean_page(s,n):
 lines=[]
 for line in s.splitlines():
  line=line.strip()
  if not line or re.fullmatch(r'Test [1-4]|Listening|Reading|Writing|Speaking|LISTENING|READING|WRITING|SPEAKING',line):continue
  if '➔' in line or re.fullmatch(str(n-2),line):continue
  lines.append(line)
 return '\n'.join(lines)
def readable(text,paragraphs=False):
 out=[];buffer='';previous=''
 def flush():
  nonlocal buffer
  if buffer:out.append(buffer.strip());buffer=''
 lines=text.splitlines()
 for index,raw in enumerate(lines):
  line=raw.strip()
  if not line:flush();previous='';continue
  following=lines[index+1].strip() if index+1<len(lines) else ''
  heading=not paragraphs and len(line)<80 and (following.startswith('•') or line.istitle()) and not re.search(r'[.!?,]$',line)
  if heading:flush();out.append(line);previous='';continue
  if not paragraphs and re.match(r'^(?:Complete|Choose|Write|In boxes)\b',previous):flush()
  separate=bool(re.match(r'^(?:[•*]|[A-J] |Complete\b|Choose\b|Write\b|In boxes\b|You should\b|TRUE$|FALSE$|YES$|NO$|NOT GIVEN$|if )',line))
  if paragraphs and (previous.endswith(('.', '?', '!')) or 0<len(previous)<35 and not previous.endswith((',', ';'))) and line[:1].isupper():separate=True
  if separate:flush()
  buffer=(buffer+' '+line).strip();previous=line
 flush();return ('\n\n' if paragraphs else '\n').join(out)

def cut_group(text,a,b):
 label=rf'^(?:PART\s+\d+\s+)?Questions?\s+{a}(?:\s*(?:[–-]|and)\s*{b})?\s*$'
 m=re.search(label,text,re.M)
 if not m:raise ValueError(f'Missing source group {a}-{b}')
 rest=text[m.end():].strip();stop=re.search(r'^Questions?\s+\d+(?:\s*(?:[–-]|and)\s*\d+)?\s*$',rest,re.M)
 return rest[:stop.start()].strip() if stop else rest

def question_segment(block,n,end):
 start=re.search(rf'^{n}\s+|^{n}$',block,re.M)
 if not start:raise ValueError(f'Missing numbered question {n}')
 rest=block[start.end():]
 nxt=re.search(r'^\d{1,2}(?:\s+|$)',rest,re.M)
 return rest[:nxt.start()].strip() if nxt else rest.strip()
def option_list(segment):
 matches=list(re.finditer(r'^([A-J])\s+',segment,re.M));out=[]
 for i,m in enumerate(matches):
  end=matches[i+1].start() if i+1<len(matches) else len(segment)
  out.append({'value':m[1],'text':compact(segment[m.end():end])})
 if len(out)<2:raise ValueError('Missing printed options')
 return out,segment[:matches[0].start()].strip()
def strip_options(s):
 m=re.search(r'^(?:A\s+|List of People|Duties\s*$|Resources\s*$)',s,re.M)
 return s[:m.start()].strip() if m else s.strip()

def main():
 ap=argparse.ArgumentParser();ap.add_argument('--input',required=True);ap.add_argument('--permission-confirmed',action='store_true');args=ap.parse_args()
 if not args.permission_confirmed:raise SystemExit('Explicit distribution permission is required.')
 source=pathlib.Path(args.input).resolve();project=pathlib.Path(__file__).resolve().parent.parent
 pdf=source/'Cambridge-IELTS-21-Academic.pdf';audiozip=source/'Cambridge-IELTS-21-Academic-Audio.zip'
 for path,sha in [(pdf,PDF_SHA),(audiozip,AUDIO_SHA)]:
  if hashlib.sha256(path.read_bytes()).hexdigest()!=sha:raise ValueError('Source revision differs from the reviewed pack: '+path.name)
 reader=PdfReader(pdf);doc=fitz.open(pdf);pages={i+1:clean_page(p.extract_text() or '',i+1) for i,p in enumerate(reader.pages)}
 destination=project/'public/exam-assets/cambridge21';destination.mkdir(parents=True,exist_ok=True)
 scratch=source/'compiled';scratch.mkdir(exist_ok=True)
 audio_dir=source/'audio';audio_dir.mkdir(exist_ok=True)
 with zipfile.ZipFile(audiozip) as z:
  for e in z.infolist():
   if not re.fullmatch(r'C21-Test-[1-4]-Part-?\d(?:-\d)?-?\.mp3',e.filename):raise ValueError('Unexpected archive entry')
   path=audio_dir/e.filename
   if not path.exists():path.write_bytes(z.read(e))
 rendered={}
 def image(n):
  if n not in rendered:
   name=f'page-{n}.jpg';path=destination/name
   if not path.exists():doc[n-1].get_pixmap(matrix=fitz.Matrix(1.6,1.6)).save(path,jpg_quality=88)
   rendered[n]='/exam-assets/cambridge21/'+name
  return rendered[n]
 pack=[];audit=[]
 for test in range(1,5):
  config=RANGES[test];test_pdf=destination/f'test-{test}-questions.pdf'
  if not test_pdf.exists():
   selected=fitz.open();selected.insert_pdf(doc,from_page=config['all'][0]-1,to_page=config['all'][1]-1);selected.save(test_pdf,garbage=4,deflate=True);selected.close()
  files=sorted(audio_dir.glob(f'C21-Test-{test}-*.mp3'),key=lambda p:tuple(map(int,re.findall(r'\d+',p.stem))))
  concat=scratch/f'test-{test}-concat.txt';concat.write_text(''.join("file '"+str(p)+"'\n" for p in files))
  audio_out=destination/f'test-{test}-listening.mp3'
  if not audio_out.exists():subprocess.run(['ffmpeg','-v','error','-f','concat','-safe','0','-i',str(concat),'-af','asetpts=N/SR/TB','-ar','44100','-vn','-ac','1','-c:a','libmp3lame','-b:a','64k',str(audio_out)],check=True)
  if audio_out.stat().st_size>=25*1024*1024:raise ValueError('Audio exceeds static asset size limit')
  seconds=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(audio_out)]))
  sections=[]
  for skill in ['listening','reading']:
   groups=GROUPS[test][skill];questions=[];materials=[];parts=[]
   for part in range(1,5 if skill=='listening' else 4):
    mid=f't{test}-{skill}-part{part}';relevant=[g for g in groups if g['part']==part]
    material_ids=[]
    if skill=='reading':
     a,b=config['reading'][part-1];body='\n\n'.join(pages[n] for n in range(a,b+1));m=re.search(r'Passage\s+\d+\s+below\.',body)
     if not m:raise ValueError('Passage boundary not found')
     body=body[m.end():].strip().replace('Al solutionism','AI solutionism').replace(' Al ',' AI ')
     title=body.splitlines()[0];body=readable('\n'.join(body.splitlines()[1:]),True);body=body.replace('lmow','know').replace('contemporaiy','contemporary').replace('Provenc;al','Provençal').replace('Franc;ois','François');materials.append({'id':mid,'title':title,'text':body});material_ids.append(mid)
    else:
     # The actual source page remains visible beside the native response controls.
     for n in sorted({g['page'] for g in relevant}):
      image_id=mid+'-page'+str(n);materials.append({'id':image_id,'title':f'Part {part} · Original questions','text':'','image':image(n)});material_ids.append(image_id)
     mid=material_ids[0]
    part_ids=[]
    for g in relevant:
     a,b=g['a'],g['b'];block=cut_group(pages[g['page']],a,b);kind=g['kind'];shared=opts(g['options']) if 'options' in g else [{'value':v,'text':('Paragraph '+v if skill=='reading' else v)} for v in g.get('letters','')]
     if kind=='either':shared,stem=option_list(block);stem=re.sub(r'^Choose TWO letters[^\n]*\n','',stem).strip()
     context=block
     if kind in ['choice','matching','tfng','ynng']:
      number=re.search(rf'^{a}(?:\s+|$)',block,re.M);context=block[:number.start()].strip() if number else '\n'.join(block.splitlines()[:4])
     if kind=='summary':context=strip_options(block)
     if g.get('image'):context='\n'.join(block.splitlines()[:3])
     for n in range(a,b+1):
      qid=f't{test}-{skill}-q{n}';q={'id':qid,'materialId':mid,'type':'matching' if kind in ['matching','summary','either'] else kind,'acceptedAnswers':KEYS[test][skill][n-1].split('|')}
      if kind=='choice':q['options'],q['text']=option_list(question_segment(block,n,b))
      elif kind=='either':q['options']=shared;q['text']=compact(stem)+f' — answer {n}';q['acceptedAnswers']=[KEYS[test][skill][v-1] for v in range(a,b+1)];q['answerGroup']=f't{test}-{skill}-either-{a}-{b}'
      elif kind in ['tfng','ynng']:
       q['text']=compact(question_segment(block,n,b));q['options']=['TRUE','FALSE','NOT GIVEN'] if kind=='tfng' else ['YES','NO','NOT GIVEN']
      elif kind=='matching':q['text']=g['stems'][n-a] if 'stems' in g else compact(strip_options(question_segment(block,n,b)));q['options']=shared
      elif kind=='summary':q['text']=f'Gap {n} · Choose the correct word or phrase from the list.';q['options']=shared
      else:q['text']=f'Gap {n} · Complete the source task.'
      if g.get('maxWords'):q['maxWords']=g['maxWords']
      if n==a:q['promptGroup']={'id':f't{test}-{skill}-group{a}','title':f'Questions {a}–{b}' if a!=b else f'Question {a}','text':readable(context),**({'image':image(g['page'])} if g.get('image') and (skill=='reading' or 'letters' in g) else {})}
      questions.append(q);part_ids.append(qid)
    parts.append({'id':f'{skill}-part-{part}','title':('Passage ' if skill=='reading' else 'Part ')+str(part),'instructions':f'Cambridge IELTS 21 · Test {test} · '+('Questions '+str(min(g['a'] for g in relevant))+'–'+str(max(g['b'] for g in relevant))),'materialIds':material_ids,'questionIds':part_ids})
   if len(questions)!=40 or len(KEYS[test][skill])!=40:raise ValueError('Incomplete objective paper')
   if skill=='listening':materials.append({'id':f't{test}-listening-audio','title':'Complete listening audio','text':'','audio':f'/exam-assets/cambridge21/test-{test}-listening.mp3'})
   sections.append({'id':skill,'title':skill.title(),'skill':skill,'seconds':math.ceil(seconds)+120 if skill=='listening' else 3600,'instructions':'The section clock continues while you move between Parts. Listening audio is played once; allow two minutes at the end to check your answers.' if skill=='listening' else 'Read all three passages and answer Questions 1–40 within 60 minutes.','materials':materials,'questions':questions,'parts':parts})
  writing_materials=[];writing_questions=[];writing_parts=[]
  for i,n in enumerate(config['writing'],1):
   body=pages[n];body=re.sub(r'^WRITING TASK [12]\s*','',body);m=re.search(r'Write at least\s+(?:1\s*50|250) words\s*\.',body)
   if not m:raise ValueError('Writing prompt boundary missing on PDF page '+str(n))
   prompt=body[:m.end()].replace('1 50 words','150 words');mid=f't{test}-writing-task{i}';qid=f't{test}-writing-q{i}'
   writing_materials.append({'id':mid,'title':f'Writing Task {i}','text':prompt,**({'image':image(n),'assessmentImage':{'mimeType':'image/jpeg','data':base64.b64encode((destination/f'page-{n}.jpg').read_bytes()).decode()}} if i==1 else {})});writing_questions.append({'id':qid,'materialId':mid,'type':'writing','text':prompt,'minimumWords':150 if i==1 else 250});writing_parts.append({'id':f'writing-task-{i}','title':f'Task {i}','instructions':f'Suggested time: {20 if i==1 else 40} minutes.','materialIds':[mid],'questionIds':[qid]})
  sections.append({'id':'writing','title':'Writing','skill':'writing','seconds':3600,'instructions':'Complete both tasks in 60 minutes. Task 2 contributes twice as much to the educational writing estimate.','materials':writing_materials,'questions':writing_questions,'parts':writing_parts})
  mid=f't{test}-speaking-cue';qid=f't{test}-speaking-q1';sections.append({'id':'speaking','title':'Speaking · Part 2 short practice','skill':'speaking','seconds':120,'instructions':'Speak about this original Part 2 cue card for up to two minutes. This is a short practice, not a full IELTS Speaking interview.','materials':[{'id':mid,'title':'Part 2 · Cue card','text':CUES[test]}],'questions':[{'id':qid,'materialId':mid,'type':'speaking','text':'Respond to all points on the cue card.'}],'parts':[{'id':'speaking-part-2','title':'Part 2','instructions':'Record your own response. It will be assessed from the actual audio.','materialIds':[mid],'questionIds':[qid]}]})
  pack.append({'id':f'cambridge-21-academic-test-{test}','exam':'IELTS Academic','title':f'Cambridge IELTS 21 Academic · Test {test}','collection':'Cambridge IELTS 21 Academic','sourceUrl':f'/exam-assets/cambridge21/test-{test}-questions.pdf','permissionConfirmed':True,'provenance':{'permission':'Site owner explicitly declared distribution permission in this conversation.','declaredAt':'2026-10-25','sourcePdfSha256':PDF_SHA,'sourceAudioZipSha256':AUDIO_SHA,'questionPdfPages':list(config['all']),'answerKeyPages':[117+test*2,118+test*2],'audioOrder':[p.name for p in files]},'sections':sections})
  audit.append({'test':test,'audioSeconds':seconds,'audioBytes':audio_out.stat().st_size,'originalAudioFiles':len(files),'questionPages':list(config['all']),'questionsPerSkill':{s['skill']:len(s['questions']) for s in sections}})
  print(json.dumps(audit[-1]),flush=True)
 out=project/'content/cambridge21-academic.mjs';out.write_text('// Server-only source questions and reviewed printed keys. Distribution permission declared by the Site owner.\nexport default '+json.dumps(pack,ensure_ascii=False,indent=2)+';\n')
 (scratch/'audit.json').write_text(json.dumps(audit,indent=2));subprocess.run(['node',str(project/'scripts/native-cambridge21.mjs')],check=True);subprocess.run(['python',str(project/'scripts/cambridge21-transcripts.py'),'--pdf',str(pdf)],check=True);print('Created four reviewed native source packs.',flush=True)
if __name__=='__main__':main()
