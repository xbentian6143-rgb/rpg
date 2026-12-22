// V2 release entitlements can only come from the current play session.
const starID=9201,starTitle='release-star';
const starParts=wardrobeSlots.parts('町の配達員',[
 ['hat',starID,'町の配達帽','hat'],['footwear','#325d83','革の編み上げ靴','footwear'],
 ['held',starID,'預かった手紙','held'],['outfit',starID,'配達服と革の鞄','outfit'],
 ['cape',starID,'レンガ色の首巻き','cape'],['aura',starID,'風の便り','aura']
]);
const starRewards=starParts.map(part=>part[3]);
const starMugenUrl='https://freegame-mugen.jp/browser/game_16761.html';
let starResult=null,starRequest=null;
function starSession(){return typeof giftalePlaySession==='undefined'?null:giftalePlaySession}
function starContext(){return {uid:giftaleCloudUser,client:giftaleCloudClient,owner:accountSave,character:p,session:starSession()}}
function starActive(ctx){return pioneerActive(ctx)&&ctx.session===starSession()}
function starState(){return starActive(starResult)?starResult.state:null}
function starVerified(){return !!starState()}
function starPart(k,v){return starParts.find(x=>x[0]===k&&x[1]===v)}
function starOwned(k,v){return !!starState()?.claimed.includes(starPart(k,v)?.[3])}
function starReady(s,item){
 if(!s?.active||s.claimed.includes(item))return false;
 return ({hat:s.x,footwear:s.mugen,held:s.first,outfit:s.days>=3,cape:s.days>=7||s.second,
  aura:starRewards.slice(0,5).every(k=>s.claimed.includes(k))})[item]===true;
}
function starSync(s){
 let changed=false;
 for(const c of [p,...roster()]){
  const look=c===p?p.avatarAppearance:c.appearance;
  for(const [kind,v,,key] of starParts){
   if(!look||look[kind]!==v||s.claimed.includes(key))continue;
   look[kind]=storyWardrobeStarter.find(a=>a.kind===kind)?.v??0;
   changed=true;
  }
  if(!s.claimed.includes('aura')&&c.auraUnlocked?.includes(starID)){
   c.auraUnlocked=c.auraUnlocked.filter(id=>id!==starID);
   changed=true;
  }
 }
 if(s.claimed.includes('aura')){
  if(!p.titleUnlocked?.includes(starTitle)){(p.titleUnlocked??=[]).push(starTitle);changed=true}
 }else{
  if(p.titleUnlocked?.includes(starTitle)){p.titleUnlocked=p.titleUnlocked.filter(id=>id!==starTitle);changed=true}
  if(p.titleEquipped===starTitle){p.titleEquipped='';changed=true}
 }
 if(changed)save();
}
function starDay(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10)}
function starAccept(data){
 if(!data||!Array.isArray(data.claimed)||!data.claimed.every(key=>starRewards.includes(key))||
    !Number.isSafeInteger(data.days)||data.days<0||
    ['first','second','active','x','mugen'].some(k=>typeof data[k]!=='boolean'))throw Error('campaign unavailable');
 const claimed=starRewards.filter(k=>data.claimed.includes(k));
 if(claimed.includes('aura')&&claimed.length!==starRewards.length)throw Error('incomplete set');
 return Object.freeze({...data,claimed:Object.freeze(claimed)});
}
function starRefresh(op='status',item=null){
 const ctx=starContext();
 if(!starActive(ctx)||!ctx.client?.rpc)return Promise.resolve();
 // Never redirect queued clicks to a different account after sign-in.
 if(starActive(starRequest)){
  const pending=starRequest.promise;
  if(op==='status'||(starRequest.op===op&&starRequest.item===item))return pending;
  return pending.then(()=>starActive(ctx)?starRefresh(op,item):undefined);
 }
 ctx.op=op;ctx.item=item;starRequest=ctx;
 ctx.promise=Promise.resolve().then(async()=>{
  try{
   const valid=async()=>{
    const {data,error}=await ctx.client.auth.getSession();
    return !error&&data?.session?.user?.id===ctx.uid&&starRequest===ctx&&starActive(ctx);
   };
   if(!await valid())throw Error('session changed');
   const {data,error}=await ctx.client.rpc('giftale_v2_star_campaign',{op,item});
   if(error)throw error;
   if(!await valid())throw Error('session changed');
   const state=starAccept(data);
   starResult={...ctx,state,day:starDay()};
   starSync(state);
   return state;
  }catch(err){
   // A failed check never revokes a reward or clears an outfit.
   if(starRequest===ctx&&starActive(ctx)){
    starResult={...ctx,state:starState(),failed:true};
    if(op!=='status'&&err?.message==='campaign_closed')ctx.closed=true;
   }
  }finally{
   if(starRequest===ctx){
    starRequest=null;
    if(starActive(ctx)){
     if(ctx.closed||ctx.refreshAfterSave)void starRefresh();
     else if(screen==='home'){
      const node=document.getElementById('star-home');
      if(node)node.outerHTML=starHomeCard();
     }else if(['starCampaign','appearance','companionAppearance','friendWardrobe','collection'].includes(screen))render();
    }
   }
  }
 });
 return ctx.promise;
}
function starOnSave(payload){
 const s=starState(),records=payload.characters?.[payload.activeCharacterId]?.progress?.records;
 if(s?.active===false)return;
 if((s&&starResult.day!==starDay())||(!s?.first&&records?.['grass-cave'])||(!s?.second&&records?.['sky-tower'])){
  if(starActive(starRequest))starRequest.refreshAfterSave=true;
  else if(!starResult?.failed)void starRefresh();
 }
}
function starVisit(op){
 if(!['x','mugen'].includes(op)||starState()?.[op]||starState()?.active===false)return;
 void starRefresh(op);
}
function starOpen(){go('starCampaign');if(screen==='starCampaign')void starRefresh()}
function starClaim(key){
 if(!starReady(starState(),key)||starActive(starRequest))return;
 void starRefresh('claim',key);render();
}
function starPreview(a){return {...storyWardrobeDefault(a),...Object.fromEntries(starParts)}}
function starEquipSet(){
 if(!starRewards.every(k=>starState()?.claimed.includes(k)))return;
 if(screen==='appearance'){
  const a=starPreview(playerAvatar());
  if(!wardrobeTransfer(a,p))return;
  p.avatarAppearance=a;p.auraAuto=false;save();render();
 }else if(screen==='companionAppearance'&&companionAppearanceDraft){
  companionAppearanceDraft.next=starPreview(companionAppearanceDraft.next);
  companionAppearanceDraft.auraAuto=false;render();
 }
}
function starHomeCard(){
 const s=starState(),ready=starRewards.filter(key=>starReady(s,key)).length;
 if(s?.active===false)return '<div id="star-home" hidden></div>';
 const hint=ready?'受け取れる特典 '+ready+'件':s?.claimed.length===6?'すべて受け取り済み':'町の配達員　'+(s?.claimed.length??0)+'/6';
 return '<button class="star-home" id="star-home" onclick="starOpen()"><span class="star-badge" aria-hidden="true">'+
  wardrobePartSVG(playerAvatar(),'held',starID)+'</span><span><b>リリースキャンペーン</b><small>'+hint+
  '</small></span><span class="star-arrow" aria-hidden="true">›</span></button>';
}
function starBetaLink(){
 const n=pioneerItems(pioneerState()).length;
 return '<button class="star-beta" onclick="pioneerOpen()">βテスター特典の引き継ぎ'+(n?'（'+n+'件）':'')+'</button>';
}
function starMugenLink(){
 return '<a class="giftale-official-x-link" href="'+starMugenUrl+'" target="_blank" rel="noopener noreferrer" onclick="starVisit(&quot;mugen&quot;)">夢現を見る <span aria-hidden="true">↗</span></a>';
}
function pioneerMugenHome(){
 return '<section class="giftale-official-x-home star-mugen"><div><strong>フリーゲーム夢現</strong><small>Giftaleの感想を読む・書く</small></div>'+starMugenLink()+'</section>';
}
function starMission(s,part,a,busy){
 const [kind,value,name,key]=part;
 const done=s?.claimed.includes(key),ready=starReady(s,key);
 const condition={hat:'公式Xを開く',footwear:'夢現の作品ページを開く',held:'1-1 をクリア',
  outfit:'累計3日プレイ',cape:'2-2 をクリア、または累計7日プレイ',aura:'上の5点を受け取る'}[key];
 let action='';
 if(done)action='<span class="star-done">✓ 受取済み</span>';
 else if(s?.active===false)action='<small>配布終了</small>';
 else if(ready)action='<button class="star-gold" onclick="starClaim(&quot;'+key+'&quot;)"'+(busy?' disabled':'')+'>受け取る</button>';
 else if(key==='hat')action='<a href="'+giftaleOfficialXUrl()+'" target="_blank" rel="noopener noreferrer" onclick="starVisit(&quot;x&quot;)">公式Xへ ↗</a>';
 else if(key==='footwear')action=starMugenLink();
 else if(s)action='<small>'+({outfit:Math.min(s.days,3)+'/3日',cape:Math.min(s.days,7)+'/7日',held:'未クリア',aura:Math.min(s.claimed.length,5)+'/5点'})[key]+'</small>';
 return '<li class="star-mission'+(key==='aura'?' star-final':'')+'"><span class="star-piece">'+wardrobePartSVG(a,kind,value)+
  '</span><div><b>'+name+'</b>'+(key==='aura'?'<b>＋ 称号「配達人」</b>':'')+'<small>'+condition+
  '</small></div><div class="star-action">'+action+'</div></li>';
}
function starPage(){
 const s=starState(),busy=starActive(starRequest),a=starPreview(playerAvatar());
 const fail=starActive(starResult)&&starResult.failed;
 const status=busy?'確認中…':s?.active===false?'配布は終了しました。受け取った特典は引き続き使えます。':
  fail?'確認できませんでした。再確認して、未達成のリンクはもう一度開いてください。':
  !s?'クラウド接続後に参加できます。':'累計 '+s.days+' 日　・　受取済み '+s.claimed.length+' / 6';
 return '<section class="star-page"><div class="star-heading"><button onclick="go(&quot;home&quot;)">‹ ホーム</button><h2>リリースキャンペーン</h2></div>'+
  '<div class="star-scene"><div class="star-hero">'+avatarSVG(a)+'</div><div><small>限定衣装</small><h3>町の配達員</h3>'+
  '<p>今日も鞄に手紙を詰めて、いつもの道を歩いていく。</p></div></div>'+
  '<div class="star-status"><span role="status">'+status+'</span><button onclick="'+(giftaleCloudReady?'starRefresh()':'pioneerRetry()')+'"'+
  (busy?' disabled':'')+'>'+(giftaleCloudReady?'再確認':'再接続')+'</button></div>'+
  '<ul>'+starParts.map(part=>starMission(s,part,a,busy)).join('')+'</ul>'+
  '<p class="star-fine">公式Xと夢現はページを開くだけで達成です。フォローやレビュー投稿は任意で、評価内容は問いません。プレイ日数は日本時間の午前0時に切り替わります。</p>'+
  (s?.claimed.length?'<div class="star-equip"><button onclick="playerAppearanceEdit()">着せ替えへ</button>'+(s.claimed.includes('aura')?'<button onclick="titleOpen(-1)">称号を選ぶ</button>':'')+'</div>':'')+
  '</section>';
}
