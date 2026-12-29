import {readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const here=dirname(fileURLToPath(import.meta.url));
const hash=s=>createHash('sha256').update(s).digest('hex');
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Monetization overlay baseline mismatch: '+a.slice(0,100));return s.replace(a,()=>b)};
export function applyMonetizationFunnel(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const script=readFileSync(join(here,'monetization-funnel.js'),'utf8'),asset='core/monetization-funnel-20261227-v1.js';put(asset,script);
 const mappings={};
 function patch(file,next,pairs){let s=read(file);for(const [a,b] of pairs)s=replace(s,a,b);put(next,s);mappings[file]=[next,hash(s).slice(0,12)]}
 patch('game-dialogs-20261226-v1.js','game-monetization-20261227-v1.js',[
  ["function giftaleAnalyticsScreen(){\n if(!giftaleBetaTrackingAllowed())return;","function giftaleAnalyticsScreen(){\n if(!giftaleBetaTrackingAllowed())return;\n window.giftaleMonetization?.screenView(screen,typeof storeFilter==='undefined'?'':storeFilter);"]
 ]);
 patch('core/store-dialogs-20261226-v1.js','core/store-monetization-20261227-v1.js',[
  ["storeDetailRender();d.showModal()}\nfunction storeDetailClose","storeDetailRender();d.showModal();window.giftaleMonetization?.detail(storeCatalog[i])}\nfunction storeDetailClose"],
  ["function storeDetailMode(combine){storeTryCombine=!!combine;storeDetailRender()}","function storeDetailMode(combine){if(storeTryCombine!==!!combine)window.giftaleMonetization?.trial(storeCatalog.find(x=>x.id===storeDetailId),combine?'combine':'single');storeTryCombine=!!combine;storeDetailRender()}"],
  ["storeDetailId=x.id;storeDetailQuantity=1;storeDetailRender()}","const changed=storeDetailId!==x.id;storeDetailId=x.id;storeDetailQuantity=1;storeDetailRender();if(changed)window.giftaleMonetization?.detail(x,true)}"],
  ["if(i<0||storeBusy)return;await storeBuy(i,","if(i<0||storeBusy)return;window.giftaleMonetization?.product('shop_buy_click',storeCatalog[i],{mode,quantity:mode==='complete'||storeCatalog[i].kind==='theme'?1:storeDetailQuantity});await storeBuy(i,"],
  ["if(q.url){storeStripeRedirect(q.url,q.order);return}","if(q.url){window.giftaleMonetization?.product('shop_checkout_redirect',x,{mode,quantity,order:q.order?.id});storeStripeRedirect(q.url,q.order);return}"],
  ["d.showModal();\n if(!storeStripeDev()){join.disabled","d.showModal();window.giftaleMonetization?.passView('leader');\n if(!storeStripeDev()){join.disabled"],
  ["managed=!!storeMembership()?.managed;storeBusy=true;","managed=!!storeMembership()?.managed;if(!managed)window.giftaleMonetization?.passClick();storeBusy=true;"],
  ["else{const q=await storeStripeCall('membership_start');storeStripeRedirect(q.url,null)}","else{const q=await storeStripeCall('membership_start');window.giftaleMonetization?.passCheckout();storeStripeRedirect(q.url,null)}"],
  ["if(storeBusy||!storeStripeDev()||storeMembership()?.ready!==true||storeMembershipActive())return;\n const owner=","if(storeBusy||!storeStripeDev()||storeMembership()?.ready!==true||storeMembershipActive())return;\n window.giftaleMonetization?.passClick();const owner="],
  ["const q=await storeStripeCall('membership_start');storeStripeRedirect(q.url,null)}catch(e){storeMessage","const q=await storeStripeCall('membership_start');window.giftaleMonetization?.passCheckout();storeStripeRedirect(q.url,null)}catch(e){storeMessage"]
 ]);
 patch('ui/detail-analysis.js','ui/detail-analysis-monetization-20261227-v1.js',[
  ["<button type=\"button\" data-analysis-offer>月額パスの詳細を見る</button>","<div class=\"da-topics\"><button type=\"button\" data-analysis-offer data-analysis-topic=\"style\">戦い方の判定根拠</button><button type=\"button\" data-analysis-offer data-analysis-topic=\"attribute\">属性別の割合</button><button type=\"button\" data-analysis-offer data-analysis-topic=\"form\">形式別の割合</button><button type=\"button\" data-analysis-offer data-analysis-topic=\"damage\">属性別のダメージ</button><button type=\"button\" data-analysis-offer data-analysis-topic=\"status\">状態異常の付与</button><button type=\"button\" data-analysis-offer data-analysis-topic=\"indirect\">毒・火傷などのダメージ</button></div><button type=\"button\" data-analysis-offer data-analysis-topic=\"all\">月額パスの詳細を見る</button>"],
  ["else{d.close();void storeOpen('shop','membership')}","else{if(!demo)window.giftaleMonetization?.locked(b.dataset.analysisTopic,index?'member':'party');d.close();void storeOpen('shop','membership')}"],
  ["d.showModal();fill();if(!isDev","d.showModal();fill();if(!sampleOnly&&!demo)window.giftaleMonetization?.recordView(paid);if(!isDev"]
 ]);
 patch('ui/guild-ranking.js','ui/guild-ranking-monetization-20261227-v1.js',[
  ["selected=Number(b.dataset.grRow);paint();d.scrollTop=0","selected=Number(b.dataset.grRow);if(mode==='live'&&result?.rows?.[selected]&&!result.rows[selected].isSelf)window.giftaleMonetization?.otherParty();paint();d.scrollTop=0"],
  ["d.showModal();if(sampleOnly)paint();else void refresh()","d.showModal();if(sampleOnly)paint();else{window.giftaleMonetization?.rankView();void refresh()}"]
 ]);
 const css='ui/monetization-funnel-20261227-v1.css',style='.da-topics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:8px 0}.da-topics button{font-size:13px;min-height:40px;padding:5px;white-space:normal}';put(css,style);
 let finalVersion;
 for(const file of ['index.html','notice-check-20261225-v3.html']){
  let s=read(file);
  for(const [old,[next,h]] of Object.entries(mappings)){const re=new RegExp('src="'+old.replaceAll('.','\\.')+'\\?v=[a-f0-9]+"','g');if((s.match(re)||[]).length!==1)throw Error('asset mismatch '+file+' '+old);s=s.replace(re,'src="'+next+'?v='+h+'"')}
  s=replace(s,'<script id="giftale-game-script"','<link rel="stylesheet" href="'+css+'?v='+hash(style).slice(0,12)+'"><script src="'+asset+'?v='+hash(script).slice(0,12)+'"></script><script id="giftale-game-script"');
  if(!finalVersion)finalVersion=hash(s).slice(0,16);
  s=s.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+finalVersion+'"');put(file,s);
 }
 put('release-version.json',JSON.stringify({version:finalVersion})+'\n');
 put('privacy.html',replace(read('privacy.html'),'流入元やキャンペーンの情報、ゲーム内のおもな操作記録：サービス改善や広報施策の評価のため。','流入元やキャンペーンの情報、ゲーム内のおもな操作記録（ショップの商品閲覧・試着・購入手続き、冒険の記録・月額パス案内、ギルドランキングの閲覧やその後の画面遷移など）：サービス改善や広報施策の評価のため。操作記録にカード番号や認証情報は含めません。'));

}
