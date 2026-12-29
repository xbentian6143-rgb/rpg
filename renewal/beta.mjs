// Package a pinned copy of the legacy client without ever loading it on the build host.
// Its sessions belong to the origin that created them. Only a Google identity travels.
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {protectRescueGame} from './rescue-guard.mjs';
const official='https://giftale.games/',beta='https://beta.giftale.games/';
const guide=official+'beta-rescue/',legacy=guide+'play/';
const project='https://hyofjttopgcaroabclpt.supabase.co';
const fingerprint='dad713ab4d9e9f4a2ff247551f0b7dcbf13d6a0474f71978e2fa7697d32e34b2';
const hash=data=>createHash('sha256').update(data).digest('hex');

// Keep the pinned source intact. The archived beta, the rescue client and its
// local copy do not need the simulator, recording UI or developer reset RPC.
export function publicBetaAsset(file,source){
 if(file==='index.html'){
  for(const dep of ['simulator','dev-tools']){
   const pattern=new RegExp('<script src="core/'+dep+'\\.js\\?[^"]+"></script>','g');
   if(source.match(pattern)?.length!==1)throw Error('Unexpected beta script: '+dep);
   source=source.replace(pattern,'');
  }
 }
 if(file==='game.js'){
  const trim=(start,end,replacement)=>{
   const a=source.indexOf(start),b=end?source.indexOf(end,a):source.length;
   if(a<0||b<=a)throw Error('Missing beta debug boundary: '+start);
   source=source.slice(0,a)+replacement+'\n'+source.slice(b);
  };
  trim('async function giftaleRefreshDeveloperAccess()','const helpText={',
    "async function giftaleRefreshDeveloperAccess(){MVP_DEBUG=false}\nfunction devTestFriends(){return []}\nfunction debugPanel(){return ''}");
  trim('function learningDebugPanel()','function wardrobeOutfitItems(',"function learningDebugPanel(){return ''}");
  trim('function devMarketingAllowed()',null,'');
  source=source.replace(/if\(screen==='home'&&!MVP_DEBUG&&.*?giftaleRetryDeveloperAccess\(\)'\)\);/,'');
  if(/giftale_dev_allowed|giftale_dev_reset|resetGame\(|giftaleRetryDeveloperAccess/.test(source))throw Error('Unexpected beta developer entry');
 }
 return source;
}

// This function is serialized into the legacy client. Nothing on the read-only guide
// calls it. Open one transaction per original character, retaining the first snapshot.
async function snapshotLegacy(){
 const current=localStorage.getItem(ACCOUNT_SAVE_KEY);
 const raw=current??localStorage.getItem(LEGACY_SAVE_KEY);
 if(!raw)throw Error('missing');
 const a=JSON.parse(raw);
 if(a?.edition||!validCharacter(current?a?.characters?.[a.activeCharacterId]?.progress:a))throw Error('invalid save');
 if(current&&(a.schemaVersion!==1||typeof a.activeCharacterId!=='string'||!a.activeCharacterId))throw Error('unsupported save');
 const marker=JSON.parse(localStorage.getItem('giftale-dev-cloud-marker')||'null');
 if(marker?.user&&a.account?.id&&marker.user!==a.account.id)throw Error('owner mismatch');
 const key=ACCOUNT_SAVE_KEY+'-beta-rescue-'+(current?a.activeCharacterId:'legacy');
 const db=await giftaleRecoveryDB();
 try{
  await new Promise((ok,fail)=>{
   const tx=db.transaction('saves','readwrite'),store=tx.objectStore('saves'),get=store.get(key);
   tx.oncomplete=ok;
   tx.onabort=tx.onerror=()=>fail(Error('archive unavailable'));
   get.onsuccess=()=>{
    if(get.result){if(!get.result.raw)tx.abort();return}
    const add=store.add({key,raw});
    add.onsuccess=()=>{const check=store.get(key);check.onsuccess=()=>{if(check.result?.raw!==raw)tx.abort()}};
   };
  });
 }finally{db.close()}
 if(current!==localStorage.getItem(ACCOUNT_SAVE_KEY)||(!current&&raw!==localStorage.getItem(LEGACY_SAVE_KEY)))throw Error('save changed');
}

// Compare the last observed raw values at each write, including a page restored
// from the back/forward cache. A token refresh alone is NOT a save conflict.
function betaWriteGuard(showHelp){
 const watch=[ACCOUNT_SAVE_KEY,LEGACY_SAVE_KEY,'giftale-dev-cloud-marker','giftale-oauth-pending-v2'];
 const seen=new Map(watch.map(k=>[k,localStorage.getItem(k)]));
 let paused=false;
 function current(){
  if(paused)return false;
  if(watch.every(k=>seen.get(k)===localStorage.getItem(k)))return true;
  paused=true;
  showHelp('別の画面でセーブまたは連携状況が変わったため、この画面の保存を停止しました。連携中は元の画面で手続きを終えてください。再開するにはこの画面を読み込み直してください。');
  return false;
 }
 function check(){if(!current())throw Error('stale beta tab')}
 function set(k,v){
  check();
  if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);
  seen.set(k,v);
 }
 addEventListener('storage',current);
 addEventListener('pageshow',current);
 return {check,current,set};
}

// Keep the scripts inert until both the host and the exact return path match.
// OAuth artifacts must never be re-routed or accepted by the wrong client.
async function bootLegacy(entry,rescue){
 const app=document.getElementById('app');
 if(location.origin+location.pathname!==entry&&location.origin+location.pathname!==entry+'index.html'){
  app.textContent='このアドレスではβ版を開けません。';return;
 }
 const showHelp=message=>{
  app.textContent=message;
  for(const [href,title] of [['./recovery','セーブの控えを保存'],['https://giftale.games/beta-rescue/','β版の引き継ぎガイド']]){
   const a=document.createElement('a');a.href=href;a.textContent=title;a.className='beta-way';app.append(a);
  }
 };
 try{
  const returning=[location.search.slice(1),location.hash.slice(1)].some(s=>{
   const p=new URLSearchParams(s);return ['code','access_token','refresh_token','id_token','error','error_description'].some(k=>p.has(k));
  });
  const key='giftale-oauth-pending-v2',pendingAuth=localStorage.getItem(key);
  let flow;
  try{flow=JSON.parse(pendingAuth)}catch{}
  if(rescue&&(pendingAuth!==null||sessionStorage.getItem('giftale-oauth-restore')||returning)){
   const age=Date.now()-flow?.startedAt;
   const valid=flow?.mode==='link'&&age>=0&&age<30*60*1000&&flow.sourceUser&&flow.sourceCharacter&&Array.isArray(flow.oldIds)&&!flow.oldIds.length;
   if(!valid){
    if(returning)history.replaceState(null,'',location.pathname);
    showHelp('連携情報が見つからないか、期限が切れています。元のブラウザやホーム画面版で控えを保存し、引き継ぎガイドをご確認ください。');
    if(!returning||pendingAuth){
     const reset=document.createElement('button');reset.textContent='中断した連携手続きを取り消す';
     reset.onclick=()=>{
      if(localStorage.getItem(key)!==pendingAuth||!confirm('別の画面で連携中の場合はキャンセルしてください。中断した手続きだけを取り消しますか？'))return;
      localStorage.removeItem(key);sessionStorage.removeItem('giftale-oauth-restore');location.replace(entry);
     };
     app.append(reset);
    }
    return;
   }
  }
  if(returning){
   if(!['link','switch','rebind'].includes(flow?.mode)){
    history.replaceState(null,'',location.pathname);showHelp('連携の開始情報が見つかりません。元のブラウザからやり直してください。');return;
   }
  }
  const scripts=document.getElementById('beta-scripts').content.querySelectorAll('script');
  let sdkFailed=false;
  // Setting async=false before insertion preserves the classic script order.
  await Promise.all([...scripts].map(el=>new Promise((ok,fail)=>{
   const s=document.createElement('script');s.async=false;s.src=el.getAttribute('src');s.onload=ok;
   s.onerror=s.src.startsWith('https://cdn.jsdelivr.net/')?()=>{sdkFailed=true;ok()}:fail;
   document.body.append(s);
  })));
  if((sdkFailed||!globalThis.supabase?.createClient)&&(rescue||returning||pendingAuth)){
   showHelp('Google連携の確認に必要な通信ができません。接続を確認して、同じ画面で再読み込みしてください。');
   const retry=document.createElement('button');retry.textContent='再読み込み';retry.onclick=()=>location.reload();app.append(retry);return;
  }
  if(localStorage.getItem(key)!==pendingAuth)throw Error('auth changed');
  globalThis.betaGuard=betaWriteGuard(showHelp);
  if(rescue){
   await snapshotLegacy();
   const account=JSON.parse(localStorage.getItem(ACCOUNT_SAVE_KEY));
   const marker=JSON.parse(localStorage.getItem('giftale-dev-cloud-marker'));
   if(!account?.account?.id||marker?.user!==account.account.id||!Number.isSafeInteger(marker.revision)||
     !localStorage.getItem('giftale-dev-auth-v1')||flow&&(flow.sourceUser!==marker.user||flow.sourceRevision!==marker.revision||flow.sourceCharacter!==account.activeCharacterId)){
    if(returning)history.replaceState(null,'',location.pathname);
    showHelp('以前のβ版の認証を確認できません。元のブラウザやホーム画面版で開き直してください。控えを保存して、引き継ぎガイドから端末内で続ける方法も確認できます。');return;
   }
  }
  else await giftaleMigrateRecoveryArchives();
  betaGuard.check();
  const pending=document.getElementById('giftale-game-script');
  document.getElementById('giftale-version').textContent=rescue?'β版・引き継ぎ':'β版';
  const s=document.createElement('script');s.id=pending.id;s.src=pending.src;
  s.onload=()=>giftaleAudio.updateButton();
  s.onerror=()=>showHelp('β版を読み込めません。通信を確認してください。');
  pending.replaceWith(s);
  if(!rescue&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
 }catch{
  showHelp(rescue?'β版のセーブを安全に確認できないため、ゲームを起動しませんでした。以前遊んだブラウザまたはホーム画面版で開いてください。':'β版の読み込みを中止しました。通信と端末の空き容量を確認してください。');
 }
}

export function buildBeta(sourceDir,outDir,{rescue=false,prelaunch=false}={}){
 if(prelaunch&&rescue)throw Error('The prelaunch build is only for the beta subdomain');
 const src=resolve(sourceDir),out=resolve(outDir);
 if(out===src||out.startsWith(src+'/')||existsSync(out)&&(lstatSync(out).isSymbolicLink()||readdirSync(out).length))throw Error('Use a separate empty beta output directory');
 const read=f=>publicBetaAsset(f,readFileSync(join(src,f),'utf8'));
 const files=new Map(),entry=rescue?legacy:beta,origin=new URL(entry).origin,path=new URL(entry).pathname;
 const valid='(location.origin==='+JSON.stringify(origin)+'&&'+JSON.stringify([path,path+'index.html'])+'.includes(location.pathname))';
 const guard='if(!'+valid+')throw Error("Unexpected beta entry");\n';
 function patch(s,pattern,value,count=1){
  let n=0;const result=s.replace(pattern,()=>{n++;return value});
  if(n!==count)throw Error('Check legacy source at '+String(pattern).slice(0,65));
  return result;
 }
 let game=read('game.js'),html=read('index.html'),release=read('core/release.js');
 const key=game.match(/const giftaleSupabaseKey=giftaleProduction\?'(sb_publishable_[\w-]+)'/i)?.[1];
 if(!key||hash(key)!==fingerprint||!game.includes("const giftaleSupabaseUrl=giftaleProduction?'"+project+"'"))throw Error('Wrong beta project');
 game=patch(game,/^const giftaleProduction=.*\nconst giftaleSupabaseUrl=.*\nconst giftaleSupabaseKey=.*$/m,
  "const giftaleProduction=true;\nconst giftaleSupabaseUrl='"+project+"';\nconst giftaleSupabaseKey='"+key+"';");
 game=patch(game,/redirectTo:location\.origin\+'\/'/g,"redirectTo:'"+entry+"'",3);
 game=patch(game,'function giftaleRemoteAllowed(a,uid){return !!(a?.schemaVersion===1',
  'function giftaleRemoteAllowed(a,uid){return !!(!a?.edition&&a?.schemaVersion===1');
 game=patch(game,'function giftaleClearRestore(){',"function giftaleClearRestore(){history.replaceState(null,'',location.pathname);");
 // A stale installation must not evict the active player from another browser.
 game=patch(game,'marker.revision!==q.data.revision){await giftaleClaimPlay(data.session);','marker.revision!==q.data.revision){');
 const account=patch(read('storage/account.js'),'function writeAccount(store,a){','function writeAccount(store,a){if(store===localStorage)betaGuard.check();');
 files.set('storage/account.js',patch(account,'store.setItem(ACCOUNT_SAVE_KEY,raw)','if(store===localStorage)betaGuard.set(ACCOUNT_SAVE_KEY,raw);else store.setItem(ACCOUNT_SAVE_KEY,raw)'));
 game=patch(game,"localStorage.setItem(ACCOUNT_SAVE_KEY,JSON.stringify(bound))","betaGuard.set(ACCOUNT_SAVE_KEY,JSON.stringify(bound))");
 game=patch(game,/localStorage\.setItem\('giftale-dev-cloud-marker',/g,"betaGuard.set('giftale-dev-cloud-marker',",3);
 game=patch(game,'localStorage.removeItem(GIFTALE_RESTORE_KEY)','betaGuard.set(GIFTALE_RESTORE_KEY,null)');
 game=patch(game,'localStorage.setItem(GIFTALE_RESTORE_KEY,JSON.stringify(flow))','betaGuard.set(GIFTALE_RESTORE_KEY,JSON.stringify({...flow,startedAt:Date.now()}))');
 game=patch(game,/localStorage\.setItem\(GIFTALE_RESTORE_KEY,'1'\);/g,rescue?'':"betaGuard.set(GIFTALE_RESTORE_KEY,'1');",5);
 for(const signature of ['const save=()=>{','function giftaleCloudFlush(){','function giftaleCloudReconnect(force=false){','function giftaleCloudInitOnce(force=false){']){
  game=patch(game,signature,signature+'if(!betaGuard.current()||giftalePlayPaused||giftaleCloudConflict)return;');
 }
 game=patch(game,'let revision=giftaleCloudRevision+1','if(!betaGuard.current())return;let revision=giftaleCloudRevision+1');
 game=patch(game,'function giftaleClaimPlay(session){','function giftaleClaimPlay(session){betaGuard.check();');
 game=patch(game,"const link=document.createElement('a');link.href='./recovery.html';","const help=document.createElement('a');help.href='"+guide+"';help.className='beta-way';help.textContent='β版の引き継ぎガイド・端末内で続ける方法';box.append(help);const link=document.createElement('a');link.href='./recovery.html';");
 const actions=prelaunch?
  '<div class="beta-routes"><strong>移設先の動作確認用</strong><span>現在のβ版と同じクラウドに保存されます。検証用アカウントを使ってください。</span><a class="beta-way" href="'+official+'">現在のβ版へ戻る</a></div>':
  '<div class="beta-routes">'+(rescue?
  '<strong>以前の端末のβ版</strong><p>今の冒険をGoogleに連携したら、移転先の「Googleでデータ引き継ぎ」で同じアカウントを選んでください。</p><a class="beta-way" href="'+beta+'">移転先のβ版を開く</a>':'')+
  '<a class="beta-way" href="'+guide+'">以前のβ版データを引き継ぐ</a><a class="beta-way" href="'+official+'">正式版をプレイする</a></div>';
 game=patch(game,'<span class="giftale-kana">ギフテイル</span>','<span class="giftale-kana">ギフテイル β版</span>');
 game=patch(game,'</small></section>\';\nelse if(introStep===','</small>'+actions+'</section>\';\nelse if(introStep===');
 game=patch(game,"h=giftaleFirstAdventureCard()+","h="+JSON.stringify(actions)+"+giftaleFirstAdventureCard()+");
 if(rescue){
  // Only link the adventure in this browser. Restoring a different guest here
  // would risk stranding the original anonymous session.
  game=patch(game,/<button class="giftale-google" onclick="giftaleGoogleRestore\(\)">.*?<\/small>/,
   '<button class="giftale-google" onclick="giftaleAccountDialog()">この冒険のGoogle連携を確認</button><small>連携は任意です。</small>');
  game=patch(game,/^  option\(linked\?.*\n  option\('別の冒険データに切り替え'.*$/m,
   "  if(!linked)option('今の冒険をGoogleに連携','未使用のGoogleアカウントを選んでください。',()=>giftaleBeginLink('link'));");
  game=patch(game,/^ let \{data,error\}=await giftaleCloudClient.auth.getSession\(\);if\(error\)throw error;\n if\(!data.session\).*$/m,
   " let {data,error}=await giftaleCloudClient.auth.getSession();if(error||!data.session||!giftaleOwnerMatches(accountSave,data.session.user?.id,giftaleMarker())){giftaleCloudConflict=true;giftaleRestoreGate('以前の認証情報を確認できません。通信を確認して元のブラウザやホーム画面版で開き直すか、控えを保存して引き継ぎガイドをご覧ください。');return}");
  game=patch(game,/^ if\(!q.data&&\(giftaleAccountOwner\(accountSave\).*$/m," if(!q.data){giftaleCloudConflict=true;giftaleRestoreGate('クラウドの冒険を確認できません。端末の控えを保存して引き継ぎガイドをご覧ください。');return}");
  game=patch(game,"return !!flow?.sourceUser&&user?.id===flow.sourceUser","return flow?.mode==='link'&&flow.sourceRevision===row.revision&&!!flow.sourceUser&&user?.id===flow.sourceUser");
  game=patch(game,/^ if\(!actions.length&&giftaleCloudConflict.*giftaleRecoverChoose.*$/m,"");
  game=patch(game,/^ if\(!flow\)actions.push.*giftaleRecoverChoose.*$/m,"");
  game=patch(game,"if(!actions.length&&navigator.onLine===false)","if(!actions.length&&giftaleAuthFlow()?.mode==='link'&&navigator.onLine===false)");
  game=patch(game,"async function giftaleRestoreOAuth(){","async function giftaleRestoreOAuth(){if(giftaleAuthFlow()?.mode!=='link'||!betaGuard.current())return;");
  game=patch(game,"async function giftaleBeginLink(mode){","async function giftaleBeginLink(mode){if(mode!=='link')return;");
  for(const signature of ['async function giftaleGoogleRestore(retry=false){','async function giftaleRecoverChoose(){','async function giftaleCommitSwitch(flow,temp,uid){','async function giftaleFinishRebind(flow,addedId){']){
   game=patch(game,signature,signature+'return;');
  }
  game=game.replaceAll('Googleアカウントを選び直してください。','控えを保存して引き継ぎガイドをご覧ください。');
  files.set('core/funnel.js',patch(read('core/funnel.js'),'if(!x.data.session)x=await client.auth.signInAnonymously();','if(!x.data.session)return x;'));
  game=patch(game,"if(linkComplete&&!window.giftalePwa?.markLinkComplete(uid))alert('Google連携が完了しました。');","if(linkComplete)alert('Google連携が完了しました。移転先のβ版で同じGoogleアカウントを選んでください。');");
  game=protectRescueGame(game);
 }else{
  // Confirm only the character and revision the player actually saw.
  game=patch(game,'const level=row.payload.characters[row.payload.activeCharacterId].progress.level;',
   "const shown=row.payload.characters[row.payload.activeCharacterId].progress,level=shown.level;");
  game=patch(game,"giftaleGoogleEmails(data.user).join('、')+' ／ Lv.'+level",
   "giftaleGoogleEmails(data.user).join('、')+' ／ '+String(shown.avatarName||'冒険者').slice(0,30)+' Lv.'+level");
  game=patch(game,'await giftaleCommitSwitch(flow,temp,uid)','await giftaleCommitSwitch(flow,temp,uid,row)');
  game=patch(game,'async function giftaleCommitSwitch(flow,temp,uid){','async function giftaleCommitSwitch(flow,temp,uid,confirmed){');
  game=patch(game,"const row=await giftaleReadAuthSave(temp,uid),same=giftaleCharacterBinding(accountSave,row.payload);",
   "const row=await giftaleReadAuthSave(temp,uid),same=giftaleCharacterBinding(accountSave,row.payload);\n"+
   " if(!Number.isSafeInteger(confirmed.revision)||row.revision!==confirmed.revision||!giftaleCharacterBinding(row.payload,confirmed.payload))throw Error('Destination changed');");
  game=patch(game,'const main=giftaleAuthClient(),s=await main.auth.setSession(',
   'betaGuard.check();const main=giftaleAuthClient(),s=await main.auth.setSession(');
 }
 release=patch(release,/^function giftaleHosted\(\).*\nfunction giftaleBetaProduction\(\).*$/m,
  'function giftaleHosted(){return giftaleBetaProduction()}\nfunction giftaleBetaProduction(){return '+valid+'}');
 release=patch(release,"function giftaleShareUrl(){return 'https://giftale.games/'}","function giftaleShareUrl(){return '"+beta+"'}");
 release=patch(release,'<button type="button" onclick="giftaleGAPreferences()">アクセス解析設定</button>','<a href="'+official+'contact">お問い合わせ</a>');
 if(rescue)release=patch(release,/^function giftaleBetaTrackingAllowed\(\).*$/m,'function giftaleBetaTrackingAllowed(){return false}');
 if(prelaunch){
  game=patch(game,guide,official);
  game=patch(game,'β版の引き継ぎガイド・端末内で続ける方法','現在のβ版へ戻る');
 }
 files.set('game.js',guard+'betaGuard.check();\n'+game);
 files.set('core/release.js',release);
 files.set('core/ga4.js','// No Google Analytics on the archived beta or the rescue copy.\nwindow.giftaleGAPreferences=()=>{};window.giftaleGAEvent=window.giftaleGAMark=()=>false;\n');
 files.set('core/pwa.js',patch(read('core/pwa.js'),/const supportedHost=.*?;/,'const supportedHost='+(!rescue&&!prelaunch?valid:'false')+';').replaceAll('giftale-pwa-link-complete','giftale-beta-pwa-link-complete'));
 const recovery=read('recovery.html');
 files.set('recovery.html',patch(recovery,'<script>','<script>if(location.origin!=='+JSON.stringify(origin)+'||!'+JSON.stringify([path+'recovery',path+'recovery.html'])+'.includes(location.pathname))throw Error("Unexpected beta recovery URL");'));
 files.set('beta-info.html',read('beta-info.html'));
 const manifest=JSON.parse(read('manifest.webmanifest'));
 if(!rescue){
  manifest.name='Giftale（ギフテイル）β版';manifest.short_name='Giftale β';
  files.set('manifest.webmanifest',JSON.stringify(manifest));
  files.set('_headers',"/*\n  Cache-Control: no-cache\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'\n  X-Robots-Tag: noindex, nofollow\n");
  files.set('404.html','<!doctype html><html lang="ja"><meta charset="utf-8"><title>Giftale β版</title><p>ページが見つかりません。</p><a href="/">β版へ戻る</a></html>');
 }else html=patch(html,/<link rel="manifest".*?<link rel="stylesheet"/,'<link rel="stylesheet"');
 html=html.replaceAll('https://giftale.games/',beta).replace(/<title>.*?<\/title>/,'<title>Giftale｜'+(rescue?'以前のβ版の冒険':'β版')+'</title>').replaceAll('Giftale（ギフテイル）｜個性探求型RPG','Giftale（ギフテイル）｜β版');
 html=patch(html,'</head>','<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow"><link rel="canonical" href="'+beta+'"><style>.beta-routes{display:grid;gap:5px;width:min(100%,420px);margin:8px auto;text-align:center;line-height:1.6;font-size:14px}.beta-way{display:block;box-sizing:border-box;text-decoration:none;background:#142539;border:1px solid #baa36f;color:#ffe4a4!important;padding:10px;border-radius:8px;min-height:44px}</style></head>');
 const scripts=html.indexOf('<script src="core/geometry.js?'),last=html.indexOf('<script id="giftale-game-script"');
 if(scripts<0||last<=scripts)throw Error('Unexpected legacy loader');
 const pending=html.slice(last).match(/^<script [^>]+><\/script>/)?.[0];
 if(!pending||!pending.includes('src="game.js?'))throw Error('Legacy entry missing');
 html=html.slice(0,scripts)+'<template id="beta-scripts">'+html.slice(scripts,last)+'</template>'+pending+
  '<script>'+ (rescue?snapshotLegacy.toString():'')+'\n'+betaWriteGuard.toString()+'\n('+bootLegacy.toString()+')('+JSON.stringify(entry)+','+rescue+');</script></body></html>';
 // Only include the main client and assets it actually loads. Auxiliary transfer
 // utilities, development experiments, the rune game and API functions stay out.
 // The current apex still serves the original beta. Under restricted access,
 // avoid caching a login response as the game shell or offering PWA installation.
 if(prelaunch){
  html=patch(html,guide,official);
  html=patch(html,'β版の引き継ぎガイド','現在のβ版へ戻る');
  html=patch(html,/if\(!rescue&&'serviceWorker' in navigator\)navigator\.serviceWorker\.register[^;]+;/,'');
 }
 const assets=new Set();
 html=html.replace(/((?:src|href)=")((?:[\w-]+\/)*[\w-]+\.(?:css|js))(?:\?[^"]*)?"/g,(_,attr,file)=>{
  if(!files.has(file))files.set(file,read(file));
  const ref=file+'?v='+hash(files.get(file)).slice(0,12);assets.add(ref);
  return attr+ref+'"';
 });
 for(const name of readdirSync(join(src,'media'))){
  if(!/^(?:pwa-(?:180|192|512|maskable-512)\.png|x-card-20261216\.jpg)$/.test(name))continue;
  const f='media/'+name;files.set(f,readFileSync(join(src,f)));
 }
 if(!rescue){
  assets.add('manifest.webmanifest');assets.add('media/pwa-180.png');
  for(const icon of manifest.icons)assets.add(icon.src);
  const cdn=html.match(/src="(https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[\w.]+\/dist\/umd\/supabase.js)"/)?.[1];
  if(!cdn)throw Error('Supabase SDK not pinned');
  assets.add(cdn);
  const cache='giftale-beta-shell-'+hash(html).slice(0,16);
  let sw=patch(read('sw.js'),/const CACHE='[^']+'/, "const CACHE='"+cache+"'");
  sw=patch(sw,/const ASSETS=\[.*?\]\.map/,'const ASSETS='+JSON.stringify([...assets])+'.map');
  // Cache the canonical root itself, not a redirect from /index.html.
  sw=patch(sw,'[INDEX,...ASSETS]','[ROOT,...ASSETS]');
  sw=patch(sw,'nav?INDEX:req.url','nav?ROOT:req.url');
  files.set('sw.js',sw.replace("key.startsWith('giftale-shell-')","key.startsWith('giftale-beta-shell-')"));
 }
 files.set('index.html',html);
 for(const [f,data] of files){
  if(!data.length)throw Error('Empty legacy dependency');
  if(f.endsWith('.js'))new Function(data);
  const dst=join(out,f);mkdirSync(dirname(dst),{recursive:true});writeFileSync(dst,data,{flag:'wx'});
 }
}
