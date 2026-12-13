#!/usr/bin/env python3
"""Extract figure-only crops from the owner's existing question-page renderings.

This never renders source prompt text as a test question. Pure data tables are
listed for native transcription, not published as images. The reviewed crop
coordinates and source hashes are kept in the private import evidence.
"""
from pathlib import Path
import argparse,hashlib,json,re
from PIL import Image,ImageDraw,ImageOps
import numpy as np

ROOT=Path(__file__).resolve().parent.parent
WORK=ROOT.parents[1]/'revised-ocr/figures'
PURE_TABLES={'cambridge-2-academic-test-1','cambridge-2-academic-test-3','cambridge-4-academic-test-1','cambridge-5-academic-test-4','cambridge-6-academic-test-2','cambridge-7-academic-test-1','cambridge-10-academic-test-2','cambridge-20-academic-test-1'}

def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()

def footer_top(page):
 h=page['height'];w=page['width'];clip=page.get('clip',[0,0,w,h]);bound=h-3
 for line in page['lines']:
  t=line['text'].strip();x0,y0,x1,y1=line['bbox']
  if y0<h*.80:continue
  # Standalone page numbers live at the outer margin. Axis numbers stay intact.
  number=bool(re.fullmatch(r'\d{1,3}',t)) and (x0<clip[0]+w*.15 or x1>clip[0]+w*.85)
  if number or re.search(r'https?://|www\.|zandi|\bp\.?\s*\d{2,3}\b',t,re.I):bound=min(bound,y0-4)
 return bound

def crop_ink(image,box):
 crop=image.crop(box).convert('RGB');a=np.asarray(ImageOps.grayscale(crop));dark=a<180
 rows=np.where(dark.sum(axis=1)>max(4,crop.width*.004))[0];cols=np.where(dark.sum(axis=0)>max(4,crop.height*.004))[0]
 if len(rows) and len(cols):
  extra=8;inner=(max(0,int(cols[0])-extra),max(0,int(rows[0])-extra),min(crop.width,int(cols[-1])+extra+1),min(crop.height,int(rows[-1])+extra+1))
  crop=crop.crop(inner);box=(box[0]+inner[0],box[1]+inner[1],box[0]+inner[2],box[1]+inner[3])
 return crop,box

def writing(publish=False):
 records=json.loads((WORK/'writing-inventory.json').read_text(encoding='utf-8'));outputs=[];tables=[]
 for record in records:
  if record['id'] in PURE_TABLES:tables.append({'paperId':record['id'],'sourceImage':record['refs'][0]});continue
  p=record['page'];lines=[l for l in p['lines'] if re.search(r'write\s*at\s*least\s*150\s*words',l['text'],re.I)]
  if len(lines)!=1:raise ValueError('Ambiguous writing instruction boundary '+record['id'])
  top=lines[0]['bbox'][3]+4;bottom=footer_top(p)
  source=ROOT/'public'/record['refs'][0].lstrip('/');image=Image.open(source).convert('RGB')
  box=(0,round(top/p['height']*image.height),image.width,round(bottom/p['height']*image.height))
  crop,box=crop_ink(image,box)
  file=record['id']+'-writing-task-1.jpg';folder=ROOT/'public/exam-assets/native-figures' if publish else WORK/'candidates';folder.mkdir(parents=True,exist_ok=True)
  target=folder/file;crop.save(target,quality=94,subsampling=0)
  outputs.append({'paperId':record['id'],'sectionId':'writing','materialId':'writing-task-1','image':'/exam-assets/native-figures/'+file,'sourceImage':record['refs'][0],'sourceImageSha256':digest(source),'logicalPage':p['page'],'sourcePage':p['sourcePage'],'imageBox':list(box),'imageSize':list(crop.size),'sha256':digest(target),'cropFile':str(target),'visuallyReviewed':False,'kind':'source-graphic-only','promptTextIsNative':True})
 for part in range((len(outputs)+15)//16):
  sheet=Image.new('RGB',(1440,4*385),'#e7eaed');draw=ImageDraw.Draw(sheet)
  for k,row in enumerate(outputs[part*16:(part+1)*16]):
   image=Image.open(row['cropFile']);image.thumbnail((350,350));x=(k%4)*360;y=(k//4)*385;sheet.paste(image,(x+(360-image.width)//2,y+25));draw.text((x+5,y+5),row['paperId'].replace('cambridge-','C').replace('-academic-test-',' T'),fill='black')
  sheet.save(WORK/f'writing-final-{part+1}.jpg',quality=93)
 report={'operation':'exact graphic-only extraction; no new OCR, no inferred chart data','published':publish,'writing':outputs,'nativeTablePapers':tables}
 (WORK/'writing-figure-patches.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({'graphics':len(outputs),'nativeTables':len(tables),'published':publish}))

if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--publish',action='store_true');args=parser.parse_args();writing(args.publish)
