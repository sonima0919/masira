import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {freshState,normalizeProfile} from '../public/core.mjs';
import {createAccount,loginAccount,sessionUser,revokeSession,sessionCookie,readSessionCookie,limitAuth,SESSION_SECONDS} from '../lib/accounts.mjs';
import {getWorkspace,putWorkspace,deleteWorkspace,validateProfile} from '../lib/workspace.mjs';
import {accountInputError,normalizePhone,selectedProfile,registrationRoute} from '../public/onboarding.mjs';

function database(){
 const sql=new DatabaseSync(':memory:');
 for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
 return {prepare(query){let params=[];const stmt=sql.prepare(query);return {bind(...p){params=p;return this;},async first(){return stmt.get(...params)||null;},async run(){return stmt.run(...params);},async all(){return {results:stmt.all(...params)};}};},async batch(statements){sql.exec('BEGIN');try{const r=await Promise.all(statements.map(s=>s.run()));sql.exec('COMMIT');return r;}catch(e){sql.exec('ROLLBACK');throw e;}}};
}
const signup=service=>({username:'qa.sample',password:'test-only-password',profile:{...freshState().profile,name:'QA Sample',phone:'+12025550123',service,field:'Psychology',research:'Clinical psychology',country:'Italy',budget:'15000',visaFunds:'20000',cv:'Relevant education and research background. '.repeat(5)}});

test('signup and subsequent login preserve the selected route on a fresh server session',async()=>{
 for(const service of ['language','migration','both']){
  const db=database(),input=signup(service),created=await createAccount(db,input);
  const login=await loginAccount(db,{username:'QA.SAMPLE',password:input.password});
  assert.equal(login.user.userId,created.user.userId);assert.notEqual(login.token,created.token);
  const user=await sessionUser(db,login.token),workspace=await getWorkspace(db,user);
  assert.equal(workspace.state.profile.service,service);
  assert.equal(!!workspace.state.profile.field,service!=='language');assert.equal(!!workspace.state.profile.target,service!=='migration');
  if(service==='migration')assert.deepEqual(workspace.state.profile.studyDays,[]);
  assert.equal((await putWorkspace(db,user,workspace.state,1)).revision,2);
 }
});
test('language signup requires a level method and keeps self-report separate from official scores',async()=>{
 const input=signup('language');
 await assert.rejects(createAccount(database(),{...input,profile:{...input.profile,levelMethod:''}}),e=>e.code==='invalid_level_choice');
 await assert.rejects(createAccount(database(),{...input,profile:{...input.profile,levelMethod:'known',selfLevel:''}}),e=>e.code==='invalid_level_choice');
 const db=database(),created=await createAccount(db,{...input,profile:{...input.profile,levelMethod:'known',selfLevel:'B2'}});
 const login=await loginAccount(db,input),saved=(await getWorkspace(db,login.user)).state.profile;
 assert.equal(saved.levelMethod,'known');assert.equal(saved.selfLevel,'B2');assert.equal(saved.currentScore,'');assert.equal(created.workspace.state.assessment.result,null);
 assert.equal(registrationRoute(saved),'plan');assert.equal(registrationRoute(input.profile),'assessment');
 const migration=selectedProfile({...signup('migration').profile,levelMethod:'known',selfLevel:'C1'});
 assert.equal(migration.levelMethod,'');assert.equal(migration.selfLevel,'');assert.equal(registrationRoute(migration),'dashboard');assert.doesNotThrow(()=>validateProfile(migration));
});
test('signup rejects a TOEFL score under the wrong scale and preserves an explicit legacy scale',async()=>{
 const input=signup('language'),profile={...input.profile,exam:'TOEFL iBT',scoreScale:'1-6',target:'100'};
 await assert.rejects(createAccount(database(),{...input,profile}),e=>e.code==='invalid_exam_score');
 await assert.rejects(createAccount(database(),{...input,profile:{...profile,exam:'PTE'}}),e=>e.code==='invalid_exam');
 const valid=await createAccount(database(),{...input,profile:{...profile,scoreScale:'0-120',currentScore:'90'}});
 assert.equal(valid.workspace.state.profile.scoreScale,'0-120');assert.equal(valid.workspace.state.profile.target,'100');
});
test('passwords and session tokens are hashed and neither is returned as account information',async()=>{
 const db=database(),input=signup('language'),created=await createAccount(db,input);
 const row=await db.prepare('SELECT * FROM account_credentials').first();assert.notEqual(row.password_hash,input.password);assert.match(row.password_hash,/^[a-f0-9]{64}$/);
 const session=await db.prepare('SELECT * FROM account_sessions').first();assert.notEqual(session.token_hash,created.token);assert.equal(JSON.stringify(created.user).includes(input.password),false);assert.equal(created.user.password_hash,undefined);assert.equal(created.user.token,undefined);
 await assert.rejects(loginAccount(db,{username:input.username,password:'incorrect'}),e=>e.code==='invalid_credentials');
 await assert.rejects(loginAccount(db,{username:'missing',password:input.password}),e=>e.code==='invalid_credentials');
});
test('duplicate usernames are case insensitive and cannot overwrite an existing workspace',async()=>{
 const db=database(),input=signup('both'),first=await createAccount(db,input);
 await assert.rejects(createAccount(db,{...input,username:'QA.SAMPLE',profile:{...input.profile,name:'Other Person'}}),e=>e.code==='username_taken');
 assert.equal((await getWorkspace(db,first.user)).state.profile.name,'QA Sample');
});
test('session revocation, expiry and account deletion reject further access',async()=>{
 const db=database(),created=await createAccount(db,signup('migration'),1000);
 assert.equal(await sessionUser(db,created.token,1000+SESSION_SECONDS*1000),null);
 assert.equal(await sessionUser(db,'invalid-token',1001),null);
 await revokeSession(db,created.token);assert.equal(await sessionUser(db,created.token,1001),null);
 const fresh=await loginAccount(db,signup('migration'));await deleteWorkspace(db,fresh.user);
 assert.equal(await sessionUser(db,fresh.token),null);assert.equal(await getWorkspace(db,fresh.user),null);
 await assert.rejects(loginAccount(db,signup('migration')),e=>e.code==='invalid_credentials');
});
test('signup validates English names, contact number, selected service and credentials',async()=>{
 const input=signup('both');assert.equal(accountInputError(input.profile,input),'');
 for(const change of [{profile:{...input.profile,name:'نام فارسی'}},{profile:{...input.profile,phone:'12'}},{password:'short'},{username:'کاربر'},{profile:{...input.profile,service:'work'}}]){
  await assert.rejects(createAccount(database(),{...input,...change}),e=>e.status===400);
 }
 assert.equal(normalizePhone('۰۹۱۲ ۳۴۵ ۶۷۸۹'),'+989123456789');
 assert.doesNotThrow(()=>validateProfile(selectedProfile(signup('language').profile)));
 assert.doesNotThrow(()=>validateProfile(normalizeProfile(selectedProfile(signup('migration').profile))));
 assert.throws(()=>validateProfile({...signup('both').profile,field:''}));
});
test('public auth throttles bursts and resets after the interval without storing raw IPs',async()=>{
 const db=database(),request=new Request('https://app.test/api/auth',{headers:{'cf-connecting-ip':'192.0.2.1'}});
 for(let i=0;i<12;i++)await limitAuth(db,request,'login','sample',1000);
 await assert.rejects(limitAuth(db,request,'login','sample',1001),e=>e.status===429);
 await limitAuth(db,request,'login','sample',1000+900000);
 const scopes=await db.prepare('SELECT scope FROM auth_limits').all();assert.ok(scopes.results.every(r=>/^[a-f0-9]{64}$/.test(r.scope)));
});
test('cookie session is HttpOnly, secure on HTTPS, and cleared by logout',()=>{
 const cookie=sessionCookie('abc','https://app.test');assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=Lax/);assert.match(cookie,/Secure/);
 assert.equal(readSessionCookie('other=x; '+cookie),'abc');assert.match(sessionCookie('','https://app.test',true),/Max-Age=0/);
});
test('a client-side resume flag cannot bypass the server resume requirement',async()=>{
 const input=signup('migration');await assert.rejects(createAccount(database(),{...input,resumeProvided:true,profile:{...input.profile,cv:''}}),e=>e.code==='resume_required');
 const created=await createAccount(database(),{...input,profile:{...input.profile,cv:''}},Date.now(),{resumeProvided:true});assert.ok(created.user.userId);
});
