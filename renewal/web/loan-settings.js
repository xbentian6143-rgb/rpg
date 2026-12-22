 const scopeNames={public:'全体公開',friends:'フレンドのみ',off:'非公開'};
 function settings(){
  return enabled()&&p.records?.['sky-tower']
   ?'<button type="button" onclick="coopOnline.open()">共闘の貸出設定</button>':'';
 }
 function open(){return loanDialog(false)}
 function loanWelcome(initialStatus){return loanDialog(true,initialStatus)}

 // The first visit uses the same controls as Friends. Changing a selection
 // only changes this dialog's draft. Escape and close never send a save.
 async function loanDialog(welcome,initialStatus){
  if(!settings()||document.getElementById('coop-lending'))return false;
  if(welcome&&initialStatus?.started)return true;
  if(welcome&&(guideOpen||guideQueue.length||document.querySelector('dialog[open]')))return false;
  const owner=p,user=giftaleCloudUser,client=giftaleCloudClient;
  const d=document.createElement('dialog');
  d.id='coop-lending';
  d.className='guide-dialog loan-dialog';
  d.setAttribute('aria-label','共闘の貸出設定');
  let status,actors,scopes,busy=false,saved=false;
  const valid=()=>d.open&&owner===p&&user===giftaleCloudUser&&client===giftaleCloudClient&&
    !giftaleResetting&&giftaleLinkKnownUser===user&&giftaleLinkKnownState==='linked';
  const closed=new Promise(resolve=>d.addEventListener('close',()=>{
   d.remove();
   resolve(saved);
   if(welcome){
    guideOpen=false;
    if(owner===p&&user===giftaleCloudUser&&!giftaleResetting)showNextGuide();
   }
  },{once:true}));
  const button=(act,label)=>'<button type="button" data-act="'+act+'"'+(act==='save'?' class="primary"':'')+'>'+label+'</button>';
  const choices=slot=>Object.entries(scopeNames).map(([value,label])=>
    '<option value="'+value+'"'+(scopes.get(slot)===value?' selected':'')+'>'+label+'</option>').join('');
  function row(actor){
   const {slot,name,deck,build}=actor;
   const member=status.members.find(x=>x.slot===slot);
   const role=slot===0?'主人公':'仲間';
   const portrait=build?.avatarAppearance?'<span class="loan-portrait">'+avatarSVG(avatar(build.avatarAppearance),true)+'</span>':'';
   const label=slot===-1?'<strong>これからの仲間</strong>':
    '<span><small>'+role+'</small><strong>'+esc(name)+'</strong></span>';
   const note=slot===-1?'':!deck?.length?'魔法を装備すると貸し出せます。':
    status.started&&member?.visibility!=='off'&&member?.published===false?'次の同期まで貸出を休止中です。':'';
   return '<label class="loan-row">'+portrait+label+
    '<select data-slot="'+slot+'" aria-label="'+(slot===-1?'今後加わる仲間':role+' '+esc(name))+'の公開範囲">'+choices(slot)+'</select>'+
    (note?'<small class="loan-note">'+note+'</small>':'')+'</label>';
  }
  function paint(){
   const first=!status.started;
   const intro=first?'<small class="loan-kicker">共闘の自動貸出</small><h2>あなたも、誰かの冒険の仲間に</h2>'+
    '<p>2-2クリアとGoogle連携で、あなたと仲間の分身が、留守の間もほかの冒険者を手伝えます。</p>'+
    '<p>この設定で進むと自動貸出が始まります。これから加わる仲間も含め、初期設定は<strong>全体公開</strong>です。</p>':
    '<h2>共闘の貸出設定</h2>';
   const info='<p class="loan-info">名前・外見・称号・属性・能力と、装備中の魔法やその改良内容・熟練度を共有します。セーブ時に自動で更新され、HPやMP、持ち物は減りません。</p>';
   const rows='<div class="loan-list">'+actors.map(row).join('')+row({slot:-1})+'</div>'+
    button('private','今後の仲間も含めて全員を非公開にする');
   const controls=first&&welcome?'<details'+([...scopes.values()].every(v=>v==='public')?'':' open')+
    '><summary>公開範囲を変更・非公開にする</summary>'+rows+'</details>':rows;
   const note=first?'公開範囲はホームの「フレンド」からいつでも変更できます。':
    '非公開にすると新たな貸出が止まります。出発済みの冒険はそのまま続きます。';
   d.innerHTML='<div class="loan-body">'+intro+info+controls+'<p class="loan-info">'+note+'</p></div>'+
    '<div class="loan-actions">'+(welcome&&first?'':button('close','閉じる'))+
    button('save',welcome&&first?'冒険を続ける':'設定を保存')+'</div>';
   showPrivacy();
  }
  function showPrivacy(){
   const allPrivate=[...scopes.values()].every(v=>v==='off');
   const b=d.querySelector('[data-act="private"]');
   if(b){
    b.disabled=allPrivate;
    b.textContent=allPrivate?'今後の仲間も含めて全員を非公開に選択中':'今後の仲間も含めて全員を非公開にする';
   }
   const summary=d.querySelector('summary');
   if(summary)summary.textContent=allPrivate?'全員の非公開を選択中':'公開範囲を変更・非公開にする';
  }
  function message(text,retry){
   d.innerHTML='<div class="loan-body"><h2>共闘の貸出設定</h2><p role="status">'+text+'</p></div>'+
    '<div class="loan-actions">'+button('close','閉じる')+(retry?button('status','再読み込み'):'')+'</div>';
  }
  async function update(save,initial,retry=false){
   if(busy)return;
   if(!valid())return d.close();
   busy=true;
   if(!save&&!initial)message('公開範囲を確認しています…',false);
   if(save){
    for(const el of d.querySelectorAll('button,select'))el.disabled=true;
    const b=d.querySelector('[data-act="save"]');
    if(b)b.textContent='保存中…';
   }
   try{
    if(!enabled())throw Error();
    const result=save?await loanSave(Array.from(scopes,([slot,visibility])=>({slot,visibility})),status.version):
     initial||await loanStatus();
    if(!valid())return d.close();
    if(!Array.isArray(result?.members)||typeof result.started!=='boolean'||!result.version)throw Error();
    if(result.started&&(save||welcome&&!retry)){saved=true;return d.close()}
    if(save)throw Error();
    status=result;
    actors=loanActors();
    const fallback=status.defaultVisibility??'public';
    scopes=new Map(actors.map(({slot})=>[slot,status.members.find(x=>x.slot===slot)?.visibility??fallback]));
    scopes.set(-1,fallback);
    if(!actors.length||[...scopes.values()].some(v=>!Object.hasOwn(scopeNames,v)))throw Error();
    paint();
   }catch{
    if(!valid())return d.close();
    status=null;
    message((save?'保存結果':'貸出設定')+'を確認できませんでした。通信状況を確認し、設定を再読み込みしてください。',true);
   }finally{busy=false}
  }
  d.onchange=event=>{
   if(!status||busy)return;
   const el=event.target,slot=Number(el.dataset.slot);
   if(scopes.has(slot)&&Object.hasOwn(scopeNames,el.value)){scopes.set(slot,el.value);showPrivacy()}
  };
  d.onclick=event=>{
   const act=event.target.closest('button')?.dataset.act;
   if(act==='close'&&(!busy||!status))return d.close();
   if(busy)return;
   if(act==='status')return update(false,null,true);
   if(!status)return;
   if(act==='save')return update(true);
   if(act==='private'){
    for(const slot of scopes.keys())scopes.set(slot,'off');
    for(const el of d.querySelectorAll('select'))el.value='off';
    showPrivacy();
   }
  };
  d.addEventListener('cancel',e=>{if(busy&&status)e.preventDefault()});
  document.body.append(d);
  try{d.showModal()}catch{d.remove();return false}
  if(welcome)guideOpen=true;
  update(false,initialStatus);
  return closed;
 }
