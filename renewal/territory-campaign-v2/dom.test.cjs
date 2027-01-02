// Optional DOM smoke: install jsdom@26.1.0 in an isolated QA environment.
const {JSDOM}=require('jsdom'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{join}=require('node:path');
const fixture=require('./fixtures.json')[1],asset=f=>pathToFileURL(join(__dirname,'web',f)).href;
const html=`<!doctype html><html lang="ja"><meta charset="utf-8"><script src="${asset('rules.js')}"></script><script src="${asset('npc.js')}"></script><script>
const definition=${JSON.stringify(fixture)},id='a'.repeat(64),foe='b'.repeat(64),rules=GiftaleTerritoryRules.withDefinition(definition),state=rules.fresh(8,Date.now());
rules.assign(state,id,'検証旅団');state.players[id].side='A';rules.assign(state,foe,'帝国旅団');state.players[foe].side='B';
state.attacks.f2={actor:foe,fort:'f2',phase:'battle',deadline:Date.now()+120000};state.publicEvents=[{type:'attack',fort:'f2',side:'B',at:Date.now()}];
const giftaleCloudReady=true,giftaleCloudConflict=false,giftalePlayPaused=false,giftaleResetting=false,giftaleLocalFailed=false,giftaleCloudUser='test',accountSave={activeCharacterId:'dummy'};
const giftaleRestorePending=()=>false,v2DeviceCurrent=()=>true,giftaleDialog={notice:async()=>true};
const giftaleCloudClient={functions:{invoke:async()=>({data:{protocol:4,opened:true,actor:id,revision:1,state,friendlyParties:{}}})}};
window.GiftaleSparring={};
</script><script src="${asset('live.js')}"></script><body><script>GiftaleTerritoryLive.open().then(()=>{document.body.dataset.ready='yes'}).catch(e=>{document.body.dataset.error=e.message});</script></body></html>`;
(async()=>{const dom=new JSDOM(html,{url:pathToFileURL(__filename).href,resources:'usable',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false};w.HTMLCanvasElement.prototype.getContext=()=>null;w.HTMLElement.prototype.scrollIntoView=()=>{}}});
try{for(let i=0;i<30&&!dom.window.document.body?.dataset.ready;i++)await new Promise(r=>setTimeout(r,100));const d=dom.window.document;assert.equal(d.body.dataset.ready,'yes');assert.equal(d.querySelectorAll('.tw-fort').length,6);assert.match(d.querySelector('.tw-title').textContent,/試験戦場3/);assert.match(d.querySelector('.tw-war-feed').textContent,/1拠点で交戦中/);assert.match(d.querySelector('.tw-energy-row').textContent,/80 \/ 80/);assert.match(d.querySelector('.tw-war-feed').textContent,/ヴァルグレア帝国/);console.log('DOM: configurable title, 6 forts, 80 stamina, public war feed PASS');}finally{dom.window.close()}})().catch(e=>{console.error(e);process.exitCode=1});
