/* App-owned modal dialogs; only OS/browser security and installation prompts remain native. */
(function(root){
 'use strict';
 let active=null, seq=0;
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=String(text);return el};
 function show(kind, opts={}){
  const fallback=kind==='input'?null:false;
  // A duplicate click must never start a second confirmation or transaction.
  if(active)return kind==='notice'?active.then(()=>show(kind,opts)):Promise.resolve(fallback);
  const promise=new Promise(resolve=>{
   const previous=document.activeElement,id='giftale-custom-'+(++seq),d=make('dialog','guide-dialog giftale-custom-dialog');
   d.dataset.kind=kind;d.setAttribute('aria-labelledby',id+'-title');d.setAttribute('aria-describedby',id+'-message');
   const title=make('h2','giftale-custom-title',opts.title||({ask:'確認',notice:'お知らせ',input:'入力',copy:'投稿文をコピー'}[kind]||'確認'));title.id=id+'-title';
   const body=make('p','giftale-custom-message',opts.message||'');body.id=id+'-message';
   d.append(title);
   if(opts.summary){
    const summary=make('div','giftale-custom-summary');
    summary.append(make('strong','giftale-custom-product',opts.summary.name),make('span','giftale-custom-price',opts.summary.price));d.append(summary);
   }
   d.append(body);
   if(opts.note)d.append(make('p','giftale-custom-note',opts.note));
   let field,error;
   if(kind==='input'||kind==='copy'){
    field=make(kind==='copy'?'textarea':'input','giftale-custom-field');field.id=id+'-field';field.value=String(opts.value??'');
    if(kind==='copy'){field.readOnly=true;field.rows=4}else{field.type='text';field.autocomplete='off';if(opts.maxLength)field.maxLength=opts.maxLength}
    const label=make('label','giftale-custom-label',opts.label||(kind==='copy'?'コピーする文章':'入力内容'));label.htmlFor=field.id;
    d.append(label,field);error=make('p','giftale-custom-error','');error.setAttribute('role','status');d.append(error);
   }
   const actions=make('div','giftale-custom-actions'),yes=make('button','primary giftale-custom-yes',opts.yes||({input:'決定',copy:'閉じる',notice:'閉じる'}[kind]||'続ける'));
   yes.type='button';actions.append(yes);let no;
   if(kind==='ask'||kind==='input'){no=make('button','giftale-custom-no',opts.no||'キャンセル');no.type='button';actions.append(no)}
   d.append(actions);let finished=false;
   const finish=value=>{if(finished)return;finished=true;if(d.open)d.close();d.remove();if(previous?.isConnected&&!document.querySelector('.giftale-custom-dialog[open]'))try{previous.focus({preventScroll:true})}catch{}resolve(value)};
   yes.onclick=()=>{if(kind==='input'){const value=field.value,invalid=opts.validate?.(value);if(invalid){error.textContent=invalid;field.focus();return}finish(value)}else finish(true)};
   if(no)no.onclick=()=>finish(fallback);
   d.addEventListener('cancel',e=>{e.preventDefault();finish(fallback)});
   // Account-switch and other safety screens can close all dialogs externally.
   // Treat every external close as cancellation, never as approval.
   d.addEventListener('close',()=>finish(fallback));
   if(field&&kind==='input')field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();yes.click()}});
   document.body.append(d);
   try{d.showModal();if(kind==='copy'){field.focus();field.select()}else if(field){field.focus();field.select()}else (no||yes).focus({preventScroll:true})}
   catch(e){console.error('Giftale dialog',e);finish(fallback)}
  });
  active=promise;promise.then(()=>{if(active===promise)active=null});return promise;
 }
 const api={
  ask:(message,opts={})=>show('ask',{...opts,message}),
  notice:(message,opts={})=>show('notice',{...opts,message}),
  input:(message,value='',opts={})=>show('input',{...opts,message,value}),
  copyText:(message,value)=>show('copy',{title:'投稿文をコピー',message,value,yes:'閉じる'}),
  checkout:({name,amount,monthly=false,test=false,resume=false})=>show('ask',{
   title:'決済ページへ進む',summary:{name,price:(monthly?'月額 ':'')+Number(amount).toLocaleString('ja-JP')+'円'},
   message:resume?'決済サービス（Stripe）の決済ページを再度開きます。':'決済サービス（Stripe）の決済ページを開きます。ここではまだ支払いは発生しません。',
   note:(monthly?'月額で自動更新されます。決済ページで内容をご確認ください。':'決済ページで内容を確認し、支払いを確定してください。')+(test?'\n開発用のテスト決済です。実際の支払いは発生しません。':monthly?'\n初回・毎月500円。最低継続期間なし。次回更新前まで解約可能、日割り返金なし。':'\n決済確認後に利用できます。正常に付与された商品の自己都合返金は原則不可です。'),
   yes:'決済ページへ進む',no:'キャンセル'
  }),
  // The game's initial read must stop on invalid data; recovery only follows
  // explicit confirmation. Never create an empty adventure in this path.
  startupRecovery:async({restore,reload,recoveryHref})=>{
   const app=document.getElementById('app');
   if(app){const box=make('section','giftale-panel');box.append(make('h2','', 'セーブデータの確認'),make('p','','端末の冒険を保護するため、ゲームの開始を停止しました。'));const retry=make('button','primary','再読み込み');retry.onclick=reload;const link=make('a','','セーブデータの保護・復旧');link.href=recoveryHref;box.append(retry,link);app.replaceChildren(box)}
   if(!await api.ask('セーブデータを読み込めません。直前のバックアップから復旧しますか？',{title:'セーブデータの復旧',yes:'バックアップから復旧',no:'今は復旧しない'}))return;
   try{restore();reload()}catch(e){console.warn('Save recovery failed',e);await api.notice('バックアップから復旧できませんでした。端末のデータを消さず、セーブデータの保護・復旧をご確認ください。',{title:'復旧できませんでした'})}
  }
 };
 root.giftaleDialog=Object.freeze(api);
})(globalThis);
