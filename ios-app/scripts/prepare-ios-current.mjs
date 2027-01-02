// Rebuild the pinned Web baseline, then apply the reviewed development gameplay
// snapshot. Only public static HTML/JS is fetched to obtain the fingerprint-pinned
// publishable key used by the Web builder before native isolation.
// The key exists only in memory and the temporary Web-shaped staging directory.
import {existsSync, readFileSync, writeFileSync, cpSync, mkdirSync, rmSync, readdirSync, statSync} from 'node:fs';
import {resolve, dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {applyStoryRevival} from '../../renewal/story-revival-overlay.mjs';
import {applyTowerBossBalance} from '../../renewal/tower-boss-balance.mjs';
import {applyHomeLayout} from '../../renewal/home-layout-20261228/apply.mjs';
import {applyNoticePopupTracking} from '../../renewal/notice-popup-tracking/apply.mjs';
import {applyWardrobeDrops} from '../../renewal/wardrobe-drop-20261228.mjs';
import {applyNativeAccounts} from '../accounts/overlay.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const repo=resolve(root,'..'), stage=join(root,'.ios-stage'), source=join(stage,'source'), web=join(stage,'web'), out=join(root,'www-ios');
const sha=s=>createHash('sha256').update(s).digest('hex');
const publicHash='dad713ab4d9e9f4a2ff247551f0b7dcbf13d6a0474f71978e2fa7697d32e34b2';
const archiveHash='dd9aa17f70fe7839098335d3bdf0bd494f1f45655cdf17d862bc359caba7be95';
const baselineVersion='58c204c5910e3386';
// Pinned production Web release observed 2027-01-03, reviewed overlay source 5f282e0.
const sourceRelease='ee07902182754571';
const canonical='https://giftale.games';
const cloud=process.env.GIFTALE_IOS_TESTFLIGHT==='1';
const appleSandbox=process.env.GIFTALE_IOS_APPLE_SANDBOX==='YES';
const nativeAccounts=process.env.GIFTALE_IOS_NATIVE_ACCOUNTS==='YES';
const releaseQA=process.env.GIFTALE_IOS_RELEASE_QA==='YES';
if(releaseQA&&(!cloud||!appleSandbox||!nativeAccounts))throw Error('Release QA requires the isolated native Sandbox mode');
if(nativeAccounts&&!cloud)throw Error('Native accounts require isolated development cloud');
if(appleSandbox&&!cloud)throw Error('Apple Sandbox requires the isolated development cloud');
const saveNamespace=appleSandbox?'giftale-ios-apple-sandbox-v1:':'giftale-ios-dev-cloud-v1:';
const devUrl='https://nzwlwmeqlpbqkkadvuua.supabase.co';
const devHash='8c67b1bbe42f1339ed415497f1e28cb5fc89a6417ffbfb97148f6c739020d51a';
const get=(url)=>execFileSync('curl',['--fail','--silent','--show-error','--max-time','35','--proto','=https',url],{encoding:'utf8',maxBuffer:8*1024*1024});
function version(html){return html.match(/<meta name="giftale-release-version" content="([a-f0-9]+)">/)?.[1]}
function one(s,pattern,newText,label){const m=typeof pattern==='string'?s.split(pattern).length-1:(s.match(new RegExp(pattern.source,pattern.flags.includes('g')?pattern.flags:pattern.flags+'g'))||[]).length;if(m!==1)throw Error('Unexpected '+label+' baseline ('+m+')');return s.replace(pattern,()=>newText)}
function read(name){return readFileSync(join(web,name),'utf8')}
function put(name,content){const target=join(out,name);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,content)}
const csp="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src "+(cloud?devUrl:"'none'")+"; object-src 'none'; frame-src 'self'; base-uri 'self'; form-action 'none'";
const cspTag='<meta http-equiv="Content-Security-Policy" content="'+csp+'">';
const webGuard='if(location.origin!=="https://giftale.games"){location.replace(\'https://giftale.games/\');throw Error(\'Unexpected host\')}';
// 127.0.0.1 exists only to smoke test this offline bundle with a local browser.
const iosGuard="if(!((location.protocol==='capacitor:'&&location.hostname==='localhost')||(location.protocol==='http:'&&location.hostname==='127.0.0.1'))){throw Error('Not a local iOS preview')}";
if(process.env.CF_PAGES||process.env.CF_PAGES_BRANCH)throw Error('Never build iOS through a Web deployment');
rmSync(out,{recursive:true,force:true});rmSync(stage,{recursive:true,force:true});mkdirSync(source,{recursive:true});mkdirSync(out,{recursive:true});
try {
 const live=get(canonical+'/');const gameHref=live.match(/id="giftale-game-script" src="([^"]+)"/)?.[1];
 if(!/^game-[a-z0-9-]+\.js\?v=[a-f0-9]+$/.test(gameHref||''))throw Error('Unexpected live game asset path');
 const publicGame=get(canonical+'/'+gameHref);
 const key=publicGame.match(/const giftaleSupabaseKey="(sb_publishable_[\w-]+)";/)?.[1];
 if(!key||sha(key)!==publicHash)throw Error('Live publishable key fingerprint mismatch');
 const archive=Buffer.concat(readdirSync(join(repo,'renewal')).filter(n=>/^v48-source\.part-\d{3}$/.test(n)).sort().map(n=>readFileSync(join(repo,'renewal',n))));
 if(sha(archive)!==archiveHash)throw Error('Source archive mismatch');
 execFileSync('tar',['-xzf','-','-C',source],{input:archive});
 const devKey=readFileSync(join(source,'dist/game.js'),'utf8').match(/const giftaleSupabaseKey="(sb_publishable_[\w-]+)";/)?.[1];
 if(cloud&&(!devKey||sha(devKey)!==devHash))throw Error('Wrong development key');
 const env={...process.env,GIFTALE_V48_SOURCE:source,GIFTALE_V48_OUTPUT:web,GIFTALE_RELEASE_PUBLIC_KEY:key,GIFTALE_RELEASE_PAYMENTS:'live'};
 // Use the existing builder and every hash guard. Nothing here deploys.
 execFileSync(process.execPath,[join(repo,'renewal/build-v48.mjs'),'--frontend-only'],{env,stdio:'inherit'});
 applyStoryRevival(web);applyTowerBossBalance(web);applyHomeLayout(web);
 applyNoticePopupTracking(web);
 execFileSync(process.execPath,[join(repo,'renewal/notice-popup-tracking/test.cjs'),web],{stdio:'inherit'});
 applyWardrobeDrops(web);
 // Check the exact upstream gameplay rules and compatibility before native-only changes.
 execFileSync(process.execPath,[join(repo,'renewal/wardrobe-drop-20261228.test.cjs'),web],{stdio:'inherit'});
 const overlays=[
 ['raid-levels-20261229/apply.mjs','applyRaidLevels'],
 ['release-20261229/apply.mjs','applyReleaseComponents',{publishedAt:'2026-12-30'}],
 ['sparring-live-20261229/apply.mjs','applySparringLive'],
 ['combined-release-20261230/apply.mjs','applyCombinedCheckoutAndHistory'],
 ['home-onboarding-20261230/apply.mjs','applyHomeOnboarding'],
 ['combined-release-20261230/apply.mjs','finalizeCombinedEntry'],
 ['checkout-telemetry/apply.mjs','applyCheckoutTelemetry',{publishedAt:'2026-12-30'}],
 ['shop-google-link/apply.mjs','applyShopGoogleLink',{publishedAt:'2027-01-03'}],
 ['territory-stage1/apply.mjs','applyTerritoryStage1',{publishedAt:'2027-01-03'}]
 ];
 for(const [file,fn,options] of overlays) (await import('../../renewal/'+file))[fn](web,options);
 const rebuiltVersion=JSON.parse(read('release-version.json')).version;
 if(rebuiltVersion!==baselineVersion||version(read('index.html'))!==baselineVersion)throw Error('Rebuilt release '+rebuiltVersion+' does not match the pinned baseline '+baselineVersion);
 // Reuse the actual Web release overlays, then apply the platform adapter.
 // Keep a Web-shaped staging tree; nothing here deploys or calls a database.
 const themeBaseline=join(stage,'theme-baseline');cpSync(web,themeBaseline,{recursive:true});
 const {applyThemeFeedback}=await import('../../renewal/theme-background-feedback/apply.mjs');
 applyThemeFeedback(web);
 execFileSync(process.execPath,[join(repo,'renewal/theme-background-feedback/test.mjs'),web,themeBaseline],{stdio:'inherit'});
 rmSync(themeBaseline,{recursive:true,force:true});
 const {applyBrandRefresh}=await import('../../renewal/brand-refresh-20261231/apply.mjs');
 applyBrandRefresh(web);
 for(const [file,fn] of [
  ['newyear-20270101/apply.mjs','applyNewYear'],
  ['territory-beta-20270101/apply.mjs','applyTerritoryBeta'],
  ['time-extra-20270101/apply.mjs','applyTimeExtraAndMagicScroll'],
  ['account-magic-20270102/apply.mjs','applyAccountMagic'],
  ['unified-google-link-20270102/apply.mjs','applyUnifiedGoogleLink'],
  ['onboarding-finish-20270102/apply.mjs','applyOnboardingFinish']
 ]) {
  (await import('../../renewal/'+file))[fn](web);
  const test=file==='account-magic-20270102/apply.mjs'?'account-magic-20270102/test.cjs':file==='unified-google-link-20270102/apply.mjs'?'unified-google-link-20270102/test.cjs':null;
  if(test)execFileSync(process.execPath,[join(repo,'renewal',test),web],{stdio:'inherit'});
 }
 for(const t of ['time-extra-20270101/time.test.cjs','time-extra-20270101/scroll.test.cjs','onboarding-finish-20270102/test.cjs'])execFileSync(process.execPath,[join(repo,'renewal',t),web],{stdio:'inherit'});
 const {applyCampaignRelease}=await import('../../renewal/territory-campaign-v2/apply-release.mjs');
 applyCampaignRelease(web);
 let html=read('index.html');
 const activeRefs=html=>Object.fromEntries([...html.matchAll(/(?:src|href)="([\w/.-]+\.(?:js|css))\?v=([a-f0-9]{12})"/g)].map(m=>[m[1],m[2]]));
 const parity=JSON.parse(readFileSync(join(root,'parity/web-release-20270103.json'),'utf8'));
 function verifyRefs(label,base,entry,expected){
  const actual=activeRefs(entry);
  const diffs=[...new Set([...Object.keys(actual),...Object.keys(expected)])].filter(f=>actual[f]!==expected[f]);
  if(diffs.length)throw Error(label+' reference parity mismatch: '+diffs.join(', '));
  const mismatches=Object.entries(expected).filter(([f,hash])=>sha(readFileSync(resolve(base,f))).slice(0,12)!==hash).map(([f])=>f);
  if(mismatches.length)throw Error(label+' asset content mismatch: '+mismatches.join(', '));
 }
 if(parity.release!==sourceRelease||version(html)!==sourceRelease)throw Error('Rebuilt Web release mismatch');
 verifyRefs('Web main',web,html,parity.activeAssets);
 for(const [folder,refs] of Object.entries(parity.frames))verifyRefs(folder,join(web,folder),read(folder+'/index.html'),refs);
 if(version(live)===sourceRelease){
  const liveRefs=activeRefs(live);
  if(JSON.stringify(Object.entries(liveRefs).sort())!==JSON.stringify(Object.entries(parity.activeAssets).sort()))throw Error('Live Web refs changed without a release version change; refresh pinned manifest after review');
 }
 console.log('Verified pinned Web content: '+Object.keys(parity.activeAssets).length+' main assets, '+Object.values(parity.frames).reduce((n,v)=>n+Object.keys(v).length,0)+' frame references.');
 const game=html.match(/id="giftale-game-script" src="([^"?]+)/)?.[1];
 const store=[...html.matchAll(/<script\b[^>]*src="([^"?]+)/gi)].map(x=>x[1]).find(x=>/^core\/store-newyear-20270101\.js$/.test(x));
 if(game!=='game-onboarding-finish-20270102-v1.js'||!store||!html.includes('ui/home-layout-newyear-20270101.js?')||!html.includes('core/endgame-territory-stage1-v1.js?'))throw Error('Current home/tower/store overlay missing');
 // The Web seasonal commerce client installs Stripe/trial actions globally.
 // Keep shared home/floor and gameplay fixes, but never run this client in iOS.
 for(const file of ['newyear/client.js','newyear/model.js']){
  const ref=html.match(new RegExp('<script src="'+file.replaceAll('.','\\.')+'\\?v=[a-f0-9]{12}"><\/script>'));
  if(!ref)throw Error('Missing Web seasonal script '+file);
  html=one(html,ref[0],'','native seasonal commerce exclusion');
 }
 // Local practice remains a development-only tool, not shared live campaign state.
 cpSync(join(root,'gameplay-20270101/territory/npc-practice.js'),join(web,'territory/npc-practice.js'));
 html=one(html,'</body>','<script src="territory/npc-practice.js"></script></body>','native NPC practice');
 if(!cloud)for(const file of ['territory/feedback.js','territory/live.js']){
  const ref=html.match(new RegExp('<script src="'+file.replaceAll('.','\\.')+'\\?v=[a-f0-9]{12}"><\/script>'));
  if(!ref)throw Error('Missing online script '+file);
  html=one(html,ref[0],'','offline campaign exclusion');
 }
 // Package only files referenced by the active title; do not ship stale executable
 // copies, rescue routes, server settings, Web SW, or production checkout pages.
 html=one(html,webGuard,iosGuard,'origin guard');
 // Native sign-in receives verified responses through its native bridge, not the Web OAuth callback.
 html=one(html,/<script>if\(!\(\(location\.protocol==='capacitor:'[\s\S]*?<\/script>/,
 '<script>'+iosGuard+";if([location.search,location.hash].some(v=>/(?:^|[?#&])(?:access_token|id_token|refresh_token|code|error|error_description)=/.test(v||'')))history.replaceState(null,'',location.pathname)</script>",'native callback isolation');
 html=one(html,/<meta http-equiv="Content-Security-Policy" content="[^"]*">/i,cspTag,'CSP');
 html=one(html,/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"]+"[^>]*><\/script>/,cloud?'<script src="vendor/supabase.js"></script>':'','external SDK');
 html=one(html,'window.v2GoogleEnabled=location.origin==="https://giftale.games"','window.v2GoogleEnabled=false','Google gate');
 html=html.replace(/<link rel="canonical" href="[^"]+">/,'').replace(/<link rel="manifest" href="[^"]+">/,'');
 html=one(html,'document.getElementById("giftale-version").textContent="正式版"','document.getElementById("giftale-version").textContent="iPhone検証版"','version label');
 html=html.replace('</head>','<script src="ios-current-preview.js"></script><script src="ios-layout.js"></script><link rel="stylesheet" href="ios-layout.css"></head>');
 cpSync(join(web,'media'),join(out,'media'),{recursive:true});
 cpSync(join(web,'favicon.ico'),join(out,'favicon.ico'));
 // Both battle frames read game state through the local parent bridge.
 const frames=new Map(['chapter6-battle','sparring'].map(dir=>[dir,read(dir+'/index.html')]));
 const linked=new Set([...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))(?:\?[^"]*)?"/g)].map(m=>m[1]));
 for(const [dir,frame] of frames){
  if(!frame.includes("connect-src 'none'"))throw Error('Network-enabled battle frame: '+dir);
  for(const [,file] of frame.matchAll(/(?:src|href)="((?:\.\.\/)?[\w/-]+\.(?:js|css))(?:\?[^"]*)?"/g)){
   linked.add(file.startsWith('../')?file.slice(3):dir+'/'+file);
  }
 }
 linked.delete('vendor/supabase.js');
 if(cloud)cpSync(join(root,nativeAccounts?'node_modules/@supabase/supabase-js-native/dist/umd':'node_modules/@supabase/supabase-js/dist/umd'),join(out,'vendor'),{recursive:true});
 linked.delete('ios-current-preview.js');linked.delete('ios-layout.js');linked.delete('ios-layout.css');
 const scrub=s=>s.replaceAll(key,'').replace(/sb_publishable_[\w-]+/g,'').replace(/https:\/\/(?:hyofjttopgcaroabclpt|nzwlwmeqlpbqkkadvuua)\.supabase\.co/g,'https://invalid.invalid');
 for(const file of linked){
  if(!/^(?:(?:core|data|ui|storage|territory|chapter6-battle|sparring|newyear)\/)?[\w-]+\.(?:js|css)$/.test(file)||!statSync(join(web,file)).isFile())throw Error('Non-local code resource: '+file);
  let s=read(file);
  if(file===game){
   s=one(s,webGuard,iosGuard,'game origin guard');
   s=one(s,'const giftaleProduction=true;','const giftaleProduction=false;','production flag');
   s=one(s,/const giftaleSupabaseUrl="[^"]+";/,'const giftaleSupabaseUrl='+JSON.stringify(cloud?devUrl:'')+';','cloud URL');
   s=one(s,/const giftaleSupabaseKey="[^"]+";/,'const giftaleSupabaseKey='+JSON.stringify(cloud?devKey:'')+';','cloud key');
   if(!cloud)s=one(s,'async function giftaleCloudInit(force=false){','async function giftaleCloudInit(force=false){return; /* offline iOS preview */','cloud init');
   if(appleSandbox)s=s.replaceAll("'rpg-theme-'+k","v2DevKey('rpg-theme-'+k)");
   // Native workshop: accept any valid offered option (including index 0),
   // while preserving the target-spell, deck and existing validation guards.
   s=one(s,'    "威力を下げて射程を伸ばすなど、性能の配分を変えられます。いつでも変更・解除できます。",\n    "候補をタップして性能を比べ、気に入った改良を保存しましょう。",','    "威力を下げて射程を伸ばすなど、性能を変えられます。候補をタップして性能を比べ、気に入った改良を保存しましょう。改良はいつでも変更できます。",','workshop help copy');
   s=one(s,"'</p><p>'+esc(helpText.lab[1])+'</p></aside>'","'</p></aside>'",'single workshop paragraph');
   s=one(s,'||!chosen?.up))return;','||!chosen))return;','workshop may save unmodified spell');
   s=one(s,'if(saveButton)saveButton.disabled=!choice.up;','if(saveButton)saveButton.disabled=false;','workshop save remains available');
   s=one(s,`  '<button type="button" class="primary tune-save" '+(guided?'data-workshop-save ':'')+(guided&&!chosen.up?'disabled ':'')+'onclick="'+(isCompanion?'companionTuneCommit()':'learnCommit()')+'">'+esc(saveLabel)+'</button></div>');`,`  '</div>');`,'remove bottom save');
   s=one(s,` const saveLabel=formPicker?'「'+giftaleArtFormName(view.artForm)+'」で保存':'改良を保存';`,` const saveLabel=formPicker?'「'+giftaleArtFormName(view.artForm)+'」で保存':'改良を保存';
 const saveAction='<button type="button" class="primary tune-save" '+(guided?'data-workshop-save ':'')+'aria-label="'+esc(saveLabel)+'" onclick="'+(isCompanion?'companionTuneCommit()':'learnCommit()')+'">保存</button>';`,'header save action');
   s=one(s,`+'</p></div>'+btn('戻る','giftaleBookBack()')+'</div>'+ `.trim(),`+'</p></div><div class="ios-tune-heading-actions">'+saveAction+btn('戻る','giftaleBookBack()')+'</div></div>'+`,'save before back');
   // Native book scrolls #app rather than the document. Put its real guide in flow.
   s=one(s,"const xShell=document.documentElement.dataset.giftaleXBrowser==='1';","const xShell=!!window.GiftaleIOS||document.documentElement.dataset.giftaleXBrowser==='1';",'native book scroll');
   s=one(s,'giftaleDesktop.update();giftaleHome.mount();',"giftaleDesktop.update();window.GiftaleIOS?.organizeBattle(document.getElementById('app'));giftaleHome.mount();",'native battle structure');
   s=one(s,'const {step,targets,msg,key,group,compact,preferred,inlinePrompt}=config;',`const nativePrompt=screen==='battle'&&window.GiftaleIOS&&document.querySelector('.ios-battle-guidance');
 if(nativePrompt){nativePrompt.hidden=!!config.inlinePrompt||!config.msg;if(!nativePrompt.hidden){nativePrompt.textContent=config.msg;config.inlinePrompt=nativePrompt}}
 const {step,targets,msg,key,group,compact,preferred,inlinePrompt}=config;`,'native fixed tutorial guidance');
   s=one(s,"if(!config){giftaleWorkshopSpotlightClear();giftaleWorkshopSpotlightKey='';return}","if(!config){const nativePrompt=document.querySelector('.ios-battle-guidance');if(nativePrompt)nativePrompt.hidden=true;giftaleWorkshopSpotlightClear();giftaleWorkshopSpotlightKey='';return}",'native clear tutorial prompt');
   // The board prompt is a geometric anchor; paint its text above the SVG shade.
   // Overlapping even-odd mask holes otherwise darken portions of the text.
   s=one(s,"message.textContent=msg;bubble.style.display=inlinePrompt?'none':'';",`const nativeFront=!!(nativePrompt&&inlinePrompt===nativePrompt);
 message.textContent=msg;bubble.classList.toggle('ios-battle-front',nativeFront);
 bubble.style.display=inlinePrompt&&!nativeFront?'none':'';
 bubble.style.width='';
 if(nativeFront){const r=clip(inlinePrompt.getBoundingClientRect());bubble.style.left=r.l+'px';bubble.style.top=r.t+'px';bubble.style.width=(r.r-r.l)+'px';}`,'native prompt above mask');
   s=one(s,'if(inlinePrompt)addHole(clip(inlinePrompt.getBoundingClientRect()));','if(inlinePrompt&&!nativeFront)addHole(clip(inlinePrompt.getBoundingClientRect()));','no overlapping prompt mask hole');


  }
  if(file==='core/release-dialogs-20261226-v1.js'){
   s=one(s,'function giftaleHosted(){ return location.origin==="https://giftale.games" }','function giftaleHosted(){ return false }','hosted gate');
   s=one(s,'function v2CloudAvailable(){',cloud?'function v2CloudAvailable(){return giftaleBetaAccepted()&&!giftaleReading&&!!window.supabase?.createClient;':'function v2CloudAvailable(){return false;','cloud gate');
   s=one(s,/function v2TitleActions\(\)\{[\s\S]*?\n\}\nfunction v2CloudAvailable/,'function v2TitleActions(){return \'<p class="muted">iPhone検証版・'+(cloud?'開発クラウド同期・新規検証セーブ':'端末内保存')+(appleSandbox?'・Apple Sandbox':'・課金不可')+'</p>\'}\nfunction v2CloudAvailable','title links');
  }
  if(file===store){
   if(appleSandbox&&!releaseQA)s=one(s,"+storeTicketBadge()+'</div><div class=\"shop-category-tabs\"","+storeTicketBadge()+'</div><button type=\"button\" onclick=\"window.GiftaleAppleSandbox?.open()\">Apple決済テスト</button><div class=\"shop-category-tabs\"",'isolated Apple shop test panel');
   if(appleSandbox){
    s=s.replaceAll("'rpg-theme-world'","v2DevKey('rpg-theme-world')");
    s=one(s,/async function storeRedeemSeries\(\)\{[\s\S]*?\n\}\nfunction storeMembershipUseTheme/,"async function storeRedeemSeries(){\n const x=storeCatalog.find(x=>x.id===storeDetailId);\n if(storeBusy||!window.GiftaleAppleSandbox||!storeAvailable()||!x||x.kind!=='bundle'||!x.for_sale||storeOwn(x.id)||!membershipSeries.has(x.id)||!storeMembershipTickets())return;\n const owner=giftaleCloudUser;storeBusy=true;\n try{\n  if(!await giftaleDialog.ask(x.name+'を交換チケット1枚で1セット入手します。一度交換した衣装は永久に利用できます。',{title:'衣装チケットの交換',yes:'チケット1枚で交換'}))return;\n  if(owner!==giftaleCloudUser||!storeAvailable()||storeDetailId!==x.id||storeOwn(x.id)||!storeMembershipTickets())return;\n  const key=v2DevKey('apple-redeem:'+owner+':'+x.id);\n  let request=localStorage.getItem(key);\n  if(!request){request=crypto.randomUUID();localStorage.setItem(key,request)}\n  await window.GiftaleAppleSandbox.redeem(x.id,request,owner);\n  await storeRefresh(true);storeCatalog=await storeRPC('catalog');\n  if(owner!==giftaleCloudUser||!storeOwn(x.id))throw Error('交換結果を確認できません。再取得してください。');\n  localStorage.removeItem(key);storeMessage='衣装シリーズを入手しました。';\n }catch(e){storeMessage=e.message||'交換できませんでした。'}finally{storeBusy=false;if(screen==='shop')render();storeDetailRender()}\n}\nfunction storeMembershipUseTheme",'Apple Sandbox ticket redemption');
    s=one(s,'async function storeRPC(op,arg={}){',`async function storeRPC(op,arg={}){
 if(op==='summary'){if(!window.GiftaleAppleSandbox)throw Error('Apple Sandbox not loaded');return window.GiftaleAppleSandbox.summary()}
 if(op==='catalog')return storeCommerceRPC(op);
 if(op==='inbox')return [];
 throw Error('Apple Sandbox: operation unavailable');
 `,'sandbox-only store read path');
   }else if(cloud)s=one(s,'function storeAvailable(){return storeEnabled()','function storeAvailable(){return false;return storeEnabled()','disable store network');
   s=one(s,/^function storeStripeDev\(\).*$/m,'function storeStripeDev(){return false}','payment gate');
   s=one(s,/async function giftaleOriginalStripeCall\(op,arg=\{\}\)\{[\s\S]*?\n\}\nfunction storeStripeStatusLabel/,"async function giftaleOriginalStripeCall(){throw Error('iPhone検証版では購入できません')}\nfunction storeStripeStatusLabel",'original checkout call');
   s=one(s,/^function giftaleOriginalStripeRedirect\(url,order\).*$/m,"function giftaleOriginalStripeRedirect(){throw Error('外部決済は利用できません')}",'original checkout redirect');
   s=one(s,/async function storeStripeCall\(\.\.\.args\)\{[\s\S]*?\n\}/,"async function storeStripeCall(){throw Error('iPhone検証版では購入できません')}",'checkout call');
   s=one(s,/function storeStripeRedirect\(\.\.\.args\)\{[\s\S]*?\n\}/,"function storeStripeRedirect(){throw Error('外部決済は利用できません')}",'checkout redirect');
  }
  if(file==='core/notice-popup-tracking-20261228-v1.js'){
   s=one(s,"function available(){return typeof giftaleCloudUser!=='undefined'&&!!giftaleCloudUser&&storeAvailable()}",'function available(){return false}','offline notice gate');
  }
  if(/core\/ga4-/.test(file))s=one(s,"PROD=location.origin==='https://giftale.games'","PROD=false",'analytics gate');
  // Native-only changes to the generated copy. The version-pinned Web sources
  // and live saves/payment flow remain entirely untouched.
  if(file==='ui/x-browser-guide-20261227-v2.js'){
   s=one(s,'function layoutReason(input={},usableHeight=0) {','function layoutReason(input={},usableHeight=0) { if(window.GiftaleIOS)return \'normal\';','native X layout exclusion');
  }
  if(file==='ui/mage-card-home-20261228-v1.js'){
   s=one(s,"(reading?'冒険を続ける':'ホームへ')","(reading?'冒険を続ける':'チュートリアルを終了する')",'tutorial CTA');
  }
  if(file==='territory/live.js'){
   // Only the existing development project + route. Never point a QA build at live campaign.
   if(s.split("'giftale-territory-campaign-v2'").length!==3)throw Error('Unexpected territory endpoint count');
   s=s.replaceAll("'giftale-territory-campaign-v2'","'giftale-territory-campaign-dev-v2'");
  }
  if(file==='territory/story-integration.js'){
   s=one(s,'function waiting(owner=p){\n  const v=status(owner);','function waiting(owner=p){\n  const v=status(owner), practice=window.GiftaleTerritoryNpcPractice?.entry()||"";','territory practice entry');
   s=one(s,'第6章をクリアすると解放されます。</p></section>',`第6章をクリアすると解放されます。</p>'+practice+'</section>`,'locked practice entry');
   s=one(s,"+content+'</div></section>'","+content+practice+'</div></section>'",'qualified practice entry');
  }
  if(file==='territory/party.js'){
   // Building an older companion can initialize save fields. Use a copy for the battle snapshot.
   s=one(s,'companionBuild(c.seed,p.level)','companionBuild(c.seed,p.level,true,structuredClone(c))','read-only territory party snapshot');
  }
  if(file==='core/release-dialogs-20261226-v1.js'){
   s=one(s,/^function v2AnalyticsLinks\(controls=true\)\{.*\}$/m,"function v2AnalyticsLinks(controls=true){return controls?'<div class=\"v2-beta\"><a href=\"./privacy.html\">検証版について</a></div>':''}",'offline privacy links');
   s=one(s,'download.onclick=async()=>{if(canPhotoShare)',"download.onclick=async()=>{if(window.GiftaleIOS){download.disabled=true;try{await window.GiftaleIOS.savePhoto(file);help.textContent='写真アプリに保存しました。'}catch(e){help.textContent='写真に保存できませんでした。iPhoneの設定で写真への追加を許可してからお試しください。'}finally{download.disabled=false}return}if(canPhotoShare)",'native photo save');
   s=one(s,"download.textContent=mobile?'写真に保存':'画像を保存';","download.textContent=window.GiftaleIOS||mobile?'写真に保存':'画像を保存';",'photo button');
   if(!cloud)s=one(s,"function giftaleSyncStatus(){return ","function giftaleSyncStatus(){if(window.GiftaleIOS)return '端末保存（検証版）';return ",'offline sync wording');
  }
  if(cloud&&file==='storage/account.js')s=one(s,'function v2DevKey(key){','function v2DevKey(key){return '+JSON.stringify(saveNamespace)+'+key;','isolated save namespace');
  s=scrub(s);
  if(cloud&&file===game){s=one(s,'function giftaleV2Client(url,key,options){','function giftaleV2Client(url,key,options){if(url!==giftaleSupabaseUrl||key!==giftaleSupabaseKey)throw Error(\'Unexpected cloud configuration\');','native cloud client guard');s=one(s,'const giftaleSupabaseUrl="https://invalid.invalid";','const giftaleSupabaseUrl='+JSON.stringify(devUrl)+';','restore dev URL');s=one(s,'const giftaleSupabaseKey="";','const giftaleSupabaseKey='+JSON.stringify(devKey)+';','restore dev key');}
  if(nativeAccounts)s=applyNativeAccounts(s,file,game,one);
  if(file.endsWith('.js'))new Function(s);
  put(file,s);
 }
 for(const [dir,frame] of frames)put(dir+'/index.html',scrub(frame));
 // The recovery page keeps its own storage logic, but no production redirect.
 let recovery=one(read('recovery.html'),webGuard,iosGuard,'recovery guard');
 recovery=one(recovery,/<meta http-equiv="Content-Security-Policy" content="[^"]*">/i,cspTag,'recovery CSP');
 recovery=recovery.replace('</head>','<script src="ios-current-preview.js"></script></head>');
 if(cloud)recovery=one(recovery,'function v2DevKey(key){','function v2DevKey(key){return '+JSON.stringify(saveNamespace)+'+key;','isolated recovery namespace');
 put('recovery.html',scrub(recovery).replace("connect-src https://invalid.invalid","connect-src "+(cloud?devUrl:"'none'")));
 if(appleSandbox){
  for(const file of ['apple-purchases.mjs','apple-sandbox-shop.mjs','apple-sandbox-panel.mjs'])put(file,readFileSync(join(root,'billing',file),'utf8'));
  html=html.replace('</head>','<script type="module" src="apple-sandbox-panel.mjs"></script></head>');
 }
 if(releaseQA)html=html.replace('</head>','<script>window.GiftaleReleaseQA=true;</script></head>');
 if(nativeAccounts){for(const file of ['native-accounts.js','native-accounts.css'])put(file,readFileSync(join(root,'accounts',file),'utf8'));html=html.replace('</head>','<link rel="stylesheet" href="native-accounts.css"><script src="native-accounts.js"></script></head>')}
 put('index.html',scrub(html).replace("connect-src https://invalid.invalid","connect-src "+(cloud?devUrl:"'none'")));
 put('privacy.html','<!doctype html><html lang="ja"><head><meta charset="utf-8">'+cspTag+'<meta name="viewport" content="width=device-width,initial-scale=1"><title>Giftale iPhone検証版</title><style>body{font:16px system-ui;padding:24px;color:#f4e6c9;background:#202936;line-height:1.7}</style></head><body><h1>iPhone検証版について</h1><p>'+(cloud?'開発環境専用の新規検証セーブをクラウドに同期します。本番・従来の端末セーブとは分離されます。'+(nativeAccounts?(releaseQA?'この検証版はApple・Googleの認証試験を含みます。':'この検証版はApple・Google・Game Centerの認証試験を含みます。'):'Google連携は無効です。')+(appleSandbox?'Apple Sandbox決済のみ利用できます。':'決済は無効です。'):'このビルドは端末内保存のみで、オンライン認証、アクセス解析、決済は無効です。正式版のデータとは互換性を保証しません。')+'</p><a href="./">戻る</a></body></html>');
 cpSync(join(root,'scripts/ios-current-preview.js'),join(out,'ios-current-preview.js'));
 cpSync(join(root,'scripts/ios-layout.js'),join(out,'ios-layout.js'));
 cpSync(join(root,'scripts/ios-layout.css'),join(out,'ios-layout.css'));
 put('mobile-build.json',JSON.stringify({environment:cloud?'development-ios-cloud':'offline-ios-preview',sourceRelease,webRebuiltRelease:version(read('index.html')),sourceGame:game,sourceStore:store,cloud,billing:false,appleSandbox,nativeAccounts,releaseQA,cloudProject:cloud?'nzwlwmeqlpbqkkadvuua':null,deviceLayout:'ios-v3'})+'\n');
 if(releaseQA){
  const file=join(out,store);
  let qa=readFileSync(file,'utf8');
  // Change only the visible price fields in the shared shop. Never show the
  // Web price as a StoreKit quote or advertise the completion discount.
  qa=one(qa,"'価格 ¥'+price","launchShopPrice(x)",'native theme detail price');
  qa=one(qa,"'価格 ¥'+Number(x.effective_price??x.price_yen)","launchShopPrice(x)",'native theme card price');
  qa=one(qa,"'所持 '+(x.count||0)+'個 / ¥'+x.price_yen","'所持 '+(x.count||0)+'個 / '+launchShopPrice(x)",'native card price');
  qa=one(qa,"const price=academy?'<span>価格 ¥'+first.price_yen+'</span>':'';","const price=academy?'<span>'+launchShopPrice(first)+'</span>':'';",'native family price');
  qa=qa.replaceAll('<p><a href="./tokushoho.html" target="_blank" rel="noopener">販売条件・特商法表記</a></p>','');
  qa+='\n'+readFileSync(join(root,'billing/release-qa-shop.js'),'utf8');
  new Function(qa);writeFileSync(file,qa);
  const gameFile=join(out,game);
  const qaGame=readFileSync(gameFile,'utf8').replace('拠点のデザインテーマ、月額パスの内容確認と購入ができます。','拠点のデザインテーマの確認と購入ができます。');
  writeFileSync(gameFile,qaGame);
 }
 // Keep cache keys truthful after native-only transforms; Web parity was verified above.
 for(const page of ['index.html','chapter6-battle/index.html','sparring/index.html']){
  const path=join(out,page),base=dirname(path);
  const value=readFileSync(path,'utf8').replace(/((?:src|href)=")([\w/.-]+\.(?:js|css))(?:\?v=[a-f0-9]{12})?"/g,(_all,attr,rel)=>{
   const f=resolve(base,rel);if(!f.startsWith(out+'/')||!existsSync(f))throw Error('Missing packaged resource '+rel);
   return attr+rel+'?v='+sha(readFileSync(f)).slice(0,12)+'"';
  });
  writeFileSync(path,value);
 }
 if(existsSync(join(out,'sw.js')))throw Error('Unexpected service worker');
 console.log('Prepared Giftale development snapshot '+sourceRelease+' for iPhone. '+(appleSandbox?'Development cloud and Apple Sandbox.':cloud?'Development cloud only; no payments.':'No cloud or payments.'));
} catch(err) {
 rmSync(out,{recursive:true,force:true});throw err;
} finally {
 rmSync(stage,{recursive:true,force:true});
}
