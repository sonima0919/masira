#!/usr/bin/env python3
"""Read only printed key regions. Missing/ambiguous rows remain missing, never solved."""
import concurrent.futures,csv,io,json,os,pathlib,re,subprocess
import fitz
ROOT=pathlib.Path(__file__).resolve().parent.parent
BASE=ROOT/'sources'

def key_jobs(books):
    jobs=[]
    for book in books:
        slug=book['slug'];v=book['volume'];variant=book['variant'];start=151 if v==8 else book['keyStart']
        if v==21 and variant=='academic':continue
        if v==1:
            for test in range(1,5):
                jobs.append((slug,str(test),'listening',[136+(test-1)*4]))
                jobs.append((slug,str(test),'reading',list(range(137+(test-1)*4,140+(test-1)*4))))
            jobs.append((slug,'A','reading',[152,153,154]))
        elif v==6:continue # The supplied single-page key has omissions and contradictory ranges.
        elif v<20:
            for i,test in enumerate(book['tests']):
                jobs.append((slug,test['test'],'listening',[start+i*2]))
                jobs.append((slug,test['test'],'reading',[start+i*2+1]))
            if variant=='shared':
                for i,test in enumerate(book['general']):jobs.append((slug,test['test'],'reading',[start+8+i]))
        elif v==20:
            pages=json.loads((BASE/'normalized'/(slug+'.json')).read_text())
            for i,p in enumerate(pages):
                m=re.match(r'^\s*(LISTENING|READING)\s*TEST\s*([1-4])',p['text'],re.I)
                if not m:continue
                skill=m[1].lower();a=i+1;b=a
                if skill=='reading':
                    while b<len(pages) and not re.match(r'^\s*(LISTENING|READING)\s*TEST\s*([1-4])',pages[b]['text'],re.I):b+=1
                jobs.append((slug,m[2],skill,list(range(a,b+1))))
        else:
            pages=json.loads((BASE/'normalized'/(slug+'.json')).read_text())
            for i,test in enumerate(book['tests']):
                upper=book['tests'][i+1]['listening']-1 if i+1<len(book['tests']) else len(pages)
                for skill,a,b in [('listening',test['listening'],test['reading']-1),('reading',test['reading'],test['writing']-1)]:
                    selected=[p['page'] for p in pages[a-1:b] if re.search(r'ANSWER\s*KEY',p['text'],re.I)]
                    if selected:
                        last=selected[-1]
                        while last<b and re.search(r'^\s*(?:\d{1,2}[.)]?\s+|Part\s+[1-4]|Questions)',pages[last]['text'],re.I):last+=1
                        jobs.append((slug,test['test'],skill,list(range(selected[0],last+1))))
    return jobs

def ocr_lines(page,clip):
    pix=page.get_pixmap(dpi=280,clip=clip)
    r=subprocess.run(['tesseract','stdin','stdout','-l','eng','--psm','6','tsv'],input=pix.tobytes('png'),capture_output=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'},check=True)
    groups={}
    for word in csv.DictReader(io.StringIO(r.stdout.decode()),delimiter='\t',quoting=csv.QUOTE_NONE):
        if not word.get('text','').strip() or float(word['conf'])<0:continue
        key=tuple(word[k] for k in ('block_num','par_num','line_num'))
        groups.setdefault(key,[]).append(word)
    result=[]
    for ws in groups.values():
        kept=[]
        for w in ws:
            if kept:
                prev=kept[-1]
                gap=int(w['left'])-int(prev['left'])-int(prev['width'])
                if gap>2.8*max(int(prev['height']),int(w['height'])) and len(kept)>=2:break
            kept.append(w)
        result.append({'text':' '.join(w['text'] for w in kept),'confidence':sum(float(w['conf']) for w in kept)/len(kept),'words':[{**w,'left':int(w['left']),'top':int(w['top']),'width':int(w['width']),'height':int(w['height'])} for w in kept],'clip':list(clip),'scale':pix.width/clip.width})
    return result

def native_lines(page,clip):
    words=page.get_text('words',clip=clip)
    groups=[]
    for word in sorted(words,key=lambda w:(round(w[1]/3),w[0])):
        cy=(word[1]+word[3])/2
        row=next((r for r in reversed(groups[-3:]) if abs(r[0]-cy)<3),None)
        if row:row[1].append(word)
        else:groups.append([cy,[word]])
    return [{'text':' '.join(w[4] for w in sorted(ws,key=lambda w:w[0])),'confidence':100} for _,ws in sorted(groups)]

def raw_key(job):
    slug,test,skill,numbers=job;out=BASE/'keys-v3'/(slug+'-'+test+'-'+skill+'.json')
    if out.exists():
        cached=json.loads(out.read_text())
        if cached['pages']==numbers:return cached
    pages=json.loads((BASE/'normalized'/(slug+'.json')).read_text());rows=[]
    with fitz.open(BASE/(slug+'.pdf')) as doc:
        for number in numbers:
            p=pages[number-1];page=doc[p['sourcePage']-1];clip=fitz.Rect(p.get('clip',list(page.rect)))
            score=[line['bbox'][1] for line in p['lines'] if re.search(r'If you score',line['text'],re.I)]
            if score:clip.y1=min(score)-3
            # Cambridge 20's republished table adds explanation columns; these are not key alternatives.
            if slug.startswith('cambridge-20') and skill=='reading':
                labels=[w for w in page.get_text('words') if re.search(r'Explanation|Reference',w[4],re.I)]
                clip.x1=min(w[0] for w in labels)-4 if labels else page.rect.width*.26
                subdivisions=[clip]
            elif slug.startswith('cambridge-21'):subdivisions=[clip]
            elif slug.startswith('cambridge-01') and skill=='reading':subdivisions=[clip] # source tables need a dedicated audit
            else:
                middle=clip.x0+clip.width*.46
                subdivisions=[fitz.Rect(clip.x0,clip.y0,middle,clip.y1),fitz.Rect(middle,clip.y0,clip.x1,clip.y1)]
            for region in subdivisions:
                lines=native_lines(page,region) if p['method']=='pdf' else ocr_lines(page,region)
                rows.extend([{**line,'page':number} for line in lines])
    result={'slug':slug,'test':test,'skill':skill,'pages':numbers,'lines':rows}
    out.parent.mkdir(exist_ok=True);out.write_text(json.dumps(result,ensure_ascii=False,indent=2));return result

def parse_rows(result):
    rows=[dict(r) for r in result['lines']];answers={};groups=[];ambiguous=[];expected=1
    for i,row in enumerate(rows):
        if re.fullmatch(r'\d{1,2}',row['text'].strip()) and 1<=int(row['text'])<=42:
            following=rows[i+1]['text'].strip() if i+1<len(rows) else ''
            previous=rows[i-1]['text'].strip() if i else ''
            if re.match(r'^[A-K]\s*\(',previous):row['text']+=' '+previous
            elif following and not re.match(r'^(?:\d|Questions?|Section|Reading|Passage|Part|If|TEST)',following,re.I):row['text']+=' '+following

    def tidy(value):
        return re.sub(r"^[\s_=~—–+,:;‘’\"'®]+|[\s_=~—–+,:;‘’\"'®]+$",'',value).strip()
    def single_letter(value):
        value=tidy(value)
        m=re.fullmatch(r'[8€¢4~—–=+]*([A-Ka-k])(?:[a-k])?',value)
        if m and (len(value)==1 or value[-1].upper()==m[1].upper()):return m[1].upper()
        return None
    for i,row in enumerate(rows):
        line=row['text'].strip()
        line=re.sub(r'^[•*]\s*','',line)
        m=re.match(r'^(\d{1,3})(?:\s*(?:&|and|[-–—])\s*(\d{1,2}))?[.)°*,:s=_—~+]*\s*(\S.*)$',line,re.I)
        if not m:
            glued=re.fullmatch(r'(\d{1,2})[=~]*([A-Ka-k])',line)
            if glued:m=re.match(r'^(\d+)(?:\s*(&)\s*(\d+))?\s+(.*)$',glued[1]+' '+glued[2]) if False else re.match(r'^(\d+)(?:(ZZ))?\s+(.*)$',glued[1]+' '+glued[2])
        if not m:continue
        a=int(m[1]);b=int(m[2] or m[1]);value=tidy(m[3])
        if not re.search(r'[A-Za-z0-9]',value) and row.get('letterCandidate'):value=row['letterCandidate']
        if re.search(r'Questions?|minutes?|marks?|correctly answered|order to',value,re.I):continue
        if not 1<=a<=b<=42:continue
        if re.search(r'^(?:IN\s*)?(?:ANY|EITHER)\s*ORDER|^IN$',value,re.I):
            collected=[]
            inline=value.split(';',1)[1] if ';' in value else ''
            if inline:collected.extend(re.findall(r'\b[A-K]\b',inline))
            for nextrow in rows[i+1:i+10]:
                v=tidy(nextrow['text'])
                letter=single_letter(v)
                if re.search(r'^(?:IN\s*)?(?:ANY|EITHER)\s*ORDER',v,re.I):continue
                if re.match(r'^(?:\d|Question|Section|Reading|Passage|Part|If|TEST)',v,re.I):break
                if letter:collected.append(letter)
                elif re.match(r'^[A-K]\s*(?://|/)',v):collected.append(v[0])
                elif v and len(v)<100 and re.search(r'[A-Za-z]',v):collected.append(v)
                elif collected:break
                if b>a and len(collected)>=b-a+1:break
            collected=list(dict.fromkeys(collected))
            if (b>a and len(collected)==b-a+1) or (a==b and 2<=len(collected)<=5):
                for n in range(a,b+1):answers[str(n)]={'raw':' / '.join(collected),'confidence':row['confidence'],'page':row['page'],'row':i}
                groups.append({'numbers':list(range(a,b+1)),'answers':collected,'multiple':a==b});expected=max(expected,b+1);continue
            ambiguous.append(line);continue
        value=re.sub(r'\s*\((?:in\s+)?(?:any|either)\s+order\)\s*$','',value,flags=re.I).strip()
        if b>a:
            tokens=value.split()
            if len(tokens)==b-a+1 and all(re.fullmatch(r'[A-K]|[ivx]+|TRUE|FALSE|YES|NO|NG|NOTGIVEN',t,re.I) for t in tokens):
                for n,v in zip(range(a,b+1),tokens):answers[str(n)]={'raw':v,'confidence':row['confidence'],'page':row['page'],'row':i}
                expected=max(expected,b+1);continue
            if not re.search(r'you|acceptable|score|skimming|Matching|summary|table|headings',value,re.I):ambiguous.append(line)
            continue
        if value.lower() in ('in','either','any','order') or not re.search(r'[A-Za-z0-9£$]',value):continue
        if str(a) in answers and answers[str(a)]['raw']!=value:
            if a<expected:continue
            ambiguous.append(f'{a}: {answers[str(a)]["raw"]} <> {value}');continue
        answers[str(a)]={'raw':value,'confidence':row['confidence'],'page':row['page'],'row':i}
        expected=max(expected,a+1)
    return {**result,'answers':answers,'groups':groups,'ambiguous':ambiguous,'missing':[n for n in range(1,41) if str(n) not in answers]}

if __name__=='__main__':
    books=json.loads((BASE/'book-structure.json').read_text());jobs=key_jobs(books)
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results=[parse_rows(x) for x in pool.map(raw_key,jobs)]
    (BASE/'parsed-keys.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
    for r in results:print(r['slug'],r['test'],r['skill'],len(r['answers']),'missing',','.join(map(str,r['missing'])),'ambiguous',len(r['ambiguous']),flush=True)
