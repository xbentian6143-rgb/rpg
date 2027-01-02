import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const here=dirname(fileURLToPath(import.meta.url)),hash=s=>createHash('sha256').update(s).digest('hex').slice(0,12);
export function extendSaleFunnel(src){
 const anchor='const allowed=new Set([';
 if(src.split(anchor).length!==2)throw Error('Unexpected sale analytics baseline');
 const result=src.replace(anchor,anchor+"\"newyear_banner_view\",\"newyear_popup_view\",\"newyear_popup_dismiss\",\"newyear_notice_view\",\"newyear_sale_click\",\"newyear_sale_view\",\"newyear_offer_view\",\"newyear_buy_click\",\"newyear_checkout_confirm\",\"newyear_checkout_cancel\",\"newyear_checkout_redirect\",\"newyear_checkout_error\",\"newyear_purchase_complete\",\"newyear_trial_click\",\"newyear_trial_confirm\",\"newyear_trial_cancel\",\"newyear_trial_start\",\"newyear_trial_error\",\"newyear_redeem_click\",\"newyear_redeem_complete\",\"newyear_action_blocked\",");
 new Function(result);return result;
}
export function applyNewYear(out){
 const read=f=>readFileSync(resolve(out,f),'utf8'),put=(f,s)=>writeFileSync(resolve(out,f),s);
 let html=read('index.html');
 if(html.includes('newyear/client.js'))throw Error('New Year is already installed');
 const stores=[...html.matchAll(/<script src="(core\/store-[^"?]+\.js)(?:\?[^" ]*)?"[^>]*><\/script>/g)];
 if(stores.length!==1)throw Error('Expected one active production store script');
 const store=stores[0][1];let src=read(store);
 const replace=(a,b)=>{if(src.split(a).length!==2)throw Error('Missing/ambiguous store hook '+a);src=src.replace(a,b)};
 if(!src.includes('function storeInboxExtraNotices()')){
  replace('function storeInboxPage(){',"function storeInboxExtraNotices(){return ''}\nfunction storeInboxExtraUnread(){return 0}\nfunction storeInboxPage(){");
  replace('(v2WelcomeUnread()?1:0))+\' 件 / 未受取 ',"(v2WelcomeUnread()?1:0)+storeInboxExtraUnread())+' 件 / 未受取 ");
  replace("+(storeInboxOwner===giftaleCloudUser&&storeAvailable()&&storeInbox.length?", "+storeInboxExtraNotices()+(storeInboxOwner===giftaleCloudUser&&storeAvailable()&&storeInbox.length?");
 }
 // Merge the local campaign into the ordinary chronological list without
 // changing saved server row indices (read, claim, attachments).
 replace('function storeInboxExtraNotices(){',`function storeInboxExtraRows(){return []}
function storeInboxChronologicalRows(renderRow){
 const ordinary=storeInboxOwner===giftaleCloudUser&&storeAvailable()&&storeInbox.length?storeInbox.map((n,i)=>({published_at:n.published_at,html:renderRow(n,i)})):[];
 const time=row=>{const t=Date.parse(row.published_at);return Number.isFinite(t)?t:-Infinity};
 return ordinary.concat(storeInboxExtraRows()).sort((a,b)=>time(b)-time(a)).map(row=>row.html).join('');
}
function storeInboxExtraNotices(){`);
 replace("+storeInboxExtraNotices()+(storeInboxOwner===giftaleCloudUser&&storeAvailable()&&storeInbox.length?storeInbox.map((n,i)=>panel(", "+storeInboxExtraNotices()+storeInboxChronologicalRows((n,i)=>panel(");
 replace("btn('読む','storeRead('+i+')',storeBusy)))).join(''):'')+v2WelcomePanel()", "btn('読む','storeRead('+i+')',storeBusy))))+v2WelcomePanel()");
 for(const f of ['storeStripeDev','storeStripeCall','storeStripeRedirect','storePurchaseComplete','storeMembershipPage','storeDetailRender','storeFilterSet','storeInboxExtraNotices','v2InboxUnread'])if(!src.includes('function '+f+'('))throw Error('Missing sale integration dependency '+f);
 const next='core/store-newyear-20270101.js'; put(next,src);html=html.replace(stores[0][0],'<script src="'+next+'?v='+hash(src)+'"></script>');
 if(!existsSync(join(out,'media/ticket-series.png')))throw Error('Missing ticket artwork');
 mkdirSync(join(out,'newyear'),{recursive:true});
 let suffix='';for(const f of ['style.css','model.js','client.js']){const v=readFileSync(join(here,'web',f),'utf8');put('newyear/'+f,v);suffix+=f.endsWith('.css')?'<link rel="stylesheet" href="newyear/'+f+'?v='+hash(v)+'">':'<script src="newyear/'+f+'?v='+hash(v)+'"></script>'}
 const homes=[...html.matchAll(/<script src="(ui\/home-layout(?:-[\w-]+)?\.js)(?:\?[^" ]*)?"[^>]*><\/script>/g)];
 if(homes.length!==1)throw Error('Expected one active home script');
 let home=read(homes[0][1]);
 if(!home.includes('function floorLayout(')){
  const start=home.indexOf(' function mount(){'),end=home.indexOf(' function modal(',start);
  if(start<0||end<=start||!home.slice(start,end).includes('gh-landscape'))throw Error('Unexpected home mount');
  home=home.slice(0,start)+readFileSync(join(here,'web/floor.js.txt'),'utf8')+home.slice(end);
 }
 // Replace only the home action fragment, leaving existing story navigation intact.
 if(home.includes('tw-home-dual')){
  const begin=home.indexOf("'<div class=\"home-actions gh-explore'"),finish=home.indexOf("'<small>ストーリー ",begin);
  if(begin<0||finish<=begin)throw Error('Could not locate dual home CTA');
  const fragment=home.slice(begin,finish);const middle=fragment.indexOf("<button type=\"button\" class=\"home-primary\""),tail=fragment.indexOf("'</strong></button>'");
  if(middle<0||tail<0||!fragment.includes('tw-home-territory'))throw Error('Unexpected territorial CTA');
  // Retain existing non-territory label/click path via original button snippet.
  const btn=fragment.slice(middle,tail)+"</strong></button>";
  // Reuse the separately verified conditional action from dev, only on existing stage1 interface.
  const old=fragment;
  const replacement=readFileSync(join(here,'web/home-action.js.txt'),'utf8');
  home=home.replace(old,replacement);
 }
 new Function(home);const homePath='ui/home-layout-newyear-20270101.js';put(homePath,home);html=html.replace(homes[0][0],'<script src="'+homePath+'?v='+hash(home)+'"></script>');
 const fit=readFileSync(join(here,'web/home-fit.css'),'utf8');put('newyear/home-fit.css',fit);suffix+='<link rel="stylesheet" href="newyear/home-fit.css?v='+hash(fit)+'">';
 // Extend the already verified collector only in this final overlay, preserving frozen earlier release checks.
 const oldFunnel='core/monetization-funnel-20261227-v1.js',newFunnel='core/monetization-funnel-newyear-20270101.js';
 const baseline=read(oldFunnel),extended=extendSaleFunnel(baseline),funnelRef='src="'+oldFunnel+'?v='+hash(baseline)+'"';
 if(html.split(funnelRef).length!==2)throw Error('Unexpected active sale analytics script');
 put(newFunnel,extended);html=html.replace(funnelRef,'src="'+newFunnel+'?v='+hash(extended)+'"');
 if(html.split('</body>').length!==2)throw Error('Missing body end');html=html.replace('</body>',suffix+'</body>');const ver=createHash('sha256').update(html).digest('hex').slice(0,16);const tags=html.match(/<meta name="giftale-release-version" content="[a-f0-9]+">/g);if(tags?.length!==1)throw Error('Release version mismatch');html=html.replace(tags[0],'<meta name="giftale-release-version" content="'+ver+'">');put('index.html',html);put('notice-check-20261225-v3.html',html);put('release-version.json',JSON.stringify({version:ver})+'\n');
}

