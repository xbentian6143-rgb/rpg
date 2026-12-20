// Run the isolated legacy client in a synthetic tab. Never send a request.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(process.argv[2]+'/beta-rescue/local/'+f,'utf8');
const html=read('index.html'),noop=()=>{},slot='magic-rpg-auto-learning-v1',prefix='giftale-beta-copy-v1:';
assert(!/supabase\.js|https:\/\/cdn|serviceWorker\.register/.test(html)&&html.includes("connect-src 'none'"));
const scripts=[...html.matchAll(/<script [^>]*src="([^"]+)"/g)].map(m=>({getAttribute:()=>m[1]}));
const source=html.match(/<script>([\s\S]*?)<\/script><\/body>/)[1];
function storage(initial={}) {
  const data = new Map(Object.entries(initial));
  const writes = [];
  return {writes, getItem:k=>data.get(k) ?? null, setItem(k,v){ writes.push(k); data.set(k,String(v)) },
    get length(){return data.size}, key:i=>[...data.keys()][i], removeItem(k){writes.push(k);data.delete(k)},
    dump:()=>Object.fromEntries(data)};
}
function element() {
  return {dataset:{},style:{setProperty:noop,removeProperty:noop},classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
    innerHTML:'',textContent:'',setAttribute:noop,removeAttribute:noop,addEventListener:noop,removeEventListener:noop,
    append:noop,appendChild:noop,replaceChildren:noop,remove:noop,showModal:noop,close:noop,focus:noop,
    querySelector:()=>null,querySelectorAll:()=>[]};
}

async function play(localStorage,url='https://giftale.games/beta-rescue/local/',beforeClick){
 const nodes = Object.fromEntries([...html.matchAll(/\sid="([\w-]+)"/g)].map(m=>[m[1],element()]));
 nodes['copy-scripts'].content={querySelectorAll:()=>scripts};
 let start,loaded=false,error;
 nodes.app.append=(_,button)=>{start=button};
 const document={...element(),visibilityState:'visible',referrer:'',body:element(),head:element(),
    documentElement:element(),getElementById:id=>nodes[id]||null,createElement:element};
 const ctx=vm.createContext({document,localStorage,sessionStorage:storage(),location:new URL(url),URL,URLSearchParams,
  crypto:require('node:crypto').webcrypto,structuredClone,history:{replaceState:noop},innerWidth:390,innerHeight:844,
  performance,atob,btoa,TextEncoder,TextDecoder,Blob,navigator:{userAgent:'vm',onLine:true},
  setTimeout:noop,clearTimeout:noop,setInterval:noop,clearInterval:noop,requestAnimationFrame:noop,cancelAnimationFrame:noop,
  focus:noop,alert:noop,queueMicrotask,addEventListener:noop,removeEventListener:noop,scrollTo:noop,scrollBy:noop,
  matchMedia:()=>({matches:false,addEventListener:noop,addListener:noop})});
 ctx.window=ctx;
 document.body.append=s=>{
  const file=s.src.split('?')[0];
  try{
   vm.runInContext(read(file),ctx,{filename:file});
   if(file==='game.js')loaded=true;
   s.onload();
  }catch(e){error=e;s.onerror()}
 };
 const promise=vm.runInContext(source,ctx);
 await new Promise(resolve=>setImmediate(resolve));
 if(start){if(beforeClick)beforeClick();start.onclick()}
 await promise;
 if(error)throw error;
 return {loaded,notice:nodes.app.textContent,run:s=>vm.runInContext(s,ctx)};
}
(async()=>{
 const scratch=vm.createContext({});
 for(const file of ['core/growth.js','core/talent.js'])vm.runInContext(read(file),scratch);
 const hero=vm.runInContext('fresh()',scratch);
 hero.giftaleIntro='done';hero.level=12;
 const before=JSON.stringify({schemaVersion:1,activeCharacterId:'a',characters:{a:{progress:hero}},account:{id:'old'}});
 const protectedData={[slot]:before,'giftale-dev-auth-v1':'old-auth','giftale-v2-save-v1':'formal','giftale-oauth-pending-v2':'stale'};
 const local=storage(protectedData);
 const first=await play(local);
 assert(first.loaded,first.notice);
 assert.equal(first.run('p.level'),12);
 assert(!first.run('accountSave.account.id'));
 first.run('p.level=13; save()');
 const next=await play(local);
 assert.equal(next.run('p.level'),13);
 next.run('p.level=14; save()');
 assert.throws(()=>first.run('save()'),/another tab/);
 assert.equal(JSON.parse(local.getItem(prefix+slot)).characters[next.run('accountSave.activeCharacterId')].progress.level,14);
 for(const [key,value] of Object.entries(protectedData))assert.equal(local.getItem(key),value);
 assert(local.writes.every(k=>k.startsWith(prefix)));
 const historic=await play(storage({['magic-rpg-auto-learning-legacy-v1']:JSON.stringify(hero)}));
 assert(historic.loaded);
 const backup=slot+'-backup',marker='giftale-dev-cloud-marker';
 for(const extra of [{},{[slot]:'{'}]){
  const fromBackup=storage({...extra,[backup]:before,[marker]:'{"user":"old"}'});
  const restored=await play(fromBackup);
  assert(restored.loaded&&restored.run('p.level')===12);
  assert.equal(fromBackup.getItem(backup),before);
  assert.equal(fromBackup.getItem(slot),extra[slot]??null);
  assert(fromBackup.writes.every(k=>k.startsWith(prefix)));
 }
 const changed=storage({[slot]:before});
 const fresh=before.replace('"level":12','"level":15');
 assert(!(await play(changed,undefined,()=>changed.setItem(slot,fresh))).loaded);
 assert.equal(changed.getItem(prefix+slot),null);
 const mismatch=storage({[backup]:before,[marker]:'{"user":"different"}'});
 assert(!(await play(mismatch)).loaded);assert.deepEqual(mismatch.writes,[]);
 const fight=storage({[slot]:before});
 const start=await play(fight);
 start.run('startGiftaleTutorial();moveGrid(0,-2);save()');
 const inBattle=JSON.parse(fight.getItem(prefix+slot));
 assert.equal(inBattle.resume.screen,'battle');
 assert.equal(inBattle.resume.battle.phase,'magic');
 inBattle.account.id='old';
 const rawBattle=JSON.stringify(inBattle);
 const guest=storage({[slot]:rawBattle});
 const resumed=await play(guest);
 assert.equal(resumed.run('screen'),'battle');
 assert.equal(resumed.run('b.phase'),'magic');
 assert.deepEqual(JSON.parse(resumed.run('JSON.stringify(b.pos)')),inBattle.resume.battle.pos);
 assert.equal(resumed.run('accountSave.account.id'),null);
 assert.notEqual(resumed.run('accountSave.activeCharacterId'),inBattle.activeCharacterId);
 assert.equal(guest.getItem(slot),rawBattle);
 inBattle.resume.characterId='other';
 const noBattle=await play(storage({[slot]:JSON.stringify(inBattle)}));
 assert(noBattle.loaded&&noBattle.run('screen')!=='battle');
 for(const data of [{},{[slot]:'{'},{[slot]:before,[prefix+slot]:'{'},{[slot]:JSON.stringify({...JSON.parse(before),edition:'giftale-v2'})}]){
  const st=storage(data);assert(!(await play(st)).loaded);assert.deepEqual(st.writes,[]);
 }
 for(const url of ['https://beta.giftale.games/beta-rescue/local/','https://giftale.games/beta-rescue/local/?code=invalid']){
  const st=storage(protectedData);assert(!(await play(st,url)).loaded);assert.deepEqual(st.writes,[]);
 }
 console.log('PASS: isolated playable copy, battle checkpoint, backup, reload, stale tab, changed source, foreign owner and missing/corrupt records');
})().catch(e=>{console.error(e.stack.split('\n').map(s=>s.slice(0,135)).slice(0,12).join('\n'));process.exitCode=1});
