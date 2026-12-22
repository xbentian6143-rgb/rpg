const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../web/ga4.js'),'utf8');
const code=(release)=>source.replace('/*PRODUCTION*/false',release?"location.origin==='https://giftale.games'":'false');
const key='giftale-v2-ga4-consent-v1';
function fixture({release=true,url='https://giftale.games/',selection=null}={}){
 let storage=new Map([['giftale-ga4-consent-v1','yes']]);if(selection)storage.set(key,selection);
 const elements=[],scripts=[],listeners={},nodes={};
 function element(tag){return {tag,children:[],style:{},append(...args){this.children.push(...args)},setAttribute(){},remove(){delete nodes[this.id]}}}
 const win={addEventListener:(k,v)=>listeners[k]=v,dispatchEvent(){}};
 const doc={readyState:'complete',referrer:'https://example.com/private?token=secret',createElement:element,getElementById:id=>nodes[id],
  body:{append(el){nodes[el.id]=el;elements.push(el)}},head:{append(el){scripts.push(el)}}};
 const loc=new URL(url);
 vm.runInNewContext(code(release),{window:win,document:doc,location:loc,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},URL,Date,Event:class{}});
 const events=()=>Array.from(win.dataLayer||[]).map(x=>Array.from(x));
 const pick=v=>nodes['giftale-ga-preferences'].children.at(-1).children[v==='yes'?1:0].onclick();
 return {win,doc,loc,storage,elements,scripts,events,pick,listeners};
}
let f=fixture();assert.equal(f.scripts.length,0);assert.equal(f.events().length,0);
assert.equal(f.win.giftaleGAEvent('dungeon_clear','grass-cave'),false);f.pick('no');
assert.equal(f.storage.get(key),'no');assert.equal(f.scripts.length,0);f.win.giftaleGAPreferences();f.pick('yes');
assert.equal(f.scripts.length,1);assert.equal(f.scripts[0].referrerPolicy,'no-referrer');
assert.equal(f.win.giftaleGAEvent('dungeon_clear','grass-cave'),true);
assert.equal(f.win.giftaleGAEvent('unlisted','grass-cave'),false);
let ev=f.events().find(a=>a[1]==='dungeon_clear');assert.equal(ev[2].game_edition,'v2');assert.equal(ev[2].dungeon_id,'grass-cave');assert.equal(ev[2].page_referrer,'https://example.com/');
f.win.giftaleGAMark('concept');f.win.giftaleGAMark('concept');assert.equal(f.events().filter(a=>a[1]==='game_start').length,1);
f.win.giftaleGAPreferences();f.pick('no');assert.equal(f.win.giftaleGAEvent('dungeon_clear','grass-cave'),false);
assert.equal(f.win['ga-disable-G-YKP92GH191'],true);
for(const url of ['https://giftale.games/?code=secret','https://giftale.games/?giftale_v2_checkout=return','https://giftale.games/?unknown=secret','https://giftale.games/#access_token=secret','https://giftale.games/beta-rescue/','https://beta.giftale.games/','https://giftale-v2-check.poeticanvil18.chatgpt.site/']){
 f=fixture({url,selection:'yes'});assert.equal(f.scripts.length,0,url);assert.equal(f.win.giftaleGAEvent('game_start'),false,url)
}
f=fixture({selection:'yes',release:false});assert.equal(f.scripts.length,0);
f=fixture({selection:'yes',url:'https://giftale.games/?utm_source=x&utm_medium=social&utm_campaign=giftale_v2_release&utm_content=untrusted-personal-text'});
let g=f.events().find(a=>a[1]==='page_view')[2];
assert.equal(g.page_location,'https://giftale.games/?utm_source=x&utm_medium=social&utm_campaign=giftale_v2_release');
assert(!JSON.stringify(f.events()).includes('untrusted-personal-text'));
f=fixture({selection:'yes',url:'https://giftale.games/?utm_source=untrusted-name&utm_campaign=untrusted-id'});g=f.events().find(a=>a[1]==='page_view')[2];assert.equal(g.page_location,'https://giftale.games/');
console.log('GA4 V2: separate consent, no pre-consent/development/unsafe URL load, allowlisted source, edition, event and withdrawal passed');
