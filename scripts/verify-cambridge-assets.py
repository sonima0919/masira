#!/usr/bin/env python3
"""Inspect exported question PDFs for hidden key/model-answer text, including clipped XObjects."""
import json,pathlib,re
import fitz
ROOT=pathlib.Path(__file__).resolve().parent.parent
raw=(ROOT/'content'/'cambridge-sources.mjs').read_text()
bank=json.loads(raw.split('export default ',1)[1].strip().removesuffix(';'))
failures=[];pages=0;redactions=0
for paper in bank:
    with fitz.open(ROOT/'public'/paper['sourceUrl'].lstrip('/')) as doc:
        pages+=len(doc)
        for i,page in enumerate(doc):
            text=page.get_text()
            if re.search(r'(?im)^\s*(?:ANSWER\s*KEY|MODEL\s*ANSWER|SAMPLE\s*ANSWER)\b',text):failures.append({'paper':paper['id'],'page':i+1,'reason':'Private source text found in question PDF'})
            if not text.strip():redactions+=1
report={'papers':len(bank),'questionPages':pages,'imageOnlyPages':redactions,'failures':failures}
(ROOT/'docs'/'CAMBRIDGE_PDF_QA.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report),flush=True)
if failures:raise SystemExit(1)
