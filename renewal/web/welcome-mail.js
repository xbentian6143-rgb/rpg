// The letter is informational. Eligibility and grants remain with the beta importer.
const v2WelcomeId='v2-beta-welcome';
function v2WelcomeUnread(){
  return typeof accountSave!=='undefined'&&accountSave&&accountSave.betaWelcomeReadV1!==true;
}
function v2InboxUnread(){
  return (Number(storeSummary?.unread)||0)+(v2WelcomeUnread()?1:0);
}
function v2ReadWelcome(){
  if(storeBusy||giftaleResetting||screen!=='inbox')return;
  storeOpened=v2WelcomeId;
  if(v2WelcomeUnread()&&!giftaleReading&&!giftaleFlowActive&&
     !giftaleRestorePending()&&!giftaleCloudConflict&&!giftalePlayPaused){
    if(!v2DeviceCurrent())return; // Keep the stale-tab recovery screen visible.
    accountSave.betaWelcomeReadV1=true;
    try{save()}catch{
      delete accountSave.betaWelcomeReadV1;
      storeMessage='既読にできませんでした。端末の保存容量をご確認ください。';
    }
    storePaintBadges();
  }
  render();
}
function v2WelcomePanel(){
  const header='<div class="store-mail-meta"><span>運営情報</span><small>最初のお知らせ</small>'+
    (v2WelcomeUnread()?'<span class="store-unread">未読</span>':'')+'</div>'+
    '<strong class="v2-mail-subject">βテストに参加してくださった皆さまへ</strong>';
  if(storeOpened!==v2WelcomeId)return panel(header+btn('読む','v2ReadWelcome()',storeBusy));
  return panel(header+
    '<p class="store-mail-body">Giftaleのβテストにご参加いただき、ありがとうございました。<br>初めて遊ぶ方は、このまま冒険をお楽しみください。</p>'+
    '<h3>β特典の引き継ぎ方</h3>'+
    '<p class="store-mail-body">β版でGoogle連携を済ませてから、正式版のタイトルで「Googleで始める・つづきから」を選び、同じGoogleアカウントでログインしてください。</p>'+
    '<p class="store-mail-body">βテストで獲得した限定の称号・衣装・オーラだけが自動で引き継がれます。レベルや物語の進行状況は引き継がれません。</p>'+
    btn('引き継ぎ状況を確認','pioneerOpen()',storeBusy)+
    '<details class="v2-mail-help"><summary>β版でGoogle連携をしていない方へ</summary>'+
    '<p class="store-mail-body">β版を遊んだブラウザで、下の「未連携のβ版セーブを探す」から「この冒険を開く」を選びます。β版ホームの「アカウント連携」で「今の冒険をGoogleに連携」を選びます。連携が終わったら、正式版のタイトルから同じGoogleアカウントでログインしてください。</p>'+
    '<p class="store-mail-body">正式版でGoogle連携をせずに冒険を始めた方は、今のセーブを消さず、別のブラウザでログインしてください。2つの冒険は統合できません。</p>'+
    v2BetaLinks()+'</details>'+
    btn('閉じる','storeOpened=null;render()',storeBusy));
}
