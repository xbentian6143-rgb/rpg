import {readFileSync,writeFileSync,cpSync,rmSync,mkdirSync,readdirSync,statSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const here=dirname(fileURLToPath(import.meta.url));
const src=resolve(process.env.GIFTALE_V48_SOURCE||join(here,'v48-source'));
const out=resolve(process.env.GIFTALE_V48_OUTPUT||join(here,'../release-v48-dist'));
if(out===src||out.startsWith(src+'/'))throw Error('Output must be isolated');
const key=process.env.GIFTALE_RELEASE_PUBLIC_KEY;
if(!key||createHash('sha256').update(key).digest('hex')!=='dad713ab4d9e9f4a2ff247551f0b7dcbf13d6a0474f71978e2fa7697d32e34b2')throw Error('Invalid production public key');
const canonical='https://giftale.games',prod='https://hyofjttopgcaroabclpt.supabase.co',dev='https://nzwlwmeqlpbqkkadvuua.supabase.co';
const devHost='https://giftale-v2-check.poeticanvil18.chatgpt.site';
const preview=process.argv.includes('--frontend-only');
if(!process.env.GIFTALE_V48_SOURCE){
 mkdirSync(src,{recursive:true});
 const archive=Buffer.concat(readdirSync(here).filter(n=>/^v48-source\.part-\d{3}$/.test(n)).sort().map(n=>readFileSync(join(here,n))));
 if(createHash('sha256').update(archive).digest('hex')!=='dd9aa17f70fe7839098335d3bdf0bd494f1f45655cdf17d862bc359caba7be95')throw Error('Source archive checksum mismatch');
 execFileSync('tar',['-xzf','-','-C',src],{input:archive});
}
rmSync(out,{recursive:true,force:true});cpSync(join(src,'dist'),out,{recursive:true});
const read=f=>readFileSync(join(out,f),'utf8'),put=(f,v)=>writeFileSync(join(out,f),v);
const swap=(s,a,b)=>{if(!s.includes(a))throw Error('Missing expected source: '+a.slice(0,70));return s.replace(a,b)};
const edit=(f,changes)=>{let s=read(f);for(let [a,b] of changes)s=swap(s,a,b);put(f,s)};
const guard="if(location.origin!=="+JSON.stringify(canonical)+"){location.replace('"+canonical+"/');throw Error('Unexpected host')}";
let html=read('index.html');
html=swap(html,dev,prod+' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com');
html=swap(html,'window.v2GoogleEnabled=location.origin==='+JSON.stringify(devHost),'window.v2GoogleEnabled=location.origin==='+JSON.stringify(canonical));
html=swap(html,'Giftale｜新版 開発テスト','Giftale（ギフテイル）｜個性探求型RPG');
html=html.replaceAll('新版テスト','正式版');
const legacyReturn=`(()=>{const result=[location.search,location.hash].some(v=>/(?:^|[?#&])(?:access_token|id_token|refresh_token|code|error|error_description)=/.test(v||''));if(!result)return;let valid=false;try{const flow=JSON.parse(localStorage.getItem('giftale-v2-oauth-pending-v2'));valid=['switch','link'].includes(flow?.mode)&&!!flow.tab&&sessionStorage.getItem('giftale-v2-oauth-restore')===flow.tab;}catch{}if(!valid){history.replaceState(null,'',location.pathname);location.replace('/beta-rescue/?interrupted=1');throw Error('Login needs to be restarted')}})();`;
html=swap(html,'<meta name="robots" content="noindex,nofollow">','<meta name="referrer" content="no-referrer"><script>'+guard+';'+legacyReturn+'</script><link rel="canonical" href="'+canonical+'/"><meta property="og:url" content="'+canonical+'/"><meta property="og:image" content="'+canonical+'/media/x-card-20261223.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="629"><meta property="og:image:alt" content="Giftale 個性探求型RPG"><meta name="twitter:image" content="'+canonical+'/media/x-card-20261223.jpg"><meta name="twitter:image:alt" content="Giftale 個性探求型RPG">');
html=html.replace(/<script src="ui\/reader\.js(?:\?[^"]*)?"><\/script>/,'');
put('index.html',html);
cpSync(join(here,'web/x-card-20261223.jpg'),join(out,'media/x-card-20261223.jpg'));
let game=read('game.js');
game=swap(game,'const giftaleProduction=false;','const giftaleProduction=true;');
game=swap(game,"const giftaleReading=typeof location!=='undefined'&&new URLSearchParams(location.search).get('story')==='1';",'const giftaleReading=false;');
game=swap(game,dev,prod).replace(/const giftaleSupabaseKey="[^"]+";/,'const giftaleSupabaseKey='+JSON.stringify(key)+';');
game=game.replace('開発版の同期を確認','同期を確認');
put('game.js',guard+';\n'+game);
edit('storage/account.js',[[read('storage/account.js').match(/^const v2DevOrigin=.*;$/m)[0],'const v2DevOrigin=false;']]);
edit('recovery.html',[[read('recovery.html').match(/^const v2DevOrigin=.*;$/m)[0],'const v2DevOrigin=false;'],['<script>','<script>'+guard+';\n']]);
let js=read('core/release.js');
const changes=[
 ['function giftaleHosted(){ return true }','function giftaleHosted(){ return location.origin==='+JSON.stringify(canonical)+' }'],
 ['return giftaleBetaAccepted()&&!giftaleReading','return giftaleHosted()&&giftaleBetaAccepted()&&!giftaleReading'],
 ['新版の開発テストです。旧β版と試遊版の冒険はそのまま残ります。ここではレベル1から始めます。','正式版の冒険はレベル1から始まります。β版と同じGoogleアカウントでログインすると、獲得済みのβ特典を確認できます。'],
 ['開発用のサーバー','正式版のサーバー'],
 ['テストデータは正式版には移りません。','β版の進行状況は引き継ぎません。'],
 ['新版テスト専用の冒険です。<br>旧β版・試遊版のセーブは変わりません。','β特典を引き継ぐ方は、冒険を始める前に<br>β版と同じGoogleアカウントでログインしてください。'],
 ['<a href="./beta-rescue/">未連携のβ版セーブを探す</a>','<a href="https://beta.giftale.games/" rel="noopener noreferrer">β版をプレイ</a><a href="./beta-rescue/">未連携のβ版セーブを探す</a>'],
 ["function giftaleShareUrl(){return ''}","function giftaleShareUrl(){return 'https://giftale.games/'}"],
 ["function v2AnalyticsLinks(){return ''}",'function v2AnalyticsLinks(){return \'<div class="v2-beta"><a href="./analytics-info.html" target="_blank" rel="noopener">アクセス解析について</a><button type="button" onclick="giftaleGAPreferences()">アクセス解析設定</button></div>\'}']
];for(const [a,b] of changes)js=swap(js,a,b);
js=js.replace('Google連携はこの確認用URLでは準備中です。','Google連携を利用できません。接続をご確認ください。').replace('開発版のセーブ','セーブの確認').replace('開発サーバー','サーバー').replace("'検証版',giftaleShareUrl()","giftaleShareUrl()");
js=swap(js,'<a class="aw-entry read-link" href="./?story=1">物語を読む（戦闘なし）</a>','');
put('core/release.js',js);
edit('ui/awake-journey.js',[['<a class="aw-entry read-link" href="./?story=1">ストーリー＋チュートリアル（戦闘なし）</a>','']]);
edit('core/ga4.js',[['PROD=false',"PROD=location.origin==='https://giftale.games'"]]);
let pwa=read('core/pwa.js');put('core/pwa.js',pwa.replace(/const supportedHost=.*?;/,"const supportedHost=location.origin==='https://giftale.games';"));
// Release with payments explicitly unavailable. No test endpoint or action is reachable.
let shop=read('core/store.js');
shop=shop.replace(/^function storeStripeDev\(\).*$/m,'function storeStripeDev(){return false}');
shop=swap(shop,"btn('Google連携して登録へ','giftaleAccountDialog()',storeBusy)","'<p class=\"membership-active-note\">月額パスは販売開始までお待ちください</p>'");
shop=swap(shop,'テスト環境のため実際の支払いは発生しません。','販売開始時にお知らせします。');
shop=swap(shop,'テスト決済です。実際の支払いは発生しません。','月額パスの販売は準備中です。');
shop=swap(shop,"if(!storeStripeDev()){join.disabled=false;join.textContent='Google連携へ';status.textContent='登録にはGoogle連携が必要です。';join.onclick=()=>{d.close();giftaleAccountDialog()};return}","if(!storeStripeDev()){join.hidden=true;status.textContent='販売開始までお待ちください。';return}");
put('core/store.js',shop);
for(const f of ['google-check.html','perks-check.html','journey.html','postman.html','worldtree.html','ui/reader.js'])rmSync(join(out,f),{force:true});
rmSync(join(out,'beta-rescue'),{recursive:true,force:true});
if(!preview){
 const {buildGuide}=await import('./rescue.mjs');buildGuide(out,true);
 cpSync(join(here,'../beta-origin/contact.html'),join(out,'contact.html'));
 cpSync(join(here,'web/analytics-info.html'),join(out,'analytics-info.html'));
}
put('_headers',`/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: DENY
  Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'; connect-src 'self' ${prod} https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Cache-Control: no-cache
/recovery*
  X-Robots-Tag: noindex, nofollow
/beta-rescue/*
  X-Robots-Tag: noindex, nofollow
/sw.js
  Cache-Control: no-store
/contact
  ! Content-Security-Policy
  Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'; connect-src https://giftale-contact.poeticanvil18.chatgpt.site/api/contact
/contact.html
  ! Content-Security-Policy
  Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'; connect-src https://giftale-contact.poeticanvil18.chatgpt.site/api/contact
`);
put('_redirects','https://giftale-play.pages.dev/* https://giftale.games/:splat 302\n');
put('sw.js',"self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));self.addEventListener('activate',e=>e.waitUntil((async()=>{await self.clients.claim();for(const k of await caches.keys())if(/^giftale-shell-v[0-9]+$/.test(k))await caches.delete(k);await self.registration.unregister()})()));");
put('robots.txt','User-agent: *\nDisallow: /recovery\nDisallow: /beta-rescue/\n');
put('404.html','<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Giftale</title><p>ページが見つかりません。</p><a href="/">Giftale に戻る</a></html>');
const {applyFormalUiPolish}=await import('./formal-ui-polish.mjs');applyFormalUiPolish(out);
const {applyPcLayoutAudit}=await import('./pc-layout-audit.mjs');applyPcLayoutAudit(out);
const paymentsLive=process.env.GIFTALE_RELEASE_PAYMENTS==='live';
cpSync(join(here,'web/tokushoho.html'),join(out,'tokushoho.html'));
if(paymentsLive){
 const {applyLivePaymentUi}=await import('./live-checkout/frontend-overlay.mjs');applyLivePaymentUi(out);
 let legal=read('tokushoho.html').replace(/<p class="status">.*?<\/p>/,'<p class="status">Giftaleは基本プレイ無料です。有料アイテムおよび月額サービスの販売条件は以下のとおりです。</p>').replaceAll('販売開始時の購入画面','購入画面').replaceAll('500円を予定しています','500円です').replaceAll('決済を予定。','決済。').replaceAll('付与予定です','付与します').replaceAll('対象とする予定です。','対象とします。').replaceAll(' 対応ブラウザー・端末の詳細は、販売開始前に本ページで案内します。','');
 put('tokushoho.html',legal);
}
const {applyArcaneReward}=await import('./arcane-reward/apply-arcane-reward.mjs');applyArcaneReward(out);
const {applyTowerRewards}=await import('./tower-rewards.mjs');applyTowerRewards(out);
const {applySoundRelease}=await import('./sound-release.mjs');applySoundRelease(out);
const {applyXAdAttribution}=await import('./x-ad-attribution.mjs');applyXAdAttribution(out);
const {applyEarlyJourneyPace}=await import('./early-journey-pace.mjs');applyEarlyJourneyPace(out);
const {applyWorkshopFunnel}=await import('./workshop-funnel.mjs');applyWorkshopFunnel(out);
const {applyEngagementRelease}=await import('./engagement-release.mjs');applyEngagementRelease(out);
const {applySyncLoadRelease}=await import('./sync-load-release.mjs');applySyncLoadRelease(out);

// Personal notices: attachments are supplied only by the authenticated inbox RPC.
let personalMail=read('core/store.js');

personalMail=swap(personalMail,'async function storeRPC(op){','async function storeCommerceRPC(op){');
personalMail=swap(personalMail,"function storePaintBadges(){","function storePaintBadges(){storePersonalBadge();");
personalMail=swap(personalMail,"screen=kind;storeOpened=null;storeMessage='読み込み中…'","screen=kind;storeOpened=null;if(kind==='inbox'){storeInbox=[];storeInboxOwner=null}storeMessage='読み込み中…'");
personalMail=swap(personalMail,"(storeInbox.length?storeInbox.map","(storeInboxOwner===giftaleCloudUser&&storeAvailable()&&storeInbox.length?storeInbox.map");
personalMail=swap(personalMail,"if(storeBusy||screen!=='inbox'||!storeInbox[i])return;","if(storeBusy||screen!=='inbox'||storeInboxOwner!==giftaleCloudUser||!storeAvailable()||!storeInbox[i])return;");
personalMail+=`

var storeInboxOwner=null;
async function storePersonalCall(op,arg={}){
 if(!storeAvailable()||!giftaleCloudUser)throw Error('クラウド同期を確認してください。');
 const owner=giftaleCloudUser,client=giftaleCloudClient;
 const result=await client.rpc('giftale_store',{op,arg});
 if(owner!==giftaleCloudUser||client!==giftaleCloudClient||!storeAvailable())throw Error('アカウントが切り替わりました。');
 if(result.error)throw Error('お知らせを取得できませんでした。通信状況を確認してください。');
 return result.data;
}
async function storeRPC(op,arg={}){
 if(op==='inbox'){
  const owner=giftaleCloudUser,items=await storePersonalCall('personal_inbox');
  if(owner!==giftaleCloudUser||!storeAvailable())throw Error('アカウントが切り替わりました。');
  storeInboxOwner=owner;return Array.isArray(items)?items:[];
 }
 if(op==='read')return storePersonalCall('personal_read',arg);
 if(op==='summary'){
  const owner=giftaleCloudUser;
  const [commerce,notice]=await Promise.allSettled([storeCommerceRPC(op),storePersonalCall('personal_summary')]);
  if(owner!==giftaleCloudUser||!storeAvailable())throw Error('アカウントが切り替わりました。');
  if(commerce.status==='rejected'&&notice.status==='rejected')throw commerce.reason;
  const base=commerce.status==='fulfilled'?commerce.value:(storeOwner===owner&&storeSummary?storeSummary:{owned:[],friends:0,linked:false,ready:false});
  const unread=notice.status==='fulfilled'?Number(notice.value?.unread)||0:(storeOwner===owner?Number(storeSummary?.unread)||0:0);
  return {...base,unread};
 }
 return storeCommerceRPC(op,arg);
}
function storePersonalUnread(){return storeAvailable()&&storeOwner===giftaleCloudUser?Number(storeSummary?.unread)||0:0}
function storePersonalHomeCard(){let n=storePersonalUnread();return '<button id="giftale-personal-notice" class="star-home" style="'+(n?'':'display:none')+'" onclick="storeOpen(\\'inbox\\')"><span aria-hidden="true" style="font-size:24px">✉</span><b>新しいお知らせ <span id="giftale-personal-notice-count">'+n+'</span>件</b><span aria-hidden="true">›</span></button>'}
function storePersonalBadge(){let el=document.getElementById('giftale-personal-notice'),count=document.getElementById('giftale-personal-notice-count'),n=storePersonalUnread();if(el)el.style.display=n?'':'none';if(count)count.textContent=String(n)}
`;

let personalGame=read('game.js');
personalGame=swap(personalGame,"if(screen==='home')h=(typeof arcaneHomeCard","if(screen==='home')h=storePersonalHomeCard()+(typeof arcaneHomeCard");
put('game.js',personalGame);

personalMail=swap(personalMail,"'<p class=\"store-mail-body\">'+esc(n.body)+'</p>'","storeStoryMailBody(n,i)");
personalMail+=`

function storeStoryImage(n){if(storeInboxOwner!==giftaleCloudUser||!storeAvailable())return null;let s=n?.attachment_data;return typeof s==='string'&&s.length<=1000000&&/^data:image[/]jpeg;base64,[A-Za-z0-9+/=]+$/.test(s)?s:null}
function storeStoryMailBody(n,i){
 let body=String(n?.body??''),image=storeStoryIllustration(n,i),paragraph=t=>t?'<p class="store-mail-body">'+esc(t)+'</p>':'';
 if(!image)return paragraph(body);
 const marker='下のボタンから画像を保存できます',start=body.indexOf(marker);
 if(start<0)return paragraph(body)+image;
 let end=start+marker.length;if(body[end]==='。'||body[end]==='！'||body[end]==='!')end++;
 return paragraph(body.slice(0,end))+image+paragraph(body.slice(end).trimStart());
}
function storeStoryIllustration(n,i){let src=storeStoryImage(n);if(!src)return '';return '<div style="display:grid;gap:10px;margin:12px 0"><img src="'+src+'" alt="ストーリークリア記念イラスト" style="display:block;width:100%;height:auto;border-radius:8px"><div>'+btn('記念イラストを保存する','storeStorySave('+i+')',false)+'</div><div>'+btn('Xで投稿する','storeStoryShare('+i+')',false)+'</div><p class="muted" style="margin:0">Xの投稿画面で保存した画像を添付してください。投稿確認のため、ハッシュタグは消さずにご投稿ください。</p></div>'}
function storeStoryAction(i,action){const n=storeInbox[i];if(!storeStoryImage(n)||!n?.id)return;void storePersonalCall('personal_action',{id:n.id,action}).catch(e=>console.warn('notice action',e))}
function storeStorySave(i){let src=storeStoryImage(storeInbox[i]);if(!src)return;let a=document.createElement('a');a.href=src;a.download='Giftale_story_clear.jpg';document.body.appendChild(a);storeStoryAction(i,'image_save');a.click();a.remove()}
function storeStoryShare(i){if(!storeStoryImage(storeInbox[i]))return;storeStoryAction(i,'x_share');window.open('https://twitter.com/intent/tweet?hashtags='+encodeURIComponent('Giftale,ギフテイル,Giftaleクリア記念企画'),'_blank','noopener,noreferrer')}
`;

put('core/store.js',personalMail);

// Keep the previous generation's game asset for stale cached title documents.
put('game-notice-20261225-v5.js',read('game.js'));
const {applyOnboardingUx}=await import('./onboarding-ux-20261226.mjs');applyOnboardingUx(out);
const {applyPlayerShareAttribution}=await import('./player-share-attribution.mjs');applyPlayerShareAttribution(out);
// Preserve the previous generation for old cached HTML.
put('core/store-notice-20261225-v5.js',read('core/store.js'));
put('game-onboarding-20261226-v1.js',read('game.js'));
const {applyAdventureFeatures}=await import('./adventure-features.mjs');applyAdventureFeatures(out);
put('index.html',read('index.html').replace(/((?:src|href)=")((?:[\w-]+\/)*[\w-]+\.(?:css|js))(?:\?[^"]*)?"/g,(_,a,f)=>a+f+'?v='+createHash('sha256').update(read(f)).digest('hex').slice(0,12)+'"'));

// Use distinct asset paths to bypass mobile caches that retained previous JS.
put('core/store-adventure-20261226-v1.js',read('core/store.js'));
put('game-adventure-20261226-v1.js',read('game.js'));
let noticeIndex=read('index.html');
noticeIndex=swap(noticeIndex,'src="core/store.js?','src="core/store-adventure-20261226-v1.js?');
noticeIndex=swap(noticeIndex,'src="game.js?','src="game-adventure-20261226-v1.js?');
put('index.html',noticeIndex);
put('notice-check-20261225-v3.html',swap(noticeIndex,'document.getElementById("giftale-version").textContent="正式版"','document.getElementById("giftale-version").textContent="正式版・お知らせ確認用"'));
put('_headers',read('_headers')+'\n'+['/','/index.html','/notice-check-20261225-v3','/notice-check-20261225-v3.html'].map(path=>path+'\n  ! Cache-Control\n  Cache-Control: no-store, max-age=0, must-revalidate\n').join(''));

const {applyCustomDialogs}=await import('./custom-dialogs.mjs');applyCustomDialogs(out);
const {applyNoticeDelivery}=await import('./notice-delivery-overlay.mjs');applyNoticeDelivery(out);
const {applyMonetizationFunnel}=await import('./monetization-funnel-overlay.mjs');applyMonetizationFunnel(out);

if(preview)put('NOT-FOR-DEPLOYMENT.txt','Frontend-only build: missing legacy rescue and contact assets.\n');
console.log('Release candidate: '+out+(preview?' (frontend-only, NOT for deployment)':''));




// Tutorial + battle compact UI only; preserve checkout, save and existing home.
const {applyTutorialCompact}=await import('./tutorial-compact-overlay.mjs');applyTutorialCompact(out);

// CSS-only mobile viewport adjustment; no gameplay, home or payment changes.
const {applyBattleAwakeningViewport}=await import('./battle-awakening-viewport.mjs');applyBattleAwakeningViewport(out);

// Guild loading feedback only; no game, save, ranking calculation or payment changes.
const {applyGuildLoading}=await import('./guild-ranking-loading.mjs');applyGuildLoading(out);

// Preserve existing tower clear entitlements; drop-only change for newly recorded floors and raids.
const {applyTowerDrop}=await import('./tower-drop-overlay.mjs');applyTowerDrop(out);

// X-source and short-viewport safety, without changing home, game state, auth or checkout.
const {applyXViewportSafe}=await import('./x-viewport-safe-overlay.mjs');applyXViewportSafe(out);
