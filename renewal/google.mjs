// Apply only to the isolated v2 client, after its storage and cloud keys are set.
// Stop the build if the source no longer has exactly one of the expected hooks.
export function hardenGoogle(js) {
  function change(from,to) {
    if(js.split(from).length!==2)throw Error('Unexpected Google hook: '+from.slice(0,55));
    js=js.replace(from,()=>to);
  }
  change('const save=()=>{if(giftaleReading)', String.raw`
// localStorage is shared by every open tab. An old page can wake up after
// another page has restored an entirely different adventure. Stop before it
// can write even a single local save, including from the pagehide timer.
let v2SavedText,v2SavedMarker;
function v2RememberDevice(){
 v2SavedText=localStorage.getItem(ACCOUNT_SAVE_KEY);
 v2SavedMarker=localStorage.getItem('giftale-v2-cloud-marker');
}
function v2DeviceCurrent(){
 if(v2SavedText===localStorage.getItem(ACCOUNT_SAVE_KEY)&&v2SavedMarker===localStorage.getItem('giftale-v2-cloud-marker'))return true;
 giftaleCloudConflict=true;
 giftaleResetting=true;
 giftaleRestoreGate('別のタブで冒険が更新されました。古い状態での保存を停止しました。',[['最新の状態を読み込む',()=>location.reload()]]);
 return false;
}
function v2Reauthenticate(){
 giftaleCloudConflict=true;
 giftaleSyncPaint();
 const retry=['再読み込み',()=>location.reload()];
 const actions=window.v2GoogleEnabled?[['Googleアカウントを選び直す',giftaleRecoverChoose],retry]:[retry];
 giftaleRestoreGate('ログインの有効期限が切れました。端末の冒険を保護するため保存を停止しています。',actions);
}
function v2CheckFlow(flow){
 if(!flow||JSON.stringify(giftaleAuthFlow())!==JSON.stringify(flow)||
   (flow.tab&&sessionStorage.getItem('giftale-v2-oauth-restore')!==flow.tab)||!v2DeviceCurrent())throw Error('stale login');
}
// Keep the existing credential in memory only during this exchange. If the
// destination cannot be verified or installed, leave the old adventure usable.
// Never sign out or revoke the other device's session.
async function v2CommitSession(flow,session,uid,install){
 v2CheckFlow(flow);
 const main=giftaleAuthClient(),key='giftale-v2-auth-v1';
 const before=await main.auth.getSession();
 if(before.error&&!flow.recovery)throw before.error;
 if(flow.sourceUser&&before.data?.session?.user?.id!==flow.sourceUser)throw Error('source changed');
 v2CheckFlow(flow);
 const original=localStorage.getItem(key);
 try{
  const result=await main.auth.setSession({access_token:session.access_token,refresh_token:session.refresh_token});
  if(result.error||result.data?.user?.id!==uid)throw Error('session mismatch');
  const verified=await main.auth.getUser();
  if(verified.error||verified.data.user?.id!==uid||verified.data.user.is_anonymous||!giftaleGoogleIdentities(verified.data.user).length)throw Error('verification failed');
  v2CheckFlow(flow);
  await install();
 }catch(error){
  if(JSON.stringify(giftaleAuthFlow())===JSON.stringify(flow)&&v2DeviceCurrent()){
   main.auth.stopAutoRefresh?.();
   giftaleCloudClient=null;
   if(original===null)localStorage.removeItem(key);
   else localStorage.setItem(key,original);
  }
  throw error;
 }
}
function v2ResumeLogin(){
 const flow=giftaleAuthFlow();
 const reload=['再読み込み',()=>location.reload()];
 if(flow?.tab&&sessionStorage.getItem('giftale-v2-oauth-restore')!==flow.tab){
  giftaleRestoreGate('別のタブでGoogle連携を確認中です。連携を始めたタブに戻ってください。認証が時間切れになった場合は「確認を中断」してからやり直せます。',[reload,['確認を中断',()=>{
   if(confirm('別のタブで進行中の認証を中断しますか？')&&JSON.stringify(giftaleAuthFlow())===JSON.stringify(flow)){
    giftaleClearRestore();location.replace(location.pathname);
   }
  }]]);
  return;
 }
 if(!giftaleBetaAccepted()){
  giftaleRestoreGate('冒険を復元する前に保存内容をご確認ください。',[['保存内容を確認',()=>giftaleBetaGate(v2ResumeLogin)]]);
  return;
 }
 if(!window.supabase?.createClient||navigator.onLine===false){
  giftaleRestoreGate('認証サービスに接続できません。通信を確認してから再読み込みしてください。',[reload]);
  return;
 }
 // Back can restore the previous failed callback with its write lock intact.
 // Cloud init refuses that lock. Restore the choices without unlocking saves.
 if(giftaleCloudConflict){
  if(giftalePlayPaused||!v2DeviceCurrent())return;
  giftaleAuthFailure('Googleでの確認が中断されました。もう一度お試しください。');
  return;
 }
 giftaleRestoreGate();
 void giftaleCloudInit();
}
// iOS may bring the original page back from its cache instead of re-running
// startup if the player presses Back on Google's account chooser.
window.addEventListener('pageshow',event=>{
 if(event.persisted&&!giftaleReading&&!giftaleResetting&&giftaleRestorePending())v2ResumeLogin();
});
v2RememberDevice();
const save=()=>{if(giftaleReading)`);
  change('if(giftaleResetting||giftaleFlowActive||giftaleRestorePending())return;if(giftaleResumeReady)',
    'if(giftaleResetting||giftaleFlowActive||giftaleRestorePending()||giftaleCloudConflict||giftalePlayPaused||!v2DeviceCurrent())return;if(giftaleResumeReady)');
  change('writeAccount(localStorage,accountSave);giftaleLocalSaved=true',
    'writeAccount(localStorage,accountSave);v2RememberDevice();giftaleLocalSaved=true');
  change("if(giftaleAccountOwner(accountSave)||giftaleMarker()?.user){giftaleCloudConflict=true;giftaleSyncPaint();return}",
    "if(giftaleAccountOwner(accountSave)||giftaleMarker()?.user)return v2Reauthenticate();");
  change("let {data,error}=await giftaleCloudClient.auth.getSession();if(error)throw error;",
    "let {data,error}=await giftaleCloudClient.auth.getSession();if(giftaleRestorePending()||!v2DeviceCurrent())return;if(error){if((giftaleAccountOwner(accountSave)||giftaleMarker()?.user)&&(error.name==='AuthSessionMissingError'||error.code==='refresh_token_not_found'))return v2Reauthenticate();throw error}");
  change("let marker=JSON.parse(localStorage.getItem('giftale-v2-cloud-marker')||'null');",
    "if(giftaleRestorePending()||!v2DeviceCurrent())return;let marker=JSON.parse(localStorage.getItem('giftale-v2-cloud-marker')||'null');");
  change("await giftaleClaimPlay(data.session);giftaleBindAccount(accountSave,giftaleCloudUser);",
    "if(giftaleRestorePending()||!v2DeviceCurrent())return;await giftaleClaimPlay(data.session);if(giftaleRestorePending()||!v2DeviceCurrent())return;giftaleBindAccount(accountSave,giftaleCloudUser);");
  change("giftaleCloudRevision=q.data?.revision??0;", "v2RememberDevice();giftaleCloudRevision=q.data?.revision??0;");
  change("giftaleCloudBusy=true;giftaleCloudLastOK=false;",
    "if(!v2DeviceCurrent())return;giftaleCloudBusy=true;giftaleCloudLastOK=false;");
  change("if(giftaleRestorePending()||!giftaleCloudReady||!giftaleOwnerMatches(payload,",
    "if(giftaleRestorePending()||!v2DeviceCurrent())return;if(!giftaleCloudReady||!giftaleOwnerMatches(payload,");
  change("giftaleCloudRevision=q.data.revision;localStorage.",
    "if(giftaleRestorePending()||!v2DeviceCurrent())return;giftaleCloudRevision=q.data.revision;localStorage.");
  change("revision:giftaleCloudRevision}));giftaleCloudRecovered();",
    "revision:giftaleCloudRevision}));v2RememberDevice();giftaleCloudRecovered();");

  change("function giftaleSetAuthFlow(flow){localStorage.setItem(GIFTALE_RESTORE_KEY,JSON.stringify(flow));sessionStorage.setItem('giftale-v2-oauth-restore','1')}",
    "function giftaleSetAuthFlow(flow){flow.tab=crypto.randomUUID();sessionStorage.setItem('giftale-v2-oauth-restore',flow.tab);try{localStorage.setItem(GIFTALE_RESTORE_KEY,JSON.stringify(flow))}catch(e){sessionStorage.removeItem('giftale-v2-oauth-restore');throw e}}");
  change("await giftaleArchiveLocal();giftaleSetAuthFlow(flow);",
    "await giftaleArchiveLocal();if(!v2DeviceCurrent())throw Error('stale tab');giftaleSetAuthFlow(flow);");
  // OAuth callbacks have not installed the game's normal startup handlers yet.
  // Share that setup, but let an explicit new-game choice replace the title.
  change("else if(giftaleRestorePending()){giftaleRestoreGate();giftaleCloudInit()}else{giftaleReleaseInstall();",
    `else if(giftaleRestorePending()){v2ResumeLogin()}else{v2StartGame()}
function v2StartGame(newAdventure=false){
 giftaleReleaseInstall();`);
  change("giftaleRestoreResume();giftaleResumeReady=true;render();giftaleAwakeResume();",
    `giftaleRestoreResume();giftaleResumeReady=true;
 if(newAdventure&&screen==='intro'&&introStep==='title'&&giftaleDrawPending())giftaleNext();
 else render();
 giftaleAwakeResume();`);
  change("if(!flow)actions.push(['Googleアカウントを選び直す',giftaleRecoverChoose]);",
    "if(!flow||!actions.length)actions.push(['再読み込み',()=>location.reload()],['Googleアカウントを選び直す',giftaleRecoverChoose]);");
  change("const flow=giftaleAuthFlow();if(!flow)throw Error('no flow');","const flow=giftaleAuthFlow();v2CheckFlow(flow);");
  change("const temp=giftaleSwitchClient(),{data,error}=await temp.auth.getUser();",
    "v2CheckFlow(flow);const temp=giftaleSwitchClient(),{data,error}=await temp.auth.getUser();");
  change("if(flow.mode==='link'){await giftaleInstallRemote", "if(flow.mode==='link'){v2CheckFlow(flow);await giftaleInstallRemote");
  change(`const main=giftaleAuthClient(),s=await main.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
 if(s.error||s.data.user?.id!==uid)throw Error('main session mismatch');
 const verified=await main.auth.getUser();if(verified.error||verified.data.user?.id!==uid)throw Error('main verification failed');
 try{await giftaleInstallRemote(row.payload,uid,row.revision)}catch(e){const err=Error('local install failed');err.name=e?.name||'Error';err.giftaleStage='端末への保存';throw err}`,
    `await v2CommitSession(flow,data.session,uid,async()=>{
  try{await giftaleInstallRemote(row.payload,uid,row.revision,false,true)}
  catch(e){const err=Error('local install failed');err.name=e?.name||'Error';err.giftaleStage='端末への保存';throw err}
 });`);
  change("async function giftaleInstallRemote(a,uid,revision,linkComplete=false){",
    "async function giftaleInstallRemote(a,uid,revision,linkComplete=false,archived=false){");
  change("await giftaleArchiveLocal();giftaleResetting=true;",
    "const pending=giftaleAuthFlow();if(!archived)await giftaleArchiveLocal();if(pending)v2CheckFlow(pending);else if(!v2DeviceCurrent()||giftaleRestorePending()&&giftaleAuthFlow())throw Error('stale restore');giftaleResetting=true;");
  change("}catch(e){giftaleResetting=false;giftaleCloudConflict=true;throw e}",
    ` }catch(e){
   // These synchronous writes belong together. Restore the source if the marker
   // failed after the save, e.g. due to quota. Its archive is already verified.
   giftaleResetting=false;giftaleCloudConflict=true;
   for(const [key,value] of [[ACCOUNT_SAVE_KEY,v2SavedText],['giftale-v2-cloud-marker',v2SavedMarker]]){
    if(localStorage.getItem(key)!==value){if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}
   }
   throw e
  }`);
  change("auth:{storageKey:'giftale-v2-auth-v1'}", "auth:{storageKey:'giftale-v2-auth-v1',detectSessionInUrl:false}");
  change("detectSessionInUrl:giftaleAuthFlow()?.mode!=='switch'", "detectSessionInUrl:giftaleAuthFlow()?.mode==='link'");
  return js;
}
