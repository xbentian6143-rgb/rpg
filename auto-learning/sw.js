// Giftale static offline shell. Only the exact public files listed here are cached.
const CACHE='giftale-shell-v224-runes', ROOT=new URL('./',self.location.href).href;
const INDEX=new URL('index.html',ROOT).href;
const ASSETS=["core/geometry.js?v=1","data/definitions.js?v=222-dev","core/endgame.js?v=181-dev","core/boss-art.js?v=143-dev","core/magic.js?v=foundation18","core/talent.js?v=46","core/growth.js?v=46","core/effects.js?v=116-dev","core/battle.js?v=209-dev","core/enemy-ai.js?v=149-dev","core/turn-flow.js?v=123-dev","storage/account.js?v=192-dev","core/spell-book.js?v=1","data/learning-catalog.js?v=224-runes","core/learning.js?v=116-dev","core/learning-tuning.js?v=116-dev","core/learning-performance.js?v=117-dev","core/learning-effects.js?v=116-dev","core/style-stats.js?v=152-dev","core/learning-battle.js?v=153-dev","https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js","core/friends.js?v=215-dev","core/simulator.js?v=116-dev","core/dev-tools.js?v=156-dev","core/store.js?v=211-dev","core/titles.js?v=213-dev","core/audio.js?v=224-runes","core/presentation.js?v=168-dev","core/release.js?v=203-dev","core/story-wardrobe.js?v=211-dev","core/wardrobe-collection.js?v=211-dev","core/ga4.js?v=203-dev","core/funnel.js?v=201-dev","data/companion-names.js?v=182-dev","core/onboarding.js?v=216-dev","core/pioneer.js?v=218-dev","core/pwa.js?v=220-dev","manifest.webmanifest","media/pwa-180.png","media/pwa-192.png","media/pwa-512.png","media/pwa-maskable-512.png","game.js?v=221-dev","ui/theme.css?v=1","ui/game.css?v=49"].map(x=>new URL(x,ROOT).href);
const ALLOWED=new Set(ASSETS);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{
  await cache.addAll([INDEX,...ASSETS].map(url=>new Request(url,{cache:'reload',credentials:'omit'})));
 }catch(e){await caches.delete(CACHE);throw e}
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('giftale-shell-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request;if(req.method!=='GET')return;
 const u=new URL(req.url);
 const nav=req.mode==='navigate'&&(u.href===ROOT||u.href===INDEX);
 if(!nav&&!ALLOWED.has(u.href))return;
 event.respondWith((async()=>{
  try{return await fetch(req)}catch(e){
   const cache=await caches.open(CACHE),hit=await cache.match(nav?INDEX:req.url);if(hit)return hit;throw e
  }
 })());
});

