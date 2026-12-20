// Offline integration test. Never instantiate a live client or pass OAuth secrets.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const vm=require('node:vm'),assert=require('node:assert/strict');
const source=path.resolve(process.argv[2]||'beta-origin');
const official='https://giftale.games/',beta='https://beta.giftale.games/',guide=official+'beta-rescue/',rescue=guide+'play/';
const current='magic-rpg-auto-learning-v1',legacy='magic-rpg-auto-learning-legacy-v1';
const sample={level:14,xp:12,hp:120,mp:80,power:120,t:{},g:[1,1,1],active:[],spells:[],history:[],uses:{},records:{},seen:{}};
const account={schemaVersion:1,account:{id:'alice'},characters:{abc:{progress:sample}},activeCharacterId:'abc'};
const original=JSON.stringify(account);
const auth={'giftale-dev-cloud-marker':'{"user":"alice","revision":5}','giftale-dev-auth-v1':'mock'};
const flow={mode:'link',sourceUser:'alice',sourceCharacter:'abc',sourceRevision:5,startedAt:Date.now(),oldIds:[]};

function storage(data={}){
 const items=new Map(Object.entries(data));
 return {getItem:k=>items.get(k)??null,get length(){return items.size},key:i=>[...items.keys()][i],
   setItem:()=>assert.fail('local write during preflight'),removeItem:()=>assert.fail('removed local save')};
}
function snapshotDB(rows,broken){
 return {close(){},transaction(table,mode){
  assert.equal(table,'saves');assert.equal(mode,'readwrite');
  const tx={abort(){aborted=true;tx.onabort()},objectStore(){return store}};
  const jobs=[];let aborted=false;
  function request(fn){const req={};jobs.push(()=>{req.result=fn();req.onsuccess()});return req}
  const store={get:k=>request(()=>rows.get(k)),add:item=>request(()=>{assert(!rows.has(item.key));if(!broken)rows.set(item.key,item)})};
  queueMicrotask(()=>{while(jobs.length&&!aborted)jobs.shift()();if(!aborted)tx.oncomplete()});
  return tx;
 }};
}
async function launch(read,target,data={},rows=new Map(),broken=false,sdk=true){
 const html=read('index.html');
 const script=html.match(/<script>([\s\S]+?)<\/script><\/body>/)[1];
 const assets=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>({getAttribute:()=>m[1]}));
 const starts=[],registered=[],app={append(){}},location=new URL(target);
 let scrubbed=false;
 const events={};
 const context={location,history:{replaceState(){scrubbed=true}},URLSearchParams,localStorage:storage(data),sessionStorage:storage(),
  addEventListener:(k,f)=>events[k]=f,supabase:sdk?{createClient(){assert.fail()}}:null,
  navigator:{serviceWorker:{register:async s=>{registered.push(s)}}},
  document:{getElementById:id=>({
   'beta-scripts':{content:{querySelectorAll:()=>assets}},
   'giftale-game-script':{src:'game.js',replaceWith:s=>starts.push(s.src)},'giftale-version':{},app
  })[id],body:{append:s=>!sdk&&s.src.startsWith('https:')?s.onerror():s.onload()},createElement:()=>({})}};
 vm.createContext(context);
 vm.runInContext(read('storage/account.js'),context);
 context.giftaleRecoveryDB=async()=>snapshotDB(rows,broken);
 await vm.runInContext(script,context);
 return {started:starts.length,registered:registered.length,notice:app.textContent,scrubbed,context,events};
}

(async()=>{
 const {buildBeta}=await import('../beta.mjs');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'giftale-beta-'));
 try{
  for(const [target,restore] of [[beta,false],[rescue,true]]){
   const dir=path.join(tmp,restore?'legacy':'beta');
   buildBeta(source,dir,{rescue:restore});
   assert.throws(()=>buildBeta(source,dir,{rescue:restore}),/empty/);
   const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
   const html=read('index.html'),js=read('game.js'),release=read('core/release.js');
   assert(html.includes('no-referrer')&&html.includes('noindex,nofollow')&&html.includes('href="'+beta+'"'));
   assert(js.includes('giftale-dev-auth-v1')&&js.includes('giftale-dev-cloud-marker')&&!js.includes('giftale-v2-save-v1'));
   assert(js.includes("const giftaleProduction=true;")&&!js.includes('nzwlwmeqlpbqkkadvuua.supabase.co'));
   assert(js.includes('auth.linkIdentity')&&js.includes('auth.signInWithOAuth'));
   assert.equal(js.split("redirectTo:'"+target+"'").length-1,3);
   assert(!js.includes('redirectTo:location.origin'));
   assert(!js.includes('marker.revision!==q.data.revision){await giftaleClaimPlay'));
   assert(js.includes('href="'+official+'"')&&js.includes('href="'+guide+'"'));
   assert(release.includes("return '"+beta+"'")&&release.includes('https://giftale.games/contact'));
   assert(!read('core/ga4.js').includes('googletagmanager'));
   assert(read('recovery.html').includes('giftale-local-recovery-v1'));
   for(const f of ['sw.js','manifest.webmanifest'])assert.equal(fs.existsSync(path.join(dir,f)),!restore);
   for(const f of ['transfer.html','contact.html','magic-circle','functions'])assert(!fs.existsSync(path.join(dir,f)));
   for(const [,dep] of html.matchAll(/(?:src|href)="([\w\-./]+\.(?:js|css))\?v=[\da-f]+"/g))assert(read(dep).length>0);
   assert.equal((await launch(read,official)).started,0);
   assert.equal((await launch(read,restore?beta:rescue)).started,0);
   assert.equal((await launch(read,target+'not-a-page')).started,0);
   const unbound=await launch(read,target+'?code=cancel',{[current]:original});
   assert(unbound.scrubbed&&!unbound.started);
   if(!restore){
    const fresh=await launch(read,beta);
    assert(fresh.started&&fresh.registered);
    assert(read('sw.js').includes('giftale-beta-shell-'));
    continue;
   }
   for(const data of [{},{[current+'-backup']:original},{[current]:'{'},{[current]:'', [legacy]:JSON.stringify(sample)},
    {[current]:JSON.stringify({...account,edition:'giftale-v2'})},{[current]:original,'giftale-dev-cloud-marker':'{"user":"bob"}'}]){
    const entry=await launch(read,target,data);
    assert(entry.notice&&!entry.started&&!entry.registered);
   }
   const rows=new Map();
   assert.equal((await launch(read,target,{[current]:original},rows,true)).started,0);
   const saved={...auth,[current]:original};
   assert(!(await launch(read,target,{[current]:original},rows)).started);
   assert(!js.includes('signInAnonymously')&&!read('core/funnel.js').includes('signInAnonymously'));
   assert(!js.includes("set(GIFTALE_RESTORE_KEY,'1')"));
   const entry=await launch(read,target,saved,rows);
   assert(entry.started&&!entry.registered);assert.equal(rows.size,1);
   const different=original.replace('"level":14','"level":15');
   assert((await launch(read,target,{...auth,[current]:different},rows)).started);
   assert.equal(rows.size,1);assert([...rows.values()][0].raw===original);
   assert(!(await launch(read,target,{[legacy]:JSON.stringify(sample)},rows)).started);
   assert.equal(rows.size,2);
   const withFlow=f=>({...saved,'giftale-oauth-pending-v2':JSON.stringify(f)});
   const returning=await launch(read,target+'#error=access_denied',withFlow(flow),rows);
   assert(returning.started&&!returning.scrubbed);
   for(const f of [1,{...flow,mode:'switch'},{...flow,sourceRevision:6},{...flow,startedAt:Date.now()-3600000}]){
    const stale=await launch(read,target+'?code=mock',withFlow(f),rows);
    assert(!stale.started&&stale.scrubbed);
   }
   const offline=await launch(read,target+'?code=mock',withFlow(flow),rows,false,false);
   assert(!offline.started&&!offline.scrubbed&&offline.notice.includes('再読み込み'));
   const {context,events}=entry,live={...saved};
   context.localStorage={getItem:k=>live[k]??null,setItem:(k,v)=>live[k]=v,removeItem:k=>delete live[k]};
   const guard=context.betaGuard;
   guard.set('giftale-oauth-pending-v2',JSON.stringify(flow));
   live['giftale-dev-auth-v1']='refreshed';events.storage();assert(guard.current());
   guard.set('giftale-oauth-pending-v2',null);
   vm.runInContext('writeAccount(localStorage,JSON.parse(localStorage.getItem(ACCOUNT_SAVE_KEY)))',context);
   assert(guard.current());
   const backup=live[current+'-backup'];
   live[current]=different;events.pageshow({persisted:true});
   assert(!guard.current());
   assert.throws(()=>vm.runInContext('writeAccount(localStorage,JSON.parse(localStorage.getItem(ACCOUNT_SAVE_KEY)))',context),/stale/);
   assert.equal(live[current],different);
   assert.equal(live[current+'-backup'],backup);
  }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 console.log('PASS legacy beta + recovery, origins, callbacks, gated startup and verified one-time snapshot');
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1});
