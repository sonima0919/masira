#!/usr/bin/env python3
"""Restore reviewed Cambridge21public paths from the user's equivalent Zandi PDF.
Legacy reviewed page p equals supplied source page p-1. Audited anchors are recorded.
"""
from pathlib import Path
import argparse,hashlib,json,re,sys
ROOT=Path(__file__).resolve().parent.parent
SHA='f69fb894c36cd0eddf32836d6f22440facdf89053c919897128defd4cb72a637'
RANGES={1:(12,33),2:(34,55),3:(56,76),4:(77,98)}
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--pdf',type=Path,required=True);ap.add_argument('--python-deps',type=Path);args=ap.parse_args()
 if args.python_deps:sys.path.insert(0,str(args.python_deps))
 import fitz
 source=args.pdf.resolve();actual=hashlib.sha256(source.read_bytes()).hexdigest()
 if actual!=SHA:raise ValueError('Unreviewed source revision')
 doc=fitz.open(source);folder=ROOT/'public/exam-assets/cambridge21';folder.mkdir(parents=True,exist_ok=True)
 private=ROOT.parents[1]/'cambridge-import/pdf-validation';private.mkdir(parents=True,exist_ok=True)
 images=[];papers=[]
 for legacy in range(12,99):
  out=folder/f'page-{legacy}.jpg'
  if not out.exists():
   page=doc[legacy-2];scale=min(1.6,1100/page.rect.width);page.get_pixmap(matrix=fitz.Matrix(scale,scale)).save(out,jpg_quality=84)
  images.append('/exam-assets/cambridge21/'+out.name)
 for number,(start,end) in RANGES.items():
  out=folder/f'test-{number}-questions.pdf';temp=private/out.name
  if not out.exists():
   selected=fitz.open();selected.insert_pdf(doc,from_page=start-2,to_page=end-2);selected.set_metadata({'title':f'Cambridge21Academic Test{number} question pages','subject':'Question pages only; source layout audited, scripts/keys excluded'})
   selected.save(temp,garbage=4,deflate=True);selected.close()
   check=fitz.open(temp);assert len(check)==end-start+1
   text='\n'.join(p.get_text() for p in check)
   if re.search(r'(?im)^\s*(?:Answer\s*keys?|Audio\s*scripts?|Tape\s*scripts?|Model\s*answers?|Sample\s*answers?)\s*$',text):raise ValueError('Private heading present')
   check.close();temp.replace(out)
  papers.append({'id':f'cambridge-21-academic-test-{number}','url':'/exam-assets/cambridge21/'+out.name,'legacyReviewedPages':[start,end],'suppliedSourcePages':[start-1,end-1],'pageCount':end-start+1,'sha256':hashlib.sha256(out.read_bytes()).hexdigest()})
 doc.close()
 report={'sourceSha256':SHA,'mapping':'supplied sourcepage=legacy reviewed page-1','auditedAnchors':{'11':'Listening1 OysterBay','17':'Reading1 DaviesSisters','30':'Writing1 Task1','31':'Writing1 Task2','32':'Speaking1','33':'Listening2 SteynfordCollege','39':'Reading2 Doanimalsdream','54':'Speaking2','55':'Listening3 FerryShetland','61':'Reading3 Savingthesaiga','75':'Speaking3','76':'Listening4 Broadbeach','82':'Reading4 Horses','97':'Speaking4','98':'Audioscripts start (excluded)'},'papers':papers,'images':images}
 (ROOT/'import-evidence/media-restoration-c21-v28.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
 print(json.dumps({'papers':len(papers),'images':len(images),'sha256':SHA}),flush=True)
if __name__=='__main__':main()
