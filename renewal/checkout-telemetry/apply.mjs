import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Checkout telemetry anchor mismatch: '+a.slice(0,110));return s.replace(a,()=>b)};
export function patchDialog(s){
 const changes=[
 ["const fallback=kind==='input'?null:false;","const fallback=kind==='input'?null:false;\n  const telemetry=outcome=>{try{opts.telemetryOutcome?.(outcome)}catch{}};"],
 ["if(active)return kind==='notice'?active.then(()=>show(kind,opts)):Promise.resolve(fallback);","if(active){if(kind!=='notice')telemetry('dialog_busy');return kind==='notice'?active.then(()=>show(kind,opts)):Promise.resolve(fallback)}"],
 ["const finish=value=>{if(finished)return;finished=true;","const finish=(value,outcome)=>{if(finished)return;finished=true;if(outcome)telemetry(outcome);"],
 ["else finish(true)};","else finish(true,'confirm_click')};"],
 ["if(no)no.onclick=()=>finish(fallback);","if(no)no.onclick=()=>finish(fallback,'cancel_button');"],
 ["d.addEventListener('cancel',e=>{e.preventDefault();finish(fallback)});","d.addEventListener('cancel',e=>{e.preventDefault();finish(fallback,'dismiss')});"],
 ["d.addEventListener('close',()=>finish(fallback));","d.addEventListener('close',()=>finish(fallback,'external_close'));"],
 ["try{d.showModal();if(kind==='copy')","try{d.showModal();telemetry('confirm_shown');if(kind==='copy')"],
 ["console.error('Giftale dialog',e);finish(fallback)","console.error('Giftale dialog',e);finish(fallback,'dialog_open_error')"],
 ["checkout:({name,amount,monthly=false,test=false,resume=false})=>show('ask',{","checkout:({name,amount,monthly=false,test=false,resume=false,telemetryOutcome})=>show('ask',{\n   telemetryOutcome,"]
 ];
 for(const [a,b] of changes)s=once(s,a,b);
 new Function(s);return s;
}
export function patchStore(s){
 const changes=[
 ["if(!await giftaleDialog.checkout({name:q.order.product_name,amount:q.order.amount,resume:true,test:!giftaleProduction})||!d.open||owner!==giftaleCloudUser||!storeStripeDev()||storeBusy)return;storeStripeRedirect(q.url,q.order)",
 "const checkout=giftaleCheckoutTelemetry.attempt('resume',{product:q.order.product_id,quantity:q.order.quantity,mode:q.order.purchase_mode});if(!await checkout.confirm({name:q.order.product_name,amount:q.order.amount,resume:true,test:!giftaleProduction}))return;if(owner!==giftaleCloudUser)return checkout.blocked('account_changed');if(!d.open)return checkout.blocked('dialog_closed');if(!storeStripeDev())return checkout.blocked('checkout_unavailable');if(storeBusy)return checkout.blocked('busy');checkout.redirect(q.url,q.order)"],
 ["managed=!!storeMembership()?.managed;if(!managed)window.giftaleMonetization?.passClick();storeBusy=true;",
 "managed=!!storeMembership()?.managed,checkout=managed?null:giftaleCheckoutTelemetry.attempt('pass',{product:'membership',quantity:1});if(!managed)window.giftaleMonetization?.passClick();storeBusy=true;"],
 ["if(!managed&&!await giftaleDialog.checkout({name:'サブスクリプションパス',amount:500,monthly:true,test:!giftaleProduction}))return;if(!d.open||owner!==giftaleCloudUser||!storeStripeDev()||storeMembership()?.ready!==true||managed!==!!storeMembership()?.managed)return;",
 "if(!managed&&!await checkout.confirm({name:'サブスクリプションパス',amount:500,monthly:true,test:!giftaleProduction}))return;if(owner!==giftaleCloudUser){checkout?.blocked('account_changed');return}if(!d.open){checkout?.blocked('dialog_closed');return}if(!storeStripeDev()){checkout?.blocked('checkout_unavailable');return}if(storeMembership()?.ready!==true){checkout?.blocked('summary_not_ready');return}if(managed!==!!storeMembership()?.managed){checkout?.blocked('membership_changed');return}"],
 ["else{const q=await storeStripeCall('membership_start');window.giftaleMonetization?.passCheckout();storeStripeRedirect(q.url,null)}\n }catch(e){status.textContent=e.message}",
 "else{const q=await checkout.prepare('membership_start');window.giftaleMonetization?.passCheckout();checkout.redirect(q.url,null)}\n }catch(e){checkout?.failed(e);status.textContent=e.message}"],
 ["window.giftaleMonetization?.passClick();const owner=giftaleCloudUser;storeBusy=true;try{if(!await giftaleDialog.checkout({name:'サブスクリプションパス',amount:500,monthly:true,test:!giftaleProduction}))return;if(owner!==giftaleCloudUser||!storeStripeDev()||storeMembership()?.ready!==true||storeMembershipActive())return;const q=await storeStripeCall('membership_start');window.giftaleMonetization?.passCheckout();storeStripeRedirect(q.url,null)}catch(e){storeMessage=e.message}",
 "window.giftaleMonetization?.passClick();const owner=giftaleCloudUser,checkout=giftaleCheckoutTelemetry.attempt('pass',{product:'membership',quantity:1});storeBusy=true;try{if(!await checkout.confirm({name:'サブスクリプションパス',amount:500,monthly:true,test:!giftaleProduction}))return;if(owner!==giftaleCloudUser)return checkout.blocked('account_changed');if(!storeStripeDev())return checkout.blocked('checkout_unavailable');if(storeMembership()?.ready!==true)return checkout.blocked('summary_not_ready');if(storeMembershipActive())return checkout.blocked('membership_changed');const q=await checkout.prepare('membership_start');window.giftaleMonetization?.passCheckout();checkout.redirect(q.url,null)}catch(e){checkout.failed(e);storeMessage=e.message}"],
 ["if(!storeStripeDev()||giftaleBetaProduction())return;let x=storeCatalog[i];\n if(x?.revival&&!storyRevivalSaleOpen())return;if(storeBusy||screen!=='shop'||!x||!x.checkout_available||storeOwner!==giftaleCloudUser||!storeSummary?.ready||!Number.isSafeInteger(quantity)||quantity<1)return;\n if(x.kind==='theme'&&(x.owned||storeOwn(x.id)||quantity!==1||mode!=='full'))return;\n if(!storeSummary?.linked){storeMessage='購入にはGoogle連携が必要です';storeDetailRender();return}\n if(!['full','complete'].includes(mode)||mode==='complete'&&(x.kind!=='bundle'||quantity!==1||x.complete_price==null))return;\n let price=mode==='complete'?x.complete_price:x.price_yen*quantity;\n if(!Number.isInteger(price)||price<50||price>100000){storeMessage='1回の決済金額は50円〜10万円です';storeDetailRender();return}",
 "let x=storeCatalog[i];const checkout=giftaleCheckoutTelemetry.attempt('shop',{product:x?.id,quantity,mode});if(!storeStripeDev())return checkout.blocked('checkout_unavailable');if(giftaleBetaProduction())return checkout.blocked('beta_disabled');\n if(x?.revival&&!storyRevivalSaleOpen())return checkout.blocked('sale_closed');if(storeBusy)return checkout.blocked('busy');if(screen!=='shop')return checkout.blocked('shop_closed');if(!x||!x.checkout_available)return checkout.blocked('product_unavailable');if(storeOwner!==giftaleCloudUser)return checkout.blocked('shop_owner_changed');if(!storeSummary?.ready)return checkout.blocked('summary_not_ready');if(!Number.isSafeInteger(quantity)||quantity<1)return checkout.blocked('invalid_quantity');\n if(x.kind==='theme'&&(x.owned||storeOwn(x.id)||quantity!==1||mode!=='full'))return checkout.blocked(x.owned||storeOwn(x.id)?'already_owned':'invalid_mode');\n if(!storeSummary?.linked){checkout.blocked('google_not_linked');storeMessage='購入にはGoogle連携が必要です';storeDetailRender();return}\n if(!['full','complete'].includes(mode)||mode==='complete'&&(x.kind!=='bundle'||quantity!==1||x.complete_price==null))return checkout.blocked('invalid_mode');\n let price=mode==='complete'?x.complete_price:x.price_yen*quantity;\n if(!Number.isInteger(price)||price<50||price>100000){checkout.blocked('invalid_amount');storeMessage='1回の決済金額は50円〜10万円です';storeDetailRender();return}"],
 ["const owner=giftaleCloudUser;storeBusy=true;\n try{if(!await giftaleDialog.checkout({name:x.name+label,amount:price,test:!giftaleProduction}))return;if(owner!==giftaleCloudUser||!storeStripeDev()||screen!=='shop'||storeOwner!==owner||!storeSummary?.ready||!storeSummary?.linked)return;const current=storeCatalog.find(y=>y.id===x.id);if(current?.revival&&!storyRevivalSaleOpen())return;if(!current?.checkout_available||(mode==='complete'?current.complete_price:current.price_yen*quantity)!==price)return;if(storeDetailDialog)storeDetailRender();let q=await storeStripeCall('start',{product:x.id,expected_amount:price,quantity,purchase_mode:mode});if(q.url){window.giftaleMonetization?.product('shop_checkout_redirect',x,{mode,quantity,order:q.order?.id});storeStripeRedirect(q.url,q.order);return}await storeRefresh(true);storeCatalog=await storeRPC('catalog');storeMessage=storeStripeStatusLabel(q.order?.status)}\n catch(e){storeMessage=e.message}",
 "const owner=giftaleCloudUser;storeBusy=true;\n try{if(!await checkout.confirm({name:x.name+label,amount:price,test:!giftaleProduction}))return;if(owner!==giftaleCloudUser)return checkout.blocked('account_changed');if(!storeStripeDev())return checkout.blocked('checkout_unavailable');if(screen!=='shop')return checkout.blocked('shop_closed');if(storeOwner!==owner)return checkout.blocked('shop_owner_changed');if(!storeSummary?.ready)return checkout.blocked('summary_not_ready');if(!storeSummary?.linked)return checkout.blocked('google_not_linked');const current=storeCatalog.find(y=>y.id===x.id);if(current?.revival&&!storyRevivalSaleOpen())return checkout.blocked('sale_closed');if(!current?.checkout_available)return checkout.blocked('product_unavailable');if((mode==='complete'?current.complete_price:current.price_yen*quantity)!==price)return checkout.blocked('price_changed');if(storeDetailDialog)storeDetailRender();let q=await checkout.prepare('start',{product:x.id,expected_amount:price,quantity,purchase_mode:mode});if(q.url){window.giftaleMonetization?.product('shop_checkout_redirect',x,{mode,quantity,order:q.order?.id});checkout.redirect(q.url,q.order);return}await storeRefresh(true);storeCatalog=await storeRPC('catalog');storeMessage=storeStripeStatusLabel(q.order?.status)}\n catch(e){checkout.failed(e);storeMessage=e.message}"]
 ];
 for(const [a,b] of changes)s=once(s,a,b);
 new Function(s);return s;
}
export function applyCheckoutTelemetry(out,{publishedAt=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Tokyo'})}={}){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(publishedAt))throw Error('Invalid release date');
 const read=f=>readFileSync(join(out,f),'utf8'),write=(f,s)=>writeFileSync(join(out,f),s);
 const formerDialog='core/custom-dialog-20261226-v1.js',newDialog='core/custom-dialog-checkout-telemetry-v1.js';
 const formerStore='core/store-combined-20261230-v1.js',newStore='core/store-checkout-telemetry-v1.js';
 const asset='core/checkout-telemetry-v1.js',script=readFileSync(new URL('./telemetry.js',import.meta.url),'utf8');
 const oldDialog=read(formerDialog),dialog=patchDialog(oldDialog),oldStore=read(formerStore),store=patchStore(oldStore);
 const ref=(path,data)=>'src="'+path+'?v='+sha(data).slice(0,12)+'"';
 let html=read('index.html');
 if(html!==read('notice-check-20261225-v3.html'))throw Error('Entry mismatch before payment diagnostics');
 html=once(html,ref(formerDialog,oldDialog),ref(newDialog,dialog));
 html=once(html,ref(formerStore,oldStore),ref(newStore,store));
 const tag='<script '+ref(newStore,store);
 html=once(html,tag,'<script '+ref(asset,script)+'></script>'+tag);
 const note='data/release-notes.js',original=read(note);
 if(!original.includes('hotfix-20261230')||!original.includes('sparring-20261229')||original.includes('checkout-telemetry-20261230'))throw Error('Checkout history baseline mismatch');
 const item={id:'checkout-telemetry-20261230',publishedAt,title:'購入手続きの改善',sections:[{heading:'不具合調査・計測の改善',items:['購入手続きが途中で止まる場合の原因を確認しやすくしました。']}]};
 const notes=original+'\ngiftaleReleaseNotes.unshift('+JSON.stringify(item)+');\n';
 new Function(notes);html=once(html,ref(note,original),ref(note,notes));write(note,notes);
 const version=sha(html).slice(0,16);
 if(!/<meta name="giftale-release-version" content="[a-f0-9]+">/.test(html))throw Error('Missing entry version');
 html=html.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');
 write(newDialog,dialog);write(newStore,store);write(asset,script);
 write('index.html',html);write('notice-check-20261225-v3.html',html);
 write('release-version.json',JSON.stringify({version})+'\n');
}
