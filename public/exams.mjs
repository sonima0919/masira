// Exam formats checked against the linked official sources on 2026-10-24.
const four=['reading','listening','writing','speaking'];
const ieltsSource='https://takeielts.britishcouncil.org/what-is-ielts/how-it-works/test-types';
const ibtSource='https://www.ets.org/toefl/test-takers/ibt/about/content.html';
const numeric=(min,max,example,label)=>({kind:'numeric',min,max,example,label});
const band=numeric(0,9,'7','باند ۰ تا ۹');
const ibtScales={'1-6':numeric(1,6,'5','مقیاس ۱ تا ۶ · قالب ۲۰۲۶'),'0-120':numeric(0,120,'100','مقیاس ۰ تا ۱۲۰ · کارنامه قدیمی یا نمره مقایسه‌ای')};
const ielts=(planKey,note)=>({family:'IELTS',planKey,skills:four,scales:{band},defaultScale:'band',source:ieltsSource,note});
export const EXAM_CATALOG={
 'IELTS Academic':ielts('ielts-academic','چهار مهارت؛ رایتینگ شامل گزارش اطلاعات و مقاله، و ریدینگ با متن‌های دانشگاهی است.'),
 'IELTS General Training':ielts('ielts-general','چهار مهارت؛ رایتینگ شامل نامه و مقاله، و ریدینگ با متن‌های روزمره و کاری است.'),
 'TOEFL iBT':{family:'TOEFL',planKey:'ibt-2026',skills:four,scales:ibtScales,defaultScale:'1-6',source:ibtSource,note:'قالب ۲۰۲۶: تمرین‌های متن روزمره و علمی، جمله‌سازی، ایمیل، بحث دانشگاهی و پاسخ گفتاری. برنامه آمادگی برای برگزاری در مرکز یا Home Edition یکسان است.'}
};
export const EXAMS=Object.keys(EXAM_CATALOG);
const aliases={'IELTS General':'IELTS General Training',TOEFL:'TOEFL iBT','TOEFL iBT (Test Center)':'TOEFL iBT','TOEFL iBT Home Edition':'TOEFL iBT'};
export function normalizeExam(value){const key=aliases[value]||value;return Object.hasOwn(EXAM_CATALOG,key)?key:'';}
export function examInfo(value){return EXAM_CATALOG[normalizeExam(value)]||EXAM_CATALOG['IELTS Academic'];}
export function normalizeScoreScale(exam,scale){
 if(!normalizeExam(exam))return typeof scale==='string'?scale:'';
 const info=examInfo(exam);
 if(Object.hasOwn(info.scales,scale))return scale;
 return exam==='TOEFL'?'0-120':info.defaultScale;
}
export function scoreInfo(profile){
 if(!normalizeExam(profile.exam))return {kind:'other',example:'',label:'ابتدا آزمون را انتخاب کن'};
 const info=examInfo(profile.exam);return info.scales[normalizeScoreScale(profile.exam,profile.scoreScale)]||info.scales[info.defaultScale];
}
export function examSkills(profile){return [...examInfo(profile.exam).skills];}

export function examScoreError(profile){
 if(!normalizeExam(profile.exam))return '';
 const info=scoreInfo(profile);if(info.kind!=='numeric')return '';
 for(const [key,label] of [['target','نمره هدف'],['currentScore','نمره رسمی فعلی']]){
  if(profile[key]===''||profile[key]==null)continue;
  const score=Number(profile[key]);if(!Number.isFinite(score)||score<info.min||score>info.max)return `${label} باید در بازه ${info.min} تا ${info.max} باشد؛ مقیاس نمره را هم بررسی کن.`;
 }
 return '';
}
const sharedIelts={
 listening:['پاسخ‌های کوتاه یک مکالمه روزمره را مرور کن','برای بخش دوم شنیداری، جزئیات را یادداشت کن','تمرین دنبال‌کردن گفت‌وگوی چندنفره','نکته‌های اصلی یک ارائه را ثبت کن','یک بخش شنیداری را زمان‌دار تمرین کن','املای پاسخ‌ها و محدودیت تعداد واژه را بررسی کن','پاسخ‌های اشتباه شنیدار را دوباره گوش کن'],
 speaking:['برای بخش اول، به سؤال‌های شخصی پاسخ بده','یک پاسخ بخش دوم را ضبط کن','برای بخش سوم، نظرت را با دلیل بگو','در پاسخ ضبط‌شده، مکث و تکرار را بررسی کن','به یک سؤال بخش سوم مثال اضافه کن','تلفظ واژه‌های پرتکرار پاسخ‌هایت را تمرین کن','یک گفت‌وگوی سه‌بخشی کوتاه تمرین کن']
};
const banks={
 'ielts-academic':{...sharedIelts,
  reading:['یک متن دانشگاهی را برای ایده اصلی بخوان','در متن علمی، اطلاعات مشخص را پیدا کن','تمرین تطبیق عنوان با بندها','برای پاسخ‌های درست، شاهد متنی مشخص کن','یک متن Academic را زمان‌دار تمرین کن','اشتباه‌های سؤال‌های چندگزینه‌ای را مرور کن','واژه‌های آکادمیک را در بافت متن مرور کن'],
  writing:['برای Task 1، روند یک نمودار را توصیف کن','یک نمای کلی روشن برای گزارش بنویس','مقایسه داده‌های یک جدول را تمرین کن','برای Task 2، طرح مقاله و دلیل‌ها را بنویس','یک گزارش کوتاه فرایند یا نقشه تمرین کن','یک مقاله را از نظر انسجام بازنویسی کن','خطاهای گزارش و مقاله هفته را مرور کن']},
 'ielts-general':{...sharedIelts,
  reading:['در یک آگهی، اطلاعات کاربردی را پیدا کن','یک دستورالعمل کاری را بخوان','پرسش‌های یک متن روزمره را پاسخ بده','اطلاعات دو متن کوتاه را مقایسه کن','یک بخش General Reading را زمان‌دار تمرین کن','واژه‌های متن‌های کاری را مرور کن','خطاهای درک مطلب روزمره را تحلیل کن'],
  writing:['برای Task 1، یک نامه رسمی بنویس','یک نامه نیمه‌رسمی تمرین کن','یک نامه دوستانه با هدف روشن بنویس','برای Task 2، مقاله همراه با دلیل طرح کن','لحن و خواسته‌های نامه را بازبینی کن','یک مقاله را از نظر انسجام بازنویسی کن','خطاهای نامه و مقاله هفته را مرور کن']},
 'ibt-2026':{
  reading:['حروف جاافتاده واژه‌های متن را کامل کن','یک پیام یا آگهی روزمره را بخوان','ایده اصلی متن دانشگاهی را مشخص کن','در بافت متن، معنی واژه را پیدا کن','تمرین ترکیبی ریدینگ قالب ۲۰۲۶','شاهد پاسخ‌های متن دانشگاهی را بررسی کن','خطاهای تکمیل واژه و درک مطلب را مرور کن'],
  listening:['پاسخ مناسب به یک جمله شنیده‌شده را انتخاب کن','جزئیات مکالمه کوتاه را یادداشت کن','اطلاعات یک اعلان را ثبت کن','یک گفتار دانشگاهی کوتاه را خلاصه کن','تمرین ترکیبی شنیدار قالب ۲۰۲۶','نکته‌های ضمنی مکالمه را مرور کن','پاسخ‌های اشتباه شنیدار را بازبینی کن'],
  writing:['واژه‌ها را به یک جمله درست تبدیل کن','یک ایمیل با هدف مشخص بنویس','در یک بحث دانشگاهی، نظر و دلیل بنویس','ترتیب اجزای جمله را مرور کن','یک ایمیل را از نظر ارتباط و لحن ویرایش کن','پاسخ بحث دانشگاهی را روشن‌تر بازنویسی کن','تمرین ترکیبی نوشتار قالب ۲۰۲۶'],
  speaking:['یک جمله شنیده‌شده را دقیق تکرار کن','به سؤال مصاحبه درباره تجربه شخصی پاسخ بده','چند جمله با طول متفاوت را تکرار کن','در مصاحبه، دلیل و مثال اضافه کن','روانی و وضوح پاسخ ضبط‌شده را بررسی کن','تمرین ترکیبی تکرار جمله و مصاحبه','اشتباه‌های گفتاری هفته را مرور کن']},

};
export function examActivity(profile,skill,index){const info=examInfo(profile.exam);const title=banks[info.planKey]?.[skill]?.[index%7];return title||null;}
