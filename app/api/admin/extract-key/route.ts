import {aiConfiguration,aiStatus} from '../../../../lib/ai-provider.mjs';
import {env} from 'cloudflare:workers';
import {json,failure} from '../../../../lib/api';
import {readBody,assertSameOrigin} from '../../../../lib/workspace.mjs';
import {requireAdmin} from '../../../../lib/admin-auth.mjs';
import {withModelQuota} from '../../../../lib/model-usage.mjs';
import {extractPracticeKey} from '../../../../lib/practice-library.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{const admin=await requireAdmin(env.DB,request.headers.get('cookie')||'');assertSameOrigin(request);const body=await readBody(request,2000);return json(await withModelQuota(env.DB,admin,'extract-key:'+body.id,()=>extractPracticeKey({db:env.DB,bucket:env.BUCKET,id:body.id,key:aiConfiguration(env).key,model:aiConfiguration(env).model})));}catch(error){return failure(error);}}
