import {normalizeProfile,localISO,addDays} from './core.mjs';
export function normalizeSources(items=[]){return Array.isArray(items)?items.filter(s=>s&&typeof s.id==='string'&&typeof s.title==='string'&&['reading','listening','writing','speaking'].includes(s.skill)&&Number.isInteger(Number(s.from))&&Number(s.from)>0&&Number.isInteger(Number(s.to))&&Number(s.to)>=Number(s.from)&&Number(s.to)<=10000&&Number(s.minutesPerPage)>=5&&Number(s.minutesPerPage)<=120).slice(0,40).map(s=>({id:s.id.slice(0,100),title:s.title.slice(0,200),exam:String(s.exam||'').slice(0,100),skill:s.skill,...(typeof s.libraryId==='string'&&/^[a-f0-9-]{36}$/.test(s.libraryId)?{libraryId:s.libraryId}:{}),from:Number(s.from),to:Number(s.to),minutesPerPage:Math.round(Number(s.minutesPerPage)/5)*5})):[];}
export function makeSourcePlan(profile,sources,start=localISO(),prioritySkills=[]){
 const p=normalizeProfile(profile),selected=normalizeSources(sources).filter(s=>s.exam===p.exam);if(!selected.length)throw new Error('ابتدا منابع و محدوده صفحات را انتخاب کن.');if(!p.studyDays.length)throw new Error('روزهای مطالعه را انتخاب کن.');
 const used=new Map(selected.map(s=>[s.id,0]));
 const days=Array.from({length:7},(_,index)=>{const date=addDays(start,index);if(!p.studyDays.includes(new Date(date+'T12:00:00').getDay()))return {date,tasks:[],totalMinutes:0};
  let remaining=p.dailyMinutes;const tasks=[];
  for(let slot=0;slot<4&&remaining>0;slot++){
   const available=selected.filter(s=>used.get(s.id)<(s.to-s.from+1)*s.minutesPerPage);
   if(!available.length)break;const weighted=available.flatMap(s=>prioritySkills.slice(0,2).includes(s.skill)?[s,s]:[s]);const source=weighted[(index+slot)%weighted.length],before=used.get(source.id),capacity=(source.to-source.from+1)*source.minutesPerPage-before;
   const slice=Math.min(remaining,capacity,Math.max(5,Math.floor(remaining/(4-slot)/5)*5)),from=source.from+Math.floor(before/source.minutesPerPage),to=Math.min(source.to,source.from+Math.ceil((before+slice)/source.minutesPerPage)-1);
   tasks.push({id:`${date}:${source.id}:${before}`,skill:source.skill,title:`${source.title} · صفحه ${from}${to!==from?' تا '+to:''}`,sourceId:source.id,sourceTitle:source.title,pageFrom:from,pageTo:to,minutes:slice});used.set(source.id,before+slice);remaining-=slice;
  }
  if(remaining>0){const source=selected[index%selected.length];tasks.push({id:`${date}:${source.id}:review`,skill:source.skill,title:`مرور، تمرین و تحلیل خطاها · ${source.title}`,sourceId:source.id,sourceTitle:source.title,pageFrom:source.from,pageTo:source.to,minutes:remaining});}
  return {date,tasks,totalMinutes:p.dailyMinutes};
 });return {start,createdAt:new Date().toISOString(),exam:p.exam,scoreScale:p.scoreScale,target:p.target,dailyMinutes:p.dailyMinutes,sourceIds:selected.map(s=>s.id),days};
}
