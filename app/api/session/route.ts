import {aiSessionStatus} from '../../../lib/ai-provider.mjs';
import {env} from 'cloudflare:workers';
import {chatGPTSignInPath,chatGPTSignOutPath} from '../../chatgpt-auth';
import {getWorkspace} from '../../../lib/workspace.mjs';
import {adminSession} from '../../../lib/admin-auth.mjs';
import {json,failure,currentUser} from '../../../lib/api';
import {trustedGatewayAuthEnabled} from '../../../lib/request-identity.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
  try{
    const params=new URL(request.url).searchParams;
    const gateway=trustedGatewayAuthEnabled(env),legacy=gateway&&params.get('legacy')==='1';
    const user=await currentUser(legacy,params.get('account')!=='1');
    const workspace=user&&env.DB?await getWorkspace(env.DB,user):null;
    const admin=await adminSession(env.DB,request.headers.get('cookie')||'');
    const response=json({user,workspace,adminAccess:!!admin,signIn:gateway?chatGPTSignInPath('/?legacy=1'):null,signUp:gateway?chatGPTSignInPath('/?legacy=1'):null,signOut:gateway?chatGPTSignOutPath('/'):null,...aiSessionStatus(env)});
    if(legacy){response.headers.append('Set-Cookie','masira_auth_method=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');response.headers.append('Set-Cookie','masira_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');}
    return response;
  }catch(e){return failure(e);}
}
