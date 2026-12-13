#!/usr/bin/env python3
"""Extract the reviewed source audioscripts into the server-only bank, never public assets."""
import argparse, hashlib, json, pathlib, re
import fitz

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--pdf',required=True);args=parser.parse_args()
    pdf=pathlib.Path(args.pdf)
    if hashlib.sha256(pdf.read_bytes()).hexdigest()!='b326f23607ef7745e79dfff65522c11e37422c5a46a353da04fac75f282fd24b':raise ValueError('Source revision differs from the reviewed pack')
    lines=[]
    with fitz.open(pdf) as doc:
        for page in list(doc)[98:118]:
            rows=[]
            for word in page.get_text('words'):
                bounds=fitz.Rect(word[:4])*page.rotation_matrix
                if bounds.y0>790:continue
                row=next((row for row in rows if abs(row[0]-bounds.y0)<3),None)
                if row is None:rows.append([bounds.y0,[(bounds.x0,word[4])]])
                else:row[1].append((bounds.x0,word[4]))
            for y,words in sorted(rows):
                line=' '.join(t for x,t in sorted(words)).strip()
                if not line or line=='Audioscripts' or re.fullmatch(r'(?:I\s*)?TEST\s*[1-4]|\d{2,3}',line):continue
                lines.append(line)
    markers=[i for i,line in enumerate(lines) if re.fullmatch(r'PART\s+[1-4]',line)]
    if len(markers)!=16 or [lines[i] for i in markers]!=['PART '+str(i) for _ in range(4) for i in range(1,5)]:raise ValueError('Incomplete source audioscripts')
    path=pathlib.Path(__file__).resolve().parent.parent/'content/cambridge21-academic.mjs';raw=path.read_text();bank=json.loads(raw.split('export default ',1)[1].rstrip().removesuffix(';'))
    for test in range(4):
        scripts=[]
        for part in range(4):
            k=test*4+part;end=markers[k+1] if k+1<len(markers) else len(lines);paragraphs=[]
            for line in lines[markers[k]+1:end]:
                if not paragraphs or re.match(r'^[A-Z][A-Z ]{1,25}:',line):paragraphs.append(line)
                else:paragraphs[-1]+=' '+line
            body='\n\n'.join(paragraphs)
            if len(body)<1000:raise ValueError('Source audioscript is incomplete')
            scripts.append({'partId':'listening-part-'+str(part+1),'title':'Part '+str(part+1),'text':body,'audio':'/exam-assets/cambridge21/test-'+str(test+1)+'-listening.mp3','start':0})
        bank[test]['sections'][0]['transcripts']=scripts
    path.write_text('// Server-only source questions and reviewed printed keys. Distribution permission declared by the Site owner.\nexport default '+json.dumps(bank,ensure_ascii=False,indent=2)+';\n')
    print('Extracted 16 source audioscripts; exposed only in completed attempt review.')

if __name__=='__main__':main()
