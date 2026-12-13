import {AppError} from './workspace.mjs';
const api='https://api.openai.com/v1';
function strictSchema(schema){
 if(!schema||typeof schema!=='object')return schema;
 const out=structuredClone(schema);
 function walk(s){if(!s||typeof s!=='object')return;if(s.type==='object'||s.properties){s.additionalProperties=false;s.required=Object.keys(s.properties||{});for(const v of Object.values(s.properties||{}))walk(v);}if(s.items)walk(s.items);for(const key of ['anyOf','allOf','oneOf'])for(const v of s[key]||[])walk(v);}
 walk(out);return out;
}
async function providerFetch(path,options,fetcher){
 let response;try{response=await fetcher(api+path,{...options,signal:AbortSignal.timeout(110000)});}catch{throw new AppError(504,'زمان پاسخ OpenAI تمام شد؛ دوباره تلاش کن.','provider_timeout');}
 if(!response.ok){const error=new AppError(response.status===429?429:[401,403].includes(response.status)?503:502,response.status===429?'اعتبار یا ظرفیت OpenAI کافی نیست؛ تنظیمات حساب API را بررسی کن.':'اتصال OpenAI تکمیل نشد؛ تنظیمات سرویس را بررسی کن.',response.status===429?'provider_quota':'provider_error');if(response.status===429)error.retryAfter=Math.max(15,Math.min(3600,Number(response.headers.get('retry-after'))||60));throw error;}
 try{return await response.json();}catch{throw new AppError(502,'پاسخ OpenAI قابل خواندن نیست.','invalid_response');}
}
export async function generateOpenAI({key,model='gpt-6-luna',system='',parts=[],schema=null,tools=null,maxTokens=6500,fetcher=fetch}){
 if(!key)throw new AppError(503,'کلید OpenAI هنوز تنظیم نشده است.','ai_not_configured');
 if(!/^gpt-[a-z0-9.-]+$/.test(model))throw new AppError(503,'مدل OpenAI معتبر نیست.','model_not_supported');
 const content=[],transcripts=[];
 for(const part of parts){
  if(typeof part.text==='string')content.push({type:'input_text',text:part.text});
  if(part.inlineData){const {mimeType,data}=part.inlineData;
   if(mimeType.startsWith('audio/')){
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));if(bytes.length>8*1048576)throw new AppError(413,'فایل صوتی بیش از حد مجاز است.');
    const form=new FormData();form.set('model','gpt-transcribe');form.set('file',new File([bytes],'response.'+(mimeType.includes('webm')?'webm':mimeType.includes('ogg')?'ogg':mimeType.includes('wav')?'wav':mimeType.includes('mpeg')?'mp3':'m4a'),{type:mimeType}));
    const t=await providerFetch('/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+key},body:form},fetcher);
    if(typeof t.text!=='string'||!t.text.trim())throw new AppError(422,'گفتار قابل تشخیص نبود.','audio_unassessable');
    transcripts.push(t.text);content.push({type:'input_text',text:'Actual audio transcription (pronunciation and audible fluency cannot be judged from this text): '+t.text});
   }else if(mimeType.startsWith('image/'))content.push({type:'input_image',image_url:`data:${mimeType};base64,${data}`,detail:'auto'});
   else if(mimeType==='application/pdf')content.push({type:'input_file',filename:'source.pdf',file_data:`data:${mimeType};base64,${data}`});
   else if(mimeType.startsWith('text/'))content.push({type:'input_text',text:new TextDecoder().decode(Uint8Array.from(atob(data),c=>c.charCodeAt(0)))});
   else throw new AppError(415,'نوع فایل برای OpenAI پشتیبانی نمی‌شود.');
  }
 }
 const search=!!tools?.length;
 const payload={model,store:false,instructions:system+(transcripts.length?'\nYou only have a transcription, not audible phonetic evidence. Set assessable=false,score=null,cefr=""; provide the actual transcript and qualitative text feedback only. Do not score pronunciation or fluency.':''),input:[{role:'user',content}],max_output_tokens:maxTokens,reasoning:{effort:'low'},...(schema?{text:{format:{type:'json_schema',name:'masira_output',strict:true,schema:strictSchema(schema)}}}:{}),...(search?{tools:[{type:'web_search'}],tool_choice:'required',include:['web_search_call.action.sources'],max_tool_calls:4}:{})};
 const response=await providerFetch('/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload)},fetcher);
 if(response.status!=='completed')throw new AppError(502,'پاسخ OpenAI کامل نشد.','incomplete_response');
 const messages=(response.output||[]).filter(o=>o.type==='message').flatMap(o=>o.content||[]);
 if(messages.some(p=>p.type==='refusal'))throw new AppError(422,'این درخواست توسط مدل قابل پردازش نبود.','provider_blocked');
 const text=messages.filter(p=>p.type==='output_text').map(p=>p.text).join('');let data=null;
 if(schema){try{data=JSON.parse(text);}catch{throw new AppError(502,'ساختار پاسخ OpenAI معتبر نیست.','invalid_response');}}
 if(transcripts.length&&data&&Object.hasOwn(data,'assessable')){data.assessable=false;data.score=null;data.cefr='';data.transcript=transcripts.join('\n\n');data.criteria=[];data.summary='این گزارش فقط از متنِ تبدیل‌شدهٔ صدای واقعی تهیه شده؛ نمرهٔ تلفظ یا روانی گفتار تولید نشده است. '+(data.summary||'');}
 const sources=[];for(const item of response.output||[])if(item.type==='web_search_call'&&item.status==='completed')for(const source of item.action?.sources||[])if(source.url)sources.push(source.url);
 for(const message of messages)for(const a of message.annotations||[])if(a.type==='url_citation'&&a.url)sources.push(a.url);
 return {data,text,model,candidate:{urlContextMetadata:{urlMetadata:[...new Set(sources)].map(retrievedUrl=>({retrievedUrl,urlRetrievalStatus:'URL_RETRIEVAL_STATUS_SUCCESS'}))}}};
}
