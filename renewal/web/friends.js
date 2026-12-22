// V2 registration and automatic co-op lending share a dialog. The legacy lending API
// stays disabled, including for restored own-party screens.
var friendBusy=false, friendParty=null, friendLendDraft=null;
const friendEnabled=()=>false;
const friendListEnabled=()=>giftaleHosted();
function friendRecordOutcome(){}
function friendDrain(){}

// A loan is a display-only snapshot. Check the game's catalogues without
// applying the borrower's ownership flags, and never copy unknown fields.
function friendSafeAvatar(a){
  const out=avatarData(12345);
  if(!a||typeof a!=='object'||Array.isArray(a))return out;
  for(const k of ['hairColor','skin','eyes','topColor','footwear','legColor','shoeColor']){
    if(typeof a[k]==='string'&&/^#[0-9a-f]{6}$/i.test(a[k]))out[k]=a[k];
  }
  const max={hair:11,palette:7,style:3,face:3,eyeShape:3,brow:2,mouth:3,hat:5,outfit:11,cape:3,accessory:1,held:9};
  for(const [k,n] of Object.entries(max))if(Number.isInteger(a[k])&&a[k]>=0&&a[k]<=n)out[k]=a[k];
  if(['男','女'].includes(a.gender))out.gender=a.gender;
  out.freckles=a.freckles===true;
  for(const k of ['hat','outfit','cape','accessory','held']){
    const id=a[k];
    if(!Number.isInteger(id)||id<0||k==='accessory'&&wardrobeSlots.isEarring(id))continue;
    if(endgamePart(k,id)||storyWardrobeItem(k,id)||pioneerPart(k,id)||cosmeticParts(k).some(x=>x.v===id))out[k]=id;
  }
  const earring=id=>Number.isInteger(id)&&wardrobeSlots.isEarring(id);
  out.earring=earring(a.earring)?a.earring:earring(a.accessory)?a.accessory:0;
  if(Number.isInteger(a.aura)&&giftaleAuraCatalog().some(([id])=>id===a.aura))out.aura=a.aura;
  return wardrobeSlots.upgrade(out);
}

function friendChooseParty(id, previous=null){
  if(!partyManagementUnlocked())return startBattleWithParty(id);
  if(friendBusy||!chapterAvailable(id))return;
  const options=[{npc:-1,name:giftalePlayerName(p.avatarName),appearance:playerAvatar()},
    ...roster().map((c,i)=>({npc:i,name:c.name,appearance:c.appearance}))];
  const main=mainCompanion(), first=main?roster().indexOf(main)+1:0;
  const selected=[first,...options.map((_,i)=>i).filter(i=>i!==first)].slice(0,chapterSize(id));
  friendParty={id,options,selected};
  if(Array.isArray(previous)){
    const restored=previous.map(key=>options.findIndex(m=>'npc:'+m.npc===key));
    if(friendPartyValid({...friendParty,selected:restored}))friendParty.selected=restored;
  }
  screen='friendParty';
  render();
}
function friendPartyValid(d){
  return d.selected.length>=freePartyMin(d.id)&&d.selected.length<=chapterSize(d.id)
    &&new Set(d.selected).size===d.selected.length&&d.selected.every(i=>Number.isInteger(i)&&d.options[i]&&!d.options[i].uid);
}
function friendPartyToggle(i){
  const d=friendParty;
  if(!d||friendBusy||!d.options[i])return;
  if(chapterSize(d.id)===1)d.selected=[i];
  else if(d.selected.includes(i))d.selected=d.selected.filter(x=>x!==i);
  else if(d.selected.length<chapterSize(d.id))d.selected.push(i);
  render();
}
function friendPartyPage(){
  const d=friendParty;
  if(!d)return '';
  const max=chapterSize(d.id);
  return '<h2>パーティー編成</h2><p>'+esc(D[d.id][0])+' / '+freePartyMin(d.id)+'〜'+max+' 人</p><p class="muted">探索中は編成を変更できません。</p>'
    +panel('<strong>選択中 '+d.selected.length+' / '+max+'</strong><p>'+d.selected.map(i=>esc(d.options[i].name)).join(' / ')+'</p>'
      +btn('探索開始','friendPartyStart()',friendBusy||!friendPartyValid(d))+btn('戻る',"go('dungeon')",friendBusy))
    +'<div class="dungeon-grid">'+d.options.map((m,i)=>panel((m.appearance?'<div style="max-width:66px">'+avatarSVG(m.appearance,true)+'</div>':'')
      +'<strong>'+esc(m.name)+'</strong><p class="muted">'+(m.npc===-1?'主人公':'仲間')+'</p>'
      +btn(d.selected.includes(i)?'外す':'選択','friendPartyToggle('+i+')',friendBusy||max>1&&!d.selected.includes(i)&&d.selected.length>=max))).join('')+'</div>';
}
function friendPartyStart(){
  const d=friendParty;
  if(!partyManagementUnlocked()||screen!=='friendParty'||!d||friendBusy||!friendPartyValid(d))return;
  friendBusy=true;
  try{
    freePartyDraft={id:d.id,selected:d.selected.slice()};
    freePartyStart();
    friendParty=null;
  }catch(error){
    if(['QuotaExceededError','NS_ERROR_DOM_QUOTA_REACHED'].includes(error?.name)){
      alert('端末の保存容量が不足しています。冒険データを保護するため、探索開始を中断しました。');
      location.reload();
    }else alert('編成できません。'+error.message);
  }finally{friendBusy=false}
}

const friendMessages={
  link_required:'フレンド登録にはGoogle連携が必要です。共闘と自動貸出は2-2クリア後、連携なしで使えます。',
  save_required:'クラウド保存が完了してから再度お試しください。',
  invalid_code:'相手のフレンドIDを確認してください。',
  list_full:'申請中を含め、登録できるのはお互いに50人までです。',
  request_expired:'申請が取り消されたか、すでに承認されています。',
  already_requested:'すでに登録済み、または申請中です。'
};
function friendPanelHTML(data,notice){
  const action=(op,label,i='')=>'<button type="button" data-op="'+op+'" data-index="'+i+'">'+label+'</button>';
  const head='<h2>フレンド</h2><p role="status">'+esc(notice)+'</p>';
  const refresh=action('list','再読み込み')+action('close','閉じる');
  if(!data)return head+(typeof coopOnline!=='undefined'?coopOnline.settings():'')+action('account','アカウント設定')+refresh;
  return head+'<strong>あなたのフレンドID</strong><p><code>'+esc(data.code)+'</code></p>'+action('copy','IDをコピー')
    +(typeof coopOnline!=='undefined'?coopOnline.settings():'')
    +'<p>相手のIDを入力して申請します。承認後にフレンドになります。相手にもあなたの名前とIDが表示されます。</p>'
    +'<div class="friend-search-input"><input aria-label="相手のフレンドID" placeholder="相手のフレンドID" maxlength="20" autocomplete="off" spellcheck="false">'+action('request','申請')+'</div>'
    +'<h3>フレンドと申請（'+data.links.length+' / 50）</h3>'
    +(data.links.map((f,i)=>'<p><strong>'+esc(f.name)+'</strong> ・ '+({incoming:'届いた申請',outgoing:'申請中',friend:'フレンド'})[f.status]
      +'<br><code>'+esc(f.code)+'</code></p>'+(f.status==='incoming'?action('accept','承認',i):'')
      +action('remove',({incoming:'拒否',outgoing:'申請取消',friend:'解除'})[f.status],i)).join('')||'<p>フレンドや申請はまだありません。</p>')+refresh;
}
function friendOpen(){
  if(!friendListEnabled()||!friendChapterUnlocked()||friendBusy||document.getElementById('v2-friends'))return;
  const dialog=document.createElement('dialog');
  dialog.id='v2-friends';
  dialog.className='guide-dialog';
  dialog.style.cssText='max-height:85dvh;overflow:auto;overscroll-behavior:contain';
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  const uid=giftaleCloudUser;
  let data=null,busy=false;
  const paint=notice=>{dialog.innerHTML=friendPanelHTML(data,notice)};
  const synced=()=>uid&&uid===giftaleCloudUser&&giftaleCloudReady&&!giftaleCloudConflict&&!giftaleResetting;
  const update=async(op,code='')=>{
    if(!synced()){data=null;paint(friendMessages.save_required);return}
    if(giftaleLinkKnownUser!==uid||giftaleLinkKnownState!=='linked'){data=null;paint(friendMessages.link_required);return}
    busy=true;
    if(!data)paint('読み込み中…');
    for(const el of dialog.querySelectorAll('button:not([data-op="close"])'))el.disabled=true;
    try{
      const result=await giftaleCloudClient.rpc('giftale_v2_friend',{op,code});
      if(!dialog.open||!synced())return dialog.close();
      if(result.error)throw result.error;
      data=result.data;
      paint(({list:'',request:'申請を送りました。',accept:'フレンドになりました。',remove:'更新しました。'})[op]);
    }catch(error){
      if(!dialog.open||!synced())return dialog.close();
      paint(Object.hasOwn(friendMessages,error?.message)?friendMessages[error.message]:'通信状況を確認して、再読み込みしてください。');
    }finally{busy=false}
  };
  dialog.onclick=async event=>{
    const button=event.target.closest('button[data-op]');
    if(!button)return;
    const {op,index}=button.dataset;
    if(op==='close')return dialog.close();
    if(busy)return;
    if(op==='account'){dialog.close();return giftaleAccountDialog()}
    if(op==='list'&&!data){dialog.remove();return friendOpen()}
    if(!synced())return dialog.close();
    if(op==='list')return update(op);
    if(op==='copy'){
      try{await navigator.clipboard.writeText(data.code);paint('IDをコピーしました。')}
      catch{paint('IDを長押ししてコピーしてください。')}
      return;
    }
    if(op==='request'){
      const code=dialog.querySelector('input').value.replace(/[\s-]/g,'').toUpperCase();
      if(!/^[A-F0-9]{16}$/.test(code)||code===data.code)return paint(friendMessages.invalid_code);
      return update(op,code);
    }
    const peer=data?.links[index];
    if(!peer||!['accept','remove'].includes(op))return;
    if(op==='remove'&&!confirm(peer.name+' さんとのフレンド登録または申請を取り消しますか？'))return;
    return update(op,peer.code);
  };
  return update('list');
}
