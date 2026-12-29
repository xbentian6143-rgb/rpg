// Run against the generated web directory. The VM has no network or real account.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
if (!process.argv[2]) throw Error('Usage: node renewal/tests/cloud.cjs <dist> [host]');
const root = path.resolve(process.argv[2]);
const host = process.argv[3] || 'dev.play.giftale.games';
const origin = new URL(host.startsWith('https://') ? host : 'https://'+host).origin;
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
const PERKS = 'giftale_v2_perks';
const rewards = {claimed:['hat','outfit','lower','cape','held','aura'],traveler:true,dawn:true};
const SAVES = 'giftale_v2_saves', PLAY = 'giftale_v2_play_sessions', FUNNEL = 'giftale_v2_funnel';
const old = ['giftale-story-trial-v1','giftale-map-save-v1','giftale-arts-save-v1','giftale-talents-save-v1',
  'giftale-journey-save-v7','giftale-renewal-save-v1','magic-rpg-auto-learning-v1','giftale-dev-cloud-marker','giftale-dev-auth-v1'];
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
async function boot({saved,cloud,fail=false,uid=USER,consent=true,linked=false,slot='map',rehearsalSlot=null}={}) {
  const loc = new URL('/?save='+slot,origin);
  const scope=k=>rehearsalSlot?'giftale-v2-dev-slot-'+rehearsalSlot+':'+k:k;
  const local = storage({...Object.fromEntries(old.map(k=>[k,'protected'])),...saved});
  if(rehearsalSlot)local.setItem('giftale-v2-dev-active-slot',rehearsalSlot);
  if (consent) local.setItem(scope('giftale-v2-consent-v1'),'accepted');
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
  function signIn(google=false) {
    session = {user:{id:uid,is_anonymous:!google,identities:google?[{provider:'google'}]:[]},
      access_token:'mock.'+Buffer.from(JSON.stringify({session_id:SESSION})).toString('base64url')+'.mock'};
    local.setItem(scope(AUTH),'simulated');
    return {data:{session,user:session.user}};
  }
  if (local.getItem(scope(AUTH))) signIn(linked);
  const remote = {row:structuredClone(cloud)};
  const client = {
    auth:{getSession:async()=>({data:{session}}),signInAnonymously:async()=>signIn(),
      getUser:async()=>({data:{user:session?.user}}),onAuthStateChange:noop},
    async rpc(name,...args) {
      calls.push(name);
      if (name===PERKS) {
        if (session?.user?.is_anonymous!==false || args.length) unexpected.push('invalid perks request');
        return {data:structuredClone(rewards)};
      }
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
  // Run the scheduled cloud callback explicitly, avoiding a real delay. A
  // direct flush would mask an initialization that never queued its first save.
  const timers=new Map();
  let nextTimer=0;
  function schedule(fn,ms) {
    const id=++nextTimer;
    if (ms>0 && ms<=1000) queueMicrotask(fn);
    else if (ms>1000) timers.set(id,fn);
    return id;
  }
  const ctx = vm.createContext({
    console:{...console,warn:(...a)=>warnings.push(a.map(String).join(' '))},URL,URLSearchParams,structuredClone,
    localStorage:local,sessionStorage:storage(),document,location:loc,navigator:{onLine:true,userAgent:'vm'},
    indexedDB,performance,crypto:webcrypto,atob,btoa,TextEncoder,TextDecoder,Blob,AbortSignal,
    innerWidth:390,innerHeight:844,devicePixelRatio:1,history:{replaceState:noop},
    addEventListener:noop,removeEventListener:noop,scrollTo:noop,scrollBy:noop,focus:noop,alert:noop,
    setTimeout:schedule,clearTimeout:id=>timers.delete(id),setInterval:noop,
    clearInterval:noop,requestAnimationFrame:noop,cancelAnimationFrame:noop,queueMicrotask,
    matchMedia:()=>({matches:false,addEventListener:noop,addListener:noop}),
    fetch:async url=>{unexpected.push('fetch '+url);throw Error('unmocked fetch')},
    supabase:{createClient(url,key,options){
      if (options?.auth?.storageKey!==scope(AUTH)) unexpected.push('auth key '+options?.auth?.storageKey);
      return client;
    }}
  });
  ctx.window=ctx;
  const run=code=>vm.runInContext(code,ctx);
  for (const [filename,code] of scripts) vm.runInContext(code,ctx,{filename});
  await settle();
  async function tickCloud() {
    const id=run('giftaleCloudTimer'), flush=timers.get(id);
    assert.equal(typeof flush,'function','The first cloud save was not scheduled');
    timers.delete(id);
    await flush();
    await settle();
  }
  function isolated() {
    assert.deepEqual(unexpected,[]);
    for (const key of old) {
      assert.equal(local.getItem(key),'protected');
      assert(!local.writes.includes(key));
    }
  }
  return {run,ctx,local,remote,calls,writes,warnings,isolated,tickCloud,app:nodes.app,archives,reloaded:()=>reloaded};
}
const deadline=setTimeout(()=>{throw Error('Unfinished cloud integration test')},10000);
(async () => {
  const before=await boot({consent:false});
  assert.equal(before.run('giftaleBetaAccepted()'),false);
  // The intro hides every <nav>, including the beta links if they use that element.
  const betaLinks=before.app.innerHTML.match(/<div class="v2-beta" role="navigation" aria-label="β版のご案内">([\s\S]*?)<\/div>/);
  assert(betaLinks,'The title must keep beta links outside the hidden nav element');
  assert.match(betaLinks[1],/href="\.\/beta-rescue\/"/);
  if (origin==='https://giftale.games'){
    assert.match(betaLinks[1],/href="https:\/\/beta\.giftale\.games\/"/);
    assert(before.run('v2GoogleEnabled'));
    assert.match(before.app.innerHTML,/Googleで始める・つづきから/);
    assert.match(before.app.innerHTML,/β版と同じGoogleアカウント/);
    assert.equal(before.run('giftaleShareUrl()'),origin+'/');
  }else if(origin==='https://giftale-v2-check.poeticanvil18.chatgpt.site'){
    assert.equal(before.run('v2GoogleEnabled'),true);
    assert.match(before.app.innerHTML,/Googleで始める・つづきから/);
  }else{
    assert.equal(before.run('v2GoogleEnabled'),false);
    assert.doesNotMatch(before.app.innerHTML,/Googleで始める・つづきから/);
  }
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
  assert.equal(fresh.run('p.learning.talentRules'),4);
  assert.match(fresh.app.innerHTML,/はじまりの夜/);
  if (!fresh.remote.row) await fresh.tickCloud();
  assert.equal(fresh.remote.row?.user_id,USER);
  assert(fresh.calls.includes(PLAY));
  assert(!fresh.calls.includes(PERKS));
  assert(!fresh.run('pioneerVerified()'));
  assert.match(fresh.run('pioneerPage()'),/ゲストでプレイ中/);
  assert(!fresh.run('p.dawnRewardV1?.earned'));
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

  if(origin!=='https://giftale.games'&&fresh.run('typeof v2DevSelectSlot')==='function'){
    const id='01234567-abcd-4123-8123-0123456789ab';
    const original=fresh.local.dump();
    assert.match(fresh.run('v2DevResetButton()'),/開発用リセット/);
    assert.equal(fresh.run('v2DevSelectSlot("'+id+'")'),true);
    assert.equal(fresh.run('ACCOUNT_SAVE_KEY'),SAVE,'running page must retain its original slot');
    const reset=await boot({saved:original,rehearsalSlot:id,uid:OTHER});
    const scope=k=>'giftale-v2-dev-slot-'+id+':'+k;
    assert.equal(reset.run('ACCOUNT_SAVE_KEY'),scope(SAVE));
    assert.equal(reset.run('p.level'),1);
    assert.equal(reset.run('giftaleAccountOwner(accountSave)'),null);
    assert.equal(reset.local.getItem(scope(AUTH)),null);
    reset.run('giftaleNext(); giftaleNext(); giftaleConfirmGender("女")');
    await reset.run('giftaleGender("女")');await settle();
    if(!reset.remote.row)await reset.tickCloud();
    assert.equal(reset.remote.row.user_id,OTHER);
    assert.equal(JSON.parse(reset.local.getItem(scope(SAVE))).account.id,OTHER);
    for(const k of [SAVE,AUTH,MARKER])assert.equal(reset.local.getItem(k),original[k]);
    reset.isolated();
    assert.equal(fresh.run('v2DevSelectSlot("original")'),true);
    console.log('PASS: reset starts a new guest, separate cloud session and save, original preserved');
  }

  // Model the reload after signing in with an existing Google identity that
  // has beta perks and has never saved a v2 adventure. No guest sign-in here.
  const linked=await boot({saved:{[AUTH]:'simulated'},linked:true});
  assert.equal(linked.run('location.origin'),origin);
  assert(!linked.writes.some(w=>w.table===SAVES));
  linked.run('giftaleNext(); giftaleNext(); giftaleConfirmGender("女")');
  await linked.run('giftaleGender("女")');
  await settle();
  assert(linked.run('giftaleCloudReady'),linked.warnings.join('\n'));
  assert(linked.calls.includes(PERKS));
  assert(linked.run('pioneerVerified()'));
  assert.equal(linked.run('pioneerCount()'),6);
  assert.match(linked.run('pioneerPage()'),/黎明の開拓者/);
  assert.match(linked.run('pioneerPage()'),/始まりの星光/);
  assert(linked.run('pioneerOwned("hat",9001)'));
  assert(linked.run('giftaleAuraIds(p).includes(100)'));
  if (!linked.remote.row) await linked.tickCloud();
  const projected=linked.remote.row.payload;
  assert.equal(projected.edition,'giftale-v2');
  assert.equal(projected.account.id,USER);
  const progress=projected.characters[projected.activeCharacterId].progress;
  assert.equal(progress.level,1);
  assert.equal(progress.learning.talentRules,4);
  assert(progress.titleUnlocked.includes('tutorial-original-traveler'));
  assert(progress.titleUnlocked.includes('beta-dawn-pioneer'));
  assert.equal(progress.dawnRewardV1.earned,true);
  assert.deepEqual(JSON.parse(linked.local.getItem(SAVE)),projected);
  linked.isolated();
  if (html.includes('core/coop-online.js')){
    // Exercise the actual bundled friend menu and adapter in an isolated V2
    // session. No mock action should reach the old friend API or trial slots.
    const coop=await boot({saved:linked.local.dump(),cloud:linked.remote.row,linked:true,slot:'journey'});
    assert.equal(coop.run('ACCOUNT_SAVE_KEY'),SAVE);
    assert.equal(coop.run('friendEnabled()'),false);
    assert.equal(fresh.run('coopOnline.enabled()'),false);
    assert.equal(coop.run('coopOnline.enabled()'),false);
    const menu="friendPanelHTML({code:'FAKE',links:[]},'')";
    assert.doesNotMatch(coop.run(menu),/共闘の貸出設定/);
    coop.run("p.records['sky-tower']={count:1};p.level=11;save()");
    assert.equal(coop.run('coopOnline.enabled()'),true);
    assert.match(coop.run(menu),/共闘の貸出設定/);
    const ops=[];
    const fixture=coop.run("coopGuildBuild('wind-line',11)");
    assert.equal(fixture.learning.active.length,1);
    const visitor={name:'旅人',character:fixture,kind:'visitor',uid:'guest-1'};
    coop.ctx.fixtureRPC=async(name,{op,payload})=>{
      assert.equal(name,'giftale_v2_coop');
      ops.push(op);
      if(op==='roster_status')return {data:{started:true,version:'1',defaultVisibility:'off',members:[]}};
      if(op==='list'||op==='borrow'){
        assert.equal(payload.stage,'tower-party-003');
        return {data:{guests:[visitor],run:payload.run}};
      }
      return {data:{ok:true,state:'sent'}};
    };
    coop.run('giftaleCloudClient.rpc=fixtureRPC');
    const result=await coop.run(`(async()=>{
      const id=dungeonIds.indexOf('tower-party-003');
      const options=await coopOnline.list(id),loan=await coopOnline.borrow(id,options);
      await coopOnline.finish(loan.run,'clears');
      return coopOnline.request(loan.run,loan.guests[0].uid);
    })()`);
    assert.equal(result.state,'sent');
    assert.deepEqual(ops,['list','borrow','finish','request_from_run']);
    coop.isolated();

    // Run the same operations through the party UI and the battle checkpoint.
    ops.length=0;
    coop.run(`(()=>{
      p.giftaleIntro='done';screen='dungeon';
      p.level=3;learningAdvance(p.learning,p.level);
      p.records={'grass-cave':{},'pack-forest':{}};
      p.companion={...companionCandidates()[0],joined:3,journeyRole:'apprentice'};
      p.level=11;learningAdvance(p.learning,p.level);
      p.records['sky-tower']={count:1};
      p.learningDeck=p.learning.spells.slice(0,6).map(s=>s.id);
      p.tutorialCompleteV2=true;
      p.guideSeen={home:true,battle:true,dungeon:true};
      save();
      start(dungeonIds.indexOf('tower-party-003'));
    })()`);
    await settle();
    assert.equal(coop.run('screen'),'friendParty');
    assert.equal(coop.run('friendParty.guide'),'intro');
    assert.equal(coop.run('friendParty.loading'),false);
    assert.match(coop.app.innerHTML,/ほかの冒険者と共闘/);
    assert.equal(coop.run('friendParty.options.length'),5);
    assert.equal(coop.run('friendParty.options[2].kind'),'visitor');
    coop.run('coopIntroDone()');
    assert.match(coop.app.innerHTML,/他のプレイヤーの冒険者[\s\S]*data-kind="visitor"[\s\S]*ギルド冒険者（NPC）[\s\S]*data-kind="guild"/);
    coop.run('coopDetail(2)');
    assert.match(coop.app.innerHTML,/得意な魔法/);
    coop.run('coopToggle(2)');
    assert.equal(coop.run('coopPartyValid(friendParty)'),true);
    await coop.run('coopPartyStart()');
    assert.equal(coop.run('screen'),'battle');
    assert.equal(coop.run('b.party[2].coopKind'),'visitor');
    assert.equal(coop.run('!!b.coopRun'),true);
    assert.equal(coop.run('battleOwners().length'),2);
    assert.equal(coop.run('p.guideSeen.coopIntro && p.guideSeen.coopDetail'),true);
    assert.equal(coop.run('p.guideSeen.coopTurn'),undefined);
    coop.run('partySelect(2)');
    assert.equal(coop.run('p.guideSeen.coopTurn'),true);
    assert.equal(coop.run('b.actor'),2);
    await coop.run('giftaleCloudFlush()');
    const restored=await boot({saved:coop.local.dump(),cloud:coop.remote.row,linked:true,slot:'journey'});
    assert.equal(restored.run('screen'),'battle');
    assert.equal(restored.run('b.party[2].coopKind'),'visitor');
    assert.equal(restored.run('b.coopRun'),coop.run('b.coopRun'));
    assert.equal(restored.run('b.actor'),2);
    assert.equal(restored.run('p.guideSeen.coopTurn'),true);
    restored.ctx.fixtureRPC=coop.ctx.fixtureRPC;
    restored.run('giftaleCloudClient.rpc=fixtureRPC');
    // Keep the result queued in the DOM stub and invoke the normal victory handler.
    restored.run('guideOpen=true;end(true)');
    await settle();
    assert.equal(restored.run('screen'),'dungeon');
    assert.equal(restored.run('!!p.records["tower-party-003"]'),true);
    assert.equal(restored.run('accountSave.coopPending?.length'),0);
    const reply=await restored.run('coopOnline.request(b.coopRun,b.party[2].friendUid)');
    assert.equal(reply.state,'sent');
    assert.deepEqual(ops,['roster_status','list','borrow','finish','request_from_run']);
    restored.isolated();
    coop.isolated();
    console.log('PASS V2 visitor selection, first turn, battle resume, tower clear and friend request');
  }
  const returning=await boot({saved:linked.local.dump(),cloud:linked.remote.row,linked:true});
  assert(returning.calls.includes(PERKS));
  assert(returning.run('pioneerVerified()'));
  assert.equal(returning.run('p.titleUnlocked.filter(t=>t==="beta-dawn-pioneer").length'),1);
  assert(returning.run('pioneerOwned("aura",9001)'));
  returning.isolated();
  // A cold, offline start cannot deny unverified cosmetics.
  const offline=await boot({consent:false});
  assert.equal(offline.run('storyWardrobeNormalize({hat:9001}).hat'),9001);
  assert(offline.run('p.avatarAppearance={aura:9001};p.auraUnlocked=[9001,100];giftaleMigrateAuraOwnership();p.avatarAppearance.aura===9001&&p.auraUnlocked.includes(100)'));
  offline.isolated();

  const opt={saved:fresh.local.dump(),cloud:fresh.remote.row};
  for(const slot of ['arts','talents','journey']){
    const reopened=await boot({...opt,slot});
    assert.equal(reopened.run('ACCOUNT_SAVE_KEY'),SAVE);
    assert.equal(reopened.run('p.avatarName'),'星の旅人');
    assert.equal(reopened.run('giftaleCloudReady'),true);
    reopened.isolated();
  }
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
  console.log('V2 cloud: title, guest, first Google save and perks, isolated keys, sessions, remote restore, record/reload, stale revision, fetch failure and owner mismatch passed.');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>clearTimeout(deadline));
