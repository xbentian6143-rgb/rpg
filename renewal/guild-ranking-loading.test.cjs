'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=process.argv[2],read=f=>fs.readFileSync(path.join(root,f),'utf8'),html=read('index.html');
const js=read('ui/guild-ranking-loading-20261227-v1.js'),css=read('ui/guild-ranking-loading-20261227-v1.css');
assert(html.includes('src="ui/guild-ranking-loading-20261227-v1.js?v='));
assert(html.includes('href="ui/guild-ranking-loading-20261227-v1.css?v='));
assert.match(css,/\.gr-loading\[hidden\]/);assert.match(css,/prefers-reduced-motion/);
const flush=()=>new Promise(resolve=>setImmediate(resolve));
async function test(){
 let calls=0,complete,view=0,closed=false,listener,dialog,body;
 const banner={hidden:true};const refresh={disabled:false};body={innerHTML:'',attrs:{},setAttribute(k,v){this.attrs[k]=v},querySelector:()=>refresh};
 const rpc=()=>{calls++;return new Promise(r=>{complete=r})};
 const make=()=>dialog={open:false,scrollTop:0,innerHTML:'',setAttribute(){},querySelector(s){return s==='[data-gr-loading]'?banner:body},addEventListener(k,f){if(k==='click')listener=f},showModal(){this.open=true},close(){this.open=false;closed=true},remove(){}};
 const ctx={giftaleProduction:true,giftaleReading:false,screen:'home',p:{level:2,records:{'grass-cave':true}},giftalePlayerName:()=> 'Player',playerAvatar:()=>({}),roster:()=>[],avatarSVG:()=>'<svg></svg>',friendSafeAvatar:x=>x,giftaleCloudReady:true,giftaleCloudConflict:false,giftaleResetting:false,giftaleCloudUser:'user',giftaleCloudClient:{rpc},document:{querySelector:()=>null,createElement:make,body:{append(){}}},window:{giftaleMonetization:{rankView(){view++}}},save(){throw Error('No save allowed')}};
 vm.createContext(ctx);vm.runInContext(js+';this.api=giftaleGuildRanking',ctx);
 const click=k=>listener({target:{closest:()=>({hasAttribute:a=>a===k,dataset:{}})}});
 ctx.api.open();assert.equal(view,1);assert.equal(calls,1);assert.match(dialog.innerHTML,/ランキングを読み込み中です/);assert.equal(banner.hidden,false);assert.equal(body.attrs['aria-busy'],'true');
 click('data-gr-refresh');assert.equal(calls,1,'no duplicate requests while loading');
 complete({data:{rows:[],total:0},error:null});await flush();
 assert.equal(banner.hidden,true);assert.equal(body.attrs['aria-busy'],'false');assert.match(body.innerHTML,/0パーティ参加中/);
 click('data-gr-refresh');assert.equal(calls,2);assert.equal(banner.hidden,false);assert.equal(refresh.disabled,true);
 complete({error:true});await flush();assert.equal(banner.hidden,true);assert.match(body.innerHTML,/ランキングを取得できません/);
 click('data-gr-refresh');assert.equal(calls,3);click('data-gr-close');assert(closed);complete({data:{rows:[],total:0}});await flush();
 assert.equal(dialog.open,false);
 console.log('Guild loading: visible immediately; no duplicate RPC; success, retry, error and close; no save writes.');
}
test().catch(e=>{console.error(e);process.exitCode=1});
