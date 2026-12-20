// No argument runs the Pages workflow in disposable copies with mock variables.
// With a directory, check the actual staged files without network or real storage.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync,existsSync,mkdtempSync,readdirSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const beta='https://beta.giftale.games/',main='https://giftale.games/';
const sdk='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js';
const hash=data=>createHash('sha256').update(data).digest('hex');
function inventory(dir){
 const files=new Map();
 function walk(folder,prefix){
  for(const entry of readdirSync(folder,{withFileTypes:true})){
   const name=prefix+entry.name,path=join(folder,entry.name);
   if(entry.isDirectory()){walk(path,name+'/');continue}
   assert(entry.isFile(),'Unexpected filesystem entry');
   const data=readFileSync(path);assert(data.length,'Empty beta file');
   files.set(name,hash(data));
  }
 }
 walk(dir,'');return files;
}

async function verify(dir,phase='prelaunch'){
 assert(['live','prelaunch'].includes(phase));
 const files=inventory(dir),read=name=>readFileSync(join(dir,name),'utf8');
 const expected=new Set(['index.html','beta-info.html','recovery.html','404.html','_headers','sw.js']);
 const html=read('index.html'),game=read('game.js'),release=read('core/release.js');
 const headers=read('_headers');
 for(const header of ['Cache-Control: no-cache','Referrer-Policy: no-referrer','X-Frame-Options: DENY','X-Robots-Tag: noindex, nofollow'])
  assert(headers.includes(header),'Missing beta header: '+header);
 assert(html.includes('rel="canonical" href="'+beta+'"')&&html.includes('property="og:url" content="'+beta+'"'),'Wrong beta metadata');
 assert(game.includes('href="'+main+'"'),'Missing main site link');
 if(phase==='prelaunch'){
  assert(![html,game].some(s=>s.includes(main+'beta-rescue/')||s.includes('正式版をプレイする')));
  assert(game.includes('現在のβ版へ戻る')&&game.includes('移設先の動作確認用'));
  assert(!html.includes('serviceWorker.register')&&read('core/pwa.js').includes('const supportedHost=false;'));
 }else{
  assert(game.includes('href="'+main+'beta-rescue/"')&&game.includes('正式版をプレイする'));
  assert(html.includes('serviceWorker.register'));
 }
 assert(release.includes('href="'+main+'contact"')&&release.includes("return '"+beta+"'"),'Wrong contact or share link');
 assert.equal(game.match(/redirectTo:/g)?.length,3);
 assert.equal(game.split("redirectTo:'"+beta+"'").length-1,3);
 assert(game.includes("const giftaleSupabaseUrl='https://hyofjttopgcaroabclpt.supabase.co'"),'Wrong beta project');
 const manifest=JSON.parse(read('manifest.webmanifest'));
 for(const field of ['id','start_url','scope'])assert.equal(new URL(manifest[field],beta).href,beta);
 assert(manifest.short_name.includes('β'));
 const shell=new Set([beta,sdk]);
 function asset(url){
  const ref=new URL(url,beta),file=ref.pathname.slice(1);
  if(ref.href===sdk)return;
  assert(ref.origin===new URL(beta).origin&&files.has(file),'Broken or foreign beta dependency');
  if(/\.(?:css|js)$/.test(file))assert(ref.search==='?v='+files.get(file).slice(0,12),'Stale beta asset version');
  expected.add(file);shell.add(ref.href);
 }
 for(const [,ref] of html.matchAll(/(?:src|href)="([^"]+)"/g))if(ref!==beta)asset(ref);
 for(const {src} of manifest.icons)asset(src);
 const card=html.match(/property="og:image" content="([^"]+)"/)?.[1];
 assert(card===beta+'media/x-card-20261216.jpg'&&files.has('media/x-card-20261216.jpg'),'Broken beta card');
 expected.add('media/x-card-20261216.jpg');
 assert.deepEqual(new Set(files.keys()),expected,'Non-beta files or missing beta entry');
 let publishable=0;
 for(const file of files.keys()){
  if(file.startsWith('media/'))continue;
  const text=read(file);
  assert(!/sb_secret_|\b(?:sk|rk)_(?:live|test)_|BEGIN [A-Z ]*PRIVATE KEY|postgres(?:ql)?:\/\/|\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+|sourceMappingURL\s*=/i.test(text),'Credential or source map in '+file);
  assert(!/giftale_v2_|giftale-v2-|giftale_dev_(allowed|reset)|core\/(?:simulator|dev-tools)\.js|[?&]save=(?:map|arts|talents)\b/.test(text),'Wrong edition or developer feature in '+file);
  for(const [project] of text.matchAll(/https?:\/\/[\w-]+\.supabase\.co/gi))assert(project==='https://hyofjttopgcaroabclpt.supabase.co','Foreign project');
  for(const [key] of text.matchAll(/sb_publishable_[\w-]+/g)){
   assert(file==='game.js'&&hash(key)==='dad713ab4d9e9f4a2ff247551f0b7dcbf13d6a0474f71978e2fa7697d32e34b2','Unexpected public key');
   publishable++;
  }
  // Resolve literal navigation paths, including Pages extensionless HTML aliases.
  for(const [,href] of text.matchAll(/(?:href="|\.href=')([\w./:-]+)["']/g)){
   const u=new URL(href,beta);
   if(u.origin!==new URL(beta).origin)continue;
   const path=u.pathname.slice(1)||'index.html';
   assert(files.has(path)||files.has(path+'.html'),'Broken beta link in '+file);
  }
 }
 assert.equal(publishable,1);
 // Misspelled domains and preview hostnames must stop before loading the SDK.
 const loader=html.match(/<script>([\s\S]+?)<\/script><\/body>/)[1];
 for(const href of [main,'https://giftale-beta.pages.dev/','https://beta.giftale.games.example.org/','http://beta.giftale.games/',beta+'beta-rescue/play/']){
  const app={};
  await vm.runInNewContext(loader,{location:new URL(href+'?code=fixture'),document:{getElementById:id=>{assert.equal(id,'app');return app}}});
  assert(app.textContent.includes('このアドレス'),'Wrong beta entry not refused');
 }
 // Fake CacheStorage. Only static dependencies and the canonical root may be
 // precached. Never return the shell in place of an OAuth callback or backup.
 const events={},cached=new Set(),cache={addAll:async requests=>requests.forEach(r=>cached.add(r.url)),match:async url=>cached.has(url)};
 vm.runInNewContext(read('sw.js'),{URL,Request,self:{location:new URL('sw.js',beta),addEventListener:(k,f)=>events[k]=f},
  caches:{open:async name=>{assert(name.startsWith('giftale-beta-shell-'));return cache}},fetch:async()=>{throw Error('offline')}});
 let ready;events.install({waitUntil:p=>ready=p});await ready;
 assert.deepEqual(cached,shell);
 for(const path of ['','index.html','?code=fixture','?error=cancel','recovery','beta-rescue/','game.js?unknown']){
  let response;
  events.fetch({request:{method:'GET',mode:'navigate',url:beta+path},respondWith:p=>response=p});
  if(!path||path==='index.html')assert.equal(await response,true);else assert.equal(response,undefined);
 }
 console.log('PASS beta-only files, links, project, callback targets, host guards and offline shell ('+files.size+' files)');
}

async function simulate(){
 const tmp=mkdtempSync(join(tmpdir(),'giftale-beta-pages-')),out=join(tmp,'giftale-beta-dist');
 const sha='a'.repeat(40);
 const env={CF_PAGES:'1',CF_PAGES_BRANCH:'giftale-v2-dev',CF_PAGES_URL:'https://1234abcd.giftale-beta.pages.dev',
  CF_PAGES_COMMIT_SHA:sha,GIFTALE_BETA_RELEASE_SHA:sha};
 function run(changes={},failure=''){
  const result=spawnSync(process.execPath,['renewal/beta-build.mjs'],{cwd:tmp,env:{...env,...changes},encoding:'utf8'});
  if(failure){assert(result.status!==0&&result.stderr.includes(failure),'Unexpected beta guard result: '+failure);return}
  if(result.status!==0)throw Error(result.stderr.slice(0,500));
  assert(existsSync(out));console.log(result.stdout.trim());
 }
 try{
  for(const f of ['beta-origin','renewal/beta.mjs','renewal/rescue-guard.mjs','renewal/beta-build.mjs','renewal/tests/beta.cjs','renewal/tests/beta-build.mjs'])
   cpSync(join(root,f),join(tmp,f),{recursive:true});
  for(const bad of [{GIFTALE_BETA_PHASE:'unknown'},{CF_PAGES:'0'},{CF_PAGES_BRANCH:'main'},{CF_PAGES_BRANCH:'develop'},{CF_PAGES_COMMIT_SHA:'b'.repeat(40)},
    {GIFTALE_BETA_RELEASE_SHA:'',GIFTALE_RELEASE_SHA:sha},{CF_PAGES_URL:'https://giftale-play.pages.dev'},
    {CF_PAGES_URL:'https://giftale-beta.pages.dev.example.org'},{CF_PAGES_URL:'https://giftale-beta.pages.dev/other'}]){
   run(bad,'Unapproved beta');assert(!existsSync(out));
  }
  const extra=join(tmp,'beta-origin','unexpected.txt');
  writeFileSync(extra,'fixture');run({},'Unexpected beta source snapshot');assert(!existsSync(out));rmSync(extra);
  run();const first=inventory(out);
  run({},'Beta output already exists');assert.deepEqual(inventory(out),first);
  renameSync(out,join(tmp,'previous'));run({CF_PAGES_URL:'https://giftale-beta.pages.dev/'});
  assert.deepEqual(inventory(out),first,'Unstable beta build');
  const redirect=join(out,'_redirects');
  writeFileSync(redirect,'/* / 302');await assert.rejects(verify(out),/Non-beta files/);rmSync(redirect);
  const info=join(out,'beta-info.html'),original=readFileSync(info,'utf8');
  writeFileSync(info,original+'<a href="missing">fixture</a>');await assert.rejects(verify(out),/Broken beta link/);
  writeFileSync(info,original+'<!-- sb_secret_fixture -->');await assert.rejects(verify(out),/Credential/);
  renameSync(out,join(tmp,'preview'));
  run({GIFTALE_BETA_PHASE:'live'});
  await assert.rejects(verify(out,'prelaunch'));
  console.log('PASS mock Pages gates, source pin, overwrite protection, reproducibility and rejection of redirects, dead links and secrets');
 }finally{rmSync(tmp,{recursive:true,force:true})}
}
if(process.argv[2])await verify(resolve(process.argv[2]),process.argv[3]);else await simulate();
