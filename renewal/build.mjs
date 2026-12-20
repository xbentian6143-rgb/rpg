// Assemble an isolated dev build. trial/ stays byte-identical to the Sites checkout.
// stdin JSON: url, key (public Supabase publishable key), optional googleOrigin
import {readFileSync,writeFileSync,cpSync,mkdirSync,readdirSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)), source=join(here,'../trial/dist');
if(!process.argv[2])throw Error('Supply a separate empty output directory');
const out=resolve(process.argv[2]);
mkdirSync(out,{recursive:true});
if(readdirSync(out).length)throw Error('Use an empty output directory');
const {url,key,googleOrigin=''}=JSON.parse(readFileSync(0,'utf8'));
if(url!=='https://nzwlwmeqlpbqkkadvuua.supabase.co'||!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key))throw Error('Only the development project publishable key is allowed');
if(googleOrigin&&(!googleOrigin.startsWith('https://')||new URL(googleOrigin).origin!==googleOrigin))throw Error('Exact HTTPS redirect origin required');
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
for(const folder of ['core','data','ui','storage','media','manifest.webmanifest']){
 cpSync(join(source,folder),join(out,folder),{recursive:true,filter:p=>!/(?:\/promo|\/(?:analysis-spell-names|save-analysis)\.js)$/.test(p)});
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
 ['giftaleMapSlot?"門の向こうへ":"新序章 v8"','"新版テスト"'],
 ['</head>','<style>.giftale-title .v2-notice{font-size:14px;line-height:1.55;margin-top:12px}.giftale-title .v2-google{font-size:16px;min-height:46px;width:min(100%,320px)}.giftale-beta-consent p{line-height:1.7;text-align:left}#giftale-sync-status{font-size:12px}</style></head>']
]);
edit('storage/account.js',[
 [/^[\s\S]*?(?=function validCharacter)/,"const giftalePreviousSlot=false,giftaleMapSlot=false;\nconst LEGACY_SAVE_KEY='giftale-v2-unused',ACCOUNT_SAVE_KEY='giftale-v2-save-v1';\n"],
 ['function newAccount(p,id=characterId()){return {schemaVersion:1',"function newAccount(p,id=characterId()){return {edition:'giftale-v2',schemaVersion:1"],
 ['giftale-local-recovery-v1','giftale-v2-recovery-v1'],
 [/if\(a\.schemaVersion!==1/g,"if(a.edition!=='giftale-v2'||a.schemaVersion!==1"]
]);
edit('core/titles.js',[['const giftaleBetaTravelerEnabled=true;','const giftaleBetaTravelerEnabled=false;']]);
edit('core/first-journey.js',[[/function giftaleJourneySwitch\(\)\{[\s\S]*?\n\}/,"function giftaleJourneySwitch(){return ''}"]]);
put('core/wardrobe-collection.js',read('core/wardrobe-collection.js').replaceAll('キャンペーンへ','特典を確認').replaceAll('βテスターキャンペーン','βテスター特典'));
edit('core/funnel.js',[
 ["client.from('giftale_funnel')","client.from('giftale_v2_funnel')"],
 ["if(navigator.onLine===false||!window.supabase)return;","if(navigator.onLine===false||!window.supabase||!giftaleCloudReady)return;"]
]);
edit('core/store.js',[
 [/^async function storeRPC\(.*$/m,"async function storeRPC(op){if(op==='catalog')return renewalStoreCatalog;if(op==='summary')return {owned:[],unread:0,friends:0,linked:false};if(op==='inbox')return [];throw Error('テスト版では購入できません')}"],
 [/^function storeStripeDev\(\).*$/m,'function storeStripeDev(){return false}'],
 [/^async function storeStripeCall\([\s\S]*?\n\}/m,"async function storeStripeCall(){throw Error('決済は無効です')}"],
 [/!giftaleHosted\(\)/g,'true']
]);
edit('ui/awake-journey.js',[[/<div class="aw-compare-links">.*?<\/div>/,'']]);
const game=[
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
 ["(partyManagementUnlocked()?'共闘・貸出設定':'冒険者との交流')","'申請・フレンド一覧'"],
 ["if(c.auraOwnershipVersion!==2){let valid=giftaleAuraIds(c);","if((a?.aura===pioneerID||c.auraUnlocked?.includes(pioneerID))&&!pioneerVerified())continue;if(c.auraOwnershipVersion!==2){let valid=giftaleAuraIds(c);"],
 [/^function giftaleDawnEligible\(c\).*$/m,"function giftaleDawnEligible(){return false}"],
 ['function giftaleLinkEligible(milestone){return ','function giftaleLinkEligible(milestone){return !!window.v2GoogleEnabled&&'],
 ["if(!actions.length&&giftaleCloudConflict&&giftaleRestorePending()&&!giftaleAuthFlow())","if(window.v2GoogleEnabled&&!actions.length&&giftaleCloudConflict&&giftaleRestorePending()&&!giftaleAuthFlow())"],
 ["Googleアカウントを選び直してください。","セーブの控えを保存してから、アカウントを確認してください。"],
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
for(const f of ['game.js','core/pioneer.js','core/store.js','core/friends.js','core/funnel.js','storage/account.js']){
 const js=readFileSync(join(out,f),'utf8');
 if(/\b(giftale_saves|giftale_master|giftale_dev_reset|giftale_store|giftale_pioneer|giftale_friend|giftale_play_sessions|giftale_funnel)\b|\.unlinkIdentity\(|giftale-map-save-v1/.test(js))throw Error('Legacy client in '+f);
 new Function(js);
}
