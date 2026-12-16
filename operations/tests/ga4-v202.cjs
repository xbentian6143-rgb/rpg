const vm=require('vm'),assert=require('assert'),fs=require('fs');const source=fs.readFileSync('auto-learning/core/ga4.js','utf8');
function setup(host,choice,query='',hash=''){
 const storage=new Map(choice?[['giftale-ga4-consent-v1',choice]]:[]),els=new Map(),appended=[];
 function el(tag){return {tag,children:[],style:{},append(...x){this.children.push(...x);for(const y of x){if(y?.id)els.set(y.id,y);appended.push(y)}},setAttribute(){},remove(){els.delete(this.id)}}}
 const document={readyState:'complete',referrer:'https://freegame-mugen.jp/game/abc?x=y',body:el('body'),head:el('head'),createElement:el,getElementById:id=>els.get(id),addEventListener(){}};
 const window={addEventListener(){}},location=new URL('https://'+host+'/'+query+hash),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 vm.runInNewContext(source,{window,document,location,localStorage,URL,Set,Date});
 return {window,document,storage,appended};
}
const count=(t,name)=>Array.from(t.window.dataLayer||[]).filter(a=>a[0]==='event'&&a[1]===name).length;
let t=setup('giftale.games',null,'?utm_source=x&utm_campaign=beta');assert(!t.window.dataLayer);assert(!t.document.head.children.length);let panel=t.document.getElementById('giftale-ga-preferences');assert(panel);panel.children[1].children[1].onclick();assert.equal(count(t,'page_view'),1);assert.equal(t.document.head.children.length,1);t.window.giftaleGAEvent('dungeon_clear','grass-cave');assert.equal(count(t,'dungeon_clear'),1);t.window.giftaleGAEvent('email','anything');assert.equal(count(t,'email'),0);t.window.giftaleGAPreferences();t.document.getElementById('giftale-ga-preferences').children[1].children[0].onclick();t.window.giftaleGAEvent('dungeon_clear','grass-cave');assert.equal(count(t,'dungeon_clear'),1);assert(t.window['ga-disable-G-YKP92GH191']);
t=setup('develop.rpg-7gh.pages.dev','yes');t.window.giftaleGAEvent('dungeon_clear','grass-cave');assert(!t.window.dataLayer);assert(!t.document.head.children.length);
t=setup('giftale.games','yes','?code=secret');assert(!t.window.dataLayer);
t=setup('giftale.games','yes','','#access_token=secret');assert(!t.window.dataLayer);
t=setup('giftale.games','yes','?utm_source=x&utm_campaign=beta&extra=private');assert.equal(count(t,'page_view'),1);const page=Array.from(t.window.dataLayer).find(a=>a[0]==='event'&&a[1]==='page_view');assert.equal(page[2].page_location,'https://giftale.games/?utm_source=x&utm_campaign=beta');assert.equal(page[2].page_referrer,'https://freegame-mugen.jp/');t.window.giftaleGAMark('concept');t.window.giftaleGAMark('concept');assert.equal(count(t,'game_start'),1);
console.log('PASS: consent/decline/GA domain restriction/OAuth callback protection/event allowlist/URL sanitization/deduplication');
