'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=process.argv[2]; const names={'game.js':'game-dialogs-20261226-v1.js','core/store.js':'core/store-dialogs-20261226-v1.js','core/friends.js':'core/friends-dialogs-20261226-v1.js','core/release.js':'core/release-dialogs-20261226-v1.js','core/pioneer.js':'core/pioneer-dialogs-20261226-v1.js','core/custom-dialog.js':'core/custom-dialog-20261226-v1.js'};const read=p=>fs.readFileSync(path.join(root,names[p]||p),'utf8');
const helper=read('core/custom-dialog.js');
const game=read('game.js'),store=read('core/store.js');
const sourceFiles=['game.js','core/store.js','core/friends.js','core/release.js','core/pioneer.js'];
for(const f of sourceFiles)assert(!/\b(?:alert|confirm|prompt)\s*\(/.test(read(f)),f+' still uses a native JS dialog');
assert(read('index.html').includes('core/custom-dialog-20261226-v1.js?v='));
class E{
 constructor(tag){this.tagName=tag;this.children=[];this.events={};this.dataset={};this.attributes={};this.isConnected=true;this.open=false;this.value=''}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=[...nodes]}
 setAttribute(k,v){this.attributes[k]=v}
 addEventListener(k,v){(this.events[k]??=[]).push(v)}
 emit(k,event={preventDefault(){}}){for(const f of this.events[k]??[])f(event)}
 showModal(){this.open=true;doc.current=this}
 close(){this.open=false;this.emit('close')}
 remove(){this.isConnected=false;if(doc.current===this)doc.current=null}
 focus(){doc.activeElement=this}
 select(){this.selected=true}
 click(){this.onclick?.()}
 get all(){return [this,...this.children.flatMap(x=>x.all)]}
}
const doc={body:new E('body'),activeElement:new E('button'),current:null,app:new E('div'),createElement:tag=>new E(tag),querySelector:()=>doc.current?.open?doc.current:null,getElementById:()=>doc.app};
const ctx=vm.createContext({document:doc,console});
vm.runInContext(helper,ctx);
const d=ctx.giftaleDialog,button=cls=>doc.current.all.find(e=>e.className?.split(/\s+/).includes(cls)),tick=()=>new Promise(r=>setImmediate(r));
const watchdog=setTimeout(()=>{console.error("Custom-dialog test timed out");process.exit(1)},3000);
(async()=>{
 let result=d.checkout({name:'銀青の騎士セット × 2セット',amount:1200,test:false});
 assert.equal(button('giftale-custom-price').textContent,'1,200円');
 assert.match(button('giftale-custom-message').textContent,/まだ支払いは発生しません/);
 assert(!button('giftale-custom-note').textContent.includes('テスト'));
 assert.equal(await d.ask('duplicate'),false);
 button('giftale-custom-no').click();assert.equal(await result,false);
 result=d.checkout({name:'パス',amount:500,monthly:true,test:true});
 assert.equal(button('giftale-custom-price').textContent,'月額 500円');assert.match(button('giftale-custom-note').textContent,/自動更新/);
 button('giftale-custom-yes').click();assert.equal(await result,true);
 result=d.input('名前','',{validate:v=>v?'':'入力してください'});button('giftale-custom-yes').click();
 assert.equal(button('giftale-custom-error').textContent,'入力してください');button('giftale-custom-field').value='新しい名前';button('giftale-custom-yes').click();assert.equal(await result,'新しい名前');
 result=d.ask('外部画面が開いた');doc.current.close();assert.equal(await result,false);
 result=d.ask('Esc');doc.current.emit('cancel');assert.equal(await result,false);
 result=d.copyText('コピー','text');assert.equal(button('giftale-custom-field').readOnly,true);assert.equal(button('giftale-custom-field').selected,true);button('giftale-custom-yes').click();await result;
 let restored=0,reloaded=0;result=d.startupRecovery({restore:()=>restored++,reload:()=>reloaded++,recoveryHref:'./recovery.html'});assert.equal(restored,0);button('giftale-custom-no').click();await result;assert.equal(restored,0);
 result=d.startupRecovery({restore:()=>restored++,reload:()=>reloaded++,recoveryHref:'./recovery.html'});button('giftale-custom-yes').click();await result;assert.equal(restored,1);assert.equal(reloaded,1);
  // Real store purchase function executes only after its modal is accepted.
 const start=store.indexOf('async function storeBuy('),end=store.indexOf('var cosmeticSets=',start);
 let approval,requests=0,redirects=0;const item={id:'bundle',name:'騎士',kind:'bundle',price_yen:600,checkout_available:true};
 const shop=vm.createContext({giftaleDialog:{checkout:()=>new Promise(r=>approval=r)},giftaleProduction:true,storeStripeDev:()=>true,giftaleBetaProduction:()=>false,storeBusy:false,screen:'shop',storeCatalog:[item],storeOwner:'u',giftaleCloudUser:'u',storeSummary:{ready:true,linked:true},storeOwn:()=>false,storeDetailDialog:null,storeDetailRender(){},storeStripeCall:async(op,args)=>{assert.equal(op,'start');assert.equal(args.expected_amount,1200);assert.equal(args.quantity,2);requests++;return {url:'mock',order:{id:'order'}}},storeStripeRedirect:()=>redirects++,render(){},console});
 vm.runInContext(store.slice(start,end),shop);
 let operation=shop.storeBuy(0,2);assert.equal(requests,0);assert.equal(shop.storeBusy,true);await shop.storeBuy(0,2);approval(false);await operation;assert.equal(requests,0);assert.equal(redirects,0);assert.equal(shop.storeBusy,false);
 operation=shop.storeBuy(0,2);approval(true);await operation;assert.equal(requests,1);assert.equal(redirects,1);
 operation=shop.storeBuy(0,2);shop.giftaleCloudUser='different';approval(true);await operation;assert.equal(requests,1);assert.equal(redirects,1);
 shop.giftaleCloudUser='u';operation=shop.storeBuy(0,2);item.price_yen=700;approval(true);await operation;assert.equal(requests,1);assert.equal(redirects,1);
 clearTimeout(watchdog);console.log('PASS custom dialogs: safe text, cancellation, duplicate click, keyboard/external close, input validation, save recovery opt-in, purchase/price/owner guard');
})().catch(e=>{clearTimeout(watchdog);console.error(e);process.exitCode=1});
