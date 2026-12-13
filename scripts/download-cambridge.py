#!/usr/bin/env python3
"""Download the exact source URLs provided by the project owner, with resumable cache."""
import concurrent.futures, hashlib, json, pathlib, subprocess, time, sys

ROOT=pathlib.Path(__file__).resolve().parent.parent
OUT=ROOT/'sources'
BASE='https://dl.zandienglish.ir/IELTS-books/Cambridge-Ielts-1-to-16/'

def sources():
    for volume in range(1,22):
        suffix='zandi-english' if volume<16 else 'Zandi-English'
        variants=['shared'] if volume<11 else ['academic','general']
        for variant in variants:
            tag='' if variant=='shared' else '-'+variant.title()
            yield {'volume':volume,'kind':variant,'url':f'{BASE}Cambridge-IELTS-{volume}{tag}-{suffix}.pdf','file':f'cambridge-{volume:02d}-{variant}.pdf'}
        yield {'volume':volume,'kind':'audio','url':f'{BASE}Audio/Cambridge-IELTS-{volume}-Audio-{suffix}.zip','file':f'cambridge-{volume:02d}-audio.zip'}

def download(item):
    dest=OUT/item['file'];part=dest.with_suffix(dest.suffix+'.part')
    if not dest.exists():
        result=subprocess.run(['curl','-L','--fail','--silent','--show-error','--connect-timeout','25','--max-time','900','--retry','2','-C','-','-o',str(part),item['url']],capture_output=True,text=True)
        if result.returncode:
            return {**item,'status':'failed','error':result.stderr[-700:]}
        part.replace(dest)
    signature=dest.read_bytes()[:4]
    if (dest.suffix=='.pdf' and signature!=b'%PDF') or (dest.suffix=='.zip' and signature[:2]!=b'PK'):
        return {**item,'status':'failed','error':'Invalid file signature'}
    row={**item,'status':'downloaded','bytes':dest.stat().st_size,'sha256':hashlib.file_digest(dest.open('rb'),'sha256').hexdigest()}
    print(f"{item['file']} {row['bytes']} bytes",flush=True)
    return row

if __name__=='__main__':
    OUT.mkdir(exist_ok=True)
    wanted=[x for x in sources() if ('--audio' in sys.argv and x['kind']=='audio') or ('--audio' not in sys.argv and x['kind']!='audio')]
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        rows=list(pool.map(download,wanted))
    manifest=OUT/('audio-downloads.json' if '--audio' in sys.argv else 'pdf-downloads.json')
    manifest.write_text(json.dumps(rows,ensure_ascii=False,indent=2))
    print(json.dumps({'downloaded':sum(x['status']=='downloaded' for x in rows),'failed':[x for x in rows if x['status']!='downloaded']},ensure_ascii=False),flush=True)
