#!/usr/bin/env python3
"""Recover boxed cue cards which page-layout OCR can treat as illustrations."""
import concurrent.futures,json,os,pathlib,re,subprocess
import fitz
ROOT=pathlib.Path(__file__).resolve().parent.parent
BASE=ROOT/'sources'
def read_cue(task):
    book,test=task;out=BASE/'cues'/f'{book["slug"]}-{test["test"]}.json'
    if out.exists():
        cached=json.loads(out.read_text())
        if re.search(r'Describe',cached.get('text',''),re.I) and cached.get('cropVersion')==2:return cached
    pages=json.loads((BASE/'normalized'/(book['slug']+'.json')).read_text())
    p=pages[test['speaking']-1]
    labels={}
    for row in p['lines']:
        m=re.search(r'P\s*A\s*R\s*T\s*([123Il])\b',row['text'],re.I)
        if m:labels[1 if m[1] in ('I','l','i') else int(m[1])]=row['bbox']
    if 2 not in labels and 3 in labels:
        timing=[r['bbox'] for r in p['lines'] if re.search('You will have to talk',r['text'],re.I)]
        if timing:labels[2]=[0,timing[0][1]-65,0,timing[0][1]-60]
    if 2 not in labels or 3 not in labels:return {'slug':book['slug'],'test':test['test'],'error':'Cue boundaries require review'}
    with fitz.open(BASE/(book['slug']+'.pdf')) as doc:
        page=doc[p['sourcePage']-1]
        top=labels[2][3]+3;bottom=labels[3][1]-5
        clip=fitz.Rect(page.rect.width*.035,top,page.rect.width*.65,bottom)
        pix=page.get_pixmap(dpi=250,clip=clip)
        r=subprocess.run(['tesseract','stdin','stdout','-l','eng','--psm','6'],input=pix.tobytes('png'),capture_output=True,check=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'})
        text=r.stdout.decode().strip()
    result={'slug':book['slug'],'test':test['test'],'text':text,'sourcePage':p['sourcePage'],'clip':list(clip),'cropVersion':2}
    out.parent.mkdir(exist_ok=True);out.write_text(json.dumps(result,ensure_ascii=False,indent=2));return result
if __name__=='__main__':
    books=json.loads((BASE/'book-structure.json').read_text())
    tasks=[(b,t) for b in books if 3<=b['volume']<=20 for t in b['tests'] if t.get('speaking')]
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:rows=list(pool.map(read_cue,tasks))
    (BASE/'cue-cards.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
    print('Recovered',sum('text' in r for r in rows),'/',len(rows),'cue cards',flush=True)
