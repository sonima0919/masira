import {env} from 'cloudflare:workers';
import {json} from '../../../lib/api';
import {aiStatus,assessmentConfiguration} from '../../../lib/ai-provider.mjs';
import {sourceReadiness} from '../../../lib/source-assets.mjs';
export const dynamic='force-dynamic';
export async function GET(){
 let database=false;
 try{database=!!await env.DB?.prepare('SELECT 1 AS ready').first();}catch{}
 const ai=aiStatus(env),assessment=assessmentConfiguration(env),ready=database&&!!env.BUCKET;
 return json({status:ready?'ready':'setup_required',storage:{database,files:!!env.BUCKET},
  ai:{...ai,liveVerified:false},assessment:{configured:!!assessment.key,provider:assessment.provider,model:assessment.model,liveVerified:false},
  content:sourceReadiness()},ready?200:503);
}
