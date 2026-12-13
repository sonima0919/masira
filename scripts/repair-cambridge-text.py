#!/usr/bin/env python3
"""OCR the prompt region when a coloured source box was omitted by layout analysis."""
import csv,io,json,os,pathlib,re,subprocess
import fitz
ROOT=pathlib.Path(__file__).resolve().parent.parent;BASE=ROOT/'sources'
for book in json.loads((BASE/'book-structure.json').read_text()):
    if book['volume']==21:continue
    pages=json.loads((BASE/'normalized'/(book['slug']+'.json')).read_text())
    for test in book['tests']+book['general']:
        if not test.get('writing'):continue
        p=pages[test['writing']-1]
        if len(p['text'])>=250:continue
        with fitz.open(BASE/(book['slug']+'.pdf')) as doc:
            page=doc[p['sourcePage']-1];clip=fitz.Rect(0,0,page.rect.width,page.rect.height*.46);pix=page.get_pixmap(dpi=250,clip=clip)
            r=subprocess.run(['tesseract','stdin','stdout','-l','eng','--psm','6','tsv'],input=pix.tobytes('png'),capture_output=True,check=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'})
            groups={}
            for w in csv.DictReader(io.StringIO(r.stdout.decode()),delimiter='\t',quoting=csv.QUOTE_NONE):
                if not w.get('text','').strip() or float(w['conf'])<0:continue
                groups.setdefault(tuple(w[k] for k in ('block_num','par_num','line_num')),[]).append(w)
            lines=[]
            for ws in groups.values():
                x=min(int(w['left']) for w in ws);y=min(int(w['top']) for w in ws);right=max(int(w['left'])+int(w['width']) for w in ws);bottom=max(int(w['top'])+int(w['height']) for w in ws)
                lines.append({'text':' '.join(w['text'] for w in ws),'bbox':[x/pix.width*clip.width,y/pix.height*clip.height,right/pix.width*clip.width,bottom/pix.height*clip.height],'confidence':sum(float(w['conf']) for w in ws)/len(ws)})
        result={**p,'method':'ocr','text':'\n'.join(l['text'] for l in lines),'lines':lines,'recoveredPromptBox':True}
        target=BASE/'extracted'/book['slug']/f'{p["sourcePage"]:03d}.json';target.write_text(json.dumps(result,ensure_ascii=False));print('Recovered prompt',book['slug'],test['test'],flush=True)
