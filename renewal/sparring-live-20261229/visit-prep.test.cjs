'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'sparring-live.js'),'utf8');
const fit=fs.readFileSync(path.join(__dirname,'../home-onboarding-20261230/home-fit.css'),'utf8');
assert.match(fit,/html:has\(body\[data-screen=home\][^\n]+\{\s*overflow-y:auto;overscroll-behavior:auto/);
assert.match(fit,/body\[data-screen=home\]>main>#app:has\([^\n]+\{[^}]*overflow:clip!important/);
assert.match(fs.readFileSync(path.join(__dirname,'guild-ranking-live.js'),'utf8'),/GiftaleSparring\.open\(b\.dataset\.sparVisit,b\)/);
const dialogs=[],calls=[];
function element(tag){
 const attributes=new Map(),events={};return {tag,open:false,removed:false,children:[],dataset:{},style:{},
 setAttribute(k,v){attributes.set(k,String(v))},getAttribute(k){return attributes.get(k)??null},removeAttribute(k){attributes.delete(k)},
 append(v){this.children.push(v)},addEventListener(k,f){events[k]=f},
 showModal(){this.open=true},close(){this.open=false;events.close?.()},remove(){this.removed=true}
 };
}
let releaseVisit,fail=false;
const client={auth:{getSession:async()=>({data:{session:{user:{id:'test'}}}})},functions:{invoke:async(name,{body})=>{
 calls.push(body.op);if(body.op==='visit')return new Promise(resolve=>{releaseVisit=()=>resolve(fail?{error:'network'}:{data:{history:[],opponent:{chars:[]}}})});return {data:{history:[],pending:[]}};
}}};
const ctx=vm.createContext({window:{},p:{records:{'demon-castle':{count:1}}},screen:'home',roster:()=>[{},{}],giftaleHome:{},giftaleCloudReady:true,giftaleCloudConflict:false,giftaleResetting:false,giftaleFlowActive:false,giftaleReading:false,giftaleDrawPending:()=>false,giftalePlayPaused:false,giftaleRestorePending:()=>false,v2DeviceCurrent:()=>true,giftaleCloudClient:client,giftaleCloudUser:'test',crypto:{randomUUID:()=> 'test-visit'},structuredClone,Intl,Date,console:{warn(){}},render(){},document:{createElement:element,body:{append(d){dialogs.push(d)}},querySelector(){return null}}});
vm.runInContext(source,ctx);
const api=ctx.window.GiftaleSparring,key='a'.repeat(64);
function button(){return Object.assign(element('button'),{textContent:'拠点訪問・模擬戦',disabled:false,isConnected:false})}
async function waitForVisit(){for(let i=0;i<20&&!releaseVisit;i++)await new Promise(r=>setImmediate(r));assert(releaseVisit)}
(async()=>{
 const b=button();let task=api.open(key,b);
 assert(b.disabled);assert.equal(b.textContent,'準備中…');assert.equal(b.getAttribute('aria-busy'),'true');
 assert.equal(dialogs[0].className,'giftale-spar-prepare');assert(dialogs[0].open);assert.match(dialogs[0].innerHTML,/拠点訪問の準備中です/);
 await api.open(key,b);await waitForVisit();assert.equal(calls.filter(x=>x==='visit').length,1);
 releaseVisit();await task;
 assert(dialogs[0].removed&&!dialogs[0].open);assert.equal(dialogs[1].className,'giftale-spar-live-dialog');assert(dialogs[1].open);
 assert.equal(b.textContent,'拠点訪問・模擬戦');assert(!b.disabled);assert.equal(b.getAttribute('aria-busy'),null);
 api.close();releaseVisit=null;fail=true;
 const retry=api.open(key,b);await waitForVisit();releaseVisit();await retry;
 assert(dialogs.at(-1).removed&&!dialogs.at(-1).open);assert(!b.disabled);assert.equal(b.textContent,'拠点訪問・模擬戦');assert.equal(b.getAttribute('aria-busy'),null);
 assert.equal(calls.filter(x=>x==='visit').length,2);
 console.log('Visit prep: immediate feedback, duplicate guard, success/failure cleanup, retry passed');
})().catch(e=>{console.error(e);process.exitCode=1});
