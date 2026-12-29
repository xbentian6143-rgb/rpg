/* Payment UI only. Requests, prices, order validation and redirect remain unchanged. */
let giftaleCheckoutPreparing=null;
function giftaleCheckoutPreparation(){
 if(giftaleCheckoutPreparing)return giftaleCheckoutPreparing;
 let d, pendingTimer, redirectTimer, view;
 try{
  d=document.createElement('dialog');d.className='guide-dialog giftale-custom-dialog giftale-checkout-preparing';
  d.setAttribute('aria-labelledby','giftale-checkout-prep-title');d.setAttribute('aria-describedby','giftale-checkout-prep-message');
  const spinner=document.createElement('span');spinner.className='giftale-checkout-spinner';spinner.setAttribute('aria-hidden','true');
  const title=document.createElement('h2');title.id='giftale-checkout-prep-title';title.className='giftale-custom-title';title.textContent='決済ページの準備中です…';
  const message=document.createElement('p');message.id='giftale-checkout-prep-message';message.className='giftale-custom-message';message.setAttribute('role','status');message.textContent='そのままお待ちください。まだ支払いは発生していません。';
  const close=document.createElement('button');close.type='button';close.className='giftale-custom-no';close.textContent='閉じる';close.hidden=true;
  d.append(spinner,title,message,close);
  const dispose=()=>{clearTimeout(pendingTimer);clearTimeout(redirectTimer);if(giftaleCheckoutPreparing===view)giftaleCheckoutPreparing=null;try{if(d.open)d.close();d.remove()}catch{}};
  view={dispose,redirected(){clearTimeout(pendingTimer);clearTimeout(redirectTimer);redirectTimer=setTimeout(()=>{
    title.textContent='決済ページへの移動を確認してください';message.textContent='画面が切り替わらない場合は、購入履歴から未完了の注文を再開できます。';spinner.hidden=true;close.hidden=false;
   },15000)}};
  close.onclick=dispose;d.addEventListener('cancel',e=>{e.preventDefault();if(!close.hidden)dispose()});d.addEventListener('close',dispose,{once:true});
  document.body.append(d);d.showModal();giftaleCheckoutPreparing=view;
  pendingTimer=setTimeout(()=>{message.textContent='通信に時間がかかっています。そのままお待ちください。'},10000);
  return view;
 }catch(e){try{d?.remove()}catch{}return null}
}
window.addEventListener('pageshow',()=>giftaleCheckoutPreparing?.dispose());
async function storeStripeCall(...args){
 const prepares=args[0]==='start'||args[0]==='membership_start';
 const view=prepares?giftaleCheckoutPreparation():null;
 try{
  const result=await giftaleOriginalStripeCall.apply(this,args);
  if(view){if(result?.url)view.redirected();else view.dispose()}
  return result;
 }catch(e){view?.dispose();throw e}
}
function storeStripeRedirect(...args){
 const view=giftaleCheckoutPreparation();
 try{
  const result=giftaleOriginalStripeRedirect.apply(this,args);
  view?.redirected();
  if(result&&typeof result.then==='function')return result.catch(e=>{view?.dispose();throw e});
  return result;
 }catch(e){view?.dispose();throw e}
}
