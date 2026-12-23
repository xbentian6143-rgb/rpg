// Run after the existing formal release transformations; no deploy or sales activation.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
export function applyLivePaymentUi(out){
 const path=join(out,'core/store.js');
 let s=readFileSync(path,'utf8');
 const replace=(a,b)=>{if(!s.includes(a))throw Error('Unrecognized store source: '+a);s=s.replaceAll(a,b)};
 replace('function storeStripeDev(){return false}',"function storeStripeDev(){return location.origin==='https://giftale.games'&&window.v2GoogleEnabled===true&&!!giftaleCloudUser&&giftaleLinkKnownUser===giftaleCloudUser&&giftaleLinkKnownState==='linked'&&storeAvailable()}");
 replace('Stripeのテスト設定・通信状況を確認してください','決済サービスへの接続をご確認ください');
 replace('テスト購入履歴','購入履歴');
 replace('未完了のテスト注文','未完了の注文');
 replace('テスト決済 ¥','決済 ¥');
 replace('Stripeテスト購入','購入手続きへ');
 replace('予定価格 ¥','価格 ¥');
 replace('月額500円で登録（テスト）','月額500円で登録');
 replace('月額500円で登録する（テスト）','月額500円で登録する');
 replace('月額500円のStripeテスト登録を開始します。実際の支払いは発生しません。','月額500円で自動更新されます。初回と毎月500円。最低継続期間なし。次回更新前まで解約可能、日割り返金なし。契約確認画面へ進みますか？');
 replace('をStripeでテスト購入しますか？ ¥','の購入手続きに進みますか？ 合計 ¥');
 // Only this confirmation suffix is replaced.
 replace("+'。実際の支払いは発生しません。'))return;","+'。決済確認後に利用できます。正常に付与された商品の自己都合返金は原則不可です。'))return;");
 // Variants: formal build replaces two informational notes before overlay.
 s=s.replaceAll('販売開始時にお知らせします。','月額500円で自動更新。次回更新前に解約可能。日割り返金なし。<a href="./tokushoho.html" target="_blank" rel="noopener">販売条件・特商法表記</a>');
 s=s.replaceAll('テスト環境のため実際の支払いは発生しません。','月額500円で自動更新。次回更新前に解約可能。日割り返金なし。<a href="./tokushoho.html" target="_blank" rel="noopener">販売条件・特商法表記</a>');
 s=s.replaceAll('月額パスの販売は準備中です。','月額500円で自動更新。次回更新前に解約可能。日割り返金なし。<a href="./tokushoho.html" target="_blank" rel="noopener">販売条件・特商法表記</a>');
 s=s.replaceAll('テスト決済です。実際の支払いは発生しません。','月額500円で自動更新。次回更新前に解約可能。日割り返金なし。<a href="./tokushoho.html" target="_blank" rel="noopener">販売条件・特商法表記</a>');
 s=s.replaceAll('テスト環境：衣装とテーマ「星詠み」を購入できます。実際の支払いは発生しません。','衣装とテーマを購入できます。');
 s=s.replaceAll("'<p class=\"membership-active-note\">月額パスは販売開始までお待ちください</p>'","btn('Google連携して登録へ','giftaleAccountDialog()',storeBusy)");
 s=s.replaceAll("if(!storeStripeDev()){join.hidden=true;status.textContent='販売開始までお待ちください。';return}","if(!storeStripeDev()){join.disabled=false;join.textContent='Google連携へ';status.textContent='登録にはGoogle連携が必要です。';join.onclick=()=>{d.close();giftaleAccountDialog()};return}");
 replace('同じシリーズも繰り返し交換できます。','既に所持しているシリーズへの重複交換はできません。');
 replace("x.kind==='bundle'&&x.for_sale&&membershipSeries.has(x.id)&&storeMembershipTickets()","x.kind==='bundle'&&x.for_sale&&!storeOwn(x.id)&&membershipSeries.has(x.id)&&storeMembershipTickets()");
 replace("!x.for_sale||!membershipSeries.has(x.id)||!storeMembershipTickets()","!x.for_sale||storeOwn(x.id)||!membershipSeries.has(x.id)||!storeMembershipTickets()");
 // Remove internal-only celebration button while keeping the actual post-checkout celebration.
 replace("(storeFilter==='membership'&&storeStripeDev()&&storeMembershipActive()?btn('購入完了演出を確認（開発用）','storeMembershipCelebration()',storeBusy):'')+",'');
 replace("+'<button onclick=\"storeDetailClose()\" '","+ '<p><a href=\"./tokushoho.html\" target=\"_blank\" rel=\"noopener\">販売条件・特商法表記</a></p>'+'<button onclick=\"storeDetailClose()\" '");
 replace("+btn('更新',\"storeOpen('shop')\",storeBusy)","+ '<a href=\"./tokushoho.html\" target=\"_blank\" rel=\"noopener\">特定商取引法に基づく表記</a>'+btn('更新',\"storeOpen('shop')\",storeBusy)");
 if(/実際の支払いは発生しません|テスト購入|購入完了演出を確認（開発用）/.test(s))throw Error('Test-only checkout text remains');
 new Function(s);
 writeFileSync(path,s);
}
