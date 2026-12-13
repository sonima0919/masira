import {readSessionCookie} from './accounts.mjs';

// Only a deployment behind a gateway that removes visitor-supplied identity
// headers may opt in. A standalone server must never trust these headers.
export function trustedGatewayAuthEnabled(config={}){
  return config?.TRUST_CHATGPT_AUTH_HEADERS==='true';
}
export function chatGPTUserFromHeaders(headers,config={}){
  if(!trustedGatewayAuthEnabled(config))return null;
  const userId=headers.get('oai-authenticated-user-id'),email=headers.get('oai-authenticated-user-email');
  if(!userId||!email||userId.length>255||email.length>320)return null;
  let fullName=null;
  const encoded=headers.get('oai-authenticated-user-full-name');
  if(encoded&&headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8'){
    try{fullName=decodeURIComponent(encoded).slice(0,1000);}catch{}
  }
  return {userId,displayName:fullName??email,email,fullName};
}
export async function resolveRequestIdentity(headers,config,lookupSession,{legacy=false}={}){
  const cookie=headers.get('cookie')||'',token=readSessionCookie(cookie);
  const useLegacy=legacy&&trustedGatewayAuthEnabled(config);
  // An expired or revoked password session must not switch to another account.
  if(!useLegacy&&(token||/(?:^|;\s*)masira_auth_method=password(?:;|$)/.test(cookie)))return lookupSession(token);
  return chatGPTUserFromHeaders(headers,config);
}
