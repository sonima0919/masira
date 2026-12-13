#!/usr/bin/env python3
"""Import the owner's revised searchable PDFs without running OCR or changing keys.

A stable v28 private bank is kept outside the project. Existing IDs, counts, keys,
clocks, audio and source figures remain authoritative. Native task layout review is recorded privately; no source image fallback is enabled.
"""
from pathlib import Path
import argparse,collections,copy,difflib,hashlib,json,re,sys,faulthandler
faulthandler.dump_traceback_later(60,repeat=True)
ROOT=Path(__file__).resolve().parent.parent
WORK=ROOT.parents[1]/'revised-ocr'
if (WORK/'deps').exists():sys.path.insert(0,str(WORK/'deps'))
import fitz
import pypdfium2 as pdfium
BANK=ROOT/'content/cambridge-sources.mjs'
BASELINE=WORK/'cambridge-sources-v28.mjs'
RANGE=r'(?:[-–—~\ufffd]|and|&)'
HEAD=re.compile(r'(?im)^\s*Questions?\s*(\d{1,2})(?:\s*'+RANGE+r'\s*(\d{1,2}))?\s*[.:]?\s*$')
PRIVATE=re.compile(r'(?im)^\s*(?:Answer\s*keys?|Audio\s*scripts?|Tape\s*scripts?|Model\s*answers?|Sample\s*answers?)\s*$')

def load(path):return json.loads(path.read_text(encoding='utf-8-sig').split('export default ',1)[1].strip().removesuffix(';'))
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def flatten(text):return re.sub(r'\s+',' ',text).strip()
def clean(text):
 text=text.replace('\r','').replace('\u00ad','').replace('\u00a0',' ')
 text=re.sub(r'(?:https?://)?(?:www\.)?zandienglish\.ir|https?://t\.me/\S+|Telegram:\s*@\w+','',text,flags=re.I)
 # A replacement glyph between two printed question numbers is unambiguously a range.
 text=re.sub(r'(\b(?:Questions?|boxes|numbers)\s+\d{1,2})\s*\ufffd\s*(\d{1,2}\b)',r'\1–\2',text,flags=re.I)
 # Remove isolated running headers/page labels, never actual numbered questions.
 text=re.sub(r'(?im)^\s*(?:Practice\s+)?Test\s*[1-8AB]\s*$','',text)
 text=re.sub(r'(?im)^[ \t]*(?:READING|LISTENING|WRITING|SPEAKING|Rreading)[ \t]*$','',text)
 text=re.sub(r'(?m)^[ \t]*\d{1,3}/\d{1,3}[ \t]*$','',text)
 text=re.sub(r'\n\s*\d{1,3}\s*$','',text)
 text=re.sub(r'(?m)[ \t]+$','',text)
 text=re.sub(r'\n[ \t]*\n(?:[ \t]*\n)+','\n\n',text)
 return text.strip()
def badness(t):
 return (t.count('\ufffd')+len(re.findall(r'\b\w*[a-z][A-Z]{3,}\w*\b',t))*.5)/max(1,len(t))
def reflow_block(text):
 lines=[line.strip() for line in text.splitlines() if line.strip()]
 if len(lines)<2:return text
 # Keep multiple printed questions, options and table rows as separate lines.
 numbered_lines=sum(bool(re.match(r'^\(?\d{1,2}[.)]?(?:\s|$)',line)) for line in lines)
 option_lines=sum(bool(re.match(r'^[A-L][.)]?\s+',line)) for line in lines)
 if numbered_lines>1 or option_lines>1 or any(re.match(r'^(?:Questions?|PART|SECTION|READING PASSAGE)\b',line,re.I) for line in lines):return text
 if len(re.sub(r'[^A-Za-z]','',text))<45:return text
 return ' '.join(lines)

def choices(options):return [o if isinstance(o,str) else o['value'] for o in options]
def numbered(q):return int(q['id'].rsplit('-q',1)[1])

def source_pages(source_dir):
 result={}
 for f in sorted(source_dir.glob('*.pdf')):
  m=re.match(r'Cambridge-IELTS-(\d+)-',f.name,re.I)
  if m:
   v=int(m[1]);result.setdefault(v,f)
 return result

class Book:
 def __init__(self,v,path):
  print('opening revised book '+str(v),flush=True)
  self.volume=v;self.path=path;self.doc=fitz.open(path);self.sha=digest(path)
  slug=f'cambridge-{v:02d}-'+('shared' if v<=10 else 'academic')
  self.normalized={p['page']:p for p in json.loads((ROOT/'import-evidence/normalized'/(slug+'.json')).read_text(encoding='utf-8'))};self.cache={};self.stats=collections.Counter()
  cache_dir=WORK/'text-cache';cache_dir.mkdir(exist_ok=True);self.cache_path=cache_dir/(self.sha+'-v2.jsonl');self.disk_cache={}
  if self.cache_path.exists():
   for line in self.cache_path.read_text(encoding='utf-8').splitlines():
    try:
     record=json.loads(line);self.disk_cache[tuple(record['key'])]=record
    except (ValueError,KeyError):pass
  self.cache_stream=self.cache_path.open('a',encoding='utf-8');self.pdfium_doc=pdfium.PdfDocument(path) if v==6 else None
 def page(self,n,skill):
  key=(n,skill)
  if key in self.cache:return self.cache[key]
  if key in self.disk_cache:
   record=self.disk_cache[key];result=clean(record['text']);self.cache[key]=result;self.stats['pagesRetained' if record['retained'] else 'pagesRevised']+=1;return result
  old=self.normalized[n];page=self.doc[old['sourcePage']-1];clip=fitz.Rect(old.get('clip',list(page.rect)))
  if 'bottom' in old:clip.y1=min(clip.y1,old['bottom'])
  # Reading columns must follow PDF run order; sorting interleaves two columns.
  # On notes/form pages geometric sorting retains each label and its number.
  if self.pdfium_doc is not None:raw=self.pdfium_doc[old['sourcePage']-1].get_textpage().get_text_range()
  elif skill=='reading-flow':
   blocks=page.get_text('blocks',clip=clip,sort=False);raw='\n\n'.join(reflow_block(b[4]) for b in blocks if len(b)>6 and b[6]==0)
  else:raw=page.get_text(clip=clip,sort=skill!='reading')
  candidate=clean(raw);previous=clean(old['text'])
  # A searchable layer can still omit a shaded box. Retain the fuller old text.
  letters=len(re.sub(r'[^A-Za-z]','',candidate));previous_letters=len(re.sub(r'[^A-Za-z]','',previous))
  retain=letters<30 or letters<previous_letters*.60 or badness(candidate)>badness(previous)+.006
  if retain:result=previous;self.stats['pagesRetained']+=1
  else:result=candidate;self.stats['pagesRevised']+=1
  self.cache[key]=result
  self.cache_stream.write(json.dumps({'key':list(key),'text':result,'retained':retain},ensure_ascii=False)+'\n');self.cache_stream.flush()
  return result
 def refs(self,refs,skill):
  nums=[]
  for ref in refs:
   m=re.search(r'-page-(\d+)\.jpg$',ref)
   if m and int(m[1]) in self.normalized and int(m[1]) not in nums:nums.append(int(m[1]))
  return '\n\n'.join(self.page(n,skill) for n in nums)

def trim_part(body,part,skill):
 number=int(re.search(r'(\d+)$',part['id'])[1]);heading='(?:READING\\s*)?PASSAGE' if skill=='reading' and 'PASSAGE' in body.upper() else '(?:SECTION|PART)'
 pattern=re.compile(r'(?im)^\s*'+heading+r'\s*([1-4I])\b[^\n]*')
 markers=list(pattern.finditer(body));start=0;stop=len(body)
 for m in markers:
  n=1 if m[1]=='I' else int(m[1])
  if n==number:start=m.start();break
 for m in markers:
  n=1 if m[1]=='I' else int(m[1])
  if m.start()>start and n==number+1:stop=m.start();break
 return body[start:stop].strip()

def groups(body):
 pattern=re.compile(r'(?im)^[ \t]*(?:(?:SECTION|PART)\s*[1-4I]\s*[:.]?\s+)?Questions?(?:\s*(\d{1,2})(?:\s*'+RANGE+r'\s*(\d{1,2}))?)?[ \t]*[.:]?[ \t]*$')
 matches=list(pattern.finditer(body));out=[]
 for i,m in enumerate(matches):
  end=matches[i+1].start() if i+1<len(matches) else len(body);a=int(m[1]) if m[1] else None;b=int(m[2] or m[1]) if m[1] else None
  text=body[m.end():end].strip()
  if a is None:
   printed=re.search(r'(?i)(?:boxes?|questions?)\s*(\d{1,2})\s*'+RANGE+r'\s*(\d{1,2})\b',text[:700])
   if printed:a,b=map(int,printed.groups())
  if a is None or a>b or b>45:continue
  out.append({'a':a,'b':b,'text':text,'start':m.start(),'end':end,'parent':bool(re.search(r'SECTION|PART',m[0],re.I))})
 return out

def group_range(g):
 nums=re.findall(r'\d+',g.get('title',''))
 return (int(nums[0]),int(nums[-1])) if nums else (None,None)

def choose_group(old,body,allgroups):
 a,b=group_range(old)
 exact=[g for g in allgroups if (g['a'],g['b'])==(a,b)]
 if exact:
  selected=max(exact,key=lambda g:len(g['text']))['text']
  if len(selected)>=max(40,len(old['text'])*.48):return selected,True
 # Full-part completion pages often have no separate Questions heading.
 if not allgroups and a is not None and re.search(r'Complete|Label|Match|Choose|Write',body,re.I) and len(body)<20000:return body,True
 return old['text'],False

def question_block(t,n,nextn):
 pattern=re.compile(r'(?m)^[ \t]*(?:\('+str(n)+r'\)|'+str(n)+r'[.)]?)(?:[ \t]+|\n[ \t]*)(?=\S)')
 hits=list(pattern.finditer(t))
 if len(hits)!=1:return None
 m=hits[0];end=len(t)
 # End before next numbered question or rubric; not at a continuation line.
 ends=list(re.finditer(r'(?m)^[ \t]*(?:\(?'+str(nextn)+r'\)?[.)]?)(?:[ \t]+|\n[ \t]*)(?=\S)',t[m.end():])) if nextn else []
 if ends:end=m.end()+ends[0].start()
 block=t[m.end():end].strip()
 # Keep statements separate from their printed answer options.
 opt=re.search(r'(?m)^\s*(?:A|i)[.)]?[ \t]+\S',block)
 stem=block[:opt.start()].strip() if opt else block
 # Running headers don't become statements.
 stem=re.split(r'(?im)^\s*(?:READING|LISTENING|Questions?\b|PART\s+[1-4])',stem)[0].strip()
 if not stem or len(stem)>1300:return None
 at=t.find(stem,m.end())
 return {'text':stem,'start':at,'end':at+len(stem),'block':block}

def option_labels(block,values):
 if not values or not all(re.fullmatch(r'[A-L]|[ivx]+',v) for v in values):return None
 pat=re.compile(r'(?m)^\s*('+'|'.join(sorted(map(re.escape,values),key=len,reverse=True))+r')[.)]?[ \t]+(?=\S)',re.I)
 matches=list(pat.finditer(block));labels={}
 matched=[next((v for v in values if v.casefold()==m[1].casefold()),m[1]) for m in matches]
 if matched!=values:return None
 for i,m in enumerate(matches):
  text=flatten(block[m.end():matches[i+1].start() if i+1<len(matches) else len(block)])
  if len(text)<2 or len(text)>650 or re.search(r'Questions?\s+\d|READING PASSAGE|PART\s+[1-4]',text,re.I):return None
  labels[matched[i]]=text
 return [{'value':v,'text':labels[v]} for v in values]

def printed_control(t,qs):
 h=t[:1200]
 if re.search(r'Complete the (?:notes|form|sentences|summary|table|flow.chart)',h[:250],re.I) and re.search(r'(?:ONE|TWO|THREE|MORE THAN) WORD',h[:450],re.I):return None
 if re.search(r'TRUE\s+(?:if|when)',h,re.I) and re.search(r'FALSE\s+(?:if|when)',h,re.I) and re.search(r'NOT\s*GIVEN',h,re.I):return 'tfng',['TRUE','FALSE','NOT GIVEN']
 if re.search(r'YES\s+(?:if|when)',h,re.I) and re.search(r'NO\s+(?:if|when)',h,re.I) and re.search(r'NOT\s*GIVEN',h,re.I):return 'ynng',['YES','NO','NOT GIVEN']
 if re.search(r'(?:heading|headings)',h,re.I):
  romans=list(dict.fromkeys(v.lower() for v in re.findall(r'(?im)^\s*([ivx]{1,5})[.)]?[ \t]+(?=\S)',t)))
  if len(romans)>=2:
   existing=list(dict.fromkeys(v for q in qs for v in choices(q.get('options',[])) if re.fullmatch(r'[ivx]+',v,re.I)))
   if existing and set(romans)<=set(existing):romans=existing
   return 'matching',romans
 multi=re.search(r'(?:Choose|Circle|Select|Tick)\s+(TWO|THREE|FOUR|FIVE|2|3|4|5)\s+letters',h,re.I)
 mcq=multi or re.search(r'(?:choose|circle|select)\s+(?:the\s+)?(?:correct|appropriate|best)\s+letters?',h,re.I)
 matching=re.search(r'(?:match|which (?:paragraph|section)|choose.*(?:letter|box)|write.*letters?)',h,re.I)
 if not (mcq or matching):return None
 limit=re.search(r'\bA\s*[-–—\ufffd]\s*([B-L])\b',h)
 labels=set(v.upper() for v in re.findall(r'(?im)^[ \t]*([A-L])[.)]?[ \t]+(?=\S)',t))
 if limit:values=[chr(c) for c in range(65,ord(limit[1])+1)]
 elif labels and 'A' in labels and len(labels)>=2 and labels==set(chr(c) for c in range(65,ord(max(labels))+1)):values=sorted(labels)
 else:return None
 if not limit:
  existing=[choices(q.get('options',[])) for q in qs if q.get('options')]
  if existing and all(v==existing[0] for v in existing) and set(values)<=set(existing[0]):values=existing[0]
 kind='multi' if multi and len(qs)==1 else 'choice' if mcq else 'matching'
 return kind,values

def layout_ambiguous(t,qs):
 h=t[:1200]
 if re.search(r'complete the table|label the (?:map|plan|diagram)|map below|plan below|flow.chart|flowchart',h,re.I):return True
 if badness(t)>.0018:return True
 if re.search(r'[A-Za-z]{1,3}[._]{4,}|\b(?:cccs|mnen|cses|cscss|sesese)',t,re.I):return True
 if all(q['type']=='text' for q in qs):
  nums=[numbered(q) for q in qs]
  return any(not re.search(r'(?<!\d)'+str(n)+r'(?!\d)',t) for n in nums)
 return False

def answer_slots(t,qs):
 if not all(q['type']=='text' for q in qs) or not re.search(r'complete the (?:notes|form|summary)',t[:400],re.I):return []
 # Numeric markers in a table/form can be adopted only if all are unique and
 # lie in the body after the printed answer-sheet/range instructions.
 lines=t.splitlines(keepends=True);offset=0;body_start=0
 for line in lines:
  if re.search(r'for each answer|answer sheet|below\.',line,re.I):body_start=offset+len(line)
  offset+=len(line)
 slots=[]
 for q in qs:
  n=numbered(q);hits=list(re.finditer(r'(?<![\w\d])(?:\('+str(n)+r'\)|'+str(n)+r')(?![\w\d])',t[body_start:]))
  if len(hits)!=1:return []
  m=hits[0];start=body_start+m.start();end=body_start+m.end()
  line_start=t.rfind('\n',0,start)+1;before=t[line_start:start].strip()
  if not before or before in ['Questions','PART','SECTION']:return []
  slots.append({'number':n,'start':start,'end':end})
 return sorted(slots,key=lambda slot:slot['start'])

def update_objective(book,sec,stats,report):
 raw_by_mid={};unsafe=[]
 for part in sec.get('parts',[]):
  for mid in part['materialIds']:
   m=next(m for m in sec['materials'] if m['id']==mid)
   if not m.get('referenceImages'):continue
   body=trim_part(book.refs(m['referenceImages'],sec['skill']),part,sec['skill'])
   if len(body)<max(80,len(m.get('text',''))*.48):stats['materialsRetained']+=1;continue
   if PRIVATE.search(body):stats['materialsRetained']+=1;continue
   raw_by_mid[mid]=body
   visible=body
   if sec['skill']=='reading':
    candidates=[g for g in groups(body) if g['start']>500]
    # Do not cut a leading headings task that precedes the article itself.
    reading_groups=[g for g in groups(body) if not g.get('parent')];first=reading_groups[0] if reading_groups else None
    if first and first['start']>500:
     flowing=trim_part(book.refs(m['referenceImages'],'reading-flow'),part,'reading');flow_groups=groups(flowing)
     flow_groups=[g for g in flow_groups if not g.get('parent')];visible=flowing[:flow_groups[0]['start']].strip() if flow_groups and flow_groups[0]['start']>500 else body[:first['start']].strip();stats['passagesSeparated']+=1
   if m.get('text')!=visible:m['text']=visible;stats['materialsUpdated']+=1
   if badness(visible)>.0018:stats['materialLayoutReview']+=1
 # Rebuild missing printed group boundaries while retaining every numbered question ID.
 for part in sec.get('parts',[]):
  for mid in part['materialIds']:
   body=raw_by_mid.get(mid)
   if not body:continue
   contexts=groups(body);material=next(m for m in sec['materials'] if m['id']==mid)
   for q in [q for q in sec['questions'] if q['id'] in part['questionIds']]:
    n=numbered(q);possible=[g for g in contexts if g['a']<=n<=g['b'] and len(g['text'])>25]
    if not possible:continue
    context=min(possible,key=lambda g:(g['b']-g['a'],g.get('parent',False)))
    if context['a']==n:
     current=q.get('promptGroup',{});qid=current.get('id',q['id'].rsplit('-q',1)[0]+'-context-'+str(n))
     q['promptGroup']={**current,'id':qid,'title':f"Questions {context['a']}–{context['b']}",'text':context['text'],'referenceImages':current.get('referenceImages',material.get('referenceImages',[]))}
     stats['sourceGroupsRebuilt']+=1
    elif q.get('promptGroup'):q.pop('promptGroup');stats['redundantGroupsRemoved']+=1
 for index,q in enumerate(sec['questions']):
  if not q.get('promptGroup'):continue
  end=index+1
  while end<len(sec['questions']) and not sec['questions'][end].get('promptGroup'):end+=1
  qs=sec['questions'][index:end];g=q['promptGroup'];body=raw_by_mid.get(q.get('materialId'))
  if q['id']=='c3-academic-t4-reading-q16' and sec.get('keyStatus')=='unavailable' and re.search(r'Choose TWO letters.*box 16',flatten(g['text']),re.I):q['type']='multi';q['maxSelections']=2;stats['verifiedControlRepairs']+=1
  if not body:continue
  revised,adopted=choose_group(g,body,groups(body))
  if PRIVATE.search(revised) or len(revised)>20000:revised=g['text'];adopted=False
  if adopted and revised!=g['text']:g['text']=revised;stats['groupsUpdated']+=1
  elif not adopted:stats['groupsRetained']+=1
  # Original diagrams/tables remain authoritative even when their searchable
  # layer drops blank glyphs or crosses columns.
  ambiguous=layout_ambiguous(g['text'],qs)
  g.pop('sourceLayout',None)
  if ambiguous:stats['groupLayoutReview']+=1
  control=printed_control(g['text'],qs)
  if control:
   kind,values=control
   for item in qs:
    keys=item.get('acceptedAnswers',[])
    key_ok=not keys or (all if item.get('answerGroup') else any)(isinstance(a,str) and a.casefold() in [v.casefold() for v in values] for a in keys) or kind=='multi' and all(isinstance(a,list) and all(v in values for v in a) for a in keys)
    if not key_ok:
     stats['controlKeyConflicts']+=1;unsafe.append(item['id']);report.append({'question':item['id'],'reason':'printed control values conflict with existing key; entire skill held ungraded pending source-key review','printedType':kind,'printedOptions':values})
    if item['type']!=kind or choices(item.get('options',[]))!=values:
     item['type']=kind;item['options']=[{'value':v,'text':v} for v in values];stats['printedControlRepairs']+=1
    if kind=='multi':
     count=re.search(r'(?:Choose|Circle|Select|Tick)\s+(TWO|THREE|FOUR|FIVE|2|3|4|5)',g['text'],re.I)
     if count:item['maxSelections']={'TWO':2,'THREE':3,'FOUR':4,'FIVE':5}.get(count[1].upper(),int(count[1]) if count[1].isdigit() else 2)
  slots=answer_slots(g['text'],qs)
  if slots:g['answerSlots']=slots;stats['inlineSlots']+=len(slots)
  for qi,item in enumerate(qs):
   n=numbered(item);anchor={'groupId':g['id'],'number':n,'kind':'context-only'}
   block=question_block(g['text'],n,numbered(qs[qi+1]) if qi+1<len(qs) else n+1)
   if block and item['type'] in ['tfng','ynng','choice','matching','multi']:
    # A numbered MCQ may have options in the same task; all are source-derived.
    if item['text']!=block['text']:item['text']=block['text'];stats['stemsUpdated']+=1
    anchor.update(kind='numbered-text',start=block['start'],end=block['end'])
    if item['type'] in ['choice','matching','multi']:
     labels=option_labels(block['block'],choices(item.get('options',[])))
     if labels and labels!=item.get('options'):item['options']=labels;stats['optionSetsUpdated']+=1
   else:
    at=g['text'].find(item.get('text',''))
    if item.get('text') and at>=0:anchor.update(kind='numbered-text',start=at,end=at+len(item['text']))
    elif item['type']=='text':item['text']=''
    if item['type'] in ['choice','matching','multi']:
     labels=option_labels(g['text'],choices(item.get('options',[])))
     if labels and labels!=item.get('options'):item['options']=labels;stats['optionSetsUpdated']+=1
   item['sourceAnchor']=anchor
  if ambiguous:report.append({'group':g['id'],'reason':'native table/diagram or source text needs review; no image fallback is enabled'})

 if unsafe:
  sec['keyStatus']='unavailable';sec['sourceKeyHold']='revised-source-control-conflict';sec['sourceNotice']='پاسخ‌ها ذخیره می‌شوند؛ کلید این مهارت به علت ناسازگاری با سؤال‌های منبع، تا بازبینی دوباره نمره‌گذاری نمی‌شود.'
  for item in sec['questions']:item.pop('acceptedAnswers',None);item.pop('answerGroup',None)
  stats['sectionsHeldUngraded']+=1

def update_writing(book,sec,stats):
 refs=list(dict.fromkeys(ref for m in sec['materials'] for ref in m.get('referenceImages',[])))
 body=book.refs(refs,'writing');split=re.search(r'(?im)^\s*(?:WRITING\s*)?TASK\s*2\b',body)
 if not split:return
 chunks=[body[:split.start()].strip(),body[split.start():].strip()]
 for i,m in enumerate(sec['materials']):
  if i>1:continue
  t=chunks[i];old=m.get('text','')
  if len(t)<max(100,len(old)*.65) or badness(t)>badness(old)+.002 or PRIVATE.search(t):continue
  if t!=old:m['text']=t;stats['writingPromptsUpdated']+=1
  q=next((q for q in sec['questions'] if q.get('materialId')==m['id']),None)
  if q:q['text']=t

def update_speaking(book,sec,stats):
 if book.volume<3:return
 refs=list(dict.fromkeys(ref for m in sec['materials'] for ref in m.get('referenceImages',[])))
 body=book.refs(refs,'speaking');matches=list(re.finditer(r'(?im)^\s*PART\s*([123I])\b',body));parts={}
 for i,m in enumerate(matches):
  n=1 if m[1]=='I' else int(m[1]);parts.setdefault(n,body[m.end():matches[i+1].start() if i+1<len(matches) else len(body)].strip())
 if set(parts)!={1,2,3}:return
 for part in sec['parts']:
  n=int(part['id'].rsplit('-',1)[1]);text=parts[n];qs=[q for q in sec['questions'] if q['id'] in part['questionIds']]
  if n==2:
   m=next((m for m in sec['materials'] if m['id'] in part['materialIds']),None)
   if m and len(text)>100 and not PRIVATE.search(text) and badness(text)<=badness(m.get('text',''))+.002:
    if m['text']!=text:m['text']=text;stats['speakingCueUpdated']+=1
   continue
  lines=[];current=''
  for line in text.splitlines():
   line=line.strip().lstrip('•*—- ')
   if re.match(r'^(?:What|How|Do|Does|Did|Have|Has|Would|Will|Is|Are|Can|Should|Which|Who|When|Where|Why|Tell|Could|If|In what|To what)\b',line,re.I):
    if current:lines.append(flatten(current))
    current=line
   elif current and not re.search(r'[?\]]$',current):current+=' '+line
  if current:lines.append(flatten(current))
  if len(lines)!=len(qs):continue
  for q,new in zip(qs,lines):
   if difflib.SequenceMatcher(None,flatten(q['text']).lower(),new.lower()).ratio()>=.72 and badness(new)<=badness(q['text'])+.003:
    if q['text']!=new:q['text']=new;stats['speakingQuestionUpdated']+=1

def invariants(bank,held=set()):
 result=[]
 for p in bank:
  sections=[]
  for s in p['sections']:
   skip=(p['id'],s['id']) in held
   sections.append((s['id'],s.get('seconds'),None if skip else s.get('keyStatus'),[(q['id'],None if skip else q.get('acceptedAnswers'),None if skip else q.get('answerGroup')) for q in s['questions']],[(m['id'],m.get('audio'),m.get('figure'),m.get('referenceImages')) for m in s['materials']]))
  result.append((p['id'],p['exam'],p['sourceUrl'],sections))
 return result

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--source-dir',type=Path,default=WORK/'sources');parser.add_argument('--apply',action='store_true');args=parser.parse_args()
 WORK.mkdir(parents=True,exist_ok=True)
 if not BASELINE.exists():BASELINE.write_bytes(BANK.read_bytes())
 baseline=load(BASELINE);bank=copy.deepcopy(baseline);paths=source_pages(args.source_dir);books={v:Book(v,p) for v,p in paths.items() if v<21};stats=collections.Counter();warnings=[];papers=[]
 for p in bank:
  v=int(re.search(r'cambridge-(\d+)',p['id'])[1])
  if v not in books or ('-general-' in p['id'] and v>10):continue
  book=books[v]
  for sec in p['sections']:
   if sec['skill'] in ['reading','listening']:update_objective(book,sec,stats,warnings)
   elif sec['skill']=='writing':update_writing(book,sec,stats)
   elif sec['skill']=='speaking':update_speaking(book,sec,stats)
  p['provenance']['revisedPdfSha256']=book.sha;p['provenance']['textRevision']='owner-revised-searchable-pdf-v29';p['provenance']['sourceText']='Searchable text supplied by the owner in Masira_PDFs_REVISED_OCR.zip; original question images retained for diagrams, tables and selectable text. No OCR rerun; keys are preserved or withheld for review when source controls contradict them.'
  papers.append(p['id'])
  if len(papers)%10==0:print(json.dumps({'processedPapers':len(papers)},ensure_ascii=False),flush=True)
 held={(p['id'],s['id']) for p in bank for s in p['sections'] if s.get('sourceKeyHold')}
 assert invariants(bank,held)==invariants(baseline,held),'IDs, key, clocks or media changed'
 # Every exact anchor must identify only its own current printed group.
 for p in bank:
  for sec in p['sections']:
   group=None
   for q in sec['questions']:
    if q.get('promptGroup'):group=q['promptGroup']
    a=q.get('sourceAnchor')
    if a and 'start' in a:assert group and group['text'][a['start']:a['end']]==q['text'],q['id']
 report={'revision':29,'sourceArchive':'Masira_PDFs_REVISED_OCR.zip','papers':papers,'counts':dict(stats),'heldSections':[{'paper':p,'skill':s} for p,s in sorted(held)],'pageDecisions':{str(v):dict(b.stats) for v,b in books.items()},'nativeLayoutReviewGroups':warnings,'controlRepairs':[{'id':new['id'],'from':old['type'],'to':new['type'],'options':choices(new.get('options',[]))} for old,new in zip([q for p in baseline for s in p['sections'] for q in s['questions']],[q for p in bank for s in p['sections'] for q in s['questions']]) if old['type']!=new['type'] or choices(old.get('options',[]))!=choices(new.get('options',[]))],'unchanged':'Question IDs, counts, existing unreviewed-key flags, clocks, audio and all source references. Native Cambridge21 reviewed content retained.','limitations':'This import adopts the supplied searchable layer, not a manual proofreading of every word. Tables, maps and defective text remain backed by exact original question pages.'}
 (ROOT/'import-evidence/revised-cambridge-import-v29.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
 (WORK/'revised-bank-candidate.mjs').write_text('/* Private import candidate. */\nexport default '+json.dumps(bank,ensure_ascii=False,indent=2)+';\n',encoding='utf-8',newline='\n')
 if args.apply:BANK.write_text('/* Private source-derived Cambridge bank. Keys are served only by authenticated grading routes. */\nexport default '+json.dumps(bank,ensure_ascii=False,indent=2)+';\n',encoding='utf-8',newline='\n')
 print(json.dumps({'applied':args.apply,'papers':len(papers),'counts':dict(stats),'sourceViews':len(warnings)},ensure_ascii=False))
if __name__=='__main__':main()
