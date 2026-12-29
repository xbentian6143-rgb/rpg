// The story reward belongs to the current V2 hero, independent of beta and
// campaign entitlements. Old records may have no count. The reader synthesizes
// alternate {read:true} records which never qualify.
function giftaleTreeCleared(c){
 const record=c?.records?.['world-tree'];
 return c===p&&(typeof giftaleReading==='undefined'||!giftaleReading)&&
  !!record&&typeof record==='object'&&!Array.isArray(record)&&!record.read&&
  (record.count===undefined||Number.isInteger(record.count)&&record.count>0);
}
function giftaleTreeGrant(){
 if(!giftaleTreeCleared(p))return false;
 let changed=false;
 for(const [field,value] of [['titleUnlocked','world-tree-arrival'],['auraUnlocked',9301]]){
  const owned=p[field]??=[];
  if(!owned.includes(value)){owned.push(value);changed=true}
 }
 return changed;
}
function giftaleTreeCheck(){
 const m=p.returnMap;
 // The epilogue owns the screen through the last letter, including reloads.
 if(!['home','dungeon'].includes(screen)||giftaleFlowActive||!giftaleTreeCleared(p)||
    m?.pending||m?.result||m?.memory||p.worldTreeRewardPresented===true||
    giftaleTreeCheck.queued===p||giftaleResetting||giftaleRestorePending())return;
 giftaleTreeCheck.queued=p;
 queueGuide('物語クリア報酬',{worldTreeReward:true,owner:p});
}
function giftaleTreeCard(look){
 return '<div class="tree-stage"><div class="tree-kicker">第一部　物語クリア</div>'+
  '<h2 id="tree-heading">世界樹の到達者</h2>'+
  '<div class="tree-hero">'+avatarSVG({...look,aura:9301})+'</div>'+
  '<p>三人で見上げた世界樹の光が、<br>帰り道をそっと照らしている。</p></div>'+
  '<dl class="tree-prizes"><div><dt>称号</dt><dd>世界樹の到達者</dd></div>'+
  '<div><dt>主人公のオーラ</dt><dd>世界樹の木漏れ日</dd></div></dl>';
}
function giftaleTreeDialog(d,body){
 const owner=body.owner;
 const current=()=>owner===p&&giftaleTreeCleared(owner)&&!giftaleResetting&&!giftaleRestorePending();
 const release=()=>{if(giftaleTreeCheck.queued===owner)giftaleTreeCheck.queued=null};
 if(!current()||owner.worldTreeRewardPresented){release();showNextGuide();return}
 const equipped=()=>p.titleEquipped==='world-tree-arrival'&&playerAvatar().aura===9301;
 d.className='guide-dialog tree-reward';
 d.setAttribute('aria-labelledby','tree-heading');
 d.innerHTML=giftaleTreeCard(playerAvatar())+
  '<button class="primary" data-equip>称号とオーラを装備する</button>'+
  '<div class="tree-controls"><button data-share>達成を共有</button><button data-close>冒険へ戻る</button></div>';
 const equip=d.querySelector('[data-equip]');
 const mark=()=>{equip.textContent='装備しました';equip.disabled=true};
 if(equipped())mark();
 equip.onclick=()=>{
  if(!current()||!p.titleUnlocked?.includes('world-tree-arrival')||!giftaleAuraIds(p).includes(9301))return;
  p.titleEquipped='world-tree-arrival';p.titleAuto=false;
  p.avatarAppearance={...playerAvatar(),aura:9301};p.auraAuto=false;
  p.worldTreeRewardPresented=true;save();mark();
 };
 d.querySelector('[data-share]').onclick=()=>{
  if(current())giftaleShareOpen(giftaleSharePayload('第一部　物語クリア',{
   name:'世界樹の到達者',sub:'オーラ「世界樹の木漏れ日」獲得',
   description:'仲間と世界樹の頂にたどり着いた冒険者の証。',owner:giftalePlayerName(p.avatarName)
  },avatarSVG({...playerAvatar(),aura:9301})));
 };
 d.querySelector('[data-close]').onclick=()=>d.close();
 d.addEventListener('close',()=>{
  release();d.remove();guideOpen=false;
  if(current()){p.worldTreeRewardPresented=true;save();render()}
  showNextGuide();
 },{once:true});
 document.body.append(d);guideOpen=true;d.showModal();
}
