import {includesLanguage,includesMigration,latinName,validPhone,validUsername,levelInputError} from './onboarding.mjs';
import {examScoreError} from './exams.mjs';
import {countryInfo,migrationInputError} from './countries.mjs';
export function signupPanels(p){return ['identity','credentials','goal',...(includesLanguage(p.service)&&p.service?['exam','study','level']:[]),...(includesMigration(p.service)&&p.service?['degree','background','destination','finances','resume']:[])];}
export function panelError(panel,p,credentials={},hasResume=false){
 if(panel==='identity'){if(!latinName(p.name))return 'نام را به انگلیسی وارد کن.';if(!validPhone(p.phone))return 'شماره همراه معتبر وارد کن.';}
 if(panel==='credentials'){if(!validUsername(credentials.username))return 'نام کاربری: ۳ تا ۳۰ حرف انگلیسی، عدد، نقطه، خط تیره یا زیرخط.';if(!credentials.password||credentials.password.length<10)return 'رمز عبور باید حداقل ۱۰ کاراکتر باشد.';}
 if(panel==='goal'&&!['language','migration','both'].includes(p.service))return 'یک هدف را انتخاب کن.';
 if(panel==='exam')return examScoreError(p)||(!p.target.trim()?'نمره هدف را وارد کن.':'');
 if(panel==='study'&&!p.studyDays.length)return 'حداقل یک روز مطالعه انتخاب کن.';
 if(panel==='level')return levelInputError(p);
 if(panel==='degree'&&(!['bachelor','master','phd'].includes(p.degree)||!p.field.trim()))return 'مقطع و رشته را مشخص کن.';
 if(panel==='background'&&!p.research.trim())return 'از حوزه تخصصی، تجربه یا علاقه‌هایت بنویس.';
 if(panel==='destination'&&!countryInfo(p.countryCode))return 'یک کشور را از فهرست انتخاب کن.';
 if(panel==='finances')return migrationInputError(p);
 if(panel==='resume'&&!hasResume&&(p.cv||'').trim().length<80)return 'رزومه PDF یا TXT اضافه کن؛ می‌توانی متن رزومه را هم وارد کنی.';
 return '';
}
