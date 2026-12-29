// Simulate the old and new origins in disjoint CacheStorage instances. Neither
// service worker gets the host's fetch implementation or a browser profile.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),vm=require('node:vm');
const official='https://giftale.games/',beta='https://beta.giftale.games/';
const legacy=path.resolve(__dirname,'../../beta-origin');
if(!process.argv[2])throw Error('Usage: node renewal/tests/beta-worker.cjs <release-output>');
const release=path.resolve(process.argv[2]);
const read=(dir,file)=>fs.readFileSync(path.join(dir,file),'utf8');
function worker(dir,root,storage){
 const events=new Map(),calls=[],requests=[];
 const self={
  location:new URL('sw.js',root),
  addEventListener(type,fn){assert(!events.has(type));events.set(type,fn)},
  async skipWaiting(){calls.push('skipWaiting')},
  clients:{async claim(){calls.push('claim')}},
  registration:{async unregister(){calls.push('unregister');return true}}
 };
 const caches={
  async keys(){return [...storage.keys()]},
  async delete(key){return storage.delete(key)},
  async open(key){
   if(!storage.has(key))storage.set(key,new Map());
   const items=storage.get(key);
   return {
    async addAll(input){
     for(const request of input){
      assert.equal(request.credentials,'omit');
      assert.equal(request.cache,'reload');
      const url=new URL(request.url);
      assert(!items.has(url.href));
      if(url.origin===new URL(root).origin){
       assert(!url.search||/^\?v=[\w-]+$/.test(url.search));
       assert(/^\/(?:[\w/-]+\.(?:css|js|png)|manifest\.webmanifest|index\.html)?$/.test(url.pathname));
       const file=url.pathname.slice(1)||'index.html';
       assert(fs.statSync(path.join(dir,file)).size>0,file);
      }else assert.match(url.href,/^https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[\d.]+\/dist\/umd\/supabase\.js$/);
      items.set(url.href,'cached '+url.href);
     }
    },
    async match(url){return items.get(url)}
   };
  }
 };
 let online=false;
 async function fetch(req){requests.push(req.url);if(!online)throw Error('offline');return 'network '+req.url}
 vm.runInNewContext(read(dir,'sw.js'),{self,caches,URL,Request,fetch},{filename:'sw.js'});
 return {
  calls,requests,events,
  async activate(){
   for(const type of ['install','activate']){
    const work=[];events.get(type)({waitUntil:p=>work.push(p)});
    assert(work.length);await Promise.all(work);
   }
  },
  async request(ref,mode='navigate',method='GET',connected=false){
   online=connected;let response;
   events.get('fetch')?.({request:{url:new URL(ref,root).href,mode,method},respondWith:p=>{response=p}});
   return response;
  }
 };
}
async function verify(dir){
 const keep=new Map(['giftale-shell-v228-extra','giftale-shell-auth','giftale-beta-shell-old','another-app']
  .map(name=>[name,new Map([['sentinel','unchanged']])]));
 const primary=new Map();
 const old=worker(legacy,official,primary);
 await old.activate();
 assert(primary.has('giftale-shell-v228'));
 assert.equal(await old.request('/'),'cached '+official+'index.html');
 // Simulate more saved shells, as well as unrelated cache entries.
 for(const [k,v] of keep)primary.set(k,structuredClone(v));
 primary.set('giftale-shell-v226',new Map());
 const separate=new Map([['giftale-shell-v228',new Map()],['giftale-beta-shell-old',new Map()]]);
 const migrated=worker(dir,beta,separate);
 await migrated.activate();
 assert.deepEqual(migrated.calls,['claim']);
 assert(separate.has('giftale-shell-v228')&&!separate.has('giftale-beta-shell-old'));
 const snapshot=structuredClone(separate);
 const cutover=worker(release,official,primary);
 await cutover.activate();
 assert.deepEqual(cutover.calls,['skipWaiting','claim','unregister']);
 assert(!cutover.events.has('fetch'));
 assert.deepEqual(primary,keep);
 assert.deepEqual(separate,snapshot);
 const shells=[...separate.keys()].filter(k=>/^giftale-beta-shell-[0-9a-f]{16}$/.test(k));
 assert.equal(shells.length,1);
 const assets=separate.get(shells[0]);
 assert(assets.has(beta)&&!assets.has(beta+'index.html'),'Cache the canonical root, not a redirect');
 for(const route of ['/','/index.html'])assert.equal(await migrated.request(route),'cached '+beta);
 assert.equal(await migrated.request('/','navigate','GET',true),'network '+beta);
 for(const [,src] of read(dir,'index.html').matchAll(/(?:src|href)="([^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)){
  const url=new URL(src,beta).href;
  assert(assets.has(url),src);
  assert.equal(await migrated.request(url,'no-cors'),'cached '+url);
 }
 const count=migrated.requests.length;
 for(const route of ['/?code=fixture','/?error=cancel','/?access_token=fixture','/index.html?code=test',
  '/recovery','/beta-rescue/play/','/auth/v1/callback','/rest/v1/giftale_saves',official,official+'?code=fixture']){
  assert.equal(await migrated.request(route),undefined,route);
 }
 assert.equal(await migrated.request('/','navigate','POST'),undefined);
 assert.equal(await migrated.request('/game.js?v=bad','no-cors'),undefined);
 assert.equal(migrated.requests.length,count);
 assert.deepEqual(separate,snapshot);
}
(async()=>{
 const {buildBeta}=await import('../beta.mjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'giftale-worker-'));
 try{
  buildBeta(legacy,dir);await verify(dir);
  console.log('PASS: scoped legacy cache retirement, isolated beta offline launch, assets and OAuth bypass');
 }finally{fs.rmSync(dir,{force:true,recursive:true})}
})().catch(error=>{console.error(error);process.exitCode=1});
