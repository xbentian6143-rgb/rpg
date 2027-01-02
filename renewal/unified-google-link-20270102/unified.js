// Unified entry: source is an already synchronized guest, destination is
// authenticated in an isolated PKCE client. The existing server-side ticket
// keeps the game/Stripe owner immutable. No credentials are transferred from
// a URL; only the code is exchanged using this flow's local PKCE verifier.
let giftaleUnifiedLinkBusy=false;
function giftaleIsUnifiedLink(f){return f?.mode==='switch'&&f.transfer===true&&f.unified===true&&f.guest===true&&typeof f.sourceUser==='string'&&!!f.sourceUser&&typeof f.sourceCharacter==='string'&&!!f.sourceCharacter&&Number.isSafeInteger(f.sourceRevision)&&typeof f.ticket==='string'&&!!f.ticket&&typeof f.tab==='string'&&/^[0-9a-f-]{36}$/i.test(f.tab)}
function giftaleUnifiedStorageKey(f){return GIFTALE_SWITCH_AUTH+'-unified-'+f.tab}
function giftaleUnifiedSourceCurrent(f){return giftaleIsUnifiedLink(f)&&JSON.stringify(giftaleAuthFlow())===JSON.stringify(f)&&v2DeviceCurrent()&&giftaleOwnerMatches(accountSave,f.sourceUser,giftaleMarker())&&accountSave.activeCharacterId===f.sourceCharacter&&giftaleMarker()?.revision===f.sourceRevision}
function giftaleUnifiedAssertSource(f){if(!giftaleUnifiedSourceCurrent(f))throw Error('source changed')}
async function giftaleUnifiedReadSource(f){
 giftaleUnifiedAssertSource(f);
 const main=giftaleAuthClient(),{data,error}=await main.auth.getUser();
 if(error||!data.user||data.user.id!==f.sourceUser||!data.user.is_anonymous||giftaleGoogleIdentities(data.user).length)throw Error('source authentication mismatch');
 const row=await giftaleReadAuthSave(main,f.sourceUser);
 giftaleUnifiedAssertSource(f);
 if(!giftaleVerifySource(f,data.user,row)||row.revision!==f.sourceRevision)throw Error('source save changed');
 return row;
}
async function giftaleBeginUnifiedLink(){
 if(!window.v2GoogleEnabled||!giftaleBetaGate(giftaleBeginUnifiedLink))return;
 try{
  const {client,user,revision}=await giftalePrepareAuthSource();
  if(!user.is_anonymous||giftaleGoogleIdentities(user).length)throw Error('guest required');
  const {data:ticket,error}=await client.rpc('giftale_v2_transfer_begin',{rev:revision});
  if(error||!ticket)throw error||Error('ticket missing');
  giftaleClearSwitchSession();
  await giftaleStartAuthFlow({mode:'switch',transfer:true,unified:true,ticket,sourceUser:user.id,sourceCharacter:accountSave.activeCharacterId,sourceRevision:revision,guest:true});
  // QA simulation is injected only into the development build.
  const q=await giftaleSwitchClient().auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/',queryParams:{prompt:'select_account'}}});
  if(q.error)throw q.error;
 }catch(e){
  const f=giftaleAuthFlow();
  if(giftaleIsUnifiedLink(f))giftaleUnifiedFailure(f,'Google認証を開始できませんでした。通信と同期状況をご確認ください。');
  else void giftaleDialog.notice('アカウント連携を開始できません。同期状況を確認してください。');
 }
}
function giftaleUnifiedFailure(f,message,mayCancel=true){
 giftaleRestoreGate(message+' 冒険データの保護のため処理を停止しました。',[['連携状況を確認する',()=>giftaleResumeUnifiedLink(f)],...(mayCancel?[['元の冒険に戻る',()=>giftaleCancelUnifiedLink(f)]]:[]),['再読み込み',()=>location.reload()]]);
}
async function giftaleCancelUnifiedLink(f){
 if(giftaleUnifiedLinkBusy)return;
 giftaleUnifiedLinkBusy=true;
 try{
  // Do not cancel a completed transfer, or unlock an unverified source.
  await giftaleUnifiedReadSource(f);
  if(!await giftaleDialog.ask('Google連携を中止して元の冒険に戻りますか？',{title:'連携を中止',yes:'元の冒険に戻る'}))return giftaleUnifiedFailure(f,'Google連携は保留中です。');
  giftaleUnifiedAssertSource(f);
  sessionStorage.setItem(v2DevKey('giftale-v2-oauth-restore'),f.tab);v2CheckFlow(f);
  await giftaleReturnOriginal();
 }catch(e){giftaleUnifiedFailure(f,'元の冒険の認証情報を確認できませんでした。',false)}
 finally{giftaleUnifiedLinkBusy=false}
}
async function giftaleResumeUnifiedLink(f){
 if(giftaleUnifiedLinkBusy)return;
 giftaleUnifiedLinkBusy=true;
 let committed=false;
 try{
  giftaleRestoreGate('Google連携の状態を確認しています。しばらくお待ちください。');
  giftaleUnifiedAssertSource(f);
  if(!window.supabase?.createClient||navigator.onLine===false)throw Error('offline');
  const query=new URLSearchParams(location.search),hash=new URLSearchParams((location.hash||'').replace(/^#/,'')),codes=query.getAll('code');
  const forbidden=['access_token','refresh_token','id_token','error','error_description','error_code','code'];
  if(codes.length>1||forbidden.some(k=>hash.has(k)||k!=='code'&&query.has(k))){
   history.replaceState(null,'',location.pathname);throw Error('unexpected credentials');
  }
  const temp=giftaleSwitchClient();
  if(codes.length===1){
   // PKCE is bound to a random per-flow storage key; never import bearer tokens.
   if(!codes[0]||!localStorage.getItem(giftaleUnifiedStorageKey(f)+'-code-verifier'))throw Error('missing verifier');
   await giftaleUnifiedReadSource(f);
   // Keep the authorization code only in memory, out of later SDK initializers.
   history.replaceState(null,'',location.pathname);
   const exchange=await temp.auth.exchangeCodeForSession(codes[0]);
   if(exchange.error)throw exchange.error;
  }
  giftaleUnifiedAssertSource(f);
  const {data,error}=await temp.auth.getUser();
  if(error||!data.user||data.user.is_anonymous||!giftaleGoogleIdentities(data.user).length)throw Error('destination authentication failed');
  const user=data.user;
  if(user.id===f.sourceUser){
   // A previous commit succeeded, even if the browser failed before reloading.
   // Only the verified Google session for the original immutable owner may finish.
   const row=await giftaleReadAuthSave(temp,f.sourceUser);
   if(!giftaleVerifySource(f,user,row)||row.revision<=f.sourceRevision)throw Error('committed source mismatch');
   committed=true;giftaleUnifiedAssertSource(f);
   sessionStorage.setItem(v2DevKey('giftale-v2-oauth-restore'),f.tab);v2CheckFlow(f);
   await giftaleTransferFinish(f,temp);return;
  }
  await giftaleUnifiedReadSource(f);
  const lookup=await temp.from('giftale_v2_saves').select('revision,payload').eq('user_id',user.id).maybeSingle();
  if(lookup.error)throw lookup.error;
  const old=lookup.data;
  if(old&&(!Number.isSafeInteger(old.revision)||!giftaleRemoteAllowed(old.payload,user.id)||giftaleCharacterBinding(accountSave,old.payload)))throw Error('destination save mismatch');
  giftaleUnifiedAssertSource(f);
  sessionStorage.setItem(v2DevKey('giftale-v2-oauth-restore'),f.tab);v2CheckFlow(f);
  const commit=async()=>{
   let didCommit=false;
   try{
    await giftaleUnifiedReadSource(f);v2CheckFlow(f);
    const fresh=await temp.auth.getUser();
    if(fresh.error||fresh.data.user?.id!==user.id||fresh.data.user.is_anonymous||!giftaleGoogleIdentities(fresh.data.user).length)throw Error('destination changed');
    v2CheckFlow(f);
    // RPC validates both authenticated sessions and both revisions, including the
    // atomic absence of a destination save. No purchase or save payload moves.
    const q=await temp.rpc('giftale_v2_transfer_commit',{code:f.ticket,old_owner:user.id,old_revision:old?.revision??null});
    if(q.error||q.data!==f.sourceUser)throw q.error||Error('transfer mismatch');
    didCommit=true;
    await giftaleTransferFinish(f,temp);
   }catch(e){giftaleUnifiedFailure(f,didCommit?'連携は完了していますが、端末への反映を再確認する必要があります。':'Google連携を完了できませんでした。再確認してください。',!didCommit)}
  };
  if(!old){await commit();return}
  const confirmCommit=async()=>{if(giftaleUnifiedLinkBusy)return;giftaleUnifiedLinkBusy=true;try{await commit()}finally{giftaleUnifiedLinkBusy=false}};
  const previous=old.payload.characters[old.payload.activeCharacterId].progress;
  const oldName=typeof previous.avatarName==='string'&&previous.avatarName?previous.avatarName:'以前の冒険者';
  const currentName=typeof p.avatarName==='string'&&p.avatarName?p.avatarName:'現在の冒険者';
  const email=giftaleGoogleEmails(user).join('、');
  giftaleRestoreGate('このGoogleアカウント（'+email+'）は既に「'+oldName+'」Lv.'+previous.level+'と連携しています。現在の冒険「'+currentName+'」Lv.'+p.level+'に付け替えますか？ 以前の冒険データは削除されませんが、このGoogleアカウントから復元できなくなる可能性があります。以前の冒険の購入済み衣装・月額パス・特典・フレンドは引き継がれません。以前の月額パスの契約は自動解約されません。',[['連携先を変更する',confirmCommit],['キャンセル',()=>giftaleCancelUnifiedLink(f)]]);
 }catch(e){
  // Returned codes are never retained on an error page.
  try{if(/(?:^|[?#&])(?:code|access_token|refresh_token|id_token|error|error_description|error_code)=/.test((location.search||'')+'&'+(location.hash||'')))history.replaceState(null,'',location.pathname)}catch{}
  giftaleUnifiedFailure(f,committed?'連携は完了していますが端末への反映が必要です。':'Google認証または冒険データを安全に確認できませんでした。',!committed);
 }finally{giftaleUnifiedLinkBusy=false}
}
