#!/usr/bin/env python3
"""Resolve OCR glyph ambiguities from the printed pixel crops, never from solutions."""
import concurrent.futures,copy,importlib.util,json,os,pathlib,re,subprocess
import fitz
ROOT=pathlib.Path(__file__).resolve().parent.parent;BASE=ROOT/'sources'
spec=importlib.util.spec_from_file_location('key_parser',ROOT/'scripts'/'extract-cambridge-keys.py');parser=importlib.util.module_from_spec(spec);spec.loader.exec_module(parser)

def glyph(page,row,word,alphabet):
    scale=row['scale'];clip=row['clip'];pad=1.5
    rect=fitz.Rect(clip[0]+word['left']/scale-(7 if alphabet=='0123456789' else pad),clip[1]+word['top']/scale-pad,clip[0]+(word['left']+word['width'])/scale+pad,clip[1]+(word['top']+word['height'])/scale+pad)
    pix=page.get_pixmap(dpi=500,clip=rect)
    r=subprocess.run(['tesseract','stdin','stdout','--psm','13','-c','tessedit_char_whitelist='+alphabet],input=pix.tobytes('png'),capture_output=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'},check=True)
    return r.stdout.decode().strip()

def recover(path):
    dest=BASE/'keys-reviewed-v3'/path.name
    if dest.exists():
        cached=json.loads(dest.read_text());source=json.loads(path.read_text())
        if cached['pages']==source['pages']:return cached
    result=json.loads(path.read_text());pages=json.loads((BASE/'normalized'/(result['slug']+'.json')).read_text());lines=result['lines'];fixes=0
    labels=[]
    for row in lines:
        m=re.match(r'^(\d{1,2})\b',row['text']);labels.append(int(m[1]) if m else None)
    duplicates={n for n in labels if n and labels.count(n)>1}
    missing=set(parser.parse_rows(result)['missing'])
    with fitz.open(BASE/(result['slug']+'.pdf')) as doc:
        for i,row in enumerate(lines):
            words=row.get('words',[])
            if not words:continue
            original=row['text'];page=doc[pages[row['page']-1]['sourcePage']-1]
            first=words[0]['text'];numeric=re.fullmatch(r'(\d{1,2})[.)°]*',first)
            label=numeric
            original_number=int(numeric[1]) if numeric else None
            candidate=bool(re.search(r'\d',first) or re.fullmatch(r'[A-Za-z]{1,3}',first))
            if len(words)>=2 and len(first)<=4 and candidate and (not label or original_number>42 or original_number in duplicates):
                number=glyph(page,row,words[0],'0123456789')
                if number.isdigit() and 1<=int(number)<=42 and (not label or original_number>42 or int(number) in missing):
                    words[0]['text']=number;fixes+=int(number!=first)
            if len(words)==1 and 2<=len(first)<=8 and (re.search(r'\d',first) or first.isupper()):
                merged=glyph(page,row,words[0],'0123456789ABCDEFGHIJK')
                combined=re.fullmatch(r'(\d{1,2})\s*([A-K])',merged)
                if combined and 1<=int(combined[1])<=42:
                    row['text']=combined[1]+' '+combined[2];row['originalOcr']=original;row['letterCandidate']=combined[2];fixes+=1;continue
            body=words[1:]
            if body and len(body)<=2:
                value=''.join(w['text'] for w in body)
                if len(value)<=8 and re.fullmatch(r'[\W\dOo]*[A-Ka-k]?[\W\d]*',value):
                    letter=glyph(page,row,body[-1],'ABCDEFGHIJK')
                    if re.fullmatch('[A-K]',letter):row['letterCandidate']=letter
            # Unordered key groups print standalone answer glyphs below the numbered range.
            recent=' '.join(x['text'] for x in lines[max(0,i-5):i])
            if len(words)==1 and len(first)<=4 and re.search(r'(?:ANY|EITHER)\s*ORDER',recent,re.I):
                letter=glyph(page,row,words[0],'ABCDEFGHIJK')
                if re.fullmatch('[A-K]',letter):words[0]['text']=letter;fixes+=int(letter!=first)
            row['text']=' '.join(w['text'] for w in words)
            if row['text']!=original:row['originalOcr']=original
    result['glyphRepairs']=fixes;dest.parent.mkdir(exist_ok=True);dest.write_text(json.dumps(result,ensure_ascii=False,indent=2));return result

if __name__=='__main__':
    files=sorted((BASE/'keys-v3').glob('*.json'))
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        results=[parser.parse_rows(r) for r in pool.map(recover,files)]
    (BASE/'parsed-keys.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
    print(json.dumps({'sets':len(results),'complete':sum(not r['missing'] and not r['ambiguous'] for r in results),'glyphRepairs':sum(r.get('glyphRepairs',0) for r in results)}),flush=True)
