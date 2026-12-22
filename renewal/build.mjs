// Assemble an isolated dev or release build. trial/ stays byte-identical to the Sites checkout.
// stdin JSON: url, key (public Supabase publishable key), optional target and googleOrigin
import {readFileSync,writeFileSync,cpSync,mkdirSync,readdirSync,lstatSync} from 'node:fs';
import {buildGuide} from './rescue.mjs';
import {hardenGoogle} from './google.mjs';
import {settings,publishFiles} from './targets.mjs';
import {starCampaign} from './star-campaign.mjs';
import {worldTreeRewards} from './worldtree.mjs';
import {bookImprovements} from './book-improvements.mjs';
import {towerUnlock} from './tower-unlock.mjs';
import {rewardCopy} from './reward-copy.mjs';
import {chapterAlbum} from './chapter-album.mjs';
import {autoLoan} from './auto-loan.mjs';
import {heroName} from './hero-name.mjs';
import {withWelcomeMail} from './welcome-mail.mjs';
import {previewTools} from './dev-preview.mjs';
import {join,resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)), source=join(here,'../trial/dist');
if(!process.argv[2])throw Error('Supply a separate empty output directory');
const out=resolve(process.argv[2]);
mkdirSync(out,{recursive:true});
if(readdirSync(out).length)throw Error('Use an empty output directory');
const config=settings(JSON.parse(readFileSync(0,'utf8')));
const {url,key,googleOrigin}=config;
const get=name=>readFileSync(join(out,name),'utf8');
const web=name=>readFileSync(join(here,'web',name),'utf8');
const read=name=>readFileSync(join(source,name),'utf8');
const put=(name,s)=>writeFileSync(join(out,name),s);
const replace=(s,pattern,value)=>{
 const changed=s.replace(pattern,()=>value);
 if(changed===s)throw Error('Trial source changed at '+pattern);
 return changed;
};
function edit(name,changes){
 let text=read(name);
 for(const [a,b] of changes)text=replace(text,a,b);
 put(name,text);
}
// Only ship the linked scripts/styles. The upstream tree includes independent
// promo, evaluation, analysis and developer galleries.
const assets=new Set([...read('index.html').matchAll(/(?:src|href)="([^"?]+\.(?:js|css))(?:\?[^"]*)?"/g)].map(m=>m[1]));
const coopAssets=['core/coop-online.js','core/coop.js','core/coop-guild.js','ui/coop-party.js','ui/coop-party.css'];
const coop=coopAssets.some(name=>assets.has(name));
// The Pages deployment separately pins the approved revision. Co-op uses the
// selected V2 project, and must be installed there before publication.
if(config.release&&coop&&!process.argv.includes('--include-coop'))throw Error('Co-op release requires explicit release build selection');
if(coop&&!coopAssets.every(name=>assets.has(name)))throw Error('Incomplete co-op scripts or styles');
for(const folder of ['core','data','ui','storage','media','manifest.webmanifest']){
 cpSync(join(source,folder),join(out,folder),{recursive:true,filter:p=>{
  // A copied directory symlink would let the transforms edit trial/ in place.
  if(lstatSync(p).isSymbolicLink())throw Error('Use ordinary files inside trial/dist');
  return !p.endsWith('/promo')&&(!/\.(?:js|css)$/.test(p)||assets.has(relative(source,p)));
 }});
}
put('recovery.html',web('recovery.html'));
put('core/dev-tools.js','function devTestEnabled(){return false}\nfunction devTestFriends(){return []}\n');
put('core/pioneer.js',web('perks.js'));
put('core/friends.js',web('friends.js'));
put('core/release.js',web('dev.js')+'\n'+read('core/release.js').slice(read('core/release.js').indexOf('// Official X:')));
edit('index.html',[
 ["connect-src 'none'","connect-src 'self' "+url],
 [/<title>.*?<\/title>/,'<title>Giftale｜新版 開発テスト</title>'],
 [/<script src="game\.js\?[^"]+">/,'<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js" crossorigin="anonymous"></script><script>window.v2GoogleEnabled=location.origin==='+JSON.stringify(googleOrigin)+'</script><script id="giftale-game-script" src="game.js?v=v2-dev-1">'],
 [(coop?'(typeof giftaleJourneySlot!=="undefined"&&giftaleJourneySlot)?"新しい旅・別セーブ":':'')+'(typeof giftaleTalentSlot!=="undefined"&&giftaleTalentSlot)?"新しい才能・別セーブ":giftaleMapSlot?"門の向こうへ":"新序章 v8"','"新版テスト"'],
 ['</head>','<style>.v2-beta{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:0 12px;margin:4px auto}.v2-beta a,.giftale-title .v2-beta a{display:inline-flex;align-items:center;min-height:44px;padding:3px;color:#f9d580;font-size:14px;text-underline-offset:4px;text-decoration:underline}.giftale-title .v2-notice{font-size:14px;line-height:1.55;margin-top:6px;color:#f9eed9;text-align:center}.giftale-title .v2-notice a{color:#ffdb92;display:inline-block;padding:8px}.pioneer-page p{line-height:1.7}.pioneer-page button{min-height:44px}.pioneer-page .pioneer-task{margin-block:8px}.pioneer-page .pioneer-task strong{overflow-wrap:anywhere}.giftale-title .v2-google{font-size:16px;min-height:46px;width:min(100%,320px)}.giftale-beta-consent p{line-height:1.7;text-align:left}#giftale-sync-status{font-size:12px}</style></head>']
]);
if(coop){
 const html=replace(get('index.html'),/core\/friends\.js\?[^"]+/, 'core/friends.js?v=v2-coop-1');
 put('index.html',replace(html,'game.js?v=v2-dev-1','game.js?v=v2-coop-1'));
}
edit('storage/account.js',[
 [/^[\s\S]*?(?=function validCharacter)/,"const giftalePreviousSlot=false,giftaleMapSlot=false;\nconst LEGACY_SAVE_KEY='giftale-v2-unused',ACCOUNT_SAVE_KEY='giftale-v2-save-v1';\n"],
 ['function newAccount(p,id=characterId()){return {schemaVersion:1',"function newAccount(p,id=characterId()){return {edition:'giftale-v2',schemaVersion:1"],
 ['giftale-local-recovery-v1','giftale-v2-recovery-v1'],
 [/if\(a\.schemaVersion!==1/g,"if(a.edition!=='giftale-v2'||a.schemaVersion!==1"]
]);
edit('ui/reader.js',[[/\.\/\?save=(?:map|journey)/g,'./'],[/戦闘ありの試遊版へ/g,'ゲームのタイトルへ']]);
edit('core/story-wardrobe.js',[
 ["next[k]=pioneerOwned(k,v)?v:fallback","next[k]=!pioneerVerified()||pioneerOwned(k,v)?v:fallback"],
 ["if(pioneerPart('footwear',v)&&!pioneerOwned('footwear',v))return false;", "if(pioneerPart('footwear',v)&&pioneerVerified()&&!pioneerOwned('footwear',v))return false;"]
]);
edit('core/titles.js',[['const giftaleBetaTravelerEnabled=true;','const giftaleBetaTravelerEnabled=false;']]);
edit('core/first-journey.js',[[/function giftaleJourneySwitch\(\)\{[\s\S]*?\n\}/,"function giftaleJourneySwitch(){return ''}"]]);
put('core/wardrobe-collection.js',read('core/wardrobe-collection.js').replaceAll('キャンペーンへ','特典を確認').replaceAll('βテスターキャンペーン','βテスター特典'));
edit('core/funnel.js',[
 ["client.from('giftale_funnel')","client.from('giftale_v2_funnel')"],
 ["if(navigator.onLine===false||!window.supabase)return;","if(navigator.onLine===false||!window.supabase||!giftaleCloudReady)return;"]
]);
edit('core/store.js',[
 [/giftale-stripe-return/g,'giftale-v2-stripe-return'],
 [/^async function storeRPC\(.*$/m,"async function storeRPC(op){if(op==='catalog')return storeWardrobeCatalog(renewalStoreCatalog);if(op==='summary')return {owned:[],unread:0,friends:0,linked:false};if(op==='inbox')return [];throw Error('現在は購入できません')}"],
 [/^function storeStripeDev\(\).*$/m,'function storeStripeDev(){return false}'],
 [/^async function storeStripeCall\([\s\S]*?\n\}/m,"async function storeStripeCall(){throw Error('決済は無効です')}"],
 ['試遊版では商品の閲覧と試着ができます。表示は予定価格で、購入はできません。','商品の閲覧・試着ができます。購入は準備中です。'],
 [/!giftaleHosted\(\)/g,'true']
]);
edit('ui/awake-journey.js',[[/<div class="aw-compare-links">.*?<\/div>/,'']]);
// The previous beta and v2 will share the same origin. Keep existing choices intact.
edit('core/audio.js',[['giftale-audio-v1','giftale-v2-audio-v1']]);
edit('core/pwa.js',[['giftale-pwa-link-complete','giftale-v2-pwa-link-complete']]);
put('core/ga4.js',replace(web('ga4.js'),'/*PRODUCTION*/false',config.release?"location.origin==='https://giftale.games'":'false'));
if(config.release)put('analytics-info.html',web('analytics-info.html'));
const game=[
 [/giftaleBetaInfoLink\(\)/g,'v2AnalyticsLinks()'],
 ["storeBadge(storeSummary?.unread||0,'giftale-mail-badge')","storeBadge(v2InboxUnread(),'giftale-mail-badge')"],
 ['試遊版では衣装やテーマを確認できます。購入はできません。','商品の閲覧と試着ができます。購入の可否はショップの表示をご確認ください。'],
 [/rpg-battle-speed/g,'giftale-v2-battle-speed'],['giftale-rune-claim-v1','giftale-v2-rune-claim-v1'],
 [/^function giftaleUpgradeMagic\(\).*$/m,'function giftaleUpgradeMagic(){}'],
 ["marker.revision!==q.data.revision){await giftaleClaimPlay(data.session);","marker.revision!==q.data.revision){"],
 ["setInterval(giftaleCheckPlay,5000)","setInterval(()=>{if(document.visibilityState==='visible')giftaleCheckPlay()},30000)"],
 ["function giftaleBindAccount(a,uid){","function giftaleBindAccount(a,uid){if(a.edition!=='giftale-v2')throw Error('wrong edition');"],

 ["const giftaleSupabaseUrl='';","const giftaleSupabaseUrl="+JSON.stringify(url)+";"],
 ["const giftaleSupabaseKey='';","const giftaleSupabaseKey="+JSON.stringify(key)+";"],
 [/'giftale_saves'/g,"'giftale_v2_saves'"],[/'giftale_play_sessions'/g,"'giftale_v2_play_sessions'"],
 [/giftale-dev-auth-v1/g,'giftale-v2-auth-v1'],[/giftale-dev-cloud-marker/g,'giftale-v2-cloud-marker'],
 [/giftale-oauth-/g,'giftale-v2-oauth-'],['giftale-switch-auth-v1','giftale-v2-switch-auth-v1'],
 ["return !!(a?.schemaVersion===1","return !!(a?.edition==='giftale-v2'&&a?.schemaVersion===1"],
 [/async function giftaleRefreshDeveloperAccess\(\)[\s\S]*?(?=function debugPanel\(\))/,'async function giftaleRefreshDeveloperAccess(){MVP_DEBUG=false}\n'],
 [/async function giftaleRefreshMaster\(\)[\s\S]*?\n\}/,'async function giftaleRefreshMaster(){}'],
 ['giftale-dev-master-v1','giftale-v2-master-v1'],
 ['function giftaleCloudSchedule(){giftaleSyncPaint();return;','function giftaleCloudSchedule(){'],
 ["if(!force&&giftaleNewSave&&!localStorage.getItem('giftale-v2-auth-v1'))return;", "if(!force&&giftaleNewSave&&giftaleDrawPending()&&!localStorage.getItem('giftale-v2-auth-v1'))return;"],
 ['function giftaleCloudReconnect(force=false){return;','function giftaleCloudReconnect(force=false){if(!v2CloudAvailable())return;'],
 ['async function giftaleCloudInit(force=false){return; /* isolated prototype */','async function giftaleCloudInit(force=false){if(!v2CloudAvailable())return;'],
 ["||p.giftaleIntro==='done')){giftaleCloudConflict","||marker?.revision>0)){giftaleCloudConflict"],
 ['if(!data.session){if(!force', "if(!data.session){if(giftaleAccountOwner(accountSave)||giftaleMarker()?.user){giftaleCloudConflict=true;giftaleSyncPaint();return}if(!force"],
 ["if(q.data&&giftaleNewSave&&!force)","if(q.data&&!giftaleRemoteAllowed(q.data.payload,giftaleCloudUser)){giftaleCloudConflict=true;giftaleSyncPaint();return}if(q.data&&giftaleNewSave&&!force&&giftaleDrawPending()&&!giftaleAccountOwner(accountSave))"],
 ["else if(e.code==='42501')giftalePausePlay()","else if(['42501','23505'].includes(e.code))giftalePausePlay()"],
 ["p.serverDrawVersion=1;save();","p.serverDrawVersion=1;giftaleAnalyticsEvent('draw');save();"],
 ["introStep='drawing';render();await new Promise(resolve=>setTimeout(resolve,950));introStep='reveal';","introStep='drawing';render();void giftaleCloudInit(true).then(()=>{if(giftaleCloudReady)giftaleCloudSchedule()});await new Promise(resolve=>setTimeout(resolve,950));if(giftaleRestorePending()||giftaleResetting)return;introStep='reveal';"],
 [/<a class="aw-entry read-link".*?\+giftaleJourneySwitch\(\)\+/,"'+v2TitleActions()+"],
 [/^function renewalPrivateFooter\(\).*$/m,"function renewalPrivateFooter(){return '<div class=\"renewal-private\"><a href=\"./recovery.html\" target=\"_blank\" rel=\"noopener\">新版のセーブの控えを保存</a></div>'}"],
 [/^function renewalResetPreview\(\).*$/m,""],
 ["friendEnabled()&&friendChapterUnlocked()","friendListEnabled()&&friendChapterUnlocked()"],
 ["(partyManagementUnlocked()?'共闘・貸出設定':'冒険者との交流')",coop?"(coopOnline.settings()?'申請・一覧・貸出設定':'申請・フレンド一覧')":"'申請・フレンド一覧'"],
 ["if(c.auraOwnershipVersion!==2){let valid=giftaleAuraIds(c);","if([pioneerID,100].some(id=>a?.aura===id||c.auraUnlocked?.includes(id))&&!pioneerVerified())continue;if(c.auraOwnershipVersion!==2){let valid=giftaleAuraIds(c);"],
 ["c.auraUnlocked=ids;c.auraOwnershipVersion=2}return messages","for(const id of [pioneerID,100])if(old.includes(id)&&!ids.includes(id)&&!pioneerVerified())ids.push(id);c.auraUnlocked=ids;c.auraOwnershipVersion=2}return messages"],
 [/^function giftaleDawnEligible\(c\).*$/m,"function giftaleDawnEligible(){return false}"],
 ['function giftaleLinkEligible(milestone){return ','function giftaleLinkEligible(milestone){return !!window.v2GoogleEnabled&&'],
 ["if(!actions.length&&giftaleCloudConflict&&giftaleRestorePending()&&!giftaleAuthFlow())","if(window.v2GoogleEnabled&&!actions.length&&giftaleCloudConflict&&giftaleRestorePending()&&!giftaleAuthFlow())"],
 ["Googleアカウントを選び直してください。","セーブの控えを保存してから、アカウントを確認してください。"],
 [/^ if\(!giftaleHosted\(\)\)\{let d=document.createElement\('dialog'\);d.className='guide-dialog giftale-account-dialog';.*$/m,''],
 ['function giftaleLinkHomeLabel(){',"function giftaleLinkHomeLabel(){if(!window.v2GoogleEnabled)return '開発版の同期を確認';"],
 ['async function giftaleAccountDialog(){','async function giftaleAccountDialog(){if(!window.v2GoogleEnabled||!window.supabase)return v2SyncDialog();'],
 [/^  option\(linked\?.*$/m,"  if(!linked)option('新しいGoogleアカウントに連携','旧β版で使ったGoogleアカウントはタイトルからログインしてください。',()=>giftaleBeginLink('link'));"],
 ['async function giftaleBeginLink(mode){',"async function giftaleBeginLink(mode){if(mode!=='link'||!window.v2GoogleEnabled)return;"],
 ['async function giftaleGoogleRestore(retry=false){','async function giftaleGoogleRestore(retry=false){if(!window.v2GoogleEnabled||!window.supabase)return v2SyncDialog();'],
 [/async function giftaleFinishRebind\([\s\S]*?(?=async function giftaleRestoreOAuth\()/,''],
 ["const uid=data.user.id,row=await giftaleReadAuthSave(temp,uid),same=giftaleCharacterBinding(accountSave,row.payload);",
  "const uid=data.user.id,check=await temp.from('giftale_v2_saves').select('revision,payload').eq('user_id',uid).maybeSingle();if(check.error)throw check.error;if(!check.data)return await v2NewIdentity(flow,temp,uid);const row=check.data;if(!giftaleRemoteAllowed(row.payload,uid))throw Error('save verification failed');const same=giftaleCharacterBinding(accountSave,row.payload);"],
 ["if(flow?.mode==='link'||flow?.mode==='rebind'){","if(flow?.mode==='rebind')throw Error('not supported');if(flow?.mode==='link'){"],
 [/^   giftaleRestoreGate\('現在の冒険（Lv\..*$/m,'']
];
edit('game.js',game);
put('game.js',hardenGoogle(get('game.js')));
previewTools(config,out,put,get,replace,web);
put('core/store.js',withWelcomeMail(get('core/store.js'),replace));
starCampaign(put,get,replace,web);
worldTreeRewards(put,get,replace,web);
bookImprovements(put,get,replace,web);
towerUnlock(put,get,replace,web);
rewardCopy(put,get,replace,web);
chapterAlbum(put,get,replace,web);
heroName(put,get,replace);
if(coop)autoLoan(put,get,replace,web);
if(config.release)put('ui/awake-journey.js',replace(get('ui/awake-journey.js'),'<a class="aw-entry read-link" href="./?story=1">ストーリー＋チュートリアル（戦闘なし）</a>',''));
publishFiles(config,put,get,replace);
buildGuide(out,config.release);
// The archived beta and the original domain share the series contact form.
if(config.release)put('contact.html',readFileSync(join(here,'../beta-origin/contact.html'),'utf8'));
// Keep old bookmarks working. The game enables Google only on the configured origin.
if(!config.release&&googleOrigin){
 put('google-check.html',web('google-check.html').replace('/*ORIGIN*/',JSON.stringify(googleOrigin)));
}
if(!config.release){
 put('perks-check.html',web('perks-check.html'));
 // Local-only model wardrobe: no bootstrap, session, persistence or RPC.
 const index=get('index.html');
 const wardrobePreview=html=>html.replace(/(src|href)="([\w/-]+\.(?:js|css))"/g,(tag,attr,file)=>{
  const url=index.split('"').find(s=>s.startsWith(file+'?v='));
  if(!url)throw Error('Missing wardrobe asset '+file);
  return attr+'="'+url+'"';
 });
 const postman=wardrobePreview(web('postman.html'));
 put('postman.html',postman);
 const scripts=postman.match(/<script src="[^"]+"><\/script>/g).join('\n');
 const card=web('worldtree.js').match(/function giftaleTreeCard\(look\)\{[\s\S]*?\n\}/)[0];
 const preview=replace(wardrobePreview(web('worldtree.html')),'<!-- wardrobe scripts -->',scripts);
 put('worldtree.html',replace(preview,'/* reward card */',card));
}
for(const f of ['game.js','core/pioneer.js','core/store.js','core/friends.js','core/funnel.js','storage/account.js',...(coop?coopAssets.filter(name=>name.endsWith('.js')):[])]){
 const js=readFileSync(join(out,f),'utf8');
 if(/\b(giftale_saves|giftale_master|giftale_dev_reset|giftale_store|giftale_pioneer|giftale_friend|giftale_play_sessions|giftale_funnel)\b|\.unlinkIdentity\(|giftale-map-save-v1/.test(js))throw Error('Legacy client in '+f);
 new Function(js);
}
