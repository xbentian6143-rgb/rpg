import {createHash} from 'node:crypto';

// Pin the two public client configurations, so a swapped URL or wrong key cannot
// silently turn a development preview into a release against the live database.
const targets={
 development:{url:'https://nzwlwmeqlpbqkkadvuua.supabase.co',fingerprint:'8c67b1bbe42f1339ed415497f1e28cb5fc89a6417ffbfb97148f6c739020d51a'},
 release:{url:'https://hyofjttopgcaroabclpt.supabase.co',fingerprint:'dad713ab4d9e9f4a2ff247551f0b7dcbf13d6a0474f71978e2fa7697d32e34b2'}
};
const canonical='https://giftale.games';
export function settings({target='development',url,key,googleOrigin=''}) {
 const release=target==='release',config=Object.hasOwn(targets,target)&&targets[target];
 if(!config||config.url!==url||typeof key!=='string'||!/^sb_publishable_[\w-]+$/.test(key)||
    createHash('sha256').update(key).digest('hex')!==config.fingerprint)throw Error('Wrong project, target or publishable key');
 if(release ? googleOrigin!==canonical : !['','https://giftale-v2-check.poeticanvil18.chatgpt.site','https://dev.play.giftale.games'].includes(googleOrigin))
   throw Error('Wrong Google redirect origin for this target');
 return {release,url,key,googleOrigin};
}

export function publishFiles({release,url,googleOrigin},put,get,replace) {
 let html=get('index.html');
 let js=get('core/release.js')
   .replace('この検証版では内容とゲームの画面・バージョン・レベルを端末内に保存します。運営への送信は未接続です。','内容とゲームの画面・バージョン・レベルを記録し、セーブの同期時に運営へ送信します。')
   .replaceAll('端末に保存しました。この検証版では送信されません。','端末に保存しました。同期状況をご確認ください。');
 if(release){
   const analyticsConnect=' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com';
   html=replace(html,"connect-src 'self' "+url,"connect-src 'self' "+url+analyticsConnect);
   js=replace(js,'function giftaleBetaInfoLink(){return v2BetaLinks()}',
      `function giftaleBetaInfoLink(){return v2BetaLinks()+'<div class="v2-beta"><a href="./analytics-info.html" target="_blank" rel="noopener">アクセス解析について</a><button type="button" onclick="giftaleGAPreferences()">アクセス解析設定</button></div>'}`);
   js=replace(js,"function giftaleHosted(){ return true }","function giftaleHosted(){ return location.origin==="+JSON.stringify(googleOrigin)+" }");
   js=replace(js,'return giftaleBetaAccepted()&&!giftaleReading','return giftaleHosted()&&giftaleBetaAccepted()&&!giftaleReading');
   js=replace(js,'新版の開発テストです。旧β版と試遊版の冒険はそのまま残ります。ここではレベル1から始めます。','正式版の冒険はレベル1から始まります。β版と同じGoogleアカウントでログインすると、獲得済みのβ特典を確認できます。β版の冒険もそのまま続けられます。');
   js=replace(js,'開発用のサーバー','正式版のサーバー');
   js=replace(js,'テストデータは正式版には移りません。','β版の進行状況は引き継ぎません。');
   js=replace(js,'新版テスト専用の冒険です。<br>旧β版・試遊版のセーブは変わりません。','β特典を引き継ぐ方は、冒険を始める前に<br>β版と同じGoogleアカウントでログインしてください。 ');
   js=js.replace('開発版のセーブ','セーブの確認').replace('開発サーバー','サーバー').replace('Google連携はこの確認用URLでは準備中です。','Google連携を利用できません。接続をご確認ください。');
   js=replace(js,'<a href="./beta-rescue/">β版セーブの救済を試す</a>','<a href="https://beta.giftale.games/" rel="noopener noreferrer">β版をプレイ</a><a href="./beta-rescue/">未連携のβ版セーブを探す</a>');
   js=replace(js,"function giftaleShareUrl(){return ''}","function giftaleShareUrl(){return '"+canonical+"/'}");
   js=js.replace("'検証版',giftaleShareUrl()","giftaleShareUrl()").replace(/function giftaleBetaRecruitText\(\)[\s\S]*$/,'');
   const redirect="if(location.origin!=="+JSON.stringify(canonical)+"){location.replace('"+canonical+"/');throw Error('Unexpected host')}";
   // Never forward OAuth codes, hash fragments or query parameters to another host.
   // Ignore orphaned pre-cutover OAuth callbacks before loading any SDK.
   // Drop the whole query and fragment without forwarding credentials.
   const legacyReturn=`(()=>{const result=[location.search,location.hash].some(v=>/(?:^|[?#&])(?:access_token|id_token|refresh_token|code|error|error_description)=/.test(v||''));
if(!result)return;
let valid=false;
try{
 const flow=JSON.parse(localStorage.getItem('giftale-v2-oauth-pending-v2'));
 valid=['switch','link'].includes(flow?.mode)&&!!flow.tab&&sessionStorage.getItem('giftale-v2-oauth-restore')===flow.tab;
}catch{}
if(!valid){
 history.replaceState(null,'',location.pathname);location.replace('/beta-rescue/?interrupted=1');throw Error('Login needs to be restarted');
}})();`;
   html=replace(html,'<meta name="robots" content="noindex,nofollow">',
    '<meta name="referrer" content="no-referrer"><script>'+redirect+legacyReturn+'</script>'+
    '<link rel="canonical" href="'+canonical+'/"><meta property="og:url" content="'+canonical+'/">'+
    '<meta property="og:image" content="'+canonical+'/media/pwa-512.png"><meta name="twitter:image" content="'+canonical+'/media/pwa-512.png">');
   html=html.replace('summary_large_image','summary').replace('Giftale｜新版 開発テスト','Giftale（ギフテイル）｜個性探求型RPG').replaceAll('新版テスト','正式版').replaceAll('v2-dev-1','v2');
   put('game.js',redirect+'\n'+get('game.js').replace('開発版の同期を確認','同期を確認'));
   put('recovery.html',replace(get('recovery.html'),'<script>','<script>'+redirect+'\n'));
   put('core/pwa.js',replace(get('core/pwa.js'),/const supportedHost=.*?;/,'const supportedHost=location.origin==='+JSON.stringify(canonical)+';'));
   put('_headers',[
    '/*','  X-Content-Type-Options: nosniff','  Referrer-Policy: no-referrer','  X-Frame-Options: DENY',
    "  Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'; connect-src 'self' "+url+analyticsConnect,
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    '  Cache-Control: no-cache','/recovery*','  X-Robots-Tag: noindex, nofollow','/beta-rescue/*','  X-Robots-Tag: noindex, nofollow','/sw.js','  Cache-Control: no-store',
    ...['/contact','/contact.html'].flatMap(route=>[route,'  ! Content-Security-Policy',
     "  Content-Security-Policy: frame-ancestors 'none'; base-uri 'self'; object-src 'none'; connect-src https://giftale-contact.poeticanvil18.chatgpt.site/api/contact"]),''
   ].join('\n'));
   put('_redirects','https://giftale-play.pages.dev/* '+canonical+'/:splat 302\n');
   // Replace the beta offline fallback at the old scope. Do not clear storage,
   // unrelated caches or the worker installed on the beta subdomain.
   put('sw.js',`self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim();
 for(const k of await caches.keys())if(/^giftale-shell-v[0-9]+$/.test(k))await caches.delete(k);
 await self.registration.unregister();
})()));\n`);
   put('robots.txt','User-agent: *\nDisallow: /recovery\nDisallow: /beta-rescue/\n');
   put('404.html','<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Giftale</title><p>ページが見つかりません。</p><a href="/">Giftale に戻る</a></html>');
 }
 put('core/release.js',js);
 put('index.html',html.replace(/((?:src|href)=")((?:[\w-]+\/)*[\w-]+\.(?:css|js))(?:\?[^"]*)?"/g,
  (_,attr,file)=>attr+file+'?v='+createHash('sha256').update(get(file)).digest('hex').slice(0,12)+'"'));
}
