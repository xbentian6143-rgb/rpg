/* Internal-only account UI and coordinator. Loaded before the game, but does no
   authentication until consent + an explicit action or the first guest session. */
(()=>{
'use strict';
const launchQA=window.GiftaleReleaseQA===true;
const platform=()=>location.protocol==='capacitor:'&&location.hostname==='localhost';
const plugin=()=>platform()?window.Capacitor?.Plugins?.GiftaleAccount:null;
const redirect='games.giftale.app://oauth/finish';
const labels={apple:'Apple',google:'Google',gamecenter:'Game Center'};
const durable=u=>!!u?.id&&!u.is_anonymous&&((!launchQA&&u.app_metadata?.giftale_gamecenter_v1===true)||u.identities?.some(x=>x.provider==='apple'||x.provider==='google'));
function providerMatches(user,provider){
 if(!durable(user))return false;
 return provider==='gamecenter'?!launchQA:!!user.identities?.some(x=>x.provider===provider);
}
let autoTask=null,autoRecovered=null,busy=false;
const gcEndpoint=()=>giftaleSupabaseUrl+'/functions/v1/giftale-ios-gamecenter';
async function gameCenterAvailable(){
 if(launchQA||!platform()||giftaleSupabaseUrl!=='https://nzwlwmeqlpbqkkadvuua.supabase.co')return false;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),2000);
 try{
  const r=await fetch(gcEndpoint(),{method:'GET',headers:{apikey:giftaleSupabaseKey},signal:controller.signal,cache:'no-store'});
  return r.ok&&(await r.json())?.available===true;
 }catch{return false}finally{clearTimeout(timer)}
}
// Internal QA only: expose the public Apple certificate URL, never the
// player identifier, signature, salt, token or an account's email.
function publicCertificateURL(proof){
 const raw=proof?.publicKeyURL;if(proof?.status!=='proof'||typeof raw!=='string'||raw.length>512)return null;
 try{const u=new URL(raw);return u.href===raw&&u.protocol==='https:'&&u.hostname==='static.gc.apple.com'&&!u.port&&!u.username&&!u.password&&!u.hash&&!u.search&&/^\/public-key\/gc-[A-Za-z0-9_-]+\.cer$/.test(u.pathname)?u.href:null}catch{return null}
}
function gameCenterDiagnostic(proof,available){
 const url=publicCertificateURL(proof);
 const state=proof?.authenticated===true?'サインイン済み':proof?.authenticated===false?'未サインイン':'確認できず';
 const code=Number.isSafeInteger(proof?.gameKitCode)?'（GameKit '+proof.gameKitCode+'）':'';
 if(url)return 'Game Centerの端末認証を確認しました。公開証明書URL（個人情報は含まれません）：\n'+url+'\nサーバー認証：'+(available?'検証可能':'準備中')+'。冒険データの連携はまだ行っていません。';
 if(proof?.status==='proof')return 'Game Centerの署名付き認証情報は取得できましたが、公開証明書URLが検証条件と一致しません。\n診断：GC_CERT_FORMAT\n冒険データは変更していません。';
 const reasons={timeout:'応答待ちがタイムアウトしました（GC_TIMEOUT）',auth_error:'端末認証に失敗しました（GC_AUTH）',not_authenticated:'端末認証が完了していません（GC_SIGN_IN）',presentation_busy:'認証画面を表示できませんでした（GC_PRESENT）',proof_error:'署名付き認証情報を取得できませんでした（GC_PROOF）',empty_proof:'認証情報が不足しています（GC_EMPTY）',account_changed:'認証中にアカウントが変更されました（GC_CHANGED）'};
 return 'Game Center：'+state+'\n'+(reasons[proof?.reason]||'認証情報を確認できませんでした（GC_UNKNOWN）')+code+'\nサーバー認証：'+(available?'検証可能':'準備中')+'。冒険データは変更していません。';
}
async function inspectGameCenter(){
 if(busy)return;busy=true;
 try{
  const proof=await plugin()?.gameCenterProof({interactive:true});
  const available=await gameCenterAvailable();
  void giftaleDialog.notice(gameCenterDiagnostic(proof,available));
 }catch{void giftaleDialog.notice('Game Centerの端末認証を確認できませんでした（GC_BRIDGE）。冒険データは変更していません。')}finally{busy=false}
}
const fail=()=>{throw Error('認証を安全に確認できませんでした')};
function checked(result){if(result?.error||!result?.data)fail();return result.data}
function freshAdventure(){
 return giftaleNewSave&&!giftaleAccountOwner(accountSave)&&!giftaleMarker()?.user&&
   !p.serverDrawVersion&&['concept','gender'].includes(p.giftaleIntro);
}
async function verifyGameCenter(client,proof,create,bind=false,timeout=8000){
 if(launchQA||!platform()||giftaleSupabaseUrl!=='https://nzwlwmeqlpbqkkadvuua.supabase.co'||proof?.status!=='proof')return null;
 const headers={'Content-Type':'application/json',apikey:giftaleSupabaseKey};
 if(bind){
  const auth=checked(await client.auth.getSession());if(!auth.session?.access_token)fail();
  headers.Authorization='Bearer '+auth.session.access_token;
 }
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{
  const r=await fetch(gcEndpoint(),{
   method:'POST',headers,signal:controller.signal,cache:'no-store',
   body:JSON.stringify(bind?{op:'bind',proof}:{op:'resume',proof,create})
  });
  if(!r.ok)return null;
  return await r.json();
 }finally{clearTimeout(timer)}
}
async function gcSession(client,interactive,create=false){
 if(!await gameCenterAvailable())return null;
 const proof=await plugin()?.gameCenterProof({interactive});
 if(proof?.status!=='proof')return null;
 const result=await verifyGameCenter(client,proof,create,false,interactive?12000:5000);
 if(result?.status!=='credential')return null;
 if(typeof result.tokenHash!=='string'||typeof result.authUserId!=='string')fail();
 // Exchange only into a test/temporary client, never directly overwrite the
 // adventure's main session before proving which account it belongs to.
 const response=checked(await client.auth.verifyOtp({type:'email',token_hash:result.tokenHash}));
 if(response.user?.id!==result.authUserId||!response.session)fail();
 const verified=checked(await client.auth.getUser());
 if(!durable(verified.user))fail();
 return {session:response.session,user:verified.user};
}
async function autoGuestOrGC(client){
 if(giftaleAccountOwner(accountSave)||giftaleMarker()?.user)fail();
 if(!platform()||!plugin()||!freshAdventure()||!giftaleBetaAccepted())return client.auth.signInAnonymously();
 if(autoTask)return autoTask;
 autoTask=(async()=>{
  let recovered=null,temp=null;
  try{
   const before=checked(await client.auth.getSession());
   if(before.session)return {data:before,error:null};
   temp=giftaleV2Client(giftaleSupabaseUrl,giftaleSupabaseKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
   recovered=await gcSession(temp,false,true);
  }catch{/* Game Center is optional. Network/cancel errors do not block play. */}
  finally{temp?.auth.stopAutoRefresh?.()}
  if(!freshAdventure()||giftaleRestorePending())fail();
  const now=checked(await client.auth.getSession());
  if(now.session)return {data:now,error:null};
  if(!recovered)return client.auth.signInAnonymously();
  const installed=await client.auth.setSession({access_token:recovered.session.access_token,refresh_token:recovered.session.refresh_token});
  const verified=checked(await client.auth.getUser());
  if(installed.error||verified.user?.id!==recovered.user.id||!durable(verified.user))fail();
  autoRecovered=verified.user.id;
  return installed;
 })();
 try{return await autoTask}finally{autoTask=null}
}
async function bootstrap(){
 if(!platform()||!plugin()||!freshAdventure()||!giftaleBetaAccepted())return;
 try{
  const client=giftaleAuthClient(),before=checked(await client.auth.getSession());
  if(!before.session)await autoGuestOrGC(client);
  if(autoRecovered)await giftaleCloudInit();
 }catch{/* Guest play remains available; existing save remains protected. */}
}
async function beforeDraw(){
 await bootstrap();
 return !giftaleRestorePending()&&!giftaleResetting&&!giftaleCloudConflict;
}
async function credential(client,provider,link=false,create=false){
 if(!plugin())fail();
 if(provider==='gamecenter')return !!(await gcSession(client,true,create));
 if(provider==='apple'){
  const c=await plugin().appleCredential();
  if(c.status==='cancelled')return false;
  if(c.status!=='credential'||typeof c.token!=='string'||!(/^[a-f0-9]{64}$/).test(c.nonce))fail();
  checked(await client.auth[link?'linkIdentity':'signInWithIdToken']({provider:'apple',token:c.token,nonce:c.nonce}));
  return true;
 }
 if(provider==='google'){
  const opts={provider:'google',options:{redirectTo:redirect,skipBrowserRedirect:true,queryParams:{prompt:'select_account'}}};
  const r=checked(await client.auth[link?'linkIdentity':'signInWithOAuth'](opts));
  if(!r.url)fail();
  const c=await plugin().googleAuthorization({url:r.url});
  if(c.status==='cancelled')return false;
  if(c.status!=='credential'||typeof c.code!=='string')fail();
  checked(await client.auth.exchangeCodeForSession(c.code));
  return true;
 }
 fail();
}
function actions(flow){
 if(flow?.recovery)return [['別の認証方法を試す',()=>openRecovery()],['再読み込み',()=>location.reload()]];
 return flow?.sourceUser?[['元の冒険に戻る',giftaleReturnOriginal]]:[['戻る',()=>{giftaleClearRestore();location.reload()}]];
}
function noticeFailure(flow,message='連携を完了できませんでした。端末とサーバーの冒険データを保護しています。'){
 giftaleRestoreGate(message,actions(flow));
}
async function resume(flow){
 if(!flow?.nativeProvider)return;
 try{
  v2CheckFlow(flow);
  const provider=flow.nativeProvider,client=flow.mode==='link'?giftaleAuthClient():giftaleSwitchClient();
  const user=checked(await client.auth.getUser()).user;
  if(!providerMatches(user,provider))return noticeFailure(flow);
  if(flow.mode==='link'){
   const row=await giftaleReadAuthSave(client,user.id);
   if(!giftaleVerifySource(flow,user,row)||user.id!==flow.sourceUser)fail();
   await giftaleInstallRemote(row.payload,user.id,row.revision,false,true);
   return;
  }
  const uid=user.id;if(flow.recovery&&flow.expectedOwner&&flow.expectedOwner!==uid)return noticeFailure(flow,'端末の冒険と異なるアカウントです。元のアカウントを選んでください。');
  const q=await client.from('giftale_v2_saves').select('revision,payload').eq('user_id',uid).maybeSingle();
  if(q.error)fail();
  if(!q.data){
   if(flow.sourceUser||flow.recovery||!freshAdventure())return noticeFailure(flow,'このアカウントに保存済みの冒険がありません。元の冒険は変更していません。');
   giftaleRestoreGate(labels[provider]+'で新しい冒険を始めますか？',[
    ['新しい冒険を始める',async()=>{
     try{
      v2CheckFlow(flow);
      const verified=checked(await client.auth.getUser()).user,session=checked(await client.auth.getSession()).session;
      const check=await client.from('giftale_v2_saves').select('revision').eq('user_id',uid).maybeSingle();
      if(verified?.id!==uid||!providerMatches(verified,provider)||session?.user?.id!==uid||check.error||check.data)fail();
      await v2CommitSession(flow,session,uid,giftaleClearRestore);v2StartGame(true);
     }catch{noticeFailure(flow)}
    }],...actions(flow)]);
   return;
  }
  const row=q.data;if(!giftaleRemoteAllowed(row.payload,uid))fail();
  const same=giftaleCharacterBinding(accountSave,row.payload);
  if(flow.recovery&&flow.expectedOwner&&!same)fail();
  if(flow.sourceUser&&((flow.sourceUser===uid&&!same)||(flow.sourceUser!==uid&&same)))fail();
  const level=row.payload.characters[row.payload.activeCharacterId].progress.level;
  giftaleRestoreGate(labels[provider]+'の冒険（Lv.'+level+'）を読み込みますか？ 今のクラウドデータは上書きしません。',[
   ['この冒険を読み込む',async()=>{try{await giftaleCommitSwitch(flow,client,uid)}catch{noticeFailure(flow)}}],
   ...actions(flow)]);
 }catch{noticeFailure(flow)}
}
async function begin(provider,mode){
 if(launchQA&&provider==='gamecenter')return;
 if(!platform()||!plugin())return void giftaleDialog.notice('iPhone検証版の認証機能をご利用ください。');
 if(!giftaleBetaGate(()=>begin(provider,mode)))return;
 let flow=null;
 if(busy)return;busy=true;
 try{
  const hasAdventure=!freshAdventure(),source=hasAdventure?await giftalePrepareAuthSource():null;
  if(mode==='link'&&(!source||provider==='gamecenter'))fail();
  if(mode==='switch'&&hasAdventure&&!await giftaleDialog.ask('現在の冒険を保護したうえで、別のアカウントの冒険を確認します。今の冒険は上書きしません。',{title:'冒険の引き継ぎ',yes:'アカウントを確認'}))return;
  flow={mode,nativeProvider:provider,sourceUser:source?.user.id??null,sourceRevision:source?.revision??null,sourceCharacter:source?accountSave.activeCharacterId:null,guest:!durable(source?.user)};
  giftaleClearSwitchSession();
  await giftaleStartAuthFlow(flow);
  flow=giftaleAuthFlow();
  const client=mode==='link'?source.client:giftaleSwitchClient();
  if(!await credential(client,provider,mode==='link',!source&&provider==='gamecenter')){
   if(flow.sourceUser)await giftaleReturnOriginal();else{giftaleClearRestore();location.reload()}return;
  }
  await resume(flow);
 }catch{if(flow&&giftaleRestorePending())noticeFailure(flow);else void giftaleDialog.notice('連携の準備をできませんでした。クラウド同期をご確認ください。')}
 finally{busy=false}
}
async function recover(provider){
 if(launchQA&&provider==='gamecenter')return;
 if(busy)return;busy=true;let flow;
 try{
  if(!platform()||!plugin()||!giftaleBetaAccepted())fail();
  const expectedOwner=giftaleAccountOwner(accountSave)||giftaleMarker()?.user;
  if(!expectedOwner)fail();
  giftaleClearSwitchSession();
  await giftaleStartAuthFlow({mode:'switch',nativeProvider:provider,recovery:true,expectedOwner,sourceUser:null});
  flow=giftaleAuthFlow();
  if(!await credential(giftaleSwitchClient(),provider,false,false))return noticeFailure(flow,'認証を中止しました。元の冒険は保護されています。');
  await resume(flow);
 }catch{noticeFailure(flow||giftaleAuthFlow())}finally{busy=false}
}
function openRecovery(){
 giftaleRestoreGate('冒険を復元する認証方法を選択してください。端末にある冒険と一致した場合だけ読み込みます。',[
  ...providers.map(provider=>[labels[provider]+'で認証',()=>recover(provider)]),
  ['再読み込み',()=>location.reload()]]);
}
async function bindGameCenter(){
 if(busy)return;busy=true;
 try{
  const source=await giftalePrepareAuthSource();
  if(!durable(source.user)){void giftaleDialog.notice('今のゲスト冒険を維持するには、先にAppleまたはGoogleを連携してください。新規プレイヤーはGame Centerから直接始められます。');return}
  if(!await gameCenterAvailable()){void giftaleDialog.notice('Game Centerのサーバー認証は準備中です。今の冒険は変更していません。');return}
  const proof=await plugin()?.gameCenterProof({interactive:true});
  const r=await verifyGameCenter(source.client,proof,false,true,12000);
  const user=checked(await source.client.auth.getUser()).user;
  if(user?.id!==source.user.id||!giftaleOwnerMatches(accountSave,user.id,giftaleMarker()))fail();
  void giftaleDialog.notice(r?.status==='linked'?'Game Center連携を確認しました。':r?.status==='conflict'?'このGame Centerアカウントは別の冒険に連携されています。今の冒険は変更しません。':'Game Center連携を確認できませんでした。');
 }catch{void giftaleDialog.notice('Game Center連携を確認できません。今の冒険は変更していません。')}finally{busy=false}
}
// A fixed row per provider, with status and action in the same row.
const providers=launchQA?['apple','google']:['apple','google','gamecenter'];
function accountRows(user,fresh,gcAvailable){
 return providers.map(provider=>{
  if(provider==='gamecenter'&&!gcAvailable)return {provider,state:'pending',status:'準備中',action:'接続テスト',mode:'test'};
  if(fresh)return {provider,state:'neutral',status:'開始・引き継ぎ',action:'認証',mode:'switch'};
  if(provider==='gamecenter')return {provider,state:'unknown',status:'要確認',action:'確認・連携',mode:'bind'};
  if(!user)return {provider,state:'unknown',status:'確認できず',action:'再確認',mode:'refresh'};
  if(user.identities?.some(x=>x.provider===provider))return {provider,state:'linked',status:'連携済み',action:null,mode:null};
  return {provider,state:'unlinked',status:'未連携',action:'連携',mode:'link'};
 });
}
function createAccountDialog(title){
 const d=document.createElement('dialog');d.className='guide-dialog giftale-account-dialog giftale-native-account';
 const add=(tag,value,parent=d,className='')=>{const node=document.createElement(tag);node.textContent=value;if(className)node.className=className;parent.append(node);return node};
 const button=(label,handler,parent=d,className='')=>{
  const b=add('button',label,parent,className);b.type='button';
  b.onclick=()=>{if(busy)return;d.close();void handler()};return b;
 };
 add('h2',title);
 d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
 return {d,add,button};
}
function addProviderRow(ui,row,list,handler){
 const {add,button}=ui;
 const line=add('div','',list,'native-account-row');
 line.dataset.provider=row.provider;line.dataset.state=row.state;
 const symbol=add('span',{apple:'',google:'G',gamecenter:'🎮'}[row.provider],line,'native-account-icon native-account-icon-'+row.provider);
 symbol.setAttribute('aria-hidden','true');
 const name=add('span',labels[row.provider],line,'native-account-name');
 const status=add('span',(row.state==='linked'?'✓ ':'')+row.status,line,'native-account-status');
 if(row.action){const b=button(row.action,handler,line,'native-account-action');b.setAttribute('aria-label',labels[row.provider]+' '+row.action);}
 else status.classList.add('native-account-confirmed');
}
function openRestorePicker(gcAvailable){
 const ui=createAccountDialog('冒険の引き継ぎ'),{d,add,button}=ui;
 add('p','別のアカウントに保存した冒険を確認します。今の冒険は上書きしません。');
 const list=add('div','',d,'native-account-list');
 for(const provider of providers){
  const pending=provider==='gamecenter'&&!gcAvailable;
  addProviderRow(ui,{provider,state:pending?'pending':'neutral',status:pending?'準備中':'',action:pending?'接続テスト':'引き継ぐ'},list,pending?inspectGameCenter:()=>begin(provider,'switch'));
 }
 button('戻る',open,d,'native-account-secondary');
}
async function open(){
 if(!platform()||!plugin())return v2SyncDialog();
 if(document.querySelector('.giftale-native-account[open]'))return;
 const ui=createAccountDialog('アカウント連携'),{d,add,button}=ui;
 add('p','連携して冒険を保護し、機種変更時も引き継げます。');
 const loading=add('p','連携状況を確認中…',d,'native-account-loading');
 const close=button('閉じる',()=>{},d,'native-account-close');
 const fresh=freshAdventure();
 let user=null;
 const getUser=async()=>{try{const r=await giftaleAuthClient().auth.getUser();if(!r.error&&r.data.user?.id===giftaleCloudUser&&giftaleOwnerMatches(accountSave,r.data.user.id,giftaleMarker()))user=r.data.user}catch{}};
 const gcAvailable=await Promise.all([getUser(),gameCenterAvailable()]).then(r=>r[1]);
 if(!d.open)return;loading.remove();
 const list=add('div','',d,'native-account-list');
 for(const row of accountRows(user,fresh,gcAvailable)){
  addProviderRow(ui,row,list,()=>row.mode==='test'?inspectGameCenter():row.mode==='bind'?bindGameCenter():row.mode==='refresh'?open():begin(row.provider,row.mode));
 }
 if(!fresh)button('別の冒険を引き継ぐ',()=>openRestorePicker(gcAvailable),d,'native-account-secondary');
 const recovery=giftaleRecoveryLink();d.append(recovery);
 add('small','iPhone検証版・開発サーバー',d,'native-account-environment');
 d.append(close);
}
async function purchaseProtected(){
 if(!platform())return false;
 try{const user=checked(await giftaleAuthClient().auth.getUser()).user;
 return durable(user)&&giftaleCloudReady&&!giftaleCloudConflict&&user.id===giftaleCloudUser&&giftaleOwnerMatches(accountSave,user.id,giftaleMarker())}
 catch{return false}
}
window.GiftaleNativeAccounts={open,begin,resume,autoGuestOrGC,bootstrap,beforeDraw,openRecovery,providerMatches,purchaseProtected,publicCertificateURL,gameCenterAvailable,gameCenterDiagnostic,accountRows,
 autoRecovered:uid=>autoRecovered===uid,homeLabel:()=>giftaleCloudReady?'冒険データを保護・引き継ぎ':'同期・連携を確認'};
})();
