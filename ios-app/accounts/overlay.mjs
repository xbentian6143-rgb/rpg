// Exact-baseline iPhone-only transformations; fail rather than silently apply
// to changed gameplay/auth source. No Web build or production URLs are enabled.
export function applyNativeAccounts(source,file,game,one){
 let s=source;
 if(file===game){
  s=one(s,'const raw=window.supabase.createClient(url,key,options);',
   "const raw=window.supabase.createClient(url,key,{...options,auth:{...options?.auth,flowType:'pkce',detectSessionInUrl:false}});",'native PKCE client');
  s=one(s,'async function giftaleAccountDialog(){','async function giftaleAccountDialog(){if(window.GiftaleNativeAccounts)return window.GiftaleNativeAccounts.open();','native account dialog');
  s=one(s,'function giftaleLinkHomeLabel(){','function giftaleLinkHomeLabel(){if(window.GiftaleNativeAccounts)return window.GiftaleNativeAccounts.homeLabel();','native account label');
  s=one(s,'async function giftaleRestoreOAuth(){','async function giftaleRestoreOAuth(){\n if(giftaleAuthFlow()?.nativeProvider&&window.GiftaleNativeAccounts)return window.GiftaleNativeAccounts.resume(giftaleAuthFlow());','native restoration');
  s=one(s,'function v2ResumeLogin(){\n const flow=giftaleAuthFlow();', 'function v2ResumeLogin(){\n const flow=giftaleAuthFlow();\n if(flow?.nativeProvider&&window.GiftaleNativeAccounts){if(!giftaleBetaAccepted()){giftaleRestoreGate(\'冒険を復元する前に保存内容をご確認ください。\',[[\'保存内容を確認\',()=>giftaleBetaGate(v2ResumeLogin)]]);return}void window.GiftaleNativeAccounts.resume(flow);return}', 'native resume precedence');
  s=one(s,'!giftaleGoogleIdentities(verified.data.user).length)throw Error(\'verification failed\');',
   "!(flow.nativeProvider?window.GiftaleNativeAccounts?.providerMatches(verified.data.user,flow.nativeProvider):giftaleGoogleIdentities(verified.data.user).length))throw Error('verification failed');",'verified provider for session switch');
  s=one(s,"const actions=window.v2GoogleEnabled?[['Googleアカウントを選び直す',giftaleRecoverChoose],retry]:[retry];",
   "const actions=window.GiftaleNativeAccounts?[['アカウントで冒険を復元',()=>window.GiftaleNativeAccounts.openRecovery()],retry]:window.v2GoogleEnabled?[['Googleアカウントを選び直す',giftaleRecoverChoose],retry]:[retry];",'native reauthentication');
  s=one(s,"if(window.v2GoogleEnabled&&!actions.length&&giftaleCloudConflict&&giftaleRestorePending()&&!giftaleAuthFlow())actions=",
   "if(window.GiftaleNativeAccounts&&!actions.length&&giftaleCloudConflict&&giftaleRestorePending()&&!giftaleAuthFlow())actions=[['アカウントで冒険を復元',()=>window.GiftaleNativeAccounts.openRecovery()]];\n if(window.v2GoogleEnabled&&!actions.length&&giftaleCloudConflict&&giftaleRestorePending()&&!giftaleAuthFlow())actions=",'native conflict recovery');
  s=one(s,"title.textContent=giftaleAuthFlow()?.mode==='rebind'?", "title.textContent=giftaleAuthFlow()?.nativeProvider?'アカウント連携・冒険の引き継ぎ':giftaleAuthFlow()?.mode==='rebind'?",'native recovery title');
  s=one(s,"let result=await giftaleCloudClient.auth.signInAnonymously();","let result=await (window.GiftaleNativeAccounts?window.GiftaleNativeAccounts.autoGuestOrGC(giftaleCloudClient):giftaleCloudClient.auth.signInAnonymously());",'optional Game Center before guest session');
  s=one(s,"if(q.data&&giftaleNewSave&&!force&&giftaleDrawPending()&&!giftaleAccountOwner(accountSave))", "if(q.data&&giftaleNewSave&&(!force||window.GiftaleNativeAccounts?.autoRecovered(giftaleCloudUser))&&giftaleDrawPending()&&!giftaleAccountOwner(accountSave))",'restore only pristine first-run');
  s=one(s,"if(introStep==='title'){giftaleFunnelMark('title');", "if(introStep==='title'){void window.GiftaleNativeAccounts?.bootstrap();giftaleFunnelMark('title');",'background Game Center bootstrap');
  s=one(s,"giftaleStarting=true;p.avatarGender=g;", "giftaleStarting=true;if(window.GiftaleNativeAccounts&&!await window.GiftaleNativeAccounts.beforeDraw()){giftaleStarting=false;return}p.avatarGender=g;",'finish identity check before irreversible draw');
  s=one(s,"function giftaleRestoreGate(message='Google認証後の冒険データを確認しています。'", "function giftaleRestoreGate(message='認証後の冒険データを確認しています。'",'provider neutral text');
  s=one(s,"認証先が変わったため保存を停止しました。Googleアカウントを選び直してください。","認証先が変わったため保存を停止しました。アカウントを選び直してください。",'native account mismatch');
 }
 if(file==='core/funnel-home-20261228-v1.js'){
  s=one(s,'if(!x.data.session)x=await client.auth.signInAnonymously();',
   'if(!x.data.session)x=await (window.GiftaleNativeAccounts?window.GiftaleNativeAccounts.autoGuestOrGC(client):client.auth.signInAnonymously());','share optional first-run authentication');
 }
 if(file==='core/release-dialogs-20261226-v1.js'){
  s=one(s,'function v2TitleActions(){return ', 'function v2TitleActions(){return \'<button type="button" onclick="window.GiftaleNativeAccounts.open()">冒険データの引き継ぎ</button>\'+','native title restore');
 }
 return s;
}
