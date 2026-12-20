// Loaded before release.js. This build is deliberately limited to the development project.
function giftaleHosted(){ return true }
function giftaleBetaProduction(){ return false }
function giftaleBetaAccepted(){
  try { return localStorage.getItem('giftale-v2-consent-v1')==='accepted' } catch { return false }
}
function giftaleBetaTrackingAllowed(){ return !giftaleReading && giftaleBetaAccepted() && !giftaleRestorePending() }
function giftaleBetaGate(next){
  if(giftaleBetaAccepted())return true;
  if(document.querySelector('.giftale-beta-consent'))return false;
  const d=document.createElement('dialog');
  d.className='guide-dialog giftale-beta-consent';
  d.innerHTML='<h2>新しい冒険を始める</h2><p>新版の開発テストです。旧β版と試遊版の冒険はそのまま残ります。ここではレベル1から始めます。</p><p>同意すると、開発用のサーバーにアカウント識別子、セーブ、進行状況、戦闘や魔法の記録、流入元と任意の不具合報告を保存します。テストデータは正式版には移りません。</p><button data-accept>同意して進む</button><button data-close>タイトルに戻る</button>';
  d.querySelector('[data-accept]').onclick=()=>{
    try { localStorage.setItem('giftale-v2-consent-v1','accepted') }catch { alert('端末の保存設定を確認してください。');return }
    d.close();next();
  };
  d.querySelector('[data-close]').onclick=()=>d.close();
  d.addEventListener('close',()=>d.remove()); document.body.append(d);d.showModal();return false;
}
function v2BetaLinks(){
  return '<div class="v2-beta" role="navigation" aria-label="β版のご案内"><a href="./beta-rescue/">β版セーブの救済を試す</a></div>';
}
function giftaleBetaInfoLink(){return v2BetaLinks()}
function v2TitleActions(){
  const google=window.v2GoogleEnabled?'<button class="aw-entry v2-google" onclick="giftaleGoogleRestore()">Googleで始める・つづきから</button>':'';
  return google+'<a class="aw-entry read-link" href="./?story=1">物語を読む（戦闘なし）</a>'+
    '<small class="v2-notice">新版テスト専用の冒険です。<br>旧β版・試遊版のセーブは変わりません。</small>'+v2BetaLinks();
}
function v2CloudAvailable(){
  return giftaleBetaAccepted()&&!giftaleReading&&!!window.supabase?.createClient;
}
function v2SyncDialog(){
  const d=document.createElement('dialog');
  d.className='guide-dialog giftale-account-dialog';
  const synced=giftaleCloudReady&&giftaleCloudLastOK&&!giftaleCloudConflict;
  d.innerHTML='<h2>開発版のセーブ</h2><p>'+(synced?'開発サーバーと同期済みです。':'同期を確認できていません。端末のデータは消さずに接続を確認してください。')+'</p>'+
    '<p>'+(window.v2GoogleEnabled?'認証サービスに接続できません。通信を確認してください。':'Google連携はこの確認用URLでは準備中です。')+'ゲストの冒険は同じブラウザで開いてください。</p><button data-retry>同期を確認</button><button data-close>閉じる</button>';
  d.querySelector('[data-retry]').onclick=()=>{d.close();if(giftaleCloudReady)void giftaleCloudFlush();else giftaleCloudReconnect(true)};
  d.querySelector('[data-close]').onclick=()=>d.close();
  d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
}
// An existing Google identity can be entirely new to v2. Do not clone beta or a different guest.
async function v2NewIdentity(flow,temp,uid){
  if(flow.sourceUser||flow.recovery||giftaleAccountOwner(accountSave)||!['concept','gender'].includes(p.giftaleIntro)){
    throw Error('No destination adventure. Keep source intact.');
  }
  giftaleRestoreGate('このGoogleアカウントでレベル1から新版の冒険を始めます。β版の冒険はそのまま残ります。獲得済みのβ特典はチュートリアル後にホームで確認できます。',[
    ['新版を始める',async()=>{
      try{
        const u=await temp.auth.getUser(), t=await temp.auth.getSession();
        if(u.error||t.error||u.data.user?.id!==uid||u.data.user.is_anonymous||!giftaleGoogleIdentities(u.data.user).length||t.data.session?.user?.id!==uid)throw Error();
        const check=await temp.from('giftale_v2_saves').select('revision').eq('user_id',uid).maybeSingle();
        if(check.error||check.data)throw Error();
        await v2CommitSession(flow,t.data.session,uid,giftaleClearRestore);
      }catch{giftaleAuthFailure('アカウントを確認できませんでした。');return}
      v2StartGame(true);
    }],['戻る',giftaleReturnOriginal]
  ]);
}
