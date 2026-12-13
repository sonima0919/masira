// Only papers present in the owner's supplied Cambridge 1–21 archive.
// Later General Training books are different source PDFs and are deliberately excluded.
import {CAMBRIDGE_EXAMS,MASIRA_FOR_NIMA} from '../public/cambridge-focus.mjs';
export {CAMBRIDGE_EXAMS};
const academic=Array.from({length:21},(_,i)=>i+1).flatMap(volume=>Array.from({length:4},(_,i)=>`cambridge-${volume}-academic-test-${volume===12?i+5:i+1}`));
const general=[['1','a'],...['2','3','5','7','8','9','10'].flatMap(volume=>['a','b'].map(test=>[volume,test]))].map(([volume,test])=>`cambridge-${volume}-general-test-${test}`);
export const CAMBRIDGE_SOURCE_IDS=Object.freeze([...academic,...general]);
const suppliedIds=new Set(CAMBRIDGE_SOURCE_IDS);
export const isSuppliedCambridge=paper=>!!paper&&suppliedIds.has(paper.id)&&CAMBRIDGE_EXAMS.includes(paper.exam);
export const selectCambridgeExam=value=>CAMBRIDGE_EXAMS.includes(value)?value:MASIRA_FOR_NIMA.defaultExam;
