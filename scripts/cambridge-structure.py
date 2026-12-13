#!/usr/bin/env python3
"""Locate actual tests and skill spans. Never infer a missing General test."""
import json,pathlib,re
ROOT=pathlib.Path(__file__).resolve().parent.parent
BASE=ROOT/'sources'
def flat(t):
    t=re.sub(r'\s+',' ',t)
    for word in ('LISTENING','READING','WRITING','SECTION','SPEAKING','TASK'):
        t=re.sub(r'\b'+r'\s*'.join(word)+r'\b',word,t,flags=re.I)
    return t
def head(p,n=900):return flat(p['text'])[:n]
def listening(p):
    h=head(p)
    return bool(re.search(r'(?:S?ECTION|PART)\s*[1Il](?:4)?\s*[:;.]?\s*Questions?\s*[1Il]\s*[-–—]\s*(?:10|[1-9])',h,re.I) and not re.search(r'READING|GENERAL TRAINING',h[:250],re.I) or re.search(r'IELTS Listening Test [1-4]',h,re.I))
def reading(p):
    h=head(p,1000)
    return bool(re.search(r'READING\s*PASSAGE\s*[1Il]\b',h,re.I) or re.search(r'(?:READING\s*)?SECTION\s*[1Il]\b',h[:250],re.I) and re.search(r'Read the (?:text|texts|information)|READING|Look at the',h,re.I))
def writing(p):return bool(re.search(r'WRITING\s*(?:TASK|TASE)\s*(?:[1Il](?:4)?|(?=You should))|IELTS Writing Practice [1-4]',head(p,500),re.I))
def speaking(p):
    h=head(p)
    return bool(re.search(r'CANDIDATE.{0,3}S\s*CUE|candidate is to find out|(?:SPEAKING\s*)?PART\s*[1Il]\b.*(?:examiner|Why|PART 2)',h,re.I))

def infer(slug,pages):
    volume=int(slug.split('-')[1]);variant=slug.split('-')[-1];total=len(pages)
    # Audioscripts and the separate printed answer bank delimit source questions.
    script_candidates=[p['page'] for p in pages if p['page']>total*.45 and re.search(r'(?:Audio\s*scripts?|Tape\s*scripts?)',head(p,120),re.I)]
    script_start=min(script_candidates,default=total+1)
    key_candidates=[p['page'] for p in pages if p['page']>total*.58 and re.search(r'Answer\s*keys?|^Answers\b|^LISTENING TEST\s*[1-4]',head(p,180),re.I)]
    key_start=min(key_candidates,default=total+1)
    boundary=min(script_start,key_start,total+1)
    candidates=[p['page'] for p in pages if 1<p['page']<boundary and listening(p)]
    # First four are the four source listening papers. Avoid interpreting General Reading as Listening.
    starts=[]
    for n in candidates:
        if not starts or n-starts[-1]>10:starts.append(n)
        if len(starts)==4:break
    fixed={1:[18,40,60,81],2:[2,25,47,69],3:[12,34,58,80],4:[4,28,53,77],5:[11,33,56,79],6:[5,28,50,73],7:[10,33,56,81],8:[9,32,55,80],9:[2,25,48,71],10:[11,34,58,81]}
    if volume in fixed:starts=fixed[volume]
    if volume==11:starts=[12,35,57,80] if variant=='general' else [10,33,57,80]
    if volume==18 and variant=='general':starts=[11,33,58,81]
    if volume==14:starts=[10,33,54,77] if variant=='general' else [10,32,53,75]
    if volume==13:starts=[11,32,54,76] if variant=='general' else [11,33,55,77]
    tests=[]
    if volume==21 and variant=='general':
        return {'slug':slug,'volume':volume,'variant':variant,'pageCount':total,'scriptStart':total+1,'keyStart':10,'tests':[{'test':str(i+1),'audioTest':i+1,'listening':l,'reading':r,'writing':w,'speaking':None,'end':e} for i,(l,r,w,e) in enumerate([(5,12,21,23),(24,31,43,45),(46,54,66,68),(69,75,87,89)])],'general':[]}
    for i,start in enumerate(starts):
        end=starts[i+1]-1 if i+1<len(starts) else boundary-1
        region=pages[start-1:end]
        r=next((p['page'] for p in region if p['page']>start and reading(p)),None)
        w=next((p['page'] for p in region if r and p['page']>r and writing(p)),None)
        if not w and r:
            w2=next((p['page'] for p in region if p['page']>r and re.search('WRITING TASK 2',head(p,350),re.I)),None)
            if w2:w=w2-1
        sp=next((p['page'] for p in region if w and p['page']>w and speaking(p)),None)
        # One file places answer pages in between its listening, reading and writing.
        if volume==21 and variant=='general':
            r=next((p['page'] for p in region if re.search(r'IELTS General Reading Test',head(p,150),re.I)),r)
        title=re.search(r'\bTEST\s*([1-8])\b',head(pages[start-1],300),re.I)
        tests.append({'test':title[1] if title else str(i+1),'audioTest':i+1,'listening':start,'reading':r,'writing':w,'speaking':sp,'end':end})
    gt=[]
    if volume<11 and tests and tests[-1]['speaking']:
        sp=tests[-1]['speaking']
        gtstarts={1:[100],2:[91,105],3:[104,118],5:[102,115],7:[104,117],8:[103,116],9:[96,110],10:[105,118]}.get(volume,[])
        if gtstarts:tests[-1]['end']=gtstarts[0]-1
        for i,start in enumerate(gtstarts):
            end=gtstarts[i+1]-1 if i+1<len(gtstarts) else boundary-1
            w=next((p['page'] for p in pages[start-1:end] if writing(p)),None)
            gt.append({'test':chr(65+i),'reading':start,'writing':w,'end':end})
    return {'slug':slug,'volume':volume,'variant':variant,'pageCount':total,'scriptStart':script_start,'keyStart':key_start,'tests':tests,'general':gt}

if __name__=='__main__':
    result=[]
    for path in sorted((BASE/'normalized').glob('*.json')):
        info=infer(path.stem,json.loads(path.read_text()));result.append(info)
        print(path.stem,'scripts',info['scriptStart'],'key',info['keyStart'],'tests',[(t['test'],t['listening'],t['reading'],t['writing'],t['speaking'],t['end']) for t in info['tests']],'GT',info['general'])
    (BASE/'book-structure.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
