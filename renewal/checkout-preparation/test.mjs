import assert from 'node:assert/strict';
import vm from 'node:vm';
import {patchStore} from './apply.mjs';
let current, captured=[], timers=new Map(), seq=0, events={}, request, throwRedirect=false;
class El {
 constructor(tag){this.tag=tag;this.children=[];this.events={};this.open=false}
 setAttribute(){}
 append(...children){this.children.push(...children)}
 addEventListener(k,v){this.events[k]=v}
 showModal(){this.open=true;current=this}
 close(){if(!this.open)return;this.open=false;this.events.close?.()}
 remove(){if(current===this)current=null}
}
const context=vm.createContext({document:{createElement:tag=>new El(tag),body:{append(){}}},window:{addEventListener:(k,f)=>events[k]=f},setTimeout:(f,ms)=>{const id=++seq;timers.set(id,{f,ms});return id},clearTimeout:id=>timers.delete(id),capture:(...args)=>captured.push(args),request:()=>request,redirect:()=>{if(throwRedirect)throw Error('invalid URL');return 'redirected'}});
vm.runInContext(patchStore("async function storeStripeCall(...args){capture(...args);return await request()}\nfunction storeStripeRedirect(...args){capture(...args);return redirect()}"),context);
let resolve,reject;
request=new Promise((r,j)=>{resolve=r;reject=j});
const operation=context.storeStripeCall('start',{product:'x',expected_amount:600});
assert(current?.open);assert.equal(current.children[1].textContent,'決済ページの準備中です…');assert.equal(captured.length,1);
const view=current;let prevented=false;view.events.cancel({preventDefault(){prevented=true}});assert(prevented&&view.open);
resolve({url:'example',order:{id:'o'}});let result=await operation;assert.equal(result.order.id,'o');assert.equal(current,view);
assert.equal(context.storeStripeRedirect(result.url,result.order),'redirected');assert.equal(current,view);
assert.equal(captured.length,2);assert.equal(captured[1][0],'example');events.pageshow();assert.equal(current,null);
request=Promise.reject(Error('network'));await assert.rejects(context.storeStripeCall('membership_start'),/network/);assert.equal(current,null);
request=Promise.resolve({order:{status:'paid'}});await context.storeStripeCall('start');assert.equal(current,null);
request=Promise.resolve({url:'other'});await context.storeStripeCall('summary');assert.equal(current,null);
throwRedirect=true;assert.throws(()=>context.storeStripeRedirect('bad'),/invalid URL/);assert.equal(current,null);
throwRedirect=false;context.storeStripeRedirect('resume');assert(current?.open);const timer=[...timers.values()].find(x=>x.ms===15000);timer.f();assert.equal(current.children[3].hidden,false);current.children[3].onclick();assert.equal(current,null);
console.log('PASS checkout preparation: pending, exact request and redirect, cancel prevention, error, no URL, summary, resume and restored page.');
