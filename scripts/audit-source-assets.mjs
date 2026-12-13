// Inventory actual supplied public media; never generates or substitutes question/audio content.
import {EXAM_BANK} from '../content/exam-bank.mjs';
import {existsSync,statSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
export function auditSourceAssets(){
 const root=new URL('../public/',import.meta.url),report={papers:{},present:[],missing:[]},all=new Set();
 for(const exam of EXAM_BANK){const sections={};for(const section of exam.sections){const needed=[];for(const m of section.materials||[]){if(m.audio)needed.push([m.audio,'audio']);if(m.pdf&&(!m.text||m.type==='pdf'))needed.push([m.pdf,'pdf']);if(m.image&&!m.figure)needed.push([m.image,'image']);}for(const q of section.questions||[]){if(q.image)needed.push([q.image,'image']);if(q.promptGroup?.image&&!q.promptGroup.figure)needed.push([q.promptGroup.image,'image']);for(const o of q.options||[])if(o.image)needed.push([o.image,'image']);}const missing=needed.filter(([path])=>{if(!path.startsWith('/exam-assets/'))return false;all.add(path);try{return !statSync(new URL('.'+path,root)).size;}catch{return true;}});sections[section.id]={available:missing.length===0,missingKinds:[...new Set(missing.map(([,kind])=>kind))]};}
 report.papers[exam.id]={sourceAvailable:exam.sourceUrl?.startsWith('/exam-assets/')?existsSync(new URL('.'+exam.sourceUrl,root)):true,sections};}
 for(const path of all){(existsSync(new URL('.'+path,root))?report.present:report.missing).push(path);}
 writeFileSync(new URL('../content/source-asset-manifest.mjs',import.meta.url),'// Generated from files actually present in public; contains no answers.\nexport default '+JSON.stringify(report,null,2)+';\n');
 return {papers:EXAM_BANK.length,availableSections:Object.values(report.papers).flatMap(p=>Object.values(p.sections)).filter(s=>s.available).length,missingCriticalFiles:report.missing.length};
}
if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(auditSourceAssets()));
