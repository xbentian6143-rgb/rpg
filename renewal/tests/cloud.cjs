// Run against the generated web directory. The VM has no network or real account.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
if (!process.argv[2]) throw Error('Usage: node renewal/tests/cloud.cjs <dist> [host]');
const root = path.resolve(process.argv[2]);
const hostname = process.argv[3] || 'dev.play.giftale.games';
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const html = read('index.html');
const scripts = Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/ig), ([,attrs,code]) => {
  const src = attrs.match(/\bsrc=["']([^"']+)/i)?.[1]?.split('?')[0];
  if (!src) return ['inline',code];
  if (/^https?:/.test(src) || /(?:^|\/)supabase(?:\.min)?\.js$/.test(src)) return null;
  return [src, read(src)];
}).filter(Boolean);
const USER = '00000000-0000-4000-8000-000000000101';
const OTHER = '00000000-0000-4000-8000-000000000102';
const SESSION = '00000000-0000-4000-8000-000000000201';
const SAVE = 'giftale-v2-save-v1', AUTH = 'giftale-v2-auth-v1', MARKER = 'giftale-v2-cloud-marker';
const SAVES = 'giftale_v2_saves', PLAY = 'giftale_v2_play_sessions', FUNNEL = 'giftale_v2_funnel';
const old = ['giftale-map-save-v1','giftale-journey-save-v7','giftale-renewal-save-v1','magic-rpg-auto-learning-v1','giftale-dev-cloud-marker','giftale-dev-auth-v1'];
const noop = () => {};
const settle = () => new Promise(resolve => setImmediate(resolve));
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
async function boot({saved,cloud,fail=false,uid=USER,consent=true}={}) {
  const loc = new URL('https://'+hostname+'/?save=map');
  const local = storage({...Object.fromEntries(old.map(k=>[k,'protected'])),...saved});
  if (consent) local.setItem('giftale-v2-consent-v1','accepted');
  const calls=[], writes=[], warnings=[], unexpected=[], archives=new Map();
  let reloaded=false;
  loc.reload=()=>{reloaded=true};
  // Simulated IndexedDB to cover archiving the draft before remote restore.
  const success=result=>{ const request={result}; queueMicrotask(()=>request.onsuccess()); return request };
  const indexedDB={open(){return success({
    close:noop,
    transaction(){
      const tx={objectStore:()=>({
        getAll:()=>success([...archives.values()]),
        put(row){archives.set(row.key,row);return success(row.key)},
        get:key=>success(archives.get(key))
      })};
      setImmediate(()=>tx.oncomplete());
      return tx;
    }
  })}};
  const nodes = Object.fromEntries([...html.matchAll(/\sid="([\w-]+)"/g)].map(m=>[m[1],element()]));
  if (nodes['giftale-game-script']) nodes['giftale-game-script'].src=loc.origin+'/game.js?v=smoke';
  const document = {...element(),visibilityState:'visible',referrer:'',body:element(),head:element(),
    documentElement:element(),getElementById:id=>nodes[id] || null,createElement:element};
  let session;
  function signIn() {
    session = {user:{id:uid,is_anonymous:true,identities:[]},
      access_token:'mock.'+Buffer.from(JSON.stringify({session_id:SESSION})).toString('base64url')+'.mock'};
    local.setItem(AUTH,'simulated');
    return {data:{session,user:session.user}};
  }
  if (local.getItem(AUTH)) signIn();
  const remote = {row:structuredClone(cloud)};
  const client = {
    auth:{getSession:async()=>({data:{session}}),signInAnonymously:async()=>signIn(),
      getUser:async()=>({data:{user:session?.user}}),onAuthStateChange:noop},
    async rpc(name) {
      calls.push(name);
      if (name==='giftale_v2_perks') return {data:{claimed:[],traveler:false,dawn:false}};
      if (!name.startsWith('giftale_v2_')) unexpected.push(name);
      return {data:false};
    },
    from(table) {
      calls.push(table);
      if (![SAVES,PLAY,FUNNEL].includes(table)) unexpected.push(table);
      const filters = {};
      let op='read', payload;
      return {
        select(){return this}, eq(k,v){filters[k]=v;return this},
        insert(v){op='insert';payload=v;return this}, update(v){op='update';payload=v;return this},
        async upsert(v){ writes.push({table,op:'upsert',v});return {data:v} },
        async single(){return this.maybeSingle()},
        async maybeSingle() {
          if (table===PLAY) return {data:{session_id:SESSION}};
          if (op==='read') return fail ? {error:Error('simulated cloud outage')} : {data:structuredClone(remote.row || null)};
          writes.push({table,op,filters,v:structuredClone(payload)});
          if (op==='update' && (filters.user_id!==uid || filters.revision!==remote.row?.revision)) return {data:null};
          if (op==='insert' && remote.row) return {error:Error('duplicate')};
          remote.row = {...remote.row,...structuredClone(payload)};
          return {data:{revision:payload.revision}};
        }
      };
    }
  };
  const ctx = vm.createContext({
    console:{...console,warn:(...a)=>warnings.push(a.map(String).join(' '))},URL,URLSearchParams,structuredClone,
    localStorage:local,sessionStorage:storage(),document,location:loc,navigator:{onLine:true,userAgent:'vm'},
    indexedDB,performance,crypto:webcrypto,atob,btoa,TextEncoder,TextDecoder,Blob,AbortSignal,
    innerWidth:390,innerHeight:844,devicePixelRatio:1,history:{replaceState:noop},
    addEventListener:noop,removeEventListener:noop,scrollTo:noop,scrollBy:noop,focus:noop,alert:noop,
    setTimeout(fn,ms){if(ms>0&&ms<=1000)queueMicrotask(fn);return 1},clearTimeout:noop,setInterval:noop,
    clearInterval:noop,requestAnimationFrame:noop,cancelAnimationFrame:noop,queueMicrotask,
    matchMedia:()=>({matches:false,addEventListener:noop,addListener:noop}),
    fetch:async url=>{unexpected.push('fetch '+url);throw Error('unmocked fetch')},
    supabase:{createClient(url,key,options){
      if (options?.auth?.storageKey!==AUTH) unexpected.push('auth key '+options?.auth?.storageKey);
      return client;
    }}
  });
  ctx.window=ctx;
  const run=code=>vm.runInContext(code,ctx);
  for (const [filename,code] of scripts) vm.runInContext(code,ctx,{filename});
  await settle();
  function isolated() {
    assert.deepEqual(unexpected,[]);
    for (const key of old) {
      assert.equal(local.getItem(key),'protected');
      assert(!local.writes.includes(key));
    }
  }
  return {run,ctx,local,remote,calls,writes,warnings,isolated,app:nodes.app,archives,reloaded:()=>reloaded};
}
const deadline=setTimeout(()=>{throw Error('Unfinished cloud integration test')},10000);
(async () => {
  const before=await boot({consent:false});
  assert.equal(before.run('giftaleBetaAccepted()'),false);
  assert.deepEqual(before.writes,[]);
  assert.equal(before.local.getItem(AUTH),null);
  before.isolated();
  const fresh=await boot();
  assert.match(fresh.app.innerHTML,/Giftale/);
  assert.equal(fresh.run('ACCOUNT_SAVE_KEY'),SAVE);
  assert.equal(fresh.run('giftaleBetaAccepted()'),true);
  fresh.run('giftaleNext(); giftaleNext(); giftaleConfirmGender("女")');
  await fresh.run('giftaleGender("女")');
  await settle();
  assert.equal(fresh.run('giftaleCloudReady'),true,fresh.warnings.join('\n'));
  assert.equal(fresh.run('p.avatarGender'),'女');
  assert.match(fresh.app.innerHTML,/はじまりの夜/);
  if (!fresh.remote.row) await fresh.run('giftaleCloudFlush()');
  assert.equal(fresh.remote.row?.user_id,USER);
  assert(fresh.calls.includes(PLAY));
  assert(fresh.calls.includes('giftale_v2_perks'));
  assert(fresh.calls.includes(FUNNEL),fresh.warnings.join('\n'));
  const rev=fresh.remote.row.revision;
  fresh.run('p.avatarName="星の旅人"; save()');
  await fresh.run('giftaleCloudFlush()');
  assert.equal(fresh.remote.row.revision,rev+1);
  assert.equal(JSON.parse(fresh.local.getItem(MARKER)).revision,rev+1);
  assert.equal(fresh.remote.row.payload.account.id,USER);
  assert.equal(fresh.remote.row.payload.edition,'giftale-v2');
  assert.deepEqual(JSON.parse(fresh.local.getItem(SAVE)),fresh.remote.row.payload);
  fresh.isolated();

  const opt={saved:fresh.local.dump(),cloud:fresh.remote.row};
  const restored=await boot({saved:{[AUTH]:'simulated'},cloud:fresh.remote.row});
  await settle();
  assert(restored.reloaded(),restored.warnings.join('\n'));
  assert.deepEqual(JSON.parse(restored.local.getItem(SAVE)),fresh.remote.row.payload);
  assert(!restored.writes.some(w=>w.table===SAVES));
  restored.isolated();
  const again=await boot(opt);
  assert.equal(again.run('giftaleCloudReady'),true,again.warnings.join('\n'));
  assert.equal(again.run('p.avatarName'),'星の旅人');
  assert(again.calls.includes(SAVES));
  again.isolated();
  const stale=await boot({...opt,cloud:{...opt.cloud,revision:rev+2}});
  await stale.run('giftaleCloudFlush()');
  assert(!stale.writes.some(w=>w.table===SAVES));
  stale.isolated();
  for (const fault of [{fail:true},{uid:OTHER}]) {
    const x=await boot({...opt,...fault});
    assert(x.calls.includes(SAVES));
    assert(!x.run('giftaleCloudReady'));
    await x.run('giftaleCloudFlush()');
    assert(!x.writes.some(w=>w.table===SAVES || w.table===PLAY));
    assert.deepEqual(x.remote.row,opt.cloud);
    assert.equal(JSON.parse(x.local.getItem(SAVE)).account.id,USER);
    x.isolated();
  }
  console.log('V2 cloud: title, gender, isolated keys, sessions, remote restore, record/reload, stale revision, fetch failure and owner mismatch passed.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>clearTimeout(deadline));
