import {AppError} from './workspace.mjs';
import {cleanNativePaper} from './exam-import.mjs';
import {PDF_SKILLS,defaultPdfSettings} from '../public/pdf-import-core.mjs';
export function cleanPdfImport(value,exam){
 if(!value)return null;const skills=PDF_SKILLS.filter(s=>Array.isArray(value.skills)&&value.skills.includes(s)),defaults=defaultPdfSettings(exam),settings={},sections={};
 for(const skill of PDF_SKILLS){const s=value.settings?.[skill]||defaults[skill];settings[skill]={count:Math.max(1,Math.min(['writing','speaking'].includes(skill)?10:100,Math.round(Number(s.count)||defaults[skill].count))),minutes:Math.max(1,Math.min(120,Math.round(Number(s.minutes)||defaults[skill].minutes)))};}
 for(const skill of skills){const p=value.sections?.[skill];if(!p?.section)continue;sections[skill]={section:cleanNativePaper({sections:[p.section]},{allowIncomplete:true}).sections[0],sourceId:String(p.sourceId||'').slice(0,50),keyId:p.keyId?String(p.keyId).slice(0,50):null,fingerprint:String(p.fingerprint||'').slice(0,2000),extractedAt:String(p.extractedAt||'').slice(0,40),warnings:Array.isArray(p.warnings)?p.warnings.filter(v=>typeof v==='string').slice(0,20).map(v=>v.slice(0,1000)):[],missingAnswers:Array.isArray(p.missingAnswers)?p.missingAnswers.filter(v=>typeof v==='string').slice(0,100):[],unreadable:p.unreadable===true,sourceHasPrintedAnswers:p.sourceHasPrintedAnswers===true,manualKeys:typeof p.manualKeys==='string'?p.manualKeys.slice(0,30000):''};}
 const result={skills,settings,sections};if(JSON.stringify(result).length>700000)throw new AppError(413,'حجم متن استخراج‌شده زیاد است؛ هر مهارت را در یک آزمون جدا وارد کن.');return result;
}
export function invalidatePdfSource(draft,kind){
 const skill=kind.match(/^(reading|listening|writing|speaking)-(?:pdf|key)$/)?.[1];if(!draft.pdfImport||!skill)return {...draft,keyReviewed:false,paperReviewed:false};
 const sections={...draft.pdfImport.sections};delete sections[skill];return {...draft,keyReviewed:false,paperReviewed:false,pdfImport:{...draft.pdfImport,sections}};
}
