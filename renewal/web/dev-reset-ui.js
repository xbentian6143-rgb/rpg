// Only the isolated development build includes these controls.
function v2DevResetButton(){
 return v2DevOrigin?'<button type="button" class="v2-dev-reset" onclick="v2DevResetDialog()">開発用リセット</button>':'';
}
function v2DevResetDialog(){
 if(!v2DevOrigin)return;
 if(!giftaleReading&&(giftaleRestorePending()||giftaleFlowActive||giftaleResetting||giftaleAuthActionBusy)){
  alert('Google連携・セーブの復元を完了してからリセットしてください。');return;
 }
 if(document.querySelector('.v2-dev-reset-dialog'))return;
 const d=document.createElement('dialog');
 d.className='guide-dialog v2-dev-reset-dialog';
 d.innerHTML='<h2>開発用リセット</h2><p>別の検証用セーブを作り、レベル1から物語とチュートリアルをやり直します。今の冒険、Google連携、旧β版・正式版のセーブは削除しません。</p><p>現在：'+(v2DevSlot==='original'?'元の開発セーブ':'検証用セーブ')+'</p><button type="button" data-new>新しい検証セーブで最初から</button><label>以前の開発セーブに戻る<select data-slot></select></label><button type="button" data-switch>選択したセーブを開く</button><button type="button" data-close>キャンセル</button>';
 const list=d.querySelector('[data-slot]');
 const slots=new Map([['original','元の開発セーブ']]);
 try{
  for(let i=0;i<localStorage.length;i++){
   const key=localStorage.key(i);
   const match=/^giftale-v2-dev-slot-([0-9a-f-]+):giftale-v2-save-v1$/.exec(key||'');
   if(!match||!v2DevSlotValid(match[1]))continue;
   let label='検証用セーブ '+match[1].slice(0,8);
   try{const a=JSON.parse(localStorage.getItem(key));const p=a.characters[a.activeCharacterId].progress;label+='・Lv.'+Number(p.level)}catch{}
   slots.set(match[1],label);
  }
 }catch{}
 for(const [value,label] of slots){
  if(value===v2DevSlot)continue;
  const option=document.createElement('option');option.value=value;option.textContent=label;list.append(option);
 }
 d.querySelector('[data-switch]').disabled=optionsEmpty();
 function optionsEmpty(){return !list.options.length}
 function go(slot){
  if(!v2DevSelectSlot(slot)){alert('保存領域を確保できませんでした。今の冒険はそのままです。');return}
  // The running page retains its original slot until navigation. No existing
  // account, cloud row, or local save is removed. Never forward the story/OAuth URL.
  location.replace('./');
 }
 d.querySelector('[data-new]').onclick=()=>{
  try{go(crypto.randomUUID())}catch{alert('検証用セーブを開始できませんでした。')}
 };
 d.querySelector('[data-switch]').onclick=()=>{if(!optionsEmpty())go(list.value)};
 d.querySelector('[data-close]').onclick=()=>d.close();
 d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
}
