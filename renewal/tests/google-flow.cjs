// Run against a built client. Every navigation loads its actual scripts into a fresh,
// offline VM. Only the fake browser stores and fake Supabase persist across reloads.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const [root, ...args]=process.argv.slice(2);
if(!root)throw Error('Usage: node renewal/tests/google-flow.cjs <dist> [origin] [--simulate-enabled]');
const origin=new URL(args.find(x=>!x.startsWith('--'))||'https://giftale-v2-check.poeticanvil18.chatgpt.site/').origin;
const simulate=args.includes('--simulate-enabled');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const html=read('index.html'),scripts=[];
for(const [,attrs,body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
 const src=attrs.match(/\bsrc=["']([^"']+)/i)?.[1]?.split('?')[0];
 if(src&&(/^(?:https?:)?\/\//.test(src)||/(?:^|\/)supabase(?:\.min)?\.js$/.test(src)))continue;
 scripts.push(new vm.Script(src?read(src):body,{filename:src||'inline'}));
}
const SAVE='giftale-v2-save-v1',MAIN='giftale-v2-auth-v1',TEMP='giftale-v2-switch-auth-v1';
const MARKER='giftale-v2-cloud-marker',CONSENT='giftale-v2-consent-v1';
const SAVES='giftale_v2_saves',PLAY='giftale_v2_play_sessions',FUNNEL='giftale_v2_funnel';
const USER='00000000-0000-4000-8000-000000000101',GUEST='00000000-0000-4000-8000-000000000102';
const SID='00000000-0000-4000-8000-000000000201';
const protectedKeys=['giftale-map-save-v1','giftale-arts-save-v1','giftale-talents-save-v1','giftale-journey-save-v7','giftale-renewal-save-v1',
 'magic-rpg-auto-learning-v1','magic-rpg-auto-learning-legacy-v1','giftale-dev-auth-v1','giftale-dev-cloud-marker',
 'giftale-oauth-pending-v2','giftale-oauth-restore','giftale-switch-auth-v1'];
const noop=()=>{},settle=()=>new Promise(resolve=>setImmediate(resolve));
const violations=[];
function storage(){
 const map=new Map(protectedKeys.map(k=>[k,'unchanged']));
 function check(k){if(protectedKeys.includes(k))violations.push('Modified '+k)}
 return {get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,
  setItem(k,v){check(k);map.set(k,String(v))},removeItem(k){check(k);map.delete(k)}};
}
function node(tag=''){
 const selectors=new Map();
 return {tag,children:[],innerHTML:'',textContent:'',dataset:{},style:{setProperty:noop,removeProperty:noop},
  classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},setAttribute:noop,removeAttribute:noop,
  addEventListener:noop,removeEventListener:noop,showModal:noop,close:noop,focus:noop,remove:noop,
  append(...xs){this.children.push(...xs)},appendChild(x){this.append(x)},replaceChildren(...xs){this.children=xs},
  querySelector(q){if(!/^\[data-/.test(q))return null;if(!selectors.has(q))selectors.set(q,node());return selectors.get(q)},
  querySelectorAll(q){return this.children.filter(c=>c.tag===q)}};
}
function session(id,google=true){
 const identities=google?[{id:'google-'+id,provider:'google',email:'test@example.invalid'}]:[];
 return {user:{id,is_anonymous:!google,identities},refresh_token:'fixture-'+id,
   access_token:'mock.'+Buffer.from(JSON.stringify({session_id:SID})).toString('base64url')+'.mock'};
}
function browser({consent=true,perks=false}={}){
 const local=storage(),tab=storage(),backups=new Map(),rows=new Map(),writes=[],redirects=[];
 if(origin!=='https://giftale.games')tab.setItem('giftale-v2-google-test','ready');
 if(consent)local.setItem(CONSENT,'accepted');
 const get=k=>JSON.parse(local.getItem(k)),put=(k,x)=>local.setItem(k,JSON.stringify(x));
 const fail={};
 function client(url,key,{auth:{storageKey:k}}){
  if(k!==MAIN&&k!==TEMP)violations.push('Wrong auth key '+k);
  const redirect=(type,auth)=>{redirects.push({type,k,provider:auth.provider,to:auth.options.redirectTo});return {data:{}}};
  return {
   auth:{onAuthStateChange:noop,stopAutoRefresh:noop,
    signInWithOAuth:async input=>redirect('switch',input),linkIdentity:async input=>redirect('link',input),
    getSession:async()=>({data:{session:get(k)}}),getUser:async()=>({data:{user:get(k)?.user}}),
    async signInAnonymously(){const s=session(GUEST,false);put(k,s);return {data:{user:s.user,session:s}}},
    async setSession(tokens){
     const s=get(TEMP);
     if(k!==MAIN||!s||tokens.refresh_token!==s.refresh_token||tokens.access_token!==s.access_token)throw Error('Unexpected session');
     put(MAIN,s);return {data:{user:s.user,session:s}};
    }},
   async rpc(name){if(!name.startsWith('giftale_v2_'))violations.push(name);return {data:name==='giftale_v2_perks'&&perks}},
   from(table){
    if(![SAVES,PLAY,FUNNEL].includes(table))violations.push(table);
    const filters={};
    let row;
    return {select(){return this},eq(name,value){filters[name]=value;return this},
     insert(value){row=value;return this},update(value){row=value;return this},
     async upsert(value){if(table===SAVES)violations.push('Unconditional save');return {data:value}},
     async single(){return this.maybeSingle()},
     async maybeSingle(){
      if(table===PLAY)return {data:{session_id:SID}};
      const id=filters.user_id||row?.user_id;
      if(!id||id!==get(k)?.user?.id)throw Error('Unexpected owner');
      if(fail.read)return {error:Error('Offline')};
      if(row){
       if(k!==MAIN||filters.revision!==rows.get(id)?.revision)throw Error('Unexpected writer');
       writes.push(id);rows.set(id,structuredClone(row));
      }
      return {data:structuredClone(rows.get(id)||null)};
     }};
   }
  };
 }
 const success=result=>{const req={result};queueMicrotask(()=>req.onsuccess());return req};
 const indexedDB={open(){return success({close:noop,transaction(){
  const tx={objectStore:()=>({getAll:()=>success([...backups.values()]),get:k=>success(backups.get(k)),
   put(r){backups.set(r.key,r);return success(r.key)}})};
  setImmediate(()=>tx.oncomplete());return tx;
 }})}};
 async function boot(){
  const location=new URL('/',origin),nodes=Object.fromEntries([...html.matchAll(/\sid="([\w-]+)"/g)].map(m=>[m[1],node()]));
  if(nodes['giftale-game-script'])nodes['giftale-game-script'].src=origin+'/game.js?v=mock';
  const document={...node(),head:node(),body:node(),documentElement:node(),referrer:'',visibilityState:'visible',
   getElementById:id=>nodes[id]||null,createElement:node};
  let reloads=0;location.reload=()=>reloads++;
  const ctx=vm.createContext({URL,URLSearchParams,structuredClone,document,location,localStorage:local,sessionStorage:tab,
   indexedDB,performance,crypto:webcrypto,atob,btoa,TextEncoder,TextDecoder,Blob,AbortSignal,history:{replaceState:noop},
   navigator:{onLine:true,userAgent:'vm'},innerWidth:390,innerHeight:844,devicePixelRatio:1,
   confirm:()=>true,alert:noop,addEventListener:noop,removeEventListener:noop,scrollTo:noop,scrollBy:noop,focus:noop,
   setTimeout(fn,ms){if(ms>0&&ms<=1000)queueMicrotask(fn)},clearTimeout:noop,setInterval:noop,clearInterval:noop,
   requestAnimationFrame:noop,cancelAnimationFrame:noop,queueMicrotask,matchMedia:()=>({matches:false,addEventListener:noop,addListener:noop}),
   fetch:async()=>{violations.push('Unexpected fetch');throw Error('No network')},supabase:{createClient:client}});
  ctx.window=ctx;
  for(const script of scripts)script.runInContext(ctx);
  if(simulate)ctx.v2GoogleEnabled=true;
  else assert.equal(ctx.v2GoogleEnabled,true,'Build must enable Google on the requested origin');
  const run=cmd=>vm.runInContext(cmd,ctx);
  await run('giftaleCloudInitTask');await settle();
  const controls=()=>nodes.app.children.at(-1)?.children||[];
  const click=async label=>{
   const button=controls().find(c=>c.tag==='button'&&c.textContent===label);
   assert(button,'No '+label+' in '+controls().map(c=>c.textContent).join(', '));
   await button.onclick();await settle();
  };
  return {run,click,controls,document,app:nodes.app,reloaded:()=>reloads>0};
 }
 async function begin(page,link=false){
  const type=link?'link':'switch';
  await page.run(link?'giftaleBeginLink("link")':'giftaleGoogleRestore()');
  assert.deepEqual(redirects.at(-1),{type,k:link?MAIN:TEMP,provider:'google',to:origin+'/'});
  assert.equal(page.run('giftaleAuthFlow().mode'),type);
 }
 async function draw(page){
  if(page.run("introStep==='title'"))page.run('giftaleNext()');
  assert.equal(page.run('introStep'),'concept');
  page.run('giftaleNext();giftaleConfirmGender("女")');
  await page.run('giftaleGender("女")');await settle();
  assert.equal(page.run('giftaleCloudReady'),true);
  await page.run('giftaleCloudFlush()');
  assert.equal(get(SAVE).account.id,get(MAIN).user.id);
 }
 return {boot,begin,draw,local,tab,get,put,rows,writes,redirects,backups,fail};
}
if(require.main!==module){
 module.exports={browser,session,SAVE,MAIN,TEMP,MARKER,CONSENT,USER,GUEST,violations};
}else{
const deadline=setTimeout(()=>{throw Error('Google flow timed out')},15000);
(async()=>{
 const denied=browser({consent:false}),title=await denied.boot();
 if(!simulate)assert.match(title.app.innerHTML,/giftaleGoogleRestore\(/);
 await title.run('giftaleGoogleRestore()');
 const dialog=title.document.body.children.find(c=>c.className?.includes('giftale-beta-consent'));
 assert(dialog);dialog.querySelector('[data-close]').onclick();
 assert.equal(denied.get(MAIN),null);assert.equal(denied.redirects.length,0);
 assert.equal(title.run('giftaleRestorePending()'),false);

 // Google's first return should not create a save until explicit consent and the draw.
 const first=browser({perks:{traveler:true,dawn:true,claimed:[]}}),entry=await first.boot();
 assert.equal(entry.run('introStep'),'title');
 await first.begin(entry);
 first.put(TEMP,session(USER));
 const initial=await first.boot();
 assert.equal(first.get(MAIN),null);assert.equal(first.writes.length,0);
 await initial.click('新版を始める');
 assert(!initial.reloaded(),'New adventure must open the tutorial without reloading the title');
 assert.equal(first.get(MAIN).user.id,USER);assert.equal(first.get(TEMP),null);
 assert.equal(initial.run('giftaleRestorePending()'),false);
 assert.equal(initial.run('screen'),'intro');
 assert.equal(initial.run('introStep'),'concept');
 assert.match(initial.app.innerHTML,/冒険へ/);
 assert.doesNotMatch(initial.app.innerHTML,/giftale-main-start/);
 assert.equal(first.writes.length,0);
 await first.draw(initial);
 const adventure=first.rows.get(USER),id=adventure.payload.activeCharacterId;
 assert.equal(adventure.payload.characters[id].progress.level,1);
 assert.equal(adventure.payload.characters[id].progress.learning.talentRules,4);
 assert.equal(adventure.payload.edition,'giftale-v2');
 assert.equal(adventure.payload.account.id,USER);
 assert.match(initial.run('pioneerHomeCard()'),/引き継ぎ済み 3 件/);
 assert.equal(initial.run('pioneerItems(pioneerState()).map(item=>item[0]).join(",")'),'原初の旅人,黎明の開拓者,始まりの星光');

 // A manual refresh before the draw must resume the introduction, not reopen OAuth.
 const refresh=browser();await refresh.begin(await refresh.boot());
 refresh.put(TEMP,session(USER));
 const accepted=await refresh.boot();await accepted.click('新版を始める');
 const continued=await refresh.boot();
 assert.equal(continued.run('introStep'),'concept');
 assert.equal(refresh.writes.length,0);
 continued.run('giftaleNext()');
 assert.equal(continued.run('introStep'),'gender');
 assert.equal((await refresh.boot()).run('introStep'),'gender');
 assert.equal(refresh.writes.length,0);

 // New device, same Google identity. Require a confirmation before switching sessions.
 for(const outcome of ['confirm','cancel','offline','denied','wrong owner','different edition']){
  const x=browser();x.rows.set(USER,structuredClone(adventure));
  await x.begin(await x.boot());const before=x.local.getItem(SAVE);
  if(outcome!=='denied')x.put(TEMP,session(USER));
  if(outcome==='offline')x.fail.read=true;
  if(outcome==='wrong owner')x.rows.get(USER).payload.account.id=GUEST;
  if(outcome==='different edition')delete x.rows.get(USER).payload.edition;
  const callback=await x.boot();
  assert.equal(x.get(MAIN),null);assert.equal(x.local.getItem(SAVE),before);
  if(outcome==='confirm'){
   assert(callback.controls().some(c=>c.textContent.includes('Lv.1')));
   const updated=x.rows.get(USER);updated.revision++;updated.payload.characters[id].progress.level=7;
   await callback.click('この冒険に切り替える');
   assert.equal(x.get(MAIN).user.id,USER);assert.deepEqual(x.get(SAVE),updated.payload);
   assert.deepEqual(x.get(MARKER),{user:USER,revision:updated.revision});
   const resumed=await x.boot();assert.equal(resumed.run('p.level'),7);
   // The remote level changed after the prompt. Boot learns the missing levels
   // while retaining all original talents, eligible arts and starting spells.
   const beforeLevelUp=adventure.payload.characters[id].progress.learning;
   const current=x.get(SAVE).characters[id].progress.learning;
   for(const key of ['seed','talentRules','active','talents','formTalents','artTalents','arts']){
    assert.deepEqual(current[key],beforeLevelUp[key],key);
   }
   assert.equal(current.processedLevel,7);
   assert(current.spells.length>beforeLevelUp.spells.length);
   for(const spell of beforeLevelUp.spells)assert.deepEqual(current.spells.find(s=>s.id===spell.id),spell);
  }else{
   if(outcome!=='cancel')assert(!callback.controls().some(c=>c.textContent==='この冒険に切り替える'));
   await callback.click('元の冒険に戻る');
   assert.equal(x.get(MAIN),null);assert.equal(x.local.getItem(SAVE),before);
  }
  assert(callback.reloaded());assert.equal(callback.run('giftaleRestorePending()'),false);
  assert.equal(x.get(TEMP),null);assert.equal(x.writes.length,0);
 }

 // A guest can opt into a different existing adventure. The original stays intact.
 const switching=browser();switching.rows.set(USER,structuredClone(adventure));
 const guest=await switching.boot();await switching.draw(guest);await switching.begin(guest);
 const archived=switching.local.getItem(SAVE),prior=switching.rows.get(GUEST);
 switching.put(TEMP,session(USER));
 const prompt=await switching.boot();
 assert.equal(switching.get(MAIN).user.id,GUEST);
 await prompt.click('この冒険に切り替える');
 assert(prompt.reloaded());
 assert.equal(switching.get(MAIN).user.id,USER);assert.deepEqual(switching.get(SAVE),adventure.payload);
 assert.deepEqual(switching.rows.get(GUEST),prior);assert(!switching.writes.includes(USER));
 assert([...switching.backups.values()].some(item=>item.raw===archived));

 for(const outcome of ['linked','cancel','missing destination']){
  const x=browser(),page=await x.boot();await x.draw(page);
  const source=x.get(SAVE);assert.equal(source.account.id,GUEST);
  await x.begin(page,outcome!=='missing destination');
  const count=x.writes.length;
  if(outcome==='linked')x.put(MAIN,session(GUEST));
  if(outcome==='missing destination')x.put(TEMP,session(USER));
  const callback=await x.boot();
  if(outcome!=='linked'){
   assert(!callback.controls().some(c=>c.textContent==='新版を始める'));
   await callback.click('元の冒険に戻る');
  }
  assert(callback.reloaded(),outcome);assert.equal(callback.run('giftaleRestorePending()'),false);
  assert.equal(x.writes.length,count);assert.equal(x.get(MAIN).user.id,GUEST);
  assert.equal(x.get(MAIN).user.is_anonymous,outcome!=='linked');
  assert.equal(x.get(SAVE).activeCharacterId,source.activeCharacterId);
  assert.deepEqual(x.get(SAVE).characters[source.activeCharacterId].progress.learning,
   source.characters[source.activeCharacterId].progress.learning);
  assert.equal(x.get(SAVE).account.id,GUEST);assert(x.backups.size>0);
 }
 assert.deepEqual(violations,[]);
 console.log('PASS: isolated Google consent, first save, confirmed restore, cancellation, offline and ownership checks, guest link and protected keys at '+origin+(simulate?' (Google button simulated)':''));
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>clearTimeout(deadline));
}
