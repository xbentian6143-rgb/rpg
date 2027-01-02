import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash,sign} from 'node:crypto';
import {runInNewContext} from 'node:vm';
import {createProofVerifier,fields} from '../../supabase/functions/giftale-ios-gamecenter/proof.mjs';
import {createGameCenterHandler} from '../../supabase/functions/giftale-ios-gamecenter/handler.mjs';

const root=new URL('..',import.meta.url),read=p=>readFileSync(new URL(p,root),'utf8');
const id='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const gcUser={id,email:'test@gamecenter.giftale.invalid',email_confirmed_at:'2027-01-01',is_anonymous:false,app_metadata:{giftale_gamecenter_v1:true},identities:[]};
const appleUser={...gcUser,id:other,app_metadata:{},identities:[{provider:'apple'}]};
const guest={id,is_anonymous:true,identities:[]};

test('Apple GameKit signature validates timestamp, bundle, certificate pin, and signed player identity',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'gc-proof-test-'));
 try{
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-subj','/CN=Giftale Test Only','-days','1','-keyout',join(dir,'key.pem'),'-out',join(dir,'cert.pem')],{stdio:'ignore'});
  execFileSync('openssl',['x509','-in',join(dir,'cert.pem'),'-outform','DER','-out',join(dir,'cert.der')]);
  const der=readFileSync(join(dir,'cert.der')),key=readFileSync(join(dir,'key.pem'));
  const now=Date.now(),proof={bundleID:'games.giftale.app',teamPlayerID:'T:test-abc',timestamp:String(now),
    publicKeyURL:'https://static.gc.apple.com/public-key/gc-test.cer',salt:Buffer.from('fixture-salt').toString('base64'),
    signature:Buffer.from('placeholder').toString('base64')};
  proof.signature=sign('RSA-SHA256',fields(proof,now).signed,key).toString('base64');
  const pin=createHash('sha256').update(der).digest('hex');
  const verify=createProofVerifier({loadCertificate:async()=>der,trustedFingerprints:[pin],subjectSecret:'test-only-not-production-key-01234567890',clock:()=>now});
  const result=await verify(proof);
  assert.match(result.subject,/^[a-f0-9]{64}$/);assert.match(result.proofHash,/^[a-f0-9]{64}$/);
  for(const changed of [{teamPlayerID:'T:someone-else'},{bundleID:'games.other'},{timestamp:String(now-121000)},{timestamp:String(now+11000)},
      {publicKeyURL:'https://example.org/public-key/gc-test.cer'},{publicKeyURL:'https://static.gc.apple.com.evil.invalid/public-key/gc-test.cer'},
      {publicKeyURL:'https://static.gc.apple.com/public-key/gc-test.cer?x=1'},{salt:'invalid!!'},{signature:Buffer.from('tamper').toString('base64')}])
    await assert.rejects(verify({...proof,...changed}));
  const untrusted=createProofVerifier({loadCertificate:async()=>der,trustedFingerprints:['0'.repeat(64)],subjectSecret:'test-only-not-production-key-01234567890',clock:()=>now});
  await assert.rejects(untrusted(proof));
  assert.throws(()=>createProofVerifier({loadCertificate:async()=>der,trustedFingerprints:[],subjectSecret:'x'}));
 }finally{rmSync(dir,{recursive:true,force:true})}
});

function server({existing=null,user=appleUser,owner=null,tokenID=null}={}){
 const replays=new Set(),bindings=new Map(),events=[];
 if(existing)bindings.set('game-subject',{user_id:existing});
 const handler=createGameCenterHandler({
  verifyProof:async p=>{if(!p?.valid)throw Error('bad signature');return {subject:'game-subject',proofHash:p.key}},
  consumeProof:async hash=>{if(replays.has(hash))return false;replays.add(hash);return true},
  lookup:async subject=>bindings.get(subject),
  insertBinding:async(subject,user_id)=>{if(bindings.has(subject)||[...bindings.values()].some(x=>x.user_id===user_id))return false;bindings.set(subject,{user_id});events.push(['bind',user_id]);return true},
  authenticate:async()=>user,
  createBrokerUser:async()=>{events.push(['create']);return gcUser},
  getUser:async uid=>uid===id?gcUser:appleUser,
  resolveOwner:async uid=>owner??uid,
  issueToken:async u=>{events.push(['issue',u.id]);return {userId:tokenID??u.id,hash:'one-time-test-hash'}}
 });
 const call=(op,key,create=false,valid=true)=>handler({op,create,proof:{key,valid}},'Bearer fixture');
 return {events,bindings,call};
}
test('first install can create and resume one durable Game Center user; replay cannot issue tokens',async()=>{
 const s=server();
 assert.deepEqual(await s.call('resume','a'),{status:'notLinked'});
 assert.deepEqual(await s.call('resume','b',true),{status:'credential',tokenHash:'one-time-test-hash',authUserId:id});
 assert.equal((await s.call('resume','c',true)).authUserId,id);
 await assert.rejects(s.call('resume','c',true));await assert.rejects(s.call('resume','d',true,false));
 assert.equal(s.events.filter(x=>x[0]==='create').length,1);
 assert.equal(s.events.filter(x=>x[0]==='issue').length,2);
});
test('Game Center never rebinds another adventure, upgrades an anonymous email, or issues a token to a rebound owner',async()=>{
 const g=server({user:guest});assert.deepEqual(await g.call('bind','a'),{status:'needsApple'});assert.equal(g.events.length,0);
 const conflict=server({existing:id,user:appleUser});assert.deepEqual(await conflict.call('bind','a'),{status:'conflict'});assert.equal(conflict.events.length,0);
 const existing=server();assert.deepEqual(await existing.call('bind','a'),{status:'linked'});
 assert.equal((await existing.call('resume','b')).authUserId,other);
 const alias=server({existing:id,owner:other});await assert.rejects(alias.call('resume','a'));assert.equal(alias.events.length,0);
 const wrong=server({existing:id,tokenID:other});await assert.rejects(wrong.call('resume','a'));
});
function clientFixture({launchQA=false,nativeStatus='proof',serverStatus='credential',available=true,localOwner=null,existingSession=null,rawUser=id,serverUser=id,mappedUser=id,durable=true}={}){
 const events=[],session={access_token:'test-at',refresh_token:'test-rt',user:{id}};
 let active=existingSession,cloudReady=true;
 const fakeUser=durable?{...gcUser,id:mappedUser}:guest;
 const client={auth:{
  getSession:async()=>({data:{session:active},error:null}),
  signInAnonymously:async()=>{events.push('guest');return {data:{session:{user:guest}},error:null}},
  setSession:async()=>{events.push('install');active=session;return {data:{session,user:fakeUser},error:null}},
  getUser:async()=>({data:{user:fakeUser},error:null})
 }};
 const temp={auth:{
  verifyOtp:async()=>{events.push('exchange');return {data:{session,user:{id:rawUser}},error:null}},
  getUser:async()=>({data:{user:fakeUser},error:null}),stopAutoRefresh:()=>{}
 }};
 const box={window:{GiftaleReleaseQA:launchQA,Capacitor:{Plugins:{GiftaleAccount:{gameCenterProof:async args=>{events.push(args.interactive?'interactive':'silent');return {status:nativeStatus}}}}}},
  location:{protocol:'capacitor:',hostname:'localhost'},
  giftaleSupabaseUrl:'https://nzwlwmeqlpbqkkadvuua.supabase.co',giftaleSupabaseKey:'public-test',
  giftaleNewSave:true,accountSave:{},p:{giftaleIntro:'concept'},giftaleAccountOwner:()=>localOwner,giftaleMarker:()=>null,
  giftaleBetaAccepted:()=>true,giftaleV2Client:()=>temp,giftaleRestorePending:()=>false,giftaleResetting:false,giftaleCloudConflict:false,
  giftaleAuthClient:()=>client,giftaleCloudReady:cloudReady,giftaleCloudUser:id,giftaleOwnerMatches:()=>true,
  URL,AbortController,setTimeout,clearTimeout,fetch:async(_url,opts)=>({ok:true,json:async()=>opts.method==='GET'?{available}:{status:serverStatus,authUserId:serverUser,tokenHash:'test'}})
 };
 runInNewContext(read('accounts/native-accounts.js'),box);
 return {api:box.window.GiftaleNativeAccounts,client,events,box};
}
test('first-run only: no Game Center sign-in dialog, optional fallback, no overwrite of existing guest/owner',async()=>{
 let f=clientFixture({nativeStatus:'needsSignIn'});await f.api.autoGuestOrGC(f.client);assert.deepEqual(f.events,['silent','guest']);
 f=clientFixture({serverStatus:'notLinked'});await f.api.autoGuestOrGC(f.client);assert.deepEqual(f.events,['silent','guest']);
 f=clientFixture();await f.api.autoGuestOrGC(f.client);assert.deepEqual(f.events,['silent','exchange','install']);assert.equal(f.api.autoRecovered(id),true);
 f=clientFixture({rawUser:other});await f.api.autoGuestOrGC(f.client);assert.deepEqual(f.events,['silent','exchange','guest']);
 f=clientFixture({localOwner:id});await assert.rejects(f.api.autoGuestOrGC(f.client));assert.deepEqual(f.events,[]);
 f=clientFixture({existingSession:{user:guest}});await f.api.autoGuestOrGC(f.client);assert.deepEqual(f.events,[]);
});
test('disabled Game Center server falls back to guest without invoking GameKit',async()=>{
 const f=clientFixture({available:false});await f.api.autoGuestOrGC(f.client);assert.deepEqual(f.events,['guest']);
});
test('internal diagnostic exposes only the allowlisted public Apple certificate URL',()=>{
 const f=clientFixture(),url='https://static.gc.apple.com/public-key/gc-test.cer';
 assert.equal(f.api.publicCertificateURL({status:'proof',publicKeyURL:url,teamPlayerID:'private-player',signature:'private-proof'}),url);
 for(const u of ['https://evil.invalid/public-key/gc-test.cer',url+'?player=private-player',url+'#secret','https://static.gc.apple.com@evil.invalid/public-key/gc-test.cer'])
  assert.equal(f.api.publicCertificateURL({status:'proof',publicKeyURL:u}),null);
 assert.equal(f.api.publicCertificateURL({status:'unavailable',publicKeyURL:url}),null);
});
test('account rows retain the same three providers and expose only verified linkage',()=>{
 const f=clientFixture();
 const rows=(user,fresh=false,available=false)=>JSON.parse(JSON.stringify(f.api.accountRows(user,fresh,available)));
 const current=rows(appleUser);
 assert.deepEqual(current.map(x=>[x.provider,x.status,x.action]),[['apple','連携済み',null],['google','未連携','連携'],['gamecenter','準備中','接続テスト']]);
 assert.deepEqual(rows(null).map(x=>x.status),['確認できず','確認できず','準備中']);
 assert.deepEqual(rows(guest).map(x=>x.status),['未連携','未連携','準備中']);
 assert.equal(rows(gcUser,false,true)[2].status,'要確認');
 assert.deepEqual(rows(null,true).map(x=>x.action),['認証','認証','接続テスト']);
 assert.deepEqual(f.events,[]);
});
test('Game Center diagnostics separate sign-in, proof, URL and server readiness without leaking private information',()=>{
 const f=clientFixture(),diagnostic=f.api.gameCenterDiagnostic;
 const failed=diagnostic({status:'unavailable',reason:'proof_error',authenticated:true,gameKitCode:3,signature:'private-signature',teamPlayerID:'private-id'},false);
 assert.match(failed,/サインイン済み/);assert.match(failed,/GC_PROOF/);assert.match(failed,/GameKit 3/);assert.match(failed,/準備中/);assert.doesNotMatch(failed,/private-/);
 assert.match(diagnostic({status:'proof',publicKeyURL:'https://untrusted.invalid/private-id'},false),/GC_CERT_FORMAT/);
 assert.doesNotMatch(diagnostic({status:'proof',publicKeyURL:'https://untrusted.invalid/private-id'},false),/private-id/);
 assert.match(diagnostic({status:'proof',publicKeyURL:'https://static.gc.apple.com/public-key/gc-test.cer'},false),/連携はまだ行っていません/);
 assert.match(diagnostic({reason:'not_authenticated',authenticated:false},false),/GC_SIGN_IN/);
});
test('purchase protection accepts verified Apple/Google or Game Center, not anonymous or mismatched local saves',async()=>{
 const f=clientFixture();assert.equal(await f.api.purchaseProtected(),true);
 const guestFixture=clientFixture({durable:false});assert.equal(await guestFixture.api.purchaseProtected(),false);
 const mismatched=clientFixture({mappedUser:other});assert.equal(await mismatched.api.purchaseProtected(),false);
 assert.equal(f.api.providerMatches(appleUser,'apple'),true);assert.equal(f.api.providerMatches(appleUser,'google'),false);
 assert.equal(f.api.providerMatches(guest,'gamecenter'),false);
});
test('opt-in package and native compile flags retain isolated saves and billing guards',()=>{
 const manifest=JSON.parse(read('www-ios/mobile-build.json')),enabled=process.env.GIFTALE_IOS_NATIVE_ACCOUNTS==='YES';
 assert.equal(manifest.nativeAccounts,enabled);
 assert.equal(existsSync(new URL('www-ios/native-accounts.js',root)),enabled);
 assert.equal(existsSync(new URL('www-ios/native-accounts.css',root)),enabled);
 const storage=read('www-ios/storage/account.js');
 if(manifest.cloud)assert.ok(storage.includes(manifest.appleSandbox?'giftale-ios-apple-sandbox-v1:':'giftale-ios-dev-cloud-v1:'));
 if(enabled){
  const game=read('www-ios/'+manifest.sourceGame),page=read('www-ios/index.html');
  assert.ok(page.indexOf('native-accounts.js')<page.indexOf('id="giftale-game-script"'));
  assert.match(page,/href="native-accounts\.css\?v=[a-f0-9]{12}"/);
  assert.match(game,/flowType:'pkce',detectSessionInUrl:false/);
  assert.match(game,/GiftaleNativeAccounts\?\.bootstrap/);
  assert.match(game,/GiftaleNativeAccounts\.beforeDraw/);
  assert.match(game,/flow.nativeProvider\?window.GiftaleNativeAccounts\?\.providerMatches/);
  assert.equal(manifest.billing,false);
 }
 const swift=read('ios/App/App/GiftaleAccountPlugin.swift');
 assert.match(swift,/#if GIFTALE_ENABLE_NATIVE_ACCOUNTS/);
 assert.match(swift,/SecRandomCopyBytes/);assert.match(swift,/SHA256.hash/);
 assert.match(swift,/if player.isAuthenticated/);assert.match(swift,/guard self.gcInteractive/);
 assert.match(swift,/fetchItems\(forIdentityVerificationSignature/);
 assert.match(swift,/callback.scheme == "games.giftale.app"/);
 const sql=read('billing/gamecenter-auth-schema.draft.sql');
 assert.match(sql,/enable row level security/);assert.match(sql,/revoke all .*from public,anon,authenticated/);
 const server=read('../supabase/functions/giftale-ios-gamecenter/index.ts');
 assert.match(server,/GIFTALE_GAMECENTER_DEV_ENABLED.*"YES"/);assert.match(server,/redirect:"error"/);
 assert.match(server,/req.method==="GET".*available:enabled/);
 assert.match(server,/subjectSecret.length>=32&&fingerprints.length>0/);
});

test('launch QA does not probe Game Center or count it as payment protection',async()=>{
 const f=clientFixture({launchQA:true});await f.api.autoGuestOrGC(f.client);
 assert.deepEqual(f.events,['guest']);assert.equal(await f.api.gameCenterAvailable(),false);
 assert.equal(await f.api.purchaseProtected(),false);
 assert.deepEqual(JSON.parse(JSON.stringify(f.api.accountRows(appleUser,false,true))).map(x=>[x.provider,x.status]),[['apple','連携済み'],['google','未連携']]);
});
