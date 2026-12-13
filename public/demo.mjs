import {freshState,normalizeProfile} from './core.mjs';
import {SERVICES,SELF_LEVELS} from './onboarding.mjs';
import {scoreInfo} from './exams.mjs';

export const DEMO_KEY='masira.demo.v1';
export function demoProfile(input={}){
  const defaults=freshState().profile;
  const current=normalizeProfile({...defaults,...input});
  return normalizeProfile({...defaults,...input,
    name:String(input.name||'').trim()||'Demo User',
    phone:'',username:'',
    service:Object.hasOwn(SERVICES,input.service)?input.service:'both',
    levelMethod:input.levelMethod==='known'&&Object.hasOwn(SELF_LEVELS,input.selfLevel)?'known':'assess',
    field:String(input.field||'').trim()||'Psychology',
    exam:String(input.exam||'').trim()||defaults.exam,
    target:String(input.target||'').trim()||scoreInfo(current).example,
    studyDays:input.studyDays?.length?input.studyDays:defaults.studyDays
  });
}
export function demoState(input={}){const state=freshState();state.profile=demoProfile(input);return state;}
