import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {parseXAttribution,readFirstTouch,isGoogleAuthHost} from '../x-ad-attribution.mjs';
const root=process.argv[2]||'release-v48-dist';
const funnel=readFileSync(root+'/core/funnel.js','utf8');
const ga=readFileSync(root+'/core/ga4.js','utf8');
const key='giftale-v2-first-touch-v1';
const makeStorage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
function load(search,referrer,storage,accepted=true,hash=''){
 const context={URL,URLSearchParams,Date,sessionStorage:storage,location:{origin:'https://giftale.games',hostname:'giftale.games',search,hash},document:{referrer,addEventListener(){}},window:{addEventListener(){}},giftaleHosted:()=>true,giftaleBetaAccepted:()=>accepted};
 vm.createContext(context);vm.runInContext(funnel,context);return {entry:JSON.parse(vm.runInContext('JSON.stringify(giftaleFunnelEntry)',context)),persist:()=>vm.runInContext('giftaleFunnelPreserveEntry()',context),forget:()=>vm.runInContext('giftaleFunnelForgetEntry()',context)}
}
for(const [query,expected] of [
 ['?utm_source=x&utm_medium=cpc&utm_campaign=ad-pay','ad-pay'],
 ['?utm_source=x&utm_medium=cpc&utm_campaign=ad-frontier','ad-frontier'],
 ['?v=20261225&utm_source=x&utm_medium=social&utm_campaign=official','official']
]){
 const ss=makeStorage(),before=load(query,'https://t.co/example',ss);
 assert.equal(before.entry.utm_campaign,expected);
 assert.equal(ss.getItem(key),null);before.persist();assert.equal(readFirstTouch(ss).utm_campaign,expected);
 const callback=load('?code=secret','https://accounts.google.com/signin',ss,true,'#access_token=secret');assert.equal(callback.entry.utm_campaign,expected);assert.equal(callback.entry.source,'x');
 assert.equal(callback.entry.referrer_host,'t.co');
 const reload=load('','https://accounts.google.com/',ss);assert.equal(reload.entry.utm_campaign,expected);reload.forget();assert.equal(ss.getItem(key),null);reload.persist();assert.equal(ss.getItem(key),null);
}
const ss=makeStorage();const search=load('','https://www.google.com/search?q=test',ss);search.persist();assert.equal(load('','https://accounts.google.com/',ss).entry.source,'google');assert.equal(load('','https://accounts.google.com/',ss).entry.referrer_host,'google.com');
assert.equal(load('','https://accounts.google.com/',makeStorage()).entry.source,'other');
const no=makeStorage();load('?utm_source=x&utm_medium=cpc&utm_campaign=ad-pay','',no,false).persist();assert.equal(no.getItem(key),null);
const gaContext={URL,URLSearchParams,Date,sessionStorage:ss,localStorage:{getItem:k=>k==='giftale-v2-consent-v1'?'accepted':null},location:{origin:'https://giftale.games',href:'https://giftale.games/'},document:{referrer:'https://accounts.google.com/',readyState:'loading',addEventListener(){}},window:{addEventListener(){}}};
vm.runInNewContext(ga.replace('function tag(){','window.testRef=referrer;window.testPage=pageLocation;function tag(){'),gaContext);
assert.equal(gaContext.window.testRef(),'https://google.com/');
assert.equal(isGoogleAuthHost('accounts.google.com'),true);
assert.equal(isGoogleAuthHost('www.google.com'),false);
assert.equal(parseXAttribution('?v=20261225&utm_source=x&utm_medium=social&utm_campaign=official').utm_content,'date-20261225');
assert.ok(readFileSync(root+'/game.js','utf8').includes('giftaleFunnelPreserveEntry();giftaleSetAuthFlow(flow);'));
console.log('OAuth first-touch: C/D, official posts, Google search, callback/reload, consent, cleanup, GA4 source: PASS');
