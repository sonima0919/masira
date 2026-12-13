#!/usr/bin/env python3
"""Extract actual native-PDF answer cells using printed table geometry."""
import importlib.util,json,pathlib,re
import fitz
ROOT=pathlib.Path(__file__).resolve().parent.parent;BASE=ROOT/'sources'
spec=importlib.util.spec_from_file_location('keys',ROOT/'scripts'/'extract-cambridge-keys.py');parser=importlib.util.module_from_spec(spec);spec.loader.exec_module(parser)

def bordered(page,skill):
    words=page.get_text('words');drawings=page.get_drawings()
    horizontal=[d['rect'] for d in drawings if d['rect'].height<2 and d['rect'].width>15]
    vertical=[d['rect'] for d in drawings if d['rect'].width<2 and d['rect'].height>2]
    headers=[w for w in words if w[4]=='Q'] if skill=='listening' else [w for w in words if w[4] in ('Question','Number')]
    if skill=='reading':
        headers=sorted(headers,key=lambda w:w[0])[:1]
        if not headers:
            labels=[w for w in words if re.fullmatch(r'\d{1,2}',w[4]) and w[0]<page.rect.width*.15 and 1<=int(w[4])<=40]
            headers=labels[:1]
    output=[]
    for h in headers:
        qx=h[0]
        if skill=='reading':qx=h[0]
        borders=sorted(set(round(r.x0,2) for r in vertical if r.x0>qx+5))
        if not borders:continue
        answer_start=borders[0]+2;answer_end=next((x-2 for x in borders if x>answer_start+12),answer_start+150)
        # 'Question Number' can span two lines; the first vertical border is still the answer cell edge.
        labels=[w for w in words if re.fullmatch(r'\d{1,2}',w[4]) and qx-8<=w[0]<answer_start-4 and 1<=int(w[4])<=40]
        labels.sort(key=lambda w:w[1])
        for label in labels:
            cy=(label[1]+label[3])/2
            yb=[r.y0 for r in horizontal if r.x0<=label[0]+4 and r.x1>=label[0]+8]
            top=max((y for y in yb if y<cy),default=label[1]-4)
            bottom=min((y for y in yb if y>cy),default=label[3]+8)
            answer=[w for w in words if answer_start<=w[0]<answer_end and top<(w[1]+w[3])/2<bottom]
            answer.sort(key=lambda w:(round(w[1]/3),w[0]))
            value=' '.join(w[4] for w in answer)
            if value:output.append({'text':label[4]+' '+value,'confidence':100,'nativeCell':True})
    return output

def legacy(page):
    words=page.get_text('words');heads=[w for w in words if w[4]=='Question'];output=[]
    for h in heads:
        choices=[w for w in words if w[4]=='Answer' and abs(w[1]-h[1])<2 and h[0]+25<w[0]<h[0]+90]
        if not choices:continue
        answerx=choices[0][0]
        locations=[w for w in words if w[4]=='Location' and abs(w[1]-h[1])<2 and w[0]>answerx]
        right=locations[0][0]-3 if locations else min(page.rect.width-25,answerx+145)
        later=[x[1] for x in heads if abs(x[0]-h[0])<5 and x[1]>h[1]+5]
        end=min(later,default=page.rect.height-45)
        labels=[w for w in words if re.fullmatch(r'\d{1,2}',w[4]) and h[0]-2<=w[0]<answerx-15 and h[1]+10<w[1]<end and 1<=int(w[4])<=42]
        labels.sort(key=lambda w:w[1])
        for i,label in enumerate(labels):
            bottom=labels[i+1][1]-2 if i+1<len(labels) else min(end,label[3]+30)
            answer=[w for w in words if answerx-2<=w[0]<right and label[1]-3<=w[1]<bottom]
            answer.sort(key=lambda w:(round(w[1]/3),w[0]))
            value=' '.join(w[4] for w in answer)
            if value:output.append({'text':label[4]+' '+value,'confidence':100,'nativeCell':True})
    return output

if __name__=='__main__':
    results=json.loads((BASE/'parsed-keys.json').read_text());updates=[]
    for result in results:
        if not (result['slug'].startswith('cambridge-20-') or result['slug']=='cambridge-01-shared' and result['skill']=='reading'):continue
        pages=json.loads((BASE/'normalized'/(result['slug']+'.json')).read_text());lines=[]
        with fitz.open(BASE/(result['slug']+'.pdf')) as doc:
            for number in result['pages']:
                p=pages[number-1];page=doc[p['sourcePage']-1]
                rows=legacy(page) if result['slug']=='cambridge-01-shared' else bordered(page,result['skill'])
                lines.extend([{**r,'page':number} for r in rows])
        if not lines:continue
        # A republished Listening table misprints 29 as 39 between 28 and 30.
        if result['slug'].startswith('cambridge-20-') and result['skill']=='listening' and len(lines)==40:
            for i,line in enumerate(lines,1):
                printed,value=line['text'].split(' ',1)
                if int(printed)!=i:line['sourceNumberingCorrection']=f'Printed {printed} in sequential source row {i}';line['text']=str(i)+' '+value
        parsed=parser.parse_rows({**result,'lines':lines});results[results.index(result)]=parsed
        updates.append((parsed['slug'],parsed['test'],parsed['skill'],len(parsed['answers']),parsed['missing']))
    (BASE/'parsed-keys.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
    for update in updates:print(*update,flush=True)
