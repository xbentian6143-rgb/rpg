import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Shop Google link anchor mismatch: '+a);return s.replace(a,()=>b)};
export function patchShop(s){
 for(const [a,b] of [['storeQuantityMarkup','storeGuestOriginalQuantityMarkup'],['storeShopPage','storeGuestOriginalShopPage']])s=once(s,'function '+a+'(','function '+b+'(');
 for(const action of ["'storeDetailBuy()'","'storeBuy('+i+')'"]){
  s=once(s,"btn(x.checkout_available?'購入手続きへ':'試着のみ・購入準備中',"+action+",!storeStripeDev()||storeBusy||!x.checkout_available)","storeGuestPurchaseButton(x,"+action+")");
 }
 const code=s+'\n'+readFileSync(new URL('./guest-link.js',import.meta.url),'utf8');new Function(code);return code;
}
export function applyShopGoogleLink(out){
 const read=f=>readFileSync(join(out,f),'utf8'),write=(f,s)=>writeFileSync(join(out,f),s);
 const old='core/store-checkout-telemetry-v1.js',next='core/store-shop-google-link-v1.js',before=read(old),code=patchShop(before);
 let html=read('index.html');
 if(html!==read('notice-check-20261225-v3.html'))throw Error('Entry mismatch');
 html=once(html,'src="'+old+'?v='+sha(before).slice(0,12)+'"','src="'+next+'?v='+sha(code).slice(0,12)+'"');
 const version=sha(html).slice(0,16);
 const tag=html.match(/<meta name="giftale-release-version" content="[a-f0-9]+">/g);
 if(tag?.length!==1)throw Error('Missing release version');
 html=once(html,tag[0],'<meta name="giftale-release-version" content="'+version+'">');
 write(next,code);write('index.html',html);write('notice-check-20261225-v3.html',html);write('release-version.json',JSON.stringify({version})+'\n');
}
