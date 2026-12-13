import test from 'node:test';
import assert from 'node:assert/strict';
import {trustedGatewayAuthEnabled,chatGPTUserFromHeaders,resolveRequestIdentity} from '../lib/request-identity.mjs';

const gatewayHeaders=(extra={})=>new Headers({'oai-authenticated-user-id':'gateway-user','oai-authenticated-user-email':'gateway@example.test','oai-authenticated-user-full-name':encodeURIComponent('Trusted Gateway User'),'oai-authenticated-user-full-name-encoding':'percent-encoded-utf-8',...extra});
const enabled={TRUST_CHATGPT_AUTH_HEADERS:'true'};

test('standalone auth rejects visitor supplied gateway identity headers by default',async()=>{
 const h=gatewayHeaders();
 for(const config of [{},{TRUST_CHATGPT_AUTH_HEADERS:'false'},{TRUST_CHATGPT_AUTH_HEADERS:true},{TRUST_CHATGPT_AUTH_HEADERS:'TRUE'}]){
  assert.equal(trustedGatewayAuthEnabled(config),false);
  assert.equal(chatGPTUserFromHeaders(h,config),null);
  assert.equal(await resolveRequestIdentity(h,config,()=>{throw new Error('No cookie lookup expected');}),null);
 }
 assert.equal(await resolveRequestIdentity(h,{},()=>null,{legacy:true}),null);
});

test('only an explicitly trusted gateway can supply a legacy identity',async()=>{
 const h=gatewayHeaders(),user=await resolveRequestIdentity(h,enabled,()=>{throw new Error('No cookie lookup expected');});
 assert.equal(user.userId,'gateway-user');assert.equal(user.fullName,'Trusted Gateway User');assert.equal(user.displayName,'Trusted Gateway User');
 assert.equal(chatGPTUserFromHeaders(new Headers({'oai-authenticated-user-id':'missing-email'}),enabled),null);
 assert.equal(chatGPTUserFromHeaders(gatewayHeaders({'oai-authenticated-user-full-name':'%broken'}),enabled).fullName,null);
 assert.equal(chatGPTUserFromHeaders(gatewayHeaders({'oai-authenticated-user-id':'x'.repeat(256)}),enabled),null);
});

test('password identity takes precedence and an expired session cannot fall back to a different account',async()=>{
 const token='a'.repeat(64),h=gatewayHeaders({cookie:'masira_session='+token+'; masira_auth_method=password'}),passwordUser={userId:'local:owner',provider:'password'};
 assert.equal(await resolveRequestIdentity(h,enabled,t=>{assert.equal(t,token);return passwordUser;}),passwordUser);
 assert.equal(await resolveRequestIdentity(h,enabled,()=>null),null);
 assert.equal(await resolveRequestIdentity(gatewayHeaders({cookie:'masira_auth_method=password'}),enabled,t=>{assert.equal(t,'');return null;}),null);
 // A query parameter does not disable a valid password session on standalone hosts.
 assert.equal(await resolveRequestIdentity(h,{},()=>passwordUser,{legacy:true}),passwordUser);
 assert.equal((await resolveRequestIdentity(h,enabled,()=>passwordUser,{legacy:true})).userId,'gateway-user');
});
