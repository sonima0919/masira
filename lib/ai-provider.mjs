import {AppError} from './workspace.mjs';
export function aiConfiguration(env={}){
 const provider=String(env.AI_PROVIDER||'openai').toLowerCase();
 if(!['openai','gemini'].includes(provider))throw new AppError(503,'سرویس هوش مصنوعی در تنظیمات معتبر نیست.','provider_not_supported');
 return {provider,key:provider==='openai'?env.OPENAI_API_KEY:env.GEMINI_API_KEY,model:provider==='openai'?(env.OPENAI_MODEL||'gpt-6-luna'):(env.GEMINI_MODEL||'gemini-3.5-flash-lite')};
}
export function aiStatus(env={}){const c=aiConfiguration(env);return {configured:!!c.key,provider:c.provider,model:c.model,trialEnabled:env.AI_TRIAL_ENABLED==='true'};}
export function assessmentConfiguration(env={}){
 const model=env.GEMINI_ASSESSMENT_MODEL?.trim();
 return model?{provider:'gemini',key:env.GEMINI_API_KEY,model}:aiConfiguration(env);
}
export function aiSessionStatus(env={}){
 const ai=aiStatus(env);
 return {aiConfigured:ai.configured,assessmentConfigured:!!assessmentConfiguration(env).key,aiTrial:ai.trialEnabled,aiProvider:ai.provider};
}
export function trialReport(){return {simulated:true,provider:'local-test',summary:'این خروجی ثابت و آزمایشی است؛ برای بررسی اتصال بک‌اند و نمایش گزارش ساخته شده و تحلیل یا نمرهٔ واقعی نیست.',strengths:['در این بخش، نکته‌های مثبتِ مستندِ پاسخ نمایش داده می‌شوند.'],gaps:['در حالت آزمایشی هیچ ارزیابی واقعی انجام نمی‌شود.'],nextSteps:['برای تصحیح واقعی، کلید OpenAI را فقط در تنظیمات خصوصی سرور قرار بده.'],items:[],sources:[],score:null,notice:'آزمایشی · بدون فراخوانی API · بدون ثبت در کارنامه'};}
