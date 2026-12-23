// The account owner is the immutable adventure ID, not the Google login.
const arcaneAuraID=9401;
let arcaneResult=null,arcaneRequest=null,arcaneOffered=null,arcaneOfferTimer=null;
function arcaneContext(){return {uid:giftaleCloudUser,client:giftaleCloudClient,owner:accountSave,character:p,session:typeof giftalePlaySession==='undefined'?null:giftalePlaySession}}
function arcaneActive(ctx){return !!ctx?.session&&pioneerActive(ctx)&&ctx.session===giftalePlaySession&&!giftalePlayPaused}
function arcaneVerified(){return arcaneActive(arcaneResult)&&typeof arcaneResult.owned==='boolean'}
function arcaneOwned(){return arcaneVerified()&&arcaneResult.owned}
function arcaneHomeReady(){return p.tutorialCompleteV2===true||!!p.records?.['grass-cave']}
function arcanePending(){return window.giftaleArcanePending?.()||null}
async function arcaneCall(op,proof=null,ctx=arcaneContext()){
 if(!arcaneActive(ctx))return {result:'session_required'};
 try{
  const a=await ctx.client.auth.getSession();
  if(a.error||a.data?.session?.user?.id!==ctx.uid||!arcaneActive(ctx))return {result:'session_required'};
  const r=await fetch(giftaleSupabaseUrl+'/functions/v1/giftale-arcane-reward',{method:'POST',headers:{'Content-Type':'application/json',apikey:giftaleSupabaseKey,Authorization:'Bearer '+a.data.session.access_token},body:JSON.stringify({op,adventureId:ctx.uid,...(proof?{token:proof}:{})})});
  const data=await r.json();
  if(!arcaneActive(ctx))return {result:'session_required'};
  if(typeof data.owned==='boolean'&&!(data.owned===false&&arcaneOwned())){
   arcaneResult={...ctx,owned:data.owned};
   if(data.owned===false){
    // Only an authoritative negative may remove a previously selected aura.
    let changed=false;for(const c of [p,...roster()]){
     const ap=c===p?p.avatarAppearance:c.appearance;
     if(c.auraUnlocked?.includes(arcaneAuraID)){c.auraUnlocked=c.auraUnlocked.filter(x=>x!==arcaneAuraID);changed=true}
     if(ap?.aura===arcaneAuraID){ap.aura=0;changed=true}
    }if(changed)save();
   }
  }
  return data;
 }catch{return {result:'temporary_error'}}
}
function arcaneRefresh(){
 const ctx=arcaneContext();if(!arcaneActive(ctx))return Promise.resolve(null);
 if(arcaneRequest&&arcaneActive(arcaneRequest.ctx))return arcaneRequest.task;
 const req={ctx};arcaneRequest=req;
 req.task=arcaneCall('status',null,ctx).finally(()=>{if(arcaneRequest===req)arcaneRequest=null;if(arcaneActive(ctx)&&['home','appearance','companionAppearance','collection'].includes(screen))render()});
 return req.task;
}
function arcaneHomeCard(){
 if(!arcanePending()||!arcaneHomeReady())return '';
 return '<section class="panel arcane-card"><div><strong>魔法陣クエスト踏破特典</strong><p>限定オーラ「魔法陣の輝き」</p></div>'+btn('特典を受け取る','arcaneOpen()')+'</section>';
}
function arcaneMaybeOffer(){
 if(!arcanePending()||screen!=='home'||!arcaneHomeReady()||!arcaneActive(arcaneContext())||arcaneOffered===arcanePending()||arcaneOfferTimer)return;
 // Allow the existing tutorial and home guidance to finish first.
 arcaneOfferTimer=setTimeout(()=>{arcaneOfferTimer=null;if(!arcanePending()||screen!=='home')return;if(guideOpen||guideQueue.length||document.querySelector('dialog[open]')){arcaneMaybeOffer();return}arcaneOpen()},500);
}
function arcaneOpen(){
 const proof=arcanePending();if(!proof||screen!=='home'||!arcaneHomeReady()||document.querySelector('dialog[open]'))return;
 arcaneOffered=proof;
 const ctx=arcaneContext(),d=document.createElement('dialog');d.className='guide-dialog arcane-dialog';
 const h=document.createElement('h2');h.textContent='魔法陣クエスト踏破特典';
 const art=document.createElement('div');art.className='arcane-preview';art.innerHTML=avatarSVG({...playerAvatar(),aura:arcaneAuraID});
 const sub=document.createElement('h3');sub.textContent='オーラ「魔法陣の輝き」';
 const desc=document.createElement('p');desc.textContent='この冒険（'+giftalePlayerName(p.avatarName)+'）で受け取りますか？ 一度受け取ると、ほかの冒険では受け取れません。';
 const status=document.createElement('p');status.className='arcane-status';status.setAttribute('role','status');
 const accept=document.createElement('button');accept.type='button';accept.className='primary';accept.textContent='この冒険で受け取る';
 const change=document.createElement('button');change.type='button';change.textContent='別の冒険で受け取る';
 const later=document.createElement('button');later.type='button';later.textContent='あとで受け取る';
 const layout=document.createElement('div');layout.className='arcane-buttons';layout.append(accept,change,later);
 d.append(h,art,sub,desc,status,layout);
 let busy=false;
 change.onclick=()=>{if(busy)return;d.close();giftaleGoogleRestore()};
 later.onclick=()=>{if(!busy)d.close()};
 accept.onclick=async()=>{
  if(busy||!arcaneActive(ctx)){status.textContent='冒険データの同期完了後に開き直してください。';return}
  busy=true;for(const b of [accept,change,later])b.disabled=true;status.textContent='受け取りを確認しています…';
  // Make the tutorial completion visible on the cloud before redemption.
  if(!giftaleCloudLastOK&&!giftaleCloudBusy)await giftaleCloudFlush();
  let data=arcaneActive(ctx)?await arcaneCall('redeem',proof,ctx):{result:'session_required'};
  busy=false;
  if(!arcaneActive(ctx)){d.close();return}
  for(const b of [accept,change,later])b.disabled=false;
  if(['redeemed','already_redeemed_here'].includes(data.result)){
   window.giftaleArcaneClear(proof);h.textContent=data.result==='redeemed'?'限定オーラを獲得！':'受け取り済み';desc.textContent='着せ替え画面のオーラから装備できます。';status.textContent='';change.hidden=true;accept.textContent='着せ替えへ';accept.onclick=()=>{d.close();partyWardrobeOpen(0);wardrobeTab=8;render()};later.textContent='閉じる';render();
  }else if(data.result==='already_redeemed_elsewhere'||data.result==='invalid_proof'){
   window.giftaleArcaneClear(proof);status.textContent=data.result==='already_redeemed_elsewhere'?'この特典は別の冒険で受け取り済みです。':'受け取り証明を確認できません。魔法陣クエストから開き直してください。';accept.hidden=true;change.hidden=true;later.textContent='閉じる';render();
  }else if(data.result==='already_owned'){
   status.textContent='この冒険ではすでに同じオーラを持っています。別の冒険を選ぶことができます。';accept.hidden=true;
  }else status.textContent=data.result==='adventure_not_ready'?'チュートリアルの完了と同期を確認してから、もう一度お試しください。':data.result==='session_required'?'冒険データの同期状況を確認してから、もう一度お試しください。':'通信を確認して、もう一度お試しください。';
 };
 d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
}
