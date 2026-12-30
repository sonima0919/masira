import overlay from './cambridge-1-21-transcripts.json' with {type:'json'};

// Cambridge 1–21 audioscript overlay.
// The source book PDFs for volumes 5, 7, 8, 9, 13 and 16 print Tapescripts/Audioscripts that the
// imported bank never carried. This overlay fills only listening sections that have no transcripts;
// it never replaces an existing transcript set and fails loudly when the overlay no longer matches
// the bank (same contract as cambridge-1-21-repairs.mjs).
// Cambridge 13 · Test 3 Section 2 is not printed in the supplied book PDF (academic and general),
// so that part is intentionally left out of the overlay.
export function applyCambridgeTranscripts(papers,data=overlay){
 const patches=data?.papers;
 if(!patches||typeof patches!=='object')throw new Error('Cambridge transcript overlay is missing');
 const used=new Set();
 const result=papers.map(paper=>{
  const patch=Object.hasOwn(patches,paper.id)?patches[paper.id]:undefined;
  if(!patch)return paper;
  used.add(paper.id);
  const index=paper.sections.findIndex(section=>section.skill==='listening');
  if(index<0)throw new Error('Cambridge transcript overlay requires a listening section: '+paper.id);
  const section=paper.sections[index];
  if(section.transcripts?.length)throw new Error('Cambridge transcript overlay would replace existing source transcripts: '+paper.id);
  const partIds=new Set((section.parts||[]).map(part=>part.id));
  if(!Array.isArray(patch)||!patch.length||patch.length>partIds.size)throw new Error('Invalid Cambridge transcript overlay: '+paper.id);
  const seen=new Set();
  const transcripts=patch.map(entry=>{
   if(!entry||typeof entry.partId!=='string'||!partIds.has(entry.partId)||seen.has(entry.partId)||typeof entry.title!=='string'||!entry.title.trim()||entry.title.length>200||typeof entry.text!=='string'||entry.text.trim().length<500||entry.text.length>50000||typeof entry.audio!=='string'||!/^\/exam-assets\/[\w./-]+$/.test(entry.audio)||entry.audio.includes('..'))throw new Error('Invalid Cambridge transcript entry: '+paper.id);
   seen.add(entry.partId);
   return {partId:entry.partId,title:entry.title.trim(),text:entry.text,audio:entry.audio,start:Number.isFinite(entry.start)?Math.max(0,entry.start):0};
  });
  return {...paper,sections:paper.sections.map((value,i)=>i===index?{...value,transcripts}:value)};
 });
 for(const id of Object.keys(patches))if(!used.has(id))throw new Error('Cambridge transcript paper missing: '+id);
 return result;
}
