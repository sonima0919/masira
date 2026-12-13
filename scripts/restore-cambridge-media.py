#!/usr/bin/env python3
"""Restore only source-backed Cambridge question media. Never writes question/key banks.
Requires PyMuPDF, imageio-ffmpeg and mutagen. All full source books remain private.
"""
from pathlib import Path
import argparse,concurrent.futures,hashlib,json,os,re,subprocess,sys,tempfile,zipfile

ROOT=Path(__file__).resolve().parent.parent
PRIVATE_BOUNDARY=re.compile(r'(?im)^\s*(?:ANSWER\s*KEY\b|MODEL\s*ANSWER\b|SAMPLE\s*ANSWER\b|TEST\s*[1-4AB][, ]+WRITING\s*TASK\s*[12].*ANSWER)')

def sha(path):
 with path.open('rb') as stream:return hashlib.file_digest(stream,'sha256').hexdigest()
def load_bank(path):return json.loads(path.read_text(encoding='utf-8-sig').split('export default ',1)[1].strip().removesuffix(';'))
def clean_page(page):
 p=dict(page);text=p['text'];match=PRIVATE_BOUNDARY.search(text)
 if match:
  p['text']=text[:match.start()].strip()
  labels=[line for line in p['lines'] if re.search(r'ANSWER\s*KEY|MODEL\s*ANSWER|SAMPLE\s*ANSWER',line['text'],re.I)]
  if labels:p['bottom']=min(line['bbox'][1] for line in labels)-3
  else:p['unsafeImage']=True
 return p

def restore_book(task):
 import fitz
 source,slug,image_paths,papers,source_hash=task
 volume=int(slug.split('-')[1]);variant=slug.split('-')[-1]
 pages=[clean_page(p) for p in json.loads((ROOT/'import-evidence/normalized'/(slug+'.json')).read_text(encoding='utf-8'))]
 by_page={p['page']:p for p in pages};document=fitz.open(source)
 folder=ROOT/'public/exam-assets'/('cambridge'+str(volume));folder.mkdir(parents=True,exist_ok=True)
 outputs=[];skipped=[];cropped=[]
 def bounds(p):
  source_page=document[p['sourcePage']-1];rectangle=fitz.Rect(p.get('clip',list(source_page.rect)))
  if 'bottom' in p:rectangle.y1=min(rectangle.y1,p['bottom'])
  return rectangle
 def needs_raster(p,clip):
  return 'bottom' in p or any(abs(a-b)>.1 for a,b in zip(clip,document[p['sourcePage']-1].rect))
 for url in sorted(image_paths):
  number=int(re.search(r'-page-(\d+)\.jpg$',url)[1]);p=by_page.get(number)
  if not p or p.get('unsafeImage') or not p['text'] or bounds(p).height<15:
   skipped.append({'url':url,'reason':'no safe question region'});continue
  destination=ROOT/'public'/url.lstrip('/');clip=bounds(p)
  if not destination.exists():
   scale=min(1.6,1100/clip.width)
   document[p['sourcePage']-1].get_pixmap(matrix=fitz.Matrix(scale,scale),clip=clip).save(destination,jpg_quality=80)
  outputs.append(url)
 for paper in papers:
  selected=[by_page[n] for n in paper['pages'] if n in by_page]
  safe=[p for p in selected if p['text'] and not p.get('unsafeImage') and bounds(p).height>=15]
  if len(safe)!=len(selected):skipped.append({'url':paper['url'],'reason':'unsafe/blank source region omitted','omitted':len(selected)-len(safe)})
  if not safe:continue
  destination=ROOT/'public'/paper['url'].lstrip('/');destination.parent.mkdir(parents=True,exist_ok=True)
  temporary=ROOT.parents[1]/'cambridge-import'/'pdf-validation'/(slug+'-'+destination.name)
  temporary.parent.mkdir(parents=True,exist_ok=True)
  candidate=destination
  if not destination.exists():
   output=fitz.open()
   for p in safe:
    clip=bounds(p);page=output.new_page(width=clip.width,height=clip.height)
    if needs_raster(p,clip):
     # Rasterize every physical crop so hidden opposite-page/answer text cannot leak.
     pix=document[p['sourcePage']-1].get_pixmap(dpi=150,clip=clip)
     page.insert_image(page.rect,stream=pix.tobytes('jpg',jpg_quality=84));cropped.append({'url':paper['url'],'logicalPage':p['page'],'sourcePage':p['sourcePage']})
    else:page.show_pdf_page(page.rect,document,p['sourcePage']-1)
   output.set_metadata({'title':paper['id']+' question pages','subject':'Source question pages only; answer keys and scripts excluded'})
   output.save(temporary,garbage=4,deflate=True);output.close();candidate=temporary
  if candidate.stat().st_size>=25*1048576:raise ValueError('Question PDF exceeds asset limit: '+str(destination))
  check=fitz.open(candidate)
  extracted='\n'.join(p.get_text() for p in check)
  if re.search(r'(?im)^\s*(?:Answer\s*keys?|Audio\s*scripts?|Tape\s*scripts?|Model\s*answers?|Sample\s*answers?)\s*$',extracted):raise ValueError('Private section heading in public PDF: '+str(destination))
  check.close()
  if candidate!=destination:candidate.replace(destination)
  outputs.append(paper['url'])
 document.close()
 print(json.dumps({'book':slug,'assets':len(outputs),'omitted':len(skipped)},ensure_ascii=False),flush=True)
 return {'book':slug,'sourceSha256':source_hash,'assets':outputs,'omittedRegions':skipped,'rasterizedCrops':cropped,'paperIds':[p['id'] for p in papers]}

def audio_test(task):
 from mutagen.mp3 import MP3
 from mutagen import File as AudioFile
 import imageio_ffmpeg
 source,volume,test,entries,expected_seconds,private_work=task
 folder=ROOT/'public/exam-assets'/('cambridge'+str(volume));folder.mkdir(parents=True,exist_ok=True)
 output=folder/f'test-{test}-listening.mp3'
 scratch=Path(private_work)/'audio-work'/f'{volume}-{test}';scratch.mkdir(parents=True,exist_ok=True)
 paths=[]
 with zipfile.ZipFile(source) as archive:
  for index,name in enumerate(entries,1):
   p=scratch/f'part-{index}.mp3'
   if not p.exists():p.write_bytes(archive.read(name))
   paths.append(p)
 source_audio=[AudioFile(p) for p in paths]
 if any(a is None or not getattr(a,'info',None) for a in source_audio):raise ValueError('Unrecognized source audio: '+str(source))
 clip_info=[a.info for a in source_audio]
 source_is_mp3=all(isinstance(a,MP3) for a in source_audio)
 if not output.exists():
  if len(paths)==1 and source_is_mp3 and paths[0].stat().st_size<25*1048576:output.write_bytes(paths[0].read_bytes())
  else:
   listing=scratch/'concat.txt';listing.write_text(''.join("file '"+str(p).replace('\\','/')+"'\n" for p in paths),encoding='utf-8')
   ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
   codec=['-c:a','copy'] if source_is_mp3 else ['-ar','44100','-ac','1','-c:a','libmp3lame','-b:a','96k']
   subprocess.run([ffmpeg,'-hide_banner','-loglevel','error','-nostdin','-y','-f','concat','-safe','0','-i',str(listing),*codec,'-map_metadata','-1','-write_xing','1',str(output)],check=True,capture_output=True)
   if output.stat().st_size>=25*1048576:
    # Preserve the source speed/sample timing while meeting the static asset cap.
    second=output.with_suffix('.smaller.mp3')
    subprocess.run([ffmpeg,'-hide_banner','-loglevel','error','-nostdin','-y','-i',str(output),'-ar','44100','-ac','1','-c:a','libmp3lame','-b:a','64k',str(second)],check=True,capture_output=True)
    second.replace(output)
 info=MP3(output).info
 source_seconds=sum(part.length for part in clip_info)
 if abs(info.length-source_seconds)>3:raise ValueError(f'Audio duration mismatch for {volume}/{test}: {info.length} vs {source_seconds}')
 result={'volume':volume,'test':test,'url':f'/exam-assets/cambridge{volume}/'+output.name,'seconds':info.length,'sourceSeconds':source_seconds,'previousImportSeconds':expected_seconds,'sourceClips':entries,'bytes':output.stat().st_size,'sha256':sha(output),'codecCopy':source_is_mp3 and len(paths)>1 and output.stat().st_size<25*1048576,'sourceContainers':[type(a).__name__ for a in source_audio]}
 print(json.dumps({'audio':f'{volume}-{test}','seconds':round(info.length,2),'clips':len(entries)},ensure_ascii=False),flush=True)
 return result

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--sources',type=Path,required=True);parser.add_argument('--python-deps',type=Path);parser.add_argument('--workers',type=int,default=3);parser.add_argument('--audio-only',action='store_true');parser.add_argument('--pdf-only',action='store_true');args=parser.parse_args()
 if args.python_deps:sys.path.insert(0,str(args.python_deps));os.environ['PYTHONPATH']=str(args.python_deps)+os.pathsep+os.environ.get('PYTHONPATH','')
 import fitz
 source_dir=args.sources.resolve();private_work=source_dir.parent
 expected=json.loads((ROOT/'import-evidence/pdf-downloads.json').read_text());expected_by_hash={r['sha256']:r for r in expected}
 sources={};inventory=[]
 for p in sorted(source_dir.glob('*.pdf')):
  digest=sha(p);item=expected_by_hash.get(digest)
  if not item:raise ValueError('Supplied PDF revision is not mapped: '+p.name)
  slug=Path(item['file']).stem;sources[slug]=p;inventory.append({'file':p.name,'sha256':digest,'slug':slug})
 bank=load_bank(ROOT/'content/cambridge21-academic.mjs')+load_bank(ROOT/'content/cambridge-sources.mjs')
 refs=set()
 for p in bank:
  for s in p['sections']:
   for m in s['materials']:
    if m.get('image'):refs.add(m['image'])
    refs.update(m.get('referenceImages',[]))
   for q in s['questions']:
    group=q.get('promptGroup',{})
    if group.get('image'):refs.add(group['image'])
    refs.update(group.get('referenceImages',[]))
 image_by_slug={slug:set() for slug in sources};unmapped=[]
 for url in refs:
  m=re.search(r'/cambridge(\d+)/(academic|general|shared)-page-(\d+)\.jpg$',url)
  if not m:unmapped.append(url);continue
  slug=f'cambridge-{int(m[1]):02d}-{m[2]}'
  if slug in sources:image_by_slug[slug].add(url)
 papers_by_slug={slug:[] for slug in sources};skipped_papers=[]
 for paper in bank:
  record=expected_by_hash.get(paper['provenance']['sourcePdfSha256']);slug=Path(record['file']).stem if record else None
  if slug in sources:
   pages=paper['provenance'].get('sourceQuestionPages')
   if not pages:continue
   papers_by_slug[slug].append({'id':paper['id'],'url':paper['sourceUrl'],'pages':pages})
  else:skipped_papers.append({'id':paper['id'],'reason':'supplied PDF revision unavailable; reviewed Cambridge21 requires explicit page equivalence mapping' if paper['exam']=='IELTS Academic' else 'General source PDF not supplied'})
 results=[]
 if not args.audio_only:
  tasks=[(str(p),slug,image_by_slug[slug],papers_by_slug[slug],sha(p)) for slug,p in sources.items() if papers_by_slug[slug] or image_by_slug[slug]]
  with concurrent.futures.ProcessPoolExecutor(max_workers=args.workers) as pool:results=list(pool.map(restore_book,tasks))
 audio=[]
 if not args.pdf_only:
  audio_records=json.loads((ROOT/'import-evidence/audio-downloads.json').read_text());audio_expected={r['sha256']:r for r in audio_records};audio_sources={}
  for p in sorted(source_dir.glob('*.zip')):
   item=audio_expected.get(sha(p))
   if not item:raise ValueError('Supplied audio revision is unmapped: '+p.name)
   audio_sources[item['volume']]=p
  compiled=json.loads((ROOT/'import-evidence/compiled-audio.json').read_text());tasks=[]
  for old in compiled:
   source=audio_sources[old['volume']]
   with zipfile.ZipFile(source) as archive:
    if not all(name in archive.namelist() for name in old['clips']):raise ValueError('Audio ordering metadata does not match archive')
   tasks.append((str(source),old['volume'],old['test'],old['clips'],old['seconds'],str(private_work)))
  with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:audio=list(pool.map(audio_test,tasks))
 report={'version':28,'sources':inventory,'questionAssets':results,'audio':audio,'pendingSourcePapers':skipped_papers,'unmappedImagePaths':unmapped,'notice':'Public assets contain only question regions and original source audio. Full books, printed keys and audioscripts remain private. Cambridge21 legacy PDF mapping handled in a separate verified step.'}
 report_path=ROOT/'import-evidence/media-restoration-v28.json'
 if report_path.exists():
  prior=json.loads(report_path.read_text())
  if args.audio_only:report['questionAssets']=prior.get('questionAssets',[])
  if args.pdf_only:report['audio']=prior.get('audio',[])
 report_path.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
 print(json.dumps({'restoredQuestionAssets':sum(len(r['assets'])for r in report['questionAssets']),'restoredAudioTracks':len(report['audio']),'pendingSourcePapers':len(skipped_papers),'report':str(report_path)}),flush=True)

if __name__=='__main__':main()
