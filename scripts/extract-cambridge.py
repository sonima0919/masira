#!/usr/bin/env python3
"""Extract native text or local OCR, retaining page coordinates/confidence for review."""
import concurrent.futures, csv, io, json, os, pathlib, re, subprocess, time, sys
import fitz

ROOT=pathlib.Path(__file__).resolve().parent.parent
OUT=ROOT/'sources'/'extracted'

def extract(task):
    filename,index=task;path=pathlib.Path(filename);dest=OUT/path.stem/f'{index+1:03d}.json'
    if dest.exists() and '--force' not in sys.argv and '\\t' not in dest.read_text():return 'cached'
    with fitz.open(path) as doc:
        page=doc[index];body=page.get_text(sort=True)
        clean=re.sub(r'www\.zandienglish\.ir|[\d\s\W_]','',body,flags=re.I)
        if len(clean)>150 and '--force' not in sys.argv:
            rows=[]
            for block in page.get_text('dict')['blocks']:
                for line in block.get('lines',[]):
                    text=''.join(s['text'] for s in line['spans']).strip()
                    if text:rows.append({'text':text,'bbox':line['bbox'],'confidence':100})
            result={'page':index+1,'method':'pdf','width':page.rect.width,'height':page.rect.height,'text':body,'lines':rows}
        else:
            pix=page.get_pixmap(dpi=170)
            r=subprocess.run(['tesseract','stdin','stdout','-l','eng','--psm','3','tsv'],input=pix.tobytes('png'),capture_output=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'},check=True)
            groups={}
            for word in csv.DictReader(io.StringIO(r.stdout.decode()),delimiter='\t',quoting=csv.QUOTE_NONE):
                if not word.get('text','').strip() or float(word.get('conf',-1))<0:continue
                key=tuple(word[k] for k in ('block_num','par_num','line_num'))
                groups.setdefault(key,[]).append(word)
            rows=[]
            for words in groups.values():
                x=min(int(w['left']) for w in words);y=min(int(w['top']) for w in words)
                right=max(int(w['left'])+int(w['width']) for w in words);bottom=max(int(w['top'])+int(w['height']) for w in words)
                rows.append({'text':' '.join(w['text'] for w in words),'bbox':[x/pix.width*page.rect.width,y/pix.height*page.rect.height,right/pix.width*page.rect.width,bottom/pix.height*page.rect.height],'confidence':sum(float(w['conf']) for w in words)/len(words)})
            result={'page':index+1,'method':'ocr','width':page.rect.width,'height':page.rect.height,'text':'\n'.join(row['text'] for row in rows),'lines':rows}
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(json.dumps(result,ensure_ascii=False))
    return result['method']

if __name__=='__main__':
    tasks=[]
    for path in sorted((ROOT/'sources').glob('*.pdf')):
        if '--only' in sys.argv and path.stem!=sys.argv[sys.argv.index('--only')+1]:continue
        with fitz.open(path) as doc:
            tasks.extend((str(path),i) for i in range(len(doc)))
    started=time.monotonic();counts={}
    with concurrent.futures.ProcessPoolExecutor(max_workers=8) as pool:
        for i,kind in enumerate(pool.map(extract,tasks,chunksize=2),1):
            counts[kind]=counts.get(kind,0)+1
            if i%80==0 or i==len(tasks):print(json.dumps({'pages':i,'total':len(tasks),'elapsed':round(time.monotonic()-started),'counts':counts}),flush=True)
