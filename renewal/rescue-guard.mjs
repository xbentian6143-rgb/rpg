// The old client normally saves several times during startup. In the original
// domain's rescue client, validate the owner and the remote row before allowing
// any of those writes, even when the session token exists but has expired.
export function protectRescueGame(game){
 function replace(from,to){
  if(game.split(from).length!==2)throw Error('Unexpected beta rescue hook: '+from.slice(0,65));
  game=game.replace(from,()=>to);
 }
 const start=game.indexOf('const giftaleNewSave=');
 const end=game.indexOf('let p=accountSave.characters[accountSave.activeCharacterId].progress;',start);
 if(start<0||end<start||!game.slice(start,end).includes('readAccount(localStorage)'))throw Error('Missing beta save reader');
 // No readAccount() fallback: it creates an adventure when a key disappears.
 replace(game.slice(start,end),`
const giftaleNewSave=false;
let betaRescueReady=false;
const accountSave=JSON.parse(localStorage.getItem(ACCOUNT_SAVE_KEY));
if(!accountSave || accountSave.edition || !giftaleOwnerMatches(accountSave,giftaleAccountOwner(accountSave),giftaleMarker())
   || !giftaleRemoteAllowed(accountSave,giftaleAccountOwner(accountSave))){
 giftaleRestoreGate('以前の冒険を安全に確認できません。元の記録を変更せずに停止しました。');
 throw Error('Invalid beta adventure');
}
async function betaCheckSession(uid){
 const {data,error}=await giftaleCloudClient.auth.getSession();
 betaGuard.check();
 const flow=giftaleAuthFlow(),age=Date.now()-flow?.startedAt;
 if(flow&&!(flow.mode==='link'&&age>=0&&age<30*60*1000&&flow.sourceUser===uid))throw Error('Expired beta link');
 if(error||!uid||uid!==(giftaleCloudUser||flow?.sourceUser)||data?.session?.user?.id!==uid||
    !giftaleOwnerMatches(accountSave,uid,giftaleMarker()))throw Error('Beta session changed');
 return data.session;
}
function betaMatchesRow(row,uid){
 return Number.isSafeInteger(row?.revision)&&row.revision>0&&!row.payload?.edition&&
   giftaleRemoteAllowed(row.payload,uid)&&giftaleCharacterBinding(accountSave,row.payload);
}
`);
 replace('const save=()=>{','const save=()=>{if(!betaRescueReady)return;');
 // An OAuth return or manual resume can spend time in IndexedDB. Recheck the
 // session after the archive commits and before replacing any local data.
 replace('await giftaleArchiveLocal();giftaleResetting=true;',
   'await giftaleArchiveLocal();await betaCheckSession(uid);giftaleResetting=true;');
 // Keep the growth migration and its backup together. Without this delay a
 // stale session could still write a pre-growth backup before verification.
 replace('\nmigrateBook();\n','\nfunction betaPrepareBook(){\nmigrateBook();\n');
 replace('retireEffectBuff(c.progress);save();\nfunction frameShape','retireEffectBuff(c.progress);save();}\nfunction frameShape');

 // Do not show a playable screen during a slow or blocked verification. Keep
 // the original reconnect listeners, and resume the client exactly once.
 replace('if(giftaleRestorePending()){giftaleRestoreGate();giftaleCloudInit()}else{giftaleReleaseInstall();',
   'function betaStartVerified(){giftaleReleaseInstall();');
 replace('giftaleRefreshMaster();giftaleCloudInit().then(giftaleReloadResumePage);giftalePlayTracking();',
   `giftaleRefreshMaster();giftalePlayTracking();}
if(giftaleRestorePending()){giftaleRestoreGate();giftaleCloudInit()}else{
 giftaleRestoreGate('以前の冒険と認証を確認しています。通信できないときは、引き継ぎガイドから端末専用のコピーを利用できます。');
 giftaleCloudInit().then(()=>{if(giftaleCloudReady)giftaleReloadResumePage()});`);
 replace("if(!force&&!giftaleNewSave&&['concept','gender'].includes(p.giftaleIntro))return;",
   "if(['concept','gender'].includes(p.giftaleIntro)){giftaleCloudConflict=true;giftaleRestoreGate('開始前の記録です。引き継ぎガイドで以前の冒険の控えを確認してください。');return}");
 replace('if(q.data&&!giftaleCharacterBinding(accountSave,q.data.payload)){',
   'if(q.data&&(!betaMatchesRow(q.data,giftaleCloudUser)||!Number.isSafeInteger(marker.revision)||marker.revision>q.data.revision)){');
 replace('await giftaleClaimPlay(data.session);giftaleBindAccount(accountSave,giftaleCloudUser);',
   `await giftaleClaimPlay(await betaCheckSession(giftaleCloudUser));
 await betaCheckSession(giftaleCloudUser);
 betaPrepareBook();
 giftaleBindAccount(accountSave,giftaleCloudUser);`);
 replace('giftaleCloudReady=true;giftaleCloudRecovered();giftaleSyncPaint();giftaleFunnelObserve();',
   'giftaleCloudReady=true;giftaleCloudRecovered();if(!betaRescueReady){betaRescueReady=true;betaStartVerified()}giftaleSyncPaint();giftaleFunnelObserve();');

 // On a conflicting revision, the player can explicitly load the latest row.
 // A login change must not claim another user's play session in that process.
 replace("if(error||!data.session)throw Error('session');await giftaleClaimPlay(data.session);let q=",
   "if(error||!data.session||data.session.user?.id!==giftaleCloudUser||!giftaleOwnerMatches(accountSave,giftaleCloudUser,giftaleMarker()))throw Error('session');let q=");
 replace("if(data.session.user.id!==giftaleCloudUser||!giftaleCharacterBinding(accountSave,q.data.payload))throw Error('account mismatch');await giftaleInstallRemote(q.data.payload,data.session.user.id,q.data.revision)",
   `if(!betaMatchesRow(q.data,giftaleCloudUser)||q.data.revision<giftaleMarker().revision)throw Error('account mismatch');
 await giftaleClaimPlay(await betaCheckSession(giftaleCloudUser));
 await betaCheckSession(giftaleCloudUser);
 await giftaleInstallRemote(q.data.payload,data.session.user.id,q.data.revision)`);
 return game;
}
