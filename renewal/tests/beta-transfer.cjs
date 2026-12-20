// Offline integration test using synthetic browser storage and Google callbacks.
// Builds both clients locally. Optionally pass a built release directory.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const vm=require('node:vm'),noop=()=>{};

const official='https://giftale.games',rescue=official+'/beta-rescue/play/',beta='https://beta.giftale.games/';
const user='00000000-0000-4000-8000-000000000101',other='00000000-0000-4000-8000-000000000102',sid='00000000-0000-4000-8000-000000000201';
const slot='magic-rpg-auto-learning-v1',marker='giftale-dev-cloud-marker',main='giftale-dev-auth-v1',pending='giftale-oauth-pending-v2',temp='giftale-switch-auth-v1';
const untouched={'giftale-v2-save-v1':'formal','giftale-v2-auth-v1':'formal-auth','giftale-map-save-v1':'trial'};
function session(id,google=false){
 const identities=google?[{id:'test-identity',provider:'google',email:'guest@example.invalid'}]:[];
 return {user:{id,is_anonymous:!google,identities},access_token:'mock.'+Buffer.from(JSON.stringify({session_id:sid})).toString('base64url')+'.mock',refresh_token:'test'};
}
// Only a server-side row is shared. No web storage moves between origins.
function mockSDK(){
 window.supabase={createClient(url,key,{auth:{storageKey:k}}){
  const session=()=>JSON.parse(localStorage.getItem(k));
  return {auth:{
   async getSession(){return {data:{session:session()}}},
   async getUser(){return {data:{user:session()?.user}}},
   async setSession(tokens){
    const src=JSON.parse(localStorage.getItem('giftale-switch-auth-v1'));
    if(k!=='giftale-dev-auth-v1'||src.access_token!==tokens.access_token||src.refresh_token!==tokens.refresh_token)throw Error('Invalid transfer');
    localStorage.setItem(k,JSON.stringify(src));return {data:src};
   },
   async signInAnonymously(){return window.fixture({op:'new guest'})},
   async linkIdentity(arg){return window.fixture({op:'link',k,...arg})},
   async signInWithOAuth(arg){return window.fixture({op:'restore',k,...arg})},
   stopAutoRefresh(){}
  },async rpc(){return {data:false}},
  from(table){
   const filters={};let value;
   const read=()=>window.fixture({op:'database',uid:session()?.user.id,table,filters,value});
   return {select(){return this},eq(k,v){filters[k]=v;return this},maybeSingle:read,single:read,
    update(row){value=row;return this},insert(){return window.fixture({op:'insert'})},
    upsert(row){value=row;return read()}};
  }};
 }};
}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'giftale-transfer-'));
const root=process.argv[2]?path.resolve(process.argv[2]):path.join(tmp,'release');
function storage(initial={}) {
  const data = new Map(Object.entries(initial));
  const writes = [];
  return {writes, getItem:k=>data.get(k) ?? null, setItem(k,v){ writes.push(k); data.set(k,String(v)) },
    get length(){return data.size}, key:i=>[...data.keys()][i], removeItem(k){writes.push(k);data.delete(k)},
    dump:()=>Object.fromEntries(data)};
}
function element(tag='') {
 const children=[],selectors={};
 return {tag,children,dataset:{},style:{setProperty:noop,removeProperty:noop},classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
  innerHTML:'',textContent:'',setAttribute:noop,removeAttribute:noop,addEventListener:noop,removeEventListener:noop,
  append(...xs){children.push(...xs)},appendChild(x){children.push(x)},replaceChildren(...xs){children.splice(0,children.length,...xs)},
  remove:noop,showModal:noop,close:noop,focus:noop,
  querySelector:q=>q.startsWith('[data-')?(selectors[q]??=element('button')):null,querySelectorAll:q=>children.filter(x=>x.tag===q)};
}
const active=a=>a.characters[a.activeCharacterId].progress;
const memory=(initial={})=>({local:storage(initial),tab:storage(),snapshots:new Map()});
const settle=()=>new Promise(ok=>setImmediate(ok));
function sandbox(account){
 let onArchive;
 const errors=[],redirects=[],alerts=[],writes=[],claims=[];
 let row={payload:structuredClone(account),revision:5};
 function fixture(arg){
  const {op,uid,table,filters,value}=arg;
  if(op==='link'||op==='restore'){redirects.push(arg);return {data:{}}}
  if(op==='database'){
   if(table==='giftale_funnel')return {data:{}};
   if(table==='giftale_play_sessions'&&uid===user&&(!value||value.user_id===uid)){
    if(value)claims.push(uid);
    return {data:{session_id:sid}};
   }
   if(table==='giftale_saves'&&uid&&filters.user_id===uid){
    if(!value)return {data:uid===user?structuredClone(row):null};
    if(uid===user&&value.payload.account.id===uid&&value.revision===row.revision+1&&filters.revision===row.revision){
     writes.push(value.revision);row=structuredClone(value);return {data:{revision:value.revision}};
    }
   }
  }
  errors.push('Unexpected operation '+op+' '+(table||''));throw Error(errors.at(-1));
 }
 async function open(url,{local,tab,snapshots}){
  const dir=url.startsWith(beta)?path.join(tmp,'beta'):path.join(root,'beta-rescue/play');
  const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
  const html=read('index.html');
  const nodes=Object.fromEntries([...html.matchAll(/\sid="([\w-]+)"/g)].map(m=>[m[1],element()]));
  const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>({getAttribute:()=>m[1]}));
  nodes['beta-scripts'].content={querySelectorAll:()=>scripts};
  nodes['giftale-game-script'].src='game.js';
  const document={...element(),visibilityState:'visible',referrer:'',body:element(),head:element(),
   documentElement:element(),getElementById:id=>nodes[id]||null,createElement:element,createTextNode:s=>s};
  let reloaded=false;
  const location=new URL(url);location.reload=()=>{reloaded=true};
  const ctx=vm.createContext({document,localStorage:local,sessionStorage:tab,location,URL,URLSearchParams,fixture,
   crypto:require('node:crypto').webcrypto,structuredClone,history:{replaceState:noop},innerWidth:390,innerHeight:844,
   performance,atob,btoa,TextEncoder,TextDecoder,Blob,navigator:{userAgent:'vm',onLine:true},
   setTimeout:noop,clearTimeout:noop,setInterval:noop,clearInterval:noop,requestAnimationFrame:noop,cancelAnimationFrame:noop,
   focus:noop,alert:s=>alerts.push(s),queueMicrotask,addEventListener:noop,removeEventListener:noop,scrollTo:noop,scrollBy:noop,
   matchMedia:()=>({matches:false,addEventListener:noop,addListener:noop})});
  ctx.window=ctx;
  const run=(s,filename)=>vm.runInContext(s,ctx,{filename:filename||'mock'});
  const append=document.body.append;
  function load(el){
   if(el.tag!=='script'){append(el);return}
   const file=el.src.split('?')[0];
   try{
    if(file.startsWith('https://cdn.jsdelivr.net/'))run('('+mockSDK.toString()+')()');
    else run(read(file),file);
    if(file==='storage/account.js'){
     ctx.giftaleRecoveryDB=async()=>({close:noop,transaction(){
      const tx={abort(){tx.onabort()},objectStore(){return store}};
      const jobs=[];
      const request=fn=>{const req={};jobs.push(()=>{req.result=fn();req.onsuccess()});return req};
      const store={get:k=>request(()=>snapshots.get(k)),getAll:()=>request(()=>{onArchive?.();return [...snapshots.values()]}),
       add:item=>request(()=>{assert(!snapshots.has(item.key));snapshots.set(item.key,item)}),
       put:item=>request(()=>snapshots.set(item.key,item))};
      queueMicrotask(()=>{while(jobs.length)jobs.shift()();tx.oncomplete()});
      return tx;
     }});
    }
    el.onload();
   }catch(e){errors.push(e.stack.slice(0,360));el.onerror()}
  }
  document.body.append=nodes['giftale-game-script'].replaceWith=load;
  await run(html.match(/<script>([\s\S]+?)<\/script><\/body>/)[1]);
  await settle();
  assert.deepEqual(errors,[]);
  const controls=()=>[...document.body.children,...nodes.app.children].flatMap(c=>c.children||[]);
  const click=async title=>{
   const control=controls().find(c=>c.textContent===title);
   assert(control,'Missing '+title+' '+controls().map(c=>c.textContent).join('/'));
   await control.onclick();await settle();
  };
  return {run,click,ctx,document,nodes,reloaded,controls};
 }
 return {open,claims,writes,alerts,redirects,errors,set onArchive(fn){onArchive=fn},get row(){return row},set row(r){row=r}};
}
const saved=(a,sessionInfo=session(user))=>memory({...untouched,[slot]:JSON.stringify(a),[slot+'-backup']:'prior-version',
 [marker]:JSON.stringify({user,revision:5}),[main]:JSON.stringify(sessionInfo),'giftale-beta-terms-v2':'accepted'});
async function beginLink(server,src){
 const page=await server.open(rescue,src);
 assert(page.run('giftaleCloudReady'),page.nodes.app.textContent);
 await page.run('giftaleAccountDialog()');
 await page.click('今の冒険をGoogleに連携');
 const flow=JSON.parse(src.local.getItem(pending));
 assert.equal(flow.sourceRevision,server.row.revision);
 assert.equal(server.redirects[0]?.options.redirectTo,rescue);
 assert.equal(server.redirects[0].op,'link');assert.equal(server.redirects[0].k,main);
 assert.equal(server.redirects[0].provider,'google');
}
async function beginRestore(server){
 const dst=memory(),first=await server.open(beta,dst);
 assert.equal(dst.local.getItem(main),null);
 for(const k of Object.keys(untouched))assert.equal(dst.local.getItem(k),null);
 await first.run('giftaleGoogleRestore()');
 first.document.body.children.find(c=>c.className==='guide-dialog giftale-beta-consent').querySelector('[data-accept]').onclick();
 await settle();
 const redirect=server.redirects.at(-1);
 assert.equal(redirect?.options.redirectTo,beta);
 assert.equal(redirect.provider,'google');assert.equal(redirect.op,'restore');assert.equal(redirect.k,temp);
 dst.local.setItem(temp,JSON.stringify(session(user,true)));
 return dst;
}
async function transfer(account){
 const server=sandbox(account),src=saved(account);
 await beginLink(server,src);
 src.local.setItem(main,JSON.stringify(session(user,true)));
 const returned=await server.open(rescue+'?code=test',src);
 assert(returned.reloaded);
 assert(server.alerts.some(m=>m.includes('Google連携が完了')));
 const linked=JSON.parse(src.local.getItem(slot));
 assert.equal(linked.account.id,user);assert.equal(linked.activeCharacterId,account.activeCharacterId);
 assert.equal(active(linked).level,14);assert.equal(active(linked).learning.seed,12345);
 for(const [k,v] of Object.entries(untouched))assert.equal(src.local.getItem(k),v);
 assert([...src.snapshots.values()].some(x=>x.key.includes('-beta-rescue-')&&x.raw===JSON.stringify(account)));
 const dst=await beginRestore(server);
 const callback=await server.open(beta+'?code=test',dst);
 assert.equal(dst.local.getItem(main),null);
 assert(callback.controls().some(c=>c.textContent.includes('テストの旅人 Lv.14')));
 await callback.click('この冒険に切り替える');
 assert.equal(JSON.parse(dst.local.getItem(main)).user.id,user);assert.equal(dst.local.getItem(temp),null);
 const restored=JSON.parse(dst.local.getItem(slot));
 assert.equal(restored.activeCharacterId,account.activeCharacterId);assert.equal(restored.account.id,user);
 assert.deepEqual(active(restored).learning,active(linked).learning);
 assert.equal(active(restored).level,14);assert.equal(active(restored).xp,12);
 assert.deepEqual(server.errors,[]);
 const resumed=await server.open(beta,dst);
 assert(resumed.run('giftaleCloudReady'));
 assert.equal(resumed.run('p.level'),14);
 assert.equal(resumed.run('p.learning.seed'),12345);
 assert.equal(src.local.getItem(slot),JSON.stringify(linked));
 assert.deepEqual(server.errors,[]);
}
async function rejection(account){
 for(const reason of ['expired','different session','other owner','changed character','changed seed','missing','older','newer','wrong edition']){
  const source=saved(account,reason==='expired'?null:session(reason==='different session'?other:user));
  const server=sandbox(account),row=server.row;
  if(reason==='other owner')row.payload.account.id=other;
  if(reason==='changed character'){
   row.payload.characters.new=row.payload.characters[row.payload.activeCharacterId];row.payload.activeCharacterId='new';
  }
  if(reason==='changed seed')active(row.payload).learning.seed++;
  if(reason==='missing')server.row=null;
  if(reason==='older')row.revision--;
  if(reason==='newer')row.revision++;
  if(reason==='wrong edition')row.payload.edition='giftale-v2';
  const before=source.local.dump(),view=await server.open(rescue,source);
  assert(!view.run('window.giftaleCloudReady'),reason);
  if(reason==='newer'){
   source.local.setItem(main,JSON.stringify(session(other)));
   await view.click('この端末でプレイを再開');
  }
  for(const key of [slot,slot+'-backup',marker,...Object.keys(untouched)]){
   assert.equal(source.local.getItem(key),before[key],reason+' changed '+key);
   assert(!source.local.writes.includes(key),reason+' touched '+key);
  }
  assert.deepEqual(server.errors,[],reason);
  assert.deepEqual(server.redirects,[],reason);
  assert.deepEqual(server.claims,[],reason);
  assert.deepEqual(server.writes,[],reason);
 }
}
async function interrupted(account){
 for(const reason of ['cancel','changed identity','changed revision','changed seed','session changed while archiving','wrong edition']){
  const server=sandbox(account),src=saved(account);
  await beginLink(server,src);
  const before=src.local.dump(),claims=server.claims.length,writes=server.writes.length;
  if(reason!=='cancel')src.local.setItem(main,JSON.stringify(session(reason==='changed identity'?other:user,true)));
  if(reason==='changed revision')server.row.revision++;
  if(reason==='session changed while archiving')server.onArchive=()=>src.local.setItem(main,JSON.stringify(session(other)));
  if(reason==='changed seed')active(server.row.payload).learning.seed++;
  if(reason==='wrong edition')server.row.payload.edition='giftale-v2';
  const returned=await server.open(rescue+(reason==='cancel'?'#error=access_denied':'?code=mock'),src);
  assert(!returned.reloaded,reason+' unexpectedly installed the callback');
  assert(!server.alerts.some(s=>s.includes('Google連携が完了')),reason);
  for(const k of [slot,slot+'-backup',marker,...Object.keys(untouched)])assert.equal(src.local.getItem(k),before[k],reason+' touched '+k);
  if(reason==='cancel'){
   await returned.click('元の冒険に戻る');
   assert.equal(src.local.getItem(pending),null);
   assert.equal(src.local.getItem(slot),before[slot]);
  }
  assert.equal(server.claims.length,claims,reason);
  assert.equal(server.writes.length,writes,reason);
  assert.deepEqual(server.errors,[],reason);
 }
}
async function refusedRestore(account){
 for(const reason of ['no data','wrong edition','owner changed after prompt','revision changed after prompt','seed changed after prompt']){
  const server=sandbox(account),dst=await beginRestore(server);
  const current=dst.local.getItem(slot);
  if(reason==='no data')server.row=null;
  if(reason==='wrong edition')server.row.payload.edition='giftale-v2';
  const callback=await server.open(beta+'?code=test',dst);
  if(reason.endsWith('after prompt')){
   if(reason.startsWith('owner'))server.row.payload.account.id=other;
   if(reason.startsWith('revision'))server.row.revision++;
   if(reason.startsWith('seed'))active(server.row.payload).learning.seed++;
   await callback.click('この冒険に切り替える');
  }else assert(!callback.controls().some(c=>c.textContent==='この冒険に切り替える'),reason);
  assert.equal(dst.local.getItem(main),null,reason);
  assert.equal(dst.local.getItem(slot),current,reason);
  assert.deepEqual(server.errors,[],reason);
  assert.deepEqual(server.writes,[],reason);
  assert.deepEqual(server.claims,[],reason);
 }
}
(async()=>{
 const {buildBeta}=await import('../beta.mjs');
 const origin=path.resolve(__dirname,'../../beta-origin');
 buildBeta(origin,path.join(tmp,'beta'),{prelaunch:process.argv.includes('--prelaunch')});
 if(!process.argv[2])buildBeta(origin,path.join(root,'beta-rescue/play'),{rescue:true});
 const boot=await sandbox(null).open(beta,memory());
 const account=JSON.parse(boot.run(`(()=>{
  const hero=fresh();hero.avatarName='テストの旅人';hero.level=14;hero.xp=12;hero.giftaleIntro='done';hero.serverDrawVersion=1;
  learningInitCharacter(hero,12345);
  const a=newAccount(hero,'char-test');a.account.id='${user}';giftaleEnsureMemberIdentities(a);return JSON.stringify(a);
 })()`));
 await transfer(account);
 await rejection(account);
 await interrupted(account);
 await refusedRestore(account);
 console.log('PASS: simulated Google guest link and confirmed restore in separate origins, 9 guarded openings, 6 interrupted link cases and 5 refused restores');
})().catch(e=>{console.error(e.stack.slice(0,900));process.exitCode=1}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
