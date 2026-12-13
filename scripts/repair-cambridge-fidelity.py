#!/usr/bin/env python3
"""Source-context controls and explicitly verified key repairs for supplied Cambridge papers.
Does not invent missing questions/keys. Original task scans remain the authority.
"""
from pathlib import Path
import collections,itertools,json,re
ROOT=Path(__file__).resolve().parent.parent
BANK=ROOT/'content/cambridge-sources.mjs'
PLACEHOLDER='Enter the answer for this numbered item in the source task'
def load(p):return json.loads(p.read_text(encoding='utf-8-sig').split('export default ',1)[1].strip().removesuffix(';'))
def supplied(p):return '-academic-' in p['id'] or int(re.search(r'cambridge-(\d+)',p['id'])[1])<=10
def option(values):return [{'value':x,'text':x} for x in values]
def number(q):return int(re.search(r'-q(\d+)$',q['id'])[1])
def instruction(text):
 lines=[]
 for line in text.splitlines():
  line=line.strip()
  if not line:continue
  if re.match(r'^(?:\(?\d+\)?\s|Example\b|A\s{2,}|TRUE\s+if|YES\s+if)',line,re.I) and lines:break
  lines.append(line)
  if sum(map(len,lines))>360:break
 return '\n'.join(lines)[:650].strip() or text[:350]
def group_kind(g,qs):
 t=g['text'];h=t[:1100]
 if re.search(r'TRUE\s+(?:if|when)',h,re.I) and re.search(r'FALSE\s+(?:if|when)',h,re.I) and re.search(r'NOT\s*GIVEN',h,re.I):return ('tfng',['TRUE','FALSE','NOT GIVEN'])
 if re.search(r'YES\s+(?:if|when)',h,re.I) and re.search(r'NO\s+(?:if|when)',h,re.I) and re.search(r'NOT\s*GIVEN',h,re.I):return ('ynng',['YES','NO','NOT GIVEN'])
 # Only printed multiple-choice rubrics; option letters never inferred from keys.
 if not re.search(r'circle\s+(?:the\s+)?(?:appropriate|correct|best)\s+letter|choose\s+(?:the\s+)?(?:correct|appropriate|best)\s+letter|which\s+(?:THREE|TWO|FOUR|FIVE)\s+of\s+the\s+following|tick\s+the\s+(?:THREE|TWO|FOUR|FIVE)',h,re.I):return None
 ranges=re.findall(r'\b([A-Z])\s*[–—-]\s*([A-Z])\b',h)
 for first,last in ranges:
  if first=='A' and 'B'<=last<='L':return ('choice',[chr(n) for n in range(ord(first),ord(last)+1)])
 labels=set(re.findall(r'(?m)^\s*([A-L])\s{2,}',t))
 labels.update(re.findall(r'(?m)(?<!\w)([A-L])(?=\s{3,}[A-L](?:\s|$))',t))
 labels.update(re.findall(r'(?m)\b([A-L])\s{2,}',t))
 for line in t.splitlines():
  if re.fullmatch(r'\s*A\s+B\s+C\s+D\s*',line):labels.update('ABCD')
 if 'A' in labels:
  last=max(labels);values=[chr(n) for n in range(65,ord(last)+1)]
  if set(values)<=labels and len(values)>=2:return ('choice',values)
 return None

def repair():
 bank=load(BANK);changes=[];stats=collections.Counter();keyrepairs=[]
 # Printed key cells verified in supplied exact-hash normalized PDFs.
 keys={
 'c1-academic-t1-listening-q6':(['Prescott'],1,136),
 'c1-academic-t1-listening-q11':(['E','F','H'],1,136),
 'c1-academic-t1-listening-q12':(['E','F','H'],1,136),
 'c1-academic-t1-listening-q13':(['E','F','H'],1,136),
 'c1-academic-t1-reading-q26':(['A','D','E'],1,138),
 'c1-academic-t1-reading-q27':(['A','D','E'],1,138),
 'c1-academic-t1-reading-q28':(['A','D','E'],1,138),
 'c1-academic-t3-reading-q23':(['embankments','road embankments','noise embankments'],1,146),
 'c1-academic-t3-reading-q35':(['B','D','F','G'],1,147),
 'c1-academic-t3-reading-q36':(['B','D','F','G'],1,147),
 'c1-academic-t3-reading-q37':(['B','D','F','G'],1,147),
 'c1-academic-t3-reading-q38':(['B','D','F','G'],1,147),
 'c3-academic-t2-listening-q32':(['14','fourteen','14 year olds','fourteen year olds','14 years old','fourteen years old'],3,155),
 'c3-academic-t2-listening-q33':(['overlap','overlapping','over-lap','over-lapping'],3,155),
 'c8-academic-t4-listening-q5':(['dark','dark coloured','dark colored'],8,157),
 'c9-academic-t1-reading-q8':(['rich','the rich','only rich'],9,145),
 'c9-academic-t1-reading-q10':(['mauve','mauve was','mauve is'],9,145),
 'c9-academic-t1-reading-q12':(['France','in France'],9,145),
 'c9-academic-t1-reading-q13':(['malaria','malaria is'],9,145),
 'c9-academic-t1-reading-q19':(['radio','radio waves','radio signals'],9,145),
 'c16-academic-t2-reading-q13':(['Rhiannon'],16,124),
 'c16-academic-t4-reading-q13':(['harbour','harbor','the harbour','the harbor'],16,128),
 'c19-academic-t4-reading-q3':(['FALSE'],19,128),
 }
 grouped={'c1-academic-t1-listening-q'+str(n):'c1-academic-t1-listening-source-group-11' for n in range(11,14)}
 grouped.update({'c1-academic-t1-reading-q'+str(n):'c1-academic-t1-reading-source-group-26' for n in range(26,29)})
 grouped.update({'c1-academic-t3-reading-q'+str(n):'c1-academic-t3-reading-source-group-35' for n in range(35,39)})
 for paper in bank:
  if not supplied(paper):continue
  for sec in paper['sections']:
   if sec['skill'] not in ('reading','listening'):continue
   groups=[]
   for q in sec['questions']:
    if q.get('promptGroup'):groups.append((q['promptGroup'],[]))
    if groups:groups[-1][1].append(q)
   for g,qs in groups:
    kind=group_kind(g,qs)
    for q in qs:
     n=number(q);t=g['text'];placeholder=PLACEHOLDER in q['text']
     anchor={'groupId':g['id'],'number':n,'kind':'context-only' if placeholder else 'numbered-text'}
     # Exact original text offsets are supplied only for a genuine existing stem.
     at=t.find(q['text']) if not placeholder else -1
     marker=re.search(r'(?m)(?:^\s*'+str(n)+r'(?:[.)]\s*|\s+)|(?<!\w)\('+str(n)+r'\)\s*)',t)
     following=re.search(r'(?m)(?:^\s*'+str(n+1)+r'(?:[.)]\s*|\s+)|(?<!\w)\('+str(n+1)+r'\)\s*)',t[marker.end():]) if marker else None
     boundary=marker.end()+following.start() if following else len(t)
     if at>=0 and marker and marker.start()<=at<boundary:anchor.update(start=at,end=at+len(q['text']))
     else:anchor['kind']='context-only'
     if kind and kind[0] in ('tfng','ynng') and marker:
      block=t[marker.end():boundary].split('\n\n',1)[0].strip()
      if block and len(block)<1500:
       q['text']=block;start=t.find(block,marker.end());anchor={'groupId':g['id'],'number':n,'kind':'numbered-text','start':start,'end':start+len(block)}
     q['sourceAnchor']=anchor;stats['anchors']+=1
     if placeholder:
      q['text']=instruction(t);stats['replacedGenericLabels']+=1
     if kind:
      typ,values=kind
      if q['type']!=typ or [o['value'] if isinstance(o,dict) else o for o in q.get('options',[])]!=values:
       changes.append({'id':q['id'],'from':q['type'],'to':typ,'options':values,'sourceGroup':g['id']})
       q['type']=typ;q['options']=option(values);stats['controlsCorrected']+=1
     if q['type']=='tfng' and sec.get('keyStatus')!='unavailable':
      shorthand={'T':'TRUE','F':'FALSE','NG':'NOT GIVEN'}
      before=q.get('acceptedAnswers',[]);after=[shorthand.get(v,v) for v in before]
      if before!=after:
       q['acceptedAnswers']=after;keyrepairs.append({'id':q['id'],'before':before,'after':after,'source':'printed TFNG legend and existing source key shorthand','logicalKeyPage':None})
     if q['id'] in keys and sec.get('keyStatus')!='unavailable':
      values,v,page=keys[q['id']];old=q['acceptedAnswers'];q['acceptedAnswers']=values
      if q['id'] in grouped:q['answerGroup']=grouped[q['id']]
      keyrepairs.append({'id':q['id'],'before':old,'after':values,'source':f'cambridge-{v:02d}-'+('shared' if v<=10 else 'academic'),'logicalKeyPage':page})
     if q['id']=='c3-academic-t2-listening-q37' and sec.get('keyStatus')!='unavailable':
      before=q['acceptedAnswers'];q['acceptedAnswers']=[' '.join(words) for shade in ['grey','gray'] for words in itertools.permutations(['white',shade,'brown'])]
      keyrepairs.append({'id':q['id'],'before':before,'after':q['acceptedAnswers'],'source':'cambridge-03-shared','logicalKeyPage':155})
     if q['id']=='c3-academic-t3-listening-q24' and sec.get('keyStatus')!='unavailable':
      before=q['acceptedAnswers'];q['acceptedAnswers']=[v.replace('MUST BE IN ORDER ','') for v in before]
      keyrepairs.append({'id':q['id'],'before':before,'after':q['acceptedAnswers'],'source':'cambridge-03-shared','logicalKeyPage':157})
  paper['provenance']['contextControlRevision']='source-context-v28'
 BANK.write_text('/* Private source-derived Cambridge bank. Keys are served only by authenticated grading routes. */\nexport default '+json.dumps(bank,ensure_ascii=False,indent=2)+';\n',encoding='utf-8',newline='\n')
 baseline=json.loads((ROOT/'import-evidence/cambridge-fidelity-baseline-v27.json').read_text(encoding='utf-8'))
 before_by_id=baseline
 after_by_id={q['id']:q for p in bank for sec in p['sections'] for q in sec['questions']}
 stats['replacedGenericLabels']=sum(PLACEHOLDER in q.get('text','') for q in baseline.values())
 changes=[{'id':identifier,'from':old['type'],'to':after_by_id[identifier]['type'],'options':after_by_id[identifier].get('options',[])} for identifier,old in baseline.items() if old.get('type')!=after_by_id[identifier]['type'] or old.get('options')!=after_by_id[identifier].get('options')]
 stats['controlsCorrected']=len(changes)
 evidence={item['id']:item for item in keyrepairs}
 keyrepairs=[{**evidence.get(identifier,{'id':identifier,'source':'printed source key shorthand normalized to task legend','logicalKeyPage':None}),'before':old.get('acceptedAnswers'),'after':after_by_id[identifier].get('acceptedAnswers')} for identifier,old in baseline.items() if old.get('acceptedAnswers')!=after_by_id[identifier].get('acceptedAnswers')]
 report={'stats':dict(stats),'controlRepairs':changes,'keyRepairs':keyrepairs,'scope':'95 exact supplied-source papers; four Cambridge21 native papers unchanged','limitations':'Task layouts remain backed by original question-page images. Offset metadata is emitted only for exact source text. Existing unavailable keys remain ungraded; no missing key inferred.'}
 (ROOT/'import-evidence/cambridge-fidelity-v28.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
 print(json.dumps({'stats':dict(stats),'keyRepairs':len(keyrepairs)},ensure_ascii=False))
if __name__=='__main__':repair()
