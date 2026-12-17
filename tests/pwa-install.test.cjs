const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(require('node:path').join(__dirname,'../auto-learning/core/pwa.js'),'utf8');
function setup({ios=false,standalone=false,host='develop.rpg-7gh.pages.dev'}={}){
 const buttons={},handlers={},elems=[],offers=[{hidden:false}],media={matches:false,addEventListener(){}};
 const document={
  querySelectorAll:()=>offers, getElementById:id=>elems.find(e=>e.id===id),
  createElement:()=>({isConnected:false,innerHTML:'',setAttribute(){},querySelector(s){return buttons[s]??={hidden:false,disabled:false,textContent:''}}, addEventListener(name,f){this[name+'Handler']=f}, showModal(){this.open=true},close(){this.open=false;this.closeHandler?.()},remove(){this.isConnected=false;const i=elems.indexOf(this);if(i>=0)elems.splice(i,1)}}),
  body:{append(e){elems.push(e);e.isConnected=true}}
 };
 const window={addEventListener(n,f){handlers[n]=f},matchMedia:()=>media};
 const navigator={standalone,userAgent:ios?'iPhone':'Chrome',maxTouchPoints:ios?5:0};
 vm.runInNewContext(code,{window,navigator,document,location:{hostname:host}});
 return {api:window.giftalePwa,handlers,document,buttons,offers,elems};
}
(async()=>{
 let s=setup({ios:true});assert(s.api.available());assert.match(s.api.homeMarkup(),/ホーム画面に追加/);s.api.open(false);assert.match(s.buttons['.giftale-pwa-help'].textContent,/Safari/);assert(s.buttons['[data-install]'].hidden);assert.match(s.elems[0].innerHTML,/元のブラウザ/);assert.match(s.elems[0].innerHTML,/先にホーム/);s.buttons['[data-close]'].onclick();assert.equal(s.elems.length,0);
 s=setup();let calls=0,prevented=false;s.handlers.beforeinstallprompt({preventDefault(){prevented=true},async prompt(){calls++},userChoice:Promise.resolve({outcome:'dismissed'})});assert(prevented);s.api.open(true);assert.match(s.elems[0].innerHTML,/同じアカウント/);assert(!s.buttons['[data-install]'].hidden);await s.buttons['[data-install]'].onclick();assert.equal(calls,1);assert(s.buttons['[data-install]'].hidden);s.handlers.appinstalled();assert(!s.api.available());assert(s.offers[0].hidden);assert.equal(s.elems.length,0);assert(!setup({standalone:true}).api.available());assert(!setup({host:'example.com'}).api.available());
 console.log('PASS: iOS manual/guest guidance, Chromium event, cancel fallback, installed state, unsupported origin, standalone mode');
})().catch(e=>{console.error(e);process.exit(1)});
