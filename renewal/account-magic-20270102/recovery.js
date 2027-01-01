// Interrupted link recovery is restricted to the existing source; never use
// the temporary switch client, import callback tokens or change Google identities.
async function giftaleRecoverInterruptedLink(flow,returnOriginal=false){
 const reload=['再読み込み',()=>location.reload()];
 const retry=['連携状況を確認する',()=>giftaleRecoverInterruptedLink(flow)];
 const original=['元の冒険に戻る',()=>giftaleRecoverInterruptedLink(flow,true)];
 try{
  const sameFlow=()=>JSON.stringify(giftaleAuthFlow())===JSON.stringify(flow);
  const sourceCurrent=()=>sameFlow()&&v2DeviceCurrent()&&giftaleOwnerMatches(accountSave,flow.sourceUser,giftaleMarker())&&accountSave.activeCharacterId===flow.sourceCharacter&&giftaleMarker()?.revision===flow.sourceRevision;
  if(flow?.mode!=='link'||!flow.sourceUser||typeof flow.tab!=='string'||!flow.tab||!Array.isArray(flow.oldIds)||!sourceCurrent())throw Error('source changed');
  // An explicit check should only use the existing stored credentials, not a
  // callback URL. The early gate has scrubbed any mismatched callback.
  if([location.search,location.hash].some(v=>/(?:^|[?#&])(?:access_token|id_token|refresh_token|code|error|error_description)=/.test(v||'')))throw Error('unexpected callback');
  if(navigator.onLine===false)throw Error('offline');
  const client=giftaleAuthClient(),{data,error}=await client.auth.getUser();
  if(error||!data.user||data.user.id!==flow.sourceUser)throw Error('source authentication mismatch');
  const row=await giftaleReadAuthSave(client,flow.sourceUser);
  if(!sourceCurrent()||!giftaleVerifySource(flow,data.user,row)||!Number.isSafeInteger(row.revision)||row.revision<flow.sourceRevision)throw Error('source save mismatch');
  const linked=!data.user.is_anonymous&&!!giftaleAddedIdentity(data.user,flow);
  if(!linked&&!returnOriginal){
   giftaleRestoreGate('Google連携はまだ完了していません。元の冒険に戻って、もう一度アカウント連携をお試しください。冒険データは保持されています。',[original,retry,reload]);
   return;
  }
  if(!linked&&!await giftaleDialog.ask('進行中のGoogle認証を中断し、元の冒険に戻りますか？冒険データは保持されます。',{title:'認証を中断',yes:'元の冒険に戻る'}))return;
  // Recheck after the confirmation and before changing the local flow marker.
  if(!sourceCurrent())throw Error('source changed');
  sessionStorage.setItem(v2DevKey('giftale-v2-oauth-restore'),flow.tab);
  v2CheckFlow(flow);
  // Existing versioned, archived install path; no database writes or session replacement.
  await giftaleInstallRemote(row.payload,flow.sourceUser,row.revision,linked);
 }catch(e){
  giftaleRestoreGate('元の冒険と認証情報を安全に確認できませんでした。通信状況をご確認ください。冒険データの保護のため処理を停止しました。',[retry,reload]);
 }
}
