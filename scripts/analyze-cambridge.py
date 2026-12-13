#!/usr/bin/env python3
"""Normalize source spreads and locate real skill/key boundaries before compilation."""
import json,pathlib,re,fitz
ROOT=pathlib.Path(__file__).resolve().parent.parent
BASE=ROOT/'sources'

def clean(text):
    text=re.sub(r'(?:https?://)?(?:www\.)?zandienglish\.ir|https?://t\.me/\S+|Telegram:\s*@\w+','',text,flags=re.I)
    return text.replace('\x00','').strip()

def pages_for(path):
    extracted=BASE/'extracted'/path.stem
    result=[]
    with fitz.open(path) as doc:
        if len(list(extracted.glob('*.json')))!=len(doc):return None
        for index,page in enumerate(doc):
            if page.rect.width/page.rect.height>1.12:
                for half in (0,1):
                    split=page.rect.width*.47
                    rect=fitz.Rect(0 if half==0 else split,0,split if half==0 else page.rect.width,page.rect.height)
                    lines=[]
                    for block in page.get_text('dict',clip=rect)['blocks']:
                        for line in block.get('lines',[]):
                            t=''.join(s['text'] for s in line['spans']).strip()
                            if t:lines.append({'text':t,'bbox':line['bbox'],'confidence':100})
                    result.append({'page':len(result)+1,'sourcePage':index+1,'clip':list(rect),'text':clean(page.get_text(clip=rect,sort=True)),'lines':lines,'method':'pdf','width':rect.width,'height':rect.height})
            else:
                p=json.loads((extracted/f'{index+1:03d}.json').read_text());p['sourcePage']=index+1;p['text']=clean(p['text']);result.append(p)
    return result

def analyze(pages,volume,variant):
    markers=[]
    for p in pages:
        text=p['text'];h=re.sub(r'\s+',' ',text)[:650]
        tests=re.findall(r'\b(?:PRACTICE\s+)?TEST\s*([1-8AB])\b',h,re.I)
        kinds=[]
        if re.search(r'(?:SECTION|PART)\s*[1Il]\s*[:;.]?\s*Questions?\s*[1Il]\s*[-–—]',h,re.I):kinds.append('L1' if variant!='general' or re.search('LISTEN|notes|table|form',h,re.I) else 'R1?')
        if re.search(r'READING\s*PASSAGE\s*[1Il]\b',h,re.I) or re.search(r'^\s*(?:Test\s*\w+\s*)?(?:X?READINGX?\s*)(?:SECTION\s*[1Il])?',h,re.I):kinds.append('R1')
        if re.search(r'WRITING\s*TASK\s*[1Il]\b|WRITING\s*PRACTICE\s*\d+',h,re.I):kinds.append('W1')
        if re.search(r'WRITING\s*TASK\s*2\b',h,re.I):kinds.append('W2')
        if re.search(r'\bSPEAKING\b|CANDIDATE.?S\s*CUE',h[:350],re.I) and p['page']>10:kinds.append('S')
        if re.search(r'ANSWER\s*KEY|^Answers\s|LISTENING\s*TEST\s*\d',h,re.I) and p['page']>len(pages)*.6:kinds.append('KEY')
        if re.search(r'^\s*(?:[\w ]{0,15})?(?:AUDIOSCRIPTS?|TAPESCRIPTS?)\b',h,re.I) and p['page']>30:kinds.append('SCRIPTS')
        if re.search(r'\bGENERAL\s*TRAINING\b',h,re.I) and volume<11 and 30<p['page']<len(pages)*.8:kinds.append('GT')
        if kinds:markers.append({'page':p['page'],'kind':kinds,'test':tests[:2],'head':h[:180]})
    return markers

if __name__=='__main__':
    out=BASE/'normalized';out.mkdir(exist_ok=True)
    report={}
    for path in sorted(BASE.glob('*.pdf')):
        pages=pages_for(path)
        if pages is None:continue
        volume=int(path.name.split('-')[1]);variant=path.stem.split('-')[-1]
        (out/(path.stem+'.json')).write_text(json.dumps(pages,ensure_ascii=False))
        markers=analyze(pages,volume,variant);report[path.stem]={'pages':len(pages),'markers':markers}
        print('\n'+path.stem+' ('+str(len(pages))+')')
        for m in markers:print(m['page'],','.join(m['kind']),','.join(m['test']),m['head'][:110])
    (BASE/'structure-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
