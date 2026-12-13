import {env} from 'cloudflare:workers';
import {json,failure} from '../../../../lib/api';
import {AppError,assertSameOrigin,readBody} from '../../../../lib/workspace.mjs';
import {requireAdmin} from '../../../../lib/admin-auth.mjs';
import {readResourceUpload,saveResourceAsset,removeResourceAsset} from '../../../../lib/resource-library.mjs';
export const dynamic='force-dynamic';
export async function PUT(request:Request){try{
 await requireAdmin(env.DB,request.headers.get('cookie')||'');assertSameOrigin(request,['application/pdf','audio/','text/plain','application/octet-stream']);
 const p=new URL(request.url).searchParams,id=p.get('id'),kind=p.get('kind'),revision=Number(p.get('revision'));
 if(!Number.isSafeInteger(revision)||revision<1)throw new AppError(400,'نسخه منبع معتبر نیست.');
 return json(await saveResourceAsset(env.DB,env.BUCKET,id,revision,kind,await readResourceUpload(request,kind)));
}catch(error){return failure(error);}}
export async function DELETE(request:Request){try{await requireAdmin(env.DB,request.headers.get('cookie')||'');assertSameOrigin(request);const body=await readBody(request,2000);return json(await removeResourceAsset(env.DB,body.id,body.revision,body.assetId));}catch(error){return failure(error);}}
