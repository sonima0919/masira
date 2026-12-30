import overlay from './cambridge-1-21-reading-repairs.json' with {type:'json'};

// Cambridge 1–21 reading passage repairs (see reports/masira-reading-ocr-audit.md).
// The imported reading materials carried column-interleaved passages, a truncated passage,
// duplicated section text, OCR word errors, stray page furniture (page numbers, running
// headers, watermarks) and leaked question blocks. Each overlay entry carries the hash of
// the text it replaces so a stale overlay fails loudly instead of silently overwriting
// different content (same contract as cambridge-1-21-repairs.mjs).
function fnv1a64(value){
 let hash=0xcbf29ce484222325n;
 for(const byte of new TextEncoder().encode(value)){
  hash^=BigInt(byte);
  hash=(hash*0x100000001b3n)&0xffffffffffffffffn;
 }
 return hash.toString(16).padStart(16,'0');
}

export function applyCambridgeReadingRepairs(papers,data=overlay){
 const patches=data?.materials;
 if(!patches||typeof patches!=='object')throw new Error('Cambridge reading repair overlay is missing');
 const used=new Set();
 const result=papers.map(paper=>{
  let changed=false;
  const sections=paper.sections.map(section=>{
   if(section.skill!=='reading'||!Array.isArray(section.materials))return section;
   const materials=section.materials.map(material=>{
    const patch=Object.hasOwn(patches,material.id)?patches[material.id]:undefined;
    if(!patch)return material;
    used.add(material.id);
    if(typeof patch.text!=='string'||patch.text.trim().length<200)throw new Error('Invalid Cambridge reading repair text: '+material.id);
    if(typeof patch.previousHash!=='string'||fnv1a64(material.text??'')!==patch.previousHash||(material.text??'').length!==patch.previousLength){
     throw new Error('Cambridge reading repair does not match source text: '+material.id);
    }
    changed=true;
    return {...material,text:patch.text};
   });
   return changed?{...section,materials}:section;
  });
  return changed?{...paper,sections}:paper;
 });
 for(const id of Object.keys(patches))if(!used.has(id))throw new Error('Cambridge reading repair material missing: '+id);
 return result;
}
