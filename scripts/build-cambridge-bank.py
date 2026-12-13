#!/usr/bin/env python3
"""Compile supplied source pages into native, private exam records and key-free assets.

No model writes questions or answers. An incomplete key disables deterministic scoring
for the entire affected skill, while its real questions and saved responses still work.
"""
import copy,hashlib,json,math,pathlib,re,sys
import fitz
ROOT=pathlib.Path(__file__).resolve().parent.parent
BASE=ROOT/'sources'
sys.path.insert(0,str(ROOT/'scripts'))
from importlib import import_module
structure=import_module('cambridge-structure')

def flatten(s):return re.sub(r'\s+',' ',s).strip()
def source_text(s):
    s=re.sub(r'(?:https?://)?(?:www\.)?zandienglish\.ir|https?://t\.me/\S+|Telegram:\s*@\w+|facebook\.com/IELTSVN[^\n]*','',s,flags=re.I)
    s=re.sub(r'(?m)^\s*(?:\d{1,3}|Test\s*[1-8AB])\s*$','',s)
    for word in ('SECTION','PART','READING','PASSAGE','WRITING','TASK'):
        s=re.sub(r'\b'+r'\s*'.join(word)+r'(?=\b|[1-4Il])',word,s,flags=re.I)
    s=re.sub(r'(?im)\bPART\s*[Il]\b','PART 1',s)
    return s.strip()

PRIVATE_BOUNDARY=re.compile(r'(?im)^\s*(?:ANSWER\s*KEY\b|MODEL\s*ANSWER\b|SAMPLE\s*ANSWER\b|TEST\s*[1-4AB][, ]+WRITING\s*TASK\s*[12].*ANSWER)')
def public_page(p):
    p=copy.deepcopy(p);t=source_text(p['text']);match=PRIVATE_BOUNDARY.search(t)
    if match:
        before=t[:match.start()].strip();p['text']=before
        labels=[line for line in p['lines'] if re.search(r'ANSWER\s*KEY|MODEL\s*ANSWER|SAMPLE\s*ANSWER',line['text'],re.I)]
        if labels:p['bottom']=min(line['bbox'][1] for line in labels)-3
        else:p['unsafeImage']=True
    else:p['text']=t
    return p

def variants(raw):
    s=flatten(raw).replace('NOTGIVEN','NOT GIVEN').replace('NotGiven','NOT GIVEN')
    s=re.sub(r'\s*\((?:must|accept|do not|any order|in any|in either)[^)]*\).*','',s,flags=re.I)
    s=re.sub(r'\s*\[.*?\]','',s).strip()
    chunks=re.split(r'\s*//?\s*|\s*\|\s*',s)
    out=[]
    for chunk in chunks:
        optional=re.findall(r'\(([^()]*)\)',chunk)
        if optional and len(optional)<=4:
            values=[chunk]
            while any(re.search(r'\([^()]*\)',v) for v in values):
                nextvalues=[]
                for value in values:
                    m=re.search(r'\(([^()]*)\)',value)
                    if not m:nextvalues.append(value);continue
                    nextvalues.extend([value[:m.start()]+value[m.end():],value[:m.start()]+m[1]+value[m.end():]])
                values=nextvalues
        else:values=[chunk]
        for v in values:
            v=flatten(v).strip(' ;:')
            if v and v not in out:out.append(v)
    return out[:20]

class Assets:
    def __init__(self,book,pages):
        self.book=book;self.pages=pages;self.doc=fitz.open(BASE/(book['slug']+'.pdf'))
        self.directory=ROOT/'public'/'exam-assets'/f'cambridge{book["volume"]}'
        self.directory.mkdir(parents=True,exist_ok=True)
        self.relative=f'/exam-assets/cambridge{book["volume"]}/'
        self.cache={}
    def rect(self,p):
        page=self.doc[p['sourcePage']-1];clip=fitz.Rect(p.get('clip',list(page.rect)))
        if 'bottom' in p:clip.y1=min(clip.y1,p['bottom'])
        return clip
    def image(self,p):
        if not p['text'] or p.get('unsafeImage'):return None
        n=p['page']
        if n in self.cache:return self.cache[n]
        name=f'{self.book["variant"]}-page-{n}.jpg';target=self.directory/name
        clip=self.rect(p)
        if clip.height<15:return None
        if not target.exists():
            scale=min(1.6,1100/clip.width)
            self.doc[p['sourcePage']-1].get_pixmap(matrix=fitz.Matrix(scale,scale),clip=clip).save(target,jpg_quality=78)
        self.cache[n]=self.relative+name;return self.cache[n]
    def paper(self,identifier,selected):
        name=f'{identifier}-questions.pdf';out=self.directory/name
        clean=[p for p in selected if p['text'] and not p.get('unsafeImage')]
        if not clean:raise ValueError('No safe source questions: '+identifier)
        signature=hashlib.sha256(json.dumps([[p['sourcePage'],p.get('clip'),p.get('bottom')] for p in clean]).encode()).hexdigest()
        if any('bottom' in p for p in clean):signature='raster-redaction-v1:'+signature
        record=BASE/'compiled-pdf-cache'/(self.book['slug']+'-'+identifier+'.json');record.parent.mkdir(exist_ok=True)
        if out.exists() and record.exists() and record.read_text()==signature:return self.relative+name
        doc=fitz.open()
        for p in clean:
            clip=self.rect(p)
            if clip.height<15:continue
            sheet=doc.new_page(width=clip.width,height=clip.height)
            if 'bottom' in p:
                pixels=self.doc[p['sourcePage']-1].get_pixmap(dpi=170,clip=clip)
                sheet.insert_image(sheet.rect,stream=pixels.tobytes('jpg',jpg_quality=86))
            else:sheet.show_pdf_page(sheet.rect,self.doc,p['sourcePage']-1,clip=clip)
        doc.save(out,garbage=4,deflate=True);doc.close();record.write_text(signature)
        return self.relative+name

def section_parts(pages,skill,variant,count,assets,prefix):
    joined='\n\n'.join(p['text'] for p in pages);offsets=[];at=0
    for p in pages:offsets.append((at,at+len(p['text']),p));at+=len(p['text'])+2
    if skill=='reading' and variant=='academic':pattern=r'(?im)^\s*(?:READING\s*)?PASSAGE\s*([123I])\b'
    else:pattern=r'(?im)^\s*(?:READING\s*)?(?:SECTION|PART)\s*([1-4I]|ONE|TWO|THREE)\b'
    markers=[(0,1)];seen={1}
    for m in re.finditer(pattern,joined):
        label=m[1].upper();n={'I':1,'ONE':1,'TWO':2,'THREE':3}.get(label,int(label) if label.isdigit() else 1)
        if n in seen or n!=max(seen)+1:continue
        # Skill headings carry a real question range or a reference to its source text.
        following=joined[m.end():m.end()+350]
        if not re.search(r'Questions?|Read the',following,re.I):continue
        seen.add(n);markers.append((m.start(),n))
    expected=4 if skill=='listening' else 3
    # Some OCR layouts put a running header on the same line as the section label.
    if len(markers)!=expected:
        for start,end,p in offsets:
            h=structure.head(p,550)
            pat=r'(?:READING\s*PASSAGE|SECTION|PART)\s*([1-4])\b'
            for m in re.finditer(pat,h,re.I):
                n=int(m[1])
                if n==max(seen)+1 and n<=expected:
                    seen.add(n);markers.append((start,n))
        markers.sort()
    if len(markers)!=expected:raise ValueError(f'{prefix}: found {len(markers)} real {skill} parts, expected {expected}')
    parts=[];materials=[];previous=0
    for i,(start,n) in enumerate(markers):
        end=markers[i+1][0] if i+1<len(markers) else len(joined)
        body=source_text(joined[start:end])
        ranges=[(int(a),int(b)) for a,b in re.findall(r'Questions?\s*(\d{1,2})\s*(?:[-–—~]|and|&)\s*(\d{1,2})',body,re.I) if 1<=int(a)<=int(b)<=count]
        maximum=max((b for a,b in ranges),default=0)
        fallback=[10,20,30,count] if skill=='listening' else ([13,26,count] if variant=='academic' else [14,27,count])
        stop=count if i==len(markers)-1 else maximum or fallback[i]
        if stop<=previous or stop>count:raise ValueError(f'{prefix}: invalid printed question range in Part {n}')
        refs=[]
        for a,b,p in offsets:
            if a<end and b>start:
                image=assets.image(p)
                if image and image not in refs:refs.append(image)
        mid=f'{prefix}-part-{n}'
        materials.append({'id':mid,'title':('Part ' if skill=='listening' else 'Passage ' if variant=='academic' else 'Section ')+str(n),'text':body,'referenceImages':refs})
        parts.append({'id':f'{skill}-part-{n}','title':'Part '+str(n),'instructions':f'Questions {previous+1}–{stop}. Follow the source instructions.','materialIds':[mid],'questionIds':[],'start':previous+1,'stop':stop,'text':body})
        previous=stop
    return parts,materials

def source_groups(body):
    matches=list(re.finditer(r'(?im)^\s*Questions?\s*(\d{1,2})(?:\s*(?:[-–—~]|and|&)\s*(\d{1,2}))?',body));groups=[]
    for i,m in enumerate(matches):
        a=int(m[1]);b=int(m[2] or a)
        end=matches[i+1].start() if i+1<len(matches) else len(body)
        groups.append({'start':a,'stop':b,'text':body[m.end():end].strip()})
    return groups

def question_type(context,raw,n):
    text=context['text'];h=text[:2200]
    options=[];kind='text';v=flatten(raw).upper()
    if v in ('TRUE','FALSE') or v in ('NOT GIVEN','NOTGIVEN') and not (re.search(r'\bYES\b',h) and re.search(r'\bNO\b',h)) or not raw and re.search(r'\bTRUE\b',h) and re.search(r'\bFALSE\b',h):
        return 'tfng',['TRUE','FALSE','NOT GIVEN']
    if v in ('YES','NO') or v in ('NOT GIVEN','NOTGIVEN') and re.search(r'\bYES\b',h) and re.search(r'\bNO\b',h) or not raw and re.search(r'\bYES\b',h) and re.search(r'\bNO\b',h):
        return 'ynng',['YES','NO','NOT GIVEN']
    if re.search(r'heading',h,re.I) and (not raw or re.fullmatch(r'[ivx]+',raw,re.I)):
        roman=list(dict.fromkeys(re.findall(r'(?im)^\s*([ivx]{1,5})\s+\w',h)))
        if len(roman)>1:return 'matching',[{'value':v,'text':v} for v in roman]
    if re.search(r'letter|match|which (?:section|paragraph)',h,re.I) and (not raw or re.match(r'^[A-K](?:$|\s|/|\()',raw,re.I)):
        labels=re.findall(r'(?m)^\s*([A-K])[.)]?\s+(\S[^\n]*)',text)
        limit=re.search(r'\bA\s*[-–—]\s*([B-K])\b',h)
        comma=re.search(r'\bA\s*[,，]\s*B\s*(?:[,，]\s*C)?(?:\s*(?:or|,|and)\s*([C-K]))?',h,re.I)
        values=list(dict.fromkeys(v for v,_ in labels))
        if limit:values=[chr(c) for c in range(65,ord(limit[1])+1)]
        elif comma:values=[chr(c) for c in range(65,ord((comma[1] or 'C').upper())+1)]
        if len(values)>1:
            options=[{'value':v,'text':v} for v in sorted(values)]
            kind='choice' if re.search(r'(?:choose|circle) the (?:correct|appropriate) letter',h,re.I) else 'matching'
    return kind,options

def stem_for(body,n):
    m=re.search(rf'(?m)^\s*(?:\({n}\)|{n}[.)]?)(?:\s+|[.:])([^\n]*)',body)
    if m:
        value=flatten(m[1]);value=re.sub(r'^[_.…\s]+','',value)
        if value and len(value)<500 and not re.fullmatch(r'[A-K]',value):return value
    return f'Question {n} · Enter the answer for this numbered item in the source task.'

def objective_section(book,test,skill,pages,assets,key,audio):
    v=book['volume'];variant='general' if test['test'] in ('A','B') or book['variant']=='general' else 'academic'
    count=40
    if v==1:count=([41,41,42,42][int(test['test'])-1] if skill=='listening' else [40,41,38,39][int(test['test'])-1]) if test['test'].isdigit() else 41
    prefix=f'c{v}-{variant}-t{test["test"]}-{skill}'
    parts,materials=section_parts(pages,skill,variant,count,assets,prefix)
    by_number=key.get('answers',{}) if key else {};allquestions=[];keyproblems=[]
    for part in parts:
        contexts=source_groups(part['text'])
        for number in range(part['start'],part['stop']+1):
            possible=[g for g in contexts if g['start']<=number<=g['stop']]
            context=min(possible,key=lambda g:g['stop']-g['start']) if possible else {'start':part['start'],'stop':part['stop'],'text':part['text']}
            row=by_number.get(str(number));raw=row['raw'] if row else ''
            if row:raw=re.sub(r"^[\s_=~—–+,:;‘’\"']+|[\s_=~—–+,:;‘’\"']+$",'',raw).strip()
            if row and key and re.search(r'letter|match|which (?:section|paragraph)',context['text'][:2200],re.I):
                source_row=key['lines'][row['row']] if 'row' in row else {}
                candidate=source_row.get('letterCandidate')
                if candidate and (not re.search(r'[A-Za-z]',raw) or len(raw)<=5 and re.fullmatch(r'[\W\dOo]*[A-Ka-k][\W\d]*',raw)):raw=candidate
            kind,options=question_type(context,raw,number)
            accepted=variants(raw) if row else []
            if options and row:
                letter=re.match(r'^([A-K])(?:\s*\(|$)',raw)
                if letter:accepted=[letter[1]]
                values=[(o if isinstance(o,str) else o['value']).lower() for o in options]
                if not any(a.lower() in values for a in accepted):
                    source_row=key['lines'][row['row']] if 'row' in row else {}
                    candidate=source_row.get('letterCandidate')
                    if candidate and candidate.lower() in values:accepted=[candidate]
            if kind=='tfng':accepted=[{'T':'TRUE','F':'FALSE','NG':'NOT GIVEN','NOTGIVEN':'NOT GIVEN'}.get(a.upper(),a.upper()) for a in accepted]
            if kind=='ynng':accepted=[{'Y':'YES','N':'NO','NG':'NOT GIVEN','NOTGIVEN':'NOT GIVEN'}.get(a.upper(),a.upper()) for a in accepted]
            if not accepted or any(len(a)>180 or re.search(r'Suggested approach|Question|correctly answered',a,re.I) for a in accepted):keyproblems.append(number)
            if options and not any(a.lower() in [(o if isinstance(o,str) else o['value']).lower() for o in options] for a in accepted):
                kind='text';options=[]
            multi=next((g for g in key.get('groups',[]) if g.get('multiple') and number in g['numbers']),None) if key else None
            if multi and options:kind='multi';accepted=[multi['answers']]
            q={'id':prefix+'-q'+str(number),'materialId':part['materialIds'][0],'type':kind,'text':stem_for(context['text'],number),'acceptedAnswers':accepted}
            if options:q['options']=options
            if number==context['start']:q['promptGroup']={'id':prefix+'-context-'+str(context['start']),'title':f'Questions {context["start"]}–{context["stop"]}','text':context['text'],'referenceImages':materials[len([p for p in parts if p['start']<part['start']])]['referenceImages']}
            allquestions.append(q);part['questionIds'].append(q['id'])
        # Preserve unordered choose-two/three numbered slots, including partial credit and duplicate guards.
        for g in contexts:
            size=g['stop']-g['start']+1
            if size not in (2,3,4,5) or not re.search(r'(?:Choose|Circle)\s+(?:TWO|THREE|FOUR|FIVE|2|3)\s+letters',g['text'],re.I):continue
            group=[q for q in allquestions if q['id'] in part['questionIds'] and g['start']<=int(q['id'].rsplit('-q',1)[1])<=g['stop']]
            values=list(dict.fromkeys(a for q in group for a in q['acceptedAnswers']))
            if len(group)==size and len(values)==size and all(q['type'] in ('choice','matching') for q in group):
                for q in group:q['answerGroup']=prefix+f'-group-{g["start"]}-{g["stop"]}';q['acceptedAnswers']=values
    if key:
        for group in key.get('groups',[]):
            numbers=group['numbers'];values=group['answers']
            if len(numbers)<2 or len(set(values))!=len(numbers):continue
            selected=[q for q in allquestions if int(q['id'].rsplit('-q',1)[1]) in numbers]
            if len(selected)!=len(numbers) or len(set(q['materialId'] for q in selected))!=1:continue
            for q in selected:q['answerGroup']=prefix+'-source-group-'+str(numbers[0]);q['acceptedAnswers']=values
    complete=not keyproblems and key is not None and not key.get('ambiguous') and book['volume']!=6
    seconds=math.ceil(audio['seconds'])+120 if skill=='listening' else 3600
    if skill=='listening':materials.append({'id':prefix+'-audio','title':'Complete source Listening recording','text':'','audio':audio['path']})
    section={'id':skill,'skill':skill,'title':skill.title(),'seconds':seconds,'instructions':'Read the original source instructions for each group. Enter each answer in its numbered control.','materials':materials,'questions':allquestions,'parts':[{k:v for k,v in p.items() if k not in ('start','stop','text')} for p in parts]}
    if not complete:
        section['keyStatus']='unavailable';section['sourceNotice']='پاسخ‌ها ذخیره می‌شوند؛ تصحیح خودکار این مهارت تا بازبینی کلید منبع فعال نیست.'
        for q in section['questions']:q.pop('acceptedAnswers',None);q.pop('answerGroup',None)
    return section,{'skill':skill,'count':count,'keyReady':complete,'keyMissing':sorted(set(keyproblems)),'keyAmbiguities':len(key.get('ambiguous',[])) if key else None,'sourcePages':[p['page'] for p in pages]}

def writing_section(book,test,pages,assets):
    text='\n\n'.join(p['text'] for p in pages if p['text']);text=source_text(text)
    split=re.search(r'(?i)(?:WRITING\s*)?TASK\s*2\b',text)
    if not split:raise ValueError(book['slug']+' Test '+test['test']+': source Task 2 missing')
    prompts=[text[:split.start()].strip(),text[split.start():].strip()]
    if any(len(p)<100 for p in prompts):raise ValueError('Incomplete Writing source')
    materials=[];questions=[];parts=[]
    for i,prompt in enumerate(prompts,1):
        mid='writing-task-'+str(i);refs=[assets.image(p) for p in pages if p['text']];refs=list(dict.fromkeys(r for r in refs if r))
        materials.append({'id':mid,'title':'Task '+str(i),'text':prompt,'referenceImages':refs,'assessmentSource':refs[0] if refs else '', 'referenceOpen':i==1 and book['variant']!='general' and test['test'] not in ('A','B')})
        questions.append({'id':mid,'type':'writing','materialId':mid,'text':prompt,'minimumWords':150 if i==1 else 250})
        parts.append({'id':mid,'title':'Task '+str(i),'instructions':'Recommended time: '+('20' if i==1 else '40')+' minutes.','materialIds':[mid],'questionIds':[mid]})
    return {'id':'writing','skill':'writing','title':'Writing','seconds':3600,'instructions':'Complete both tasks. Task 2 carries twice the weight of Task 1.','materials':materials,'questions':questions,'parts':parts}

def spoken_questions(body):
    lines=body.splitlines();questions=[];current=''
    starts=re.compile(r'^(?:[•*+—-]\s*)?(?:\d+[.)]\s*)?(What|How|Do|Does|Did|Have|Has|Would|Will|Is|Are|Can|Should|Which|Who|When|Where|Why|Tell|Could|If|In what|To what)\b',re.I)
    for raw in lines:
        line=re.sub(r'^\s*(?:[•*+—.¢°©-]|e(?=\s+[A-Z]))\s*','',raw).strip()
        line=re.sub(r'^ls\b','Is',line)
        line=re.sub(r'^\d+[.)]\s*','',line)
        if not line or re.search(r'^Example|^Discussion topics?|^The examiner|^other familiar topics|^PART [123]$|^SPEAKING$',line,re.I):continue
        new=bool(starts.match(line))
        if new and current:
            if line.startswith(('Why?','Why not?')):current+=' '+line;continue
            questions.append(flatten(current));current=''
        if new:current=line
        elif current and (not re.search(r'[?\]]$',current) or line.startswith('[')):current+=' '+line
    if current:questions.append(flatten(current))
    return [q for q in questions if len(q)>10]

def speaking_section(book,test,pages,assets):
    text=source_text('\n\n'.join(p['text'] for p in pages))
    cuefile=BASE/'cues'/f'{book["slug"]}-{test["test"]}.json'
    if not re.search(r'PART\s*2',text,re.I) and cuefile.exists():
        cue=json.loads(cuefile.read_text()).get('text','')
        marker=re.search('You will have to talk',text,re.I)
        if marker and re.search('Describe',cue,re.I):text=text[:marker.start()]+'\nPART 2\n'+cue+'\n'+text[marker.start():]
    matches=list(re.finditer(r'(?im)^\s*PART\s*([123I])\b',text))
    if book['volume']<3:
        return {'id':'speaking','skill':'speaking','title':'Speaking · historic source role-play','seconds':900,'instructions':'Historic IELTS role-play source. This is not the current three-part interview format.','materials':[{'id':'historic-cue','title':'Source role-play card','text':text,'referenceImages':[r for p in pages if (r:=assets.image(p))]}],'questions':[{'id':'historic-speaking','materialId':'historic-cue','type':'speaking','text':text}],'parts':[{'id':'historic-role-play','title':'Historic role-play','materialIds':['historic-cue'],'questionIds':['historic-speaking']}]}
    if len(matches)<3 and re.search(r'Describe',text,re.I):
        desc=re.search(r'(?i)Describe',text)
        if desc and not any(m[1]=='2' for m in matches):
            text=text[:desc.start()]+'\nPART 2\n'+text[desc.start():]
            matches=list(re.finditer(r'(?im)^\s*PART\s*([123I])\b',text))
    if len(matches)<3:
        # Some source exports put Part 1 on the same line as a running test title.
        matches=list(re.finditer(r'(?i)\bPART\s*([123])\b',text))
    bypart={}
    for i,m in enumerate(matches):
        n=1 if m[1]=='I' else int(m[1]);end=matches[i+1].start() if i+1<len(matches) else len(text)
        if n not in bypart:bypart[n]=text[m.end():end].strip()
    if set(bypart)!={1,2,3}:raise ValueError(book['slug']+' Test '+test['test']+': incomplete source Speaking parts')
    materials=[];questions=[];parts=[]
    for n in (1,2,3):
        body=bypart[n];mid=f'speaking-part-{n}'
        if n==2:
            cuefile=BASE/'cues'/f'{book["slug"]}-{test["test"]}.json'
            if cuefile.exists() and book['volume']<20:
                recovered=json.loads(cuefile.read_text()).get('text','')
                if re.search(r'Describe',recovered,re.I) and len(recovered)>100:body=recovered
        if n==2:
            # The real cue stays visible; only its printed timing instructions are omitted from the spoken prompt.
            cue=re.sub(r'You will have to talk[^.]*\.','',body,flags=re.I)
            qtexts=[flatten(cue)]
            material_text=body
        else:qtexts=spoken_questions(body);material_text='Answer the source questions for Part '+str(n)+'.'
        if not qtexts:raise ValueError(book['slug']+' Test '+test['test']+f': no printed Speaking questions in Part {n}')
        refs=[assets.image(p) for p in pages if p['text']]
        materials.append({'id':mid,'title':'Part '+str(n),'text':material_text,'referenceImages':list(dict.fromkeys(r for r in refs if r))})
        ids=[]
        for i,prompt in enumerate(qtexts,1):
            qid=mid+'-q'+str(i);ids.append(qid);questions.append({'id':qid,'materialId':mid,'type':'speaking','text':prompt})
        parts.append({'id':mid,'title':'Part '+str(n),'instructions':'60 seconds preparation, then up to 120 seconds response.' if n==2 else 'Up to five minutes shared across this part.','materialIds':[mid],'questionIds':ids})
    return {'id':'speaking','skill':'speaking','title':'Speaking','seconds':840,'instructions':'Follow all three parts. Part 2 has one minute preparation and up to two minutes response.','materials':materials,'questions':questions,'parts':parts}

def source_transcripts(book):
    if book['volume'] in (4,6,21):return {}
    pages=json.loads((BASE/'normalized'/(book['slug']+'.json')).read_text())
    end=151 if book['volume']==8 else book['keyStart']
    text=source_text('\n\n'.join(p['text'] for p in pages[book['scriptStart']-1:end-1]))
    markers=list(re.finditer(r'(?im)^\s*(?:SECTION|PART)\s*([1-4I])\b',text))
    if len(markers)!=16:return {}
    numbers=[1 if m[1]=='I' else int(m[1]) for m in markers]
    if numbers!=[1,2,3,4]*4:return {}
    result={}
    for test in range(4):
        result[test+1]=[]
        for part in range(4):
            i=test*4+part;start=markers[i].end();stop=markers[i+1].start() if i+1<len(markers) else len(text)
            body=text[start:stop].strip()
            if not body: return {}
            result[test+1].append({'partId':'listening-part-'+str(part+1),'title':'Part '+str(part+1),'text':body,'audio':f'/exam-assets/cambridge{book["volume"]}/test-{test+1}-listening.mp3','start':0})
    return result

def compile_bank():
    books=json.loads((BASE/'book-structure.json').read_text());downloads={p['file']:p for p in json.loads((BASE/'pdf-downloads.json').read_text())}
    audiodownloads={p['volume']:p for p in json.loads((BASE/'audio-downloads.json').read_text())}
    audio={(p['volume'],p['test']):p for p in json.loads((BASE/'compiled-audio.json').read_text())}
    keys={(p['slug'],p['test'],p['skill']):p for p in json.loads((BASE/'parsed-keys.json').read_text())}
    bank=[];report=[];failures=[]
    for book in books:
        if book['slug']=='cambridge-21-academic':continue
        raw=json.loads((BASE/'normalized'/(book['slug']+'.json')).read_text());pages=[public_page(p) for p in raw];assets=Assets(book,pages)
        rows=[(t,'general' if book['variant']=='general' else 'academic') for t in book['tests']]+[(t,'general') for t in book['general']]
        if book['volume']<11 and not book['general']:report.append({'book':book['slug'],'exam':'IELTS General Training','status':'source_missing','reason':'The supplied shared PDF contains no General Training question section.'})
        for test,variant in rows:
            v=book['volume'];testid=f'cambridge-{v}-{variant}-test-{test["test"].lower()}';sections=[];audit=[]
            try:
                if test.get('listening') and not (v==2 and test['test']=='2'):
                    selected=[p for p in pages[test['listening']-1:test['reading']-1] if p['text']]
                    # Inline keys in the republished General 21 source are private, not source materials.
                    selected=[p for p in selected if not PRIVATE_BOUNDARY.match(source_text(raw[p['page']-1]['text']))]
                    section,entry=objective_section(book,test,'listening',selected,assets,keys.get((book['slug'],test['test'],'listening')),audio[(v,test['audioTest'])]);sections.append(section);audit.append(entry)
                if not test.get('reading') or not test.get('writing'):raise ValueError('Missing real Reading/Writing source boundary')
                selected=[p for p in pages[test['reading']-1:test['writing']-1] if p['text']]
                section,entry=objective_section(book,test,'reading',selected,assets,keys.get((book['slug'],test['test'],'reading')),{});sections.append(section);audit.append(entry)
                after_w=(test.get('speaking') or test['end']+1)-1
                selected=[p for p in pages[test['writing']-1:after_w] if p['text']]
                sections.append(writing_section(book,test,selected,assets))
                if test.get('speaking'):sections.append(speaking_section(book,test,[p for p in pages[test['speaking']-1:test['end']] if p['text']],assets))
                title=f'Cambridge IELTS {v} '+('Academic' if variant=='academic' else 'General Training')
                source=downloads[book['slug']+'.pdf']
                selected=[p for p in pages[(test.get('listening') or test['reading'])-1:test['end']] if p['text']]
                url=assets.paper(variant+'-test-'+test['test'].lower(),selected)
                paper={'id':testid,'exam':'IELTS Academic' if variant=='academic' else 'IELTS General Training','title':title+' · Test '+test['test'],'collection':title,'sourceUrl':url,'permissionConfirmed':True,'provenance':{'source':'Files supplied by the project owner for this import.','sourcePdfUrl':source['url'],'sourcePdfSha256':source['sha256'],'sourceAudioZipSha256':audiodownloads[v]['sha256'],'sourceTestLabel':test['test'],'sourceQuestionPages':[p['page'] for p in selected],'sourceKeyPages':sorted(set(n for skill in ('listening','reading') for n in keys.get((book['slug'],test['test'],skill),{}).get('pages',[]))),'sourceText':'pdf-native or local OCR; source page references retained','importVersion':25},'sections':sections}
                if v==2 and variant=='academic' and test['test']=='2':
                    paper['sourceNotice']='بخش چهارم لیسنینگ در PDF ارسالی جلد ۲ وجود ندارد؛ این تست فعلاً ریدینگ، رایتینگ و اسپیکینگ دارد.'
                    paper['provenance']['missingSourceSkills']=['listening']
                bank.append(paper);report.append({'id':testid,'book':book['slug'],'status':'interactive','skills':[{'skill':s['skill'],'count':len(s['questions']),'keyStatus':s.get('keyStatus','available')} for s in sections],'objectiveAudit':audit})
                print('Built',testid,[(s['skill'],len(s['questions']),s.get('keyStatus','ready')) for s in sections],flush=True)
            except Exception as e:
                failures.append({'id':testid,'book':book['slug'],'error':str(e)});print('BLOCKED',testid,str(e),flush=True)
        assets.doc.close()
    # Keep the previously reviewed Cambridge 21 Academic pack byte-for-byte unchanged.
    original=(ROOT/'content'/'cambridge21-academic.mjs').read_text();existing=json.loads(original.split('export default ',1)[1].strip().removesuffix(';'))
    transcripts={}
    for book in books:
        if book['variant']=='general':continue
        transcripts[book['volume']]=source_transcripts(book)
    for paper in bank:
        volume=int(re.search(r'cambridge-(\d+)-',paper['id'])[1]);label=paper['provenance']['sourceTestLabel']
        if not label.isdigit():continue
        index=int(label)-4 if volume==12 else int(label)
        section=next((s for s in paper['sections'] if s['skill']=='listening'),None)
        if section and index in transcripts.get(volume,{}):section['transcripts']=copy.deepcopy(transcripts[volume][index])
    for paper in bank:
        if paper['exam']!='IELTS General Training' or paper['provenance']['sourceTestLabel'] in ('A','B'):continue
        match=re.search(r'cambridge-(\d+)-',paper['id']);v=int(match[1]);test=paper['provenance']['sourceTestLabel']
        academic=next((p for p in (existing if v==21 else bank) if p['id']==f'cambridge-{v}-academic-test-{test}'),None)
        if not academic:continue
        canonical=next((s for s in academic['sections'] if s['skill']=='listening'),None)
        target=next((s for s in paper['sections'] if s['skill']=='listening'),None)
        if canonical and target and (v==21 or target.get('keyStatus')=='unavailable' and canonical.get('keyStatus')!='unavailable'):
            paper['sections'][paper['sections'].index(target)]=copy.deepcopy(canonical);paper['provenance']['sharedListeningFrom']=academic['id']
        if v==21 and not any(s['skill']=='speaking' for s in paper['sections']):
            paper['sections'].append(copy.deepcopy(next(s for s in academic['sections'] if s['skill']=='speaking')));paper['provenance']['sharedSpeakingFrom']=academic['id']
    (ROOT/'content'/'cambridge-sources.mjs').write_text('// Server-only source questions and extracted printed keys. Never copy to public.\nexport default '+json.dumps(bank,ensure_ascii=False,separators=(',',':'))+';\n')
    result={'version':25,'sourcePdfs':len(downloads),'sourceAudioArchives':len(audiodownloads),'newInteractiveTests':len(bank),'previousReviewedTests':len(existing),'totalInteractiveTests':len(bank)+len(existing),'sourceFailures':failures,'sources':report}
    for row in result['sources']:
        p=next((p for p in bank if p['id']==row.get('id')),None)
        if p:row['skills']=[{'skill':s['skill'],'count':len(s['questions']),'keyStatus':s.get('keyStatus','available')} for s in p['sections']]
    (ROOT/'content'/'cambridge-import-audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
    print(json.dumps({k:v for k,v in result.items() if k!='sources'},ensure_ascii=False),flush=True)

if __name__=='__main__':compile_bank()
