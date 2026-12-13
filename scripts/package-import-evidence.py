#!/usr/bin/env python3
"""Retain source key pages privately so pending transcription can be reviewed offline."""
import json,pathlib,shutil
import fitz
ROOT=pathlib.Path(__file__).resolve().parent.parent;BASE=ROOT/'sources';OUT=ROOT/'content'/'key-evidence';OUT.mkdir(exist_ok=True)
keys=json.loads((BASE/'parsed-keys.json').read_text());selected={}
for row in keys:selected.setdefault(row['slug'],set()).update(row['pages'])
selected['cambridge-06-shared']={96}
selected['cambridge-21-academic']=set(range(119,127))
mapping=[]
for slug,numbers in sorted(selected.items()):
    normalized=json.loads((BASE/'normalized'/(slug+'.json')).read_text())
    original_pages=sorted(set(normalized[n-1]['sourcePage'] for n in numbers))
    with fitz.open(BASE/(slug+'.pdf')) as source:
        doc=fitz.open()
        for number in original_pages:doc.insert_pdf(source,from_page=number-1,to_page=number-1)
        doc.save(OUT/(slug+'-private-keys.pdf'),garbage=4,deflate=True);doc.close()
    mapping.append({'source':slug,'originalPdfPages':original_pages,'evidenceFile':slug+'-private-keys.pdf'})
(OUT/'source-page-map.json').write_text(json.dumps(mapping,ensure_ascii=False,indent=2))
snap=ROOT/'import-evidence';snap.mkdir(exist_ok=True)
for filename in ('pdf-downloads.json','audio-downloads.json','compiled-audio.json','book-structure.json','parsed-keys.json','cue-cards.json'):
    shutil.copyfile(BASE/filename,snap/filename)
shutil.copytree(BASE/'normalized',snap/'normalized',dirs_exist_ok=True)
print(json.dumps({'privateSourcePdfs':len(mapping),'privateKeyPages':sum(len(r['originalPdfPages']) for r in mapping)}),flush=True)
