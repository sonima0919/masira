import {env} from 'cloudflare:workers';
import {json,failure} from '../../../../lib/api';
import {assertSameOrigin,readBody,AppError} from '../../../../lib/workspace.mjs';
import {requireAdmin} from '../../../../lib/admin-auth.mjs';
import {listResources,resourceDetail,createResource,saveResource,publishResource,archiveResource} from '../../../../lib/resource-library.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{await requireAdmin(env.DB,request.headers.get('cookie')||'');const id=new URL(request.url).searchParams.get('id');return json(id?await resourceDetail(env.DB,id):{entries:await listResources(env.DB)});}catch(error){return failure(error);}}
export async function POST(request:Request){try{
 await requireAdmin(env.DB,request.headers.get('cookie')||'');assertSameOrigin(request);const body=await readBody(request,15000);
 if(body.action==='create')return json(await createResource(env.DB,body.draft),201);
 if(!Number.isSafeInteger(body.revision)||body.revision<1)throw new AppError(400,'نسخه منبع معتبر نیست.');
 if(body.action==='save')return json(await saveResource(env.DB,body.id,body.revision,body.draft));
 if(body.action==='publish')return json(await publishResource(env.DB,body.id,body.revision));
 if(body.action==='archive')return json(await archiveResource(env.DB,body.id,body.revision));
 throw new AppError(400,'درخواست معتبر نیست.');
}catch(error){return failure(error);}}
