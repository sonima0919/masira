export const PDF_SKILLS=['listening','reading','writing','speaking'];
export const PDF_SKILL_NAMES={listening:'لیسنینگ',reading:'ریدینگ',writing:'رایتینگ',speaking:'اسپیکینگ'};
export function pdfPageIndices(value,count,max=40){
 const text=String(value||'').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[،٬]/g,',').replace(/[–—]/g,'-').replace(/\s+/g,'');
 if(!text){if(count>max)throw new Error('شماره صفحات همان تست را وارد کن؛ کل کتاب ارسال نمی‌شود.');return Array.from({length:count},(_,i)=>i);}
 const result=[],seen=new Set();for(const part of text.split(',')){const match=part.match(/^(\d+)(?:-(\d+))?$/);if(!match)throw new Error('صفحات را مثل ۱۲-۲۰ یا ۱۲،۱۴،۱۸ وارد کن.');const start=Number(match[1]),end=Number(match[2]||match[1]);if(start<1||end<start||end>count)throw new Error('محدوده صفحات با تعداد صفحات PDF سازگار نیست.');if(end-start+1>max)throw new Error('برای هر بخش حداکثر '+max+' صفحه انتخاب کن.');for(let p=start;p<=end;p++)if(!seen.has(p)){seen.add(p);result.push(p-1);if(result.length>max)throw new Error('برای هر بخش حداکثر '+max+' صفحه انتخاب کن.');}}
 return result;
}
export function defaultPdfSettings(exam='IELTS Academic'){return {listening:{count:40,minutes:32},reading:{count:40,minutes:60},writing:{count:2,minutes:exam==='TOEFL iBT'?30:60},speaking:{count:exam==='TOEFL iBT'?4:1,minutes:exam==='TOEFL iBT'?4:2}};}
export function formatPaperKeys(section){return section.questions.filter(q=>!['writing','speaking'].includes(q.type)).map((q,i)=>`${i+1}. ${(q.acceptedAnswers||[]).map(a=>Array.isArray(a)?a.join(' + '):a).join(' | ')}`).join('\n');}
