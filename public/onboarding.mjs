export const SERVICES = {
  language:'صرفاً آمادگی آزمون زبان',
  migration:'صرفاً همراهی مهاجرت تحصیلی',
  both:'زبان و مهاجرت تحصیلی'
};
export const includesLanguage = service => service !== 'migration';
export const includesMigration = service => service !== 'language';
export const LEVEL_METHODS={assess:'می‌خواهم با مسیرا تعیین سطح بدهم',known:'سطح حدودی‌ام را می‌دانم'};
export const SELF_LEVELS={'Pre-A1':'کاملاً مبتدی · پیش از A1',A1:'پایه · A1',A2:'پایه رو به متوسط · A2',B1:'متوسط · B1',B2:'متوسط رو به بالا · B2',C1:'پیشرفته · C1',C2:'تسلط بسیار بالا · C2'};
export function levelInputError(profile){
  if(!includesLanguage(profile.service))return '';
  if(!Object.hasOwn(LEVEL_METHODS,profile.levelMethod))return 'مشخص کن تعیین سطح می‌خواهی یا سطح حدودی‌ات را می‌دانی.';
  if(profile.levelMethod==='known'&&!Object.hasOwn(SELF_LEVELS,profile.selfLevel))return 'سطح حدودی خودت را انتخاب کن.';
  return '';
}
export function registrationRoute(profile){return !includesLanguage(profile.service)?'dashboard':profile.levelMethod==='assess'?'assessment':'plan';}
export const latinName = value => /^[A-Za-z]+(?:[ .'-]+[A-Za-z]+)*$/.test(String(value).trim()) && String(value).trim().length >= 2 && String(value).trim().length <= 100;
export const validUsername = value => /^[a-z0-9][a-z0-9._-]{2,29}$/.test(String(value).trim().toLowerCase());
export function normalizePhone(value='') {
  let phone=String(value).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[\s()\-]/g,'');
  if(/^09\d{9}$/.test(phone))phone='+98'+phone.slice(1);
  if(phone.startsWith('00'))phone='+'+phone.slice(2);
  return phone;
}
export const validPhone = value => /^\+[1-9]\d{7,14}$/.test(normalizePhone(value));
export function selectedProfile(profile){
  const p={...profile};
  if(!includesMigration(p.service))Object.assign(p,{goal:'study',degree:'master',field:'',gpa:'',gpaScale:'20',country:'',countryCode:'',additionalCountries:[],budget:'',visaFunds:'',budgetCurrency:'',research:'',cv:''});
  if(!includesLanguage(p.service))Object.assign(p,{exam:'',scoreScale:'',target:'',currentScore:'',examDate:'',studyDays:[],levelMethod:'',selfLevel:''});
  if(p.levelMethod!=='known')p.selfLevel='';
  return p;
}
export function accountInputError(profile,credentials={}) {
  if(!latinName(profile.name))return 'نام و نام خانوادگی را فقط با حروف انگلیسی وارد کن؛ مثلاً Mahdi Hedayati.';
  if(!validPhone(profile.phone))return 'شماره همراه معتبر بنویس؛ مثلاً ۰۹۱۲۳۴۵۶۷۸۹.';
  if(!validUsername(credentials.username))return 'نام کاربری باید ۳ تا ۳۰ کاراکتر و شامل حروف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشد.';
  if(typeof credentials.password!=='string'||credentials.password.length<10||credentials.password.length>128)return 'رمز عبور باید بین ۱۰ تا ۱۲۸ کاراکتر باشد.';
  if(!Object.hasOwn(SERVICES,profile.service))return 'یکی از سه هدف را انتخاب کن.';
  return '';
}
