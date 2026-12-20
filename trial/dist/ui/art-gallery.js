// Representative rolls (not the player's save), replayed on the battle clock.
const giftaleArtTheatre=(()=>{
 const groups=[
  ['移動','push','pull','dash','wall'],
  ['回復','heal','mana','cure','supply','regen','manaregen','clean'],
  ['防御','shield','nullify','reflect','evade','guard'],
  ['妨害','seal','root','blind','block'],
  ['攻撃','boost','weak','break']
 ].map(([title,...keys])=>({title,ids:keys.map(k=>'@'+k)}));
 const ids=groups.flatMap(g=>g.ids);
 const sets=document.getElementById('art-sets'),list=document.getElementById('art-list');
 const initial={
  push:'敵と距離をとる',pull:'敵を手前に呼び寄せる',dash:'範囲内の空きマスへ',wall:'進路をふさぐ',
  seal:'通常攻撃と移動は可能',root:'射程内では攻撃可能',clean:'自分が毒を受けている',
  shield:'一度だけ防ぐ',reflect:'一度だけ跳ね返す',blind:'成功例',evade:'成功例',nullify:'成功例',
  block:'回復を受けられない'
 };
 const base={hp:100,mp:100,power:100};
 function caption(lane,phase,index,hold){
  const ex=lane.example,k=ex.effect,f=phase.fx;
  const detail=giftaleArtSummary(ex,base);
  const turns=ex.duration+'ターン';
  const cost=ex.hpCost?'最大HP −'+ex.hpCost:'MP −'+ex.mp;
  const chance=['nullify','blind','evade'].includes(k);
  let line=initial[k]||(giftaleArtTimed(ex)?turns:cost);
  if(chance)line=turns+'・成功例';
  if(index>=2){
   const r=f.results?.[0],h=f.impacts[0];
   if(k==='push'||k==='pull')line=r.steps+'マス'+(k==='push'?'押し出した':'引き寄せた');
   if(k==='dash')line='術者が転移した';
   if(k==='clean')line='毒を解除した';
   if(k==='root')line=turns+'移動不可';
   if(k==='seal')line='大技の予告を解除';
   if(r?.heal||r?.mana)line=r.heal?'HP '+ex.phases[0].hp+' → '+phase.hp:'MP '+ex.phases[0].mp+' → '+phase.mp;
   if(f.phase==='tick')line='最初の回復　'+(h.heal?'HP＋'+h.heal:'MP＋'+h.mana);
   if(f.phase==='counter')line='敵の攻撃　威力'+ex.incoming;
   else if(f.kind==='enemy'){
    if(chance)line='成功例　'+({nullify:h.defense.saved+'を無効化',blind:'攻撃失敗',evade:'回避した'})[k];
    else if(h.defense?.returned)line=h.defense.returned+'ダメージ反射';
    else if(k==='shield')line=h.defense.saved+'軽減して消滅';
    else line='被ダメージ '+ex.incoming+' → '+h.damage;
   }
  }
  if(hold&&index===2){
   const active=(ex.target==='enemy'?phase.enemies[0]:phase).effects[k];
   if(active)line='残り'+active.n+'ターン'+(chance?'・成功例':'');
  }
  lane.caption.innerHTML='<strong>'+detail+'</strong><span>'+line+'</span>';
 }
 function build(select,setPair){
  for(const {title,ids} of groups){
   const btn=document.createElement('button');
   btn.textContent=title;btn.onclick=()=>setPair(ids.slice(0,2));
   sets.append(btn);
   const group=document.createElement('section');
   group.innerHTML='<h3>'+title+'</h3>';
   for(const id of ids){
    const spell=document.createElement('button');
    spell.dataset.id=id;
    spell.innerHTML=giftaleIcons.icon(id)+'<span>'+giftaleIcons.name(id)+'</span><b></b>';
    spell.onclick=()=>select(id);
    group.append(spell);
   }
   list.append(group);
  }
 }
 function reflect(pair,focus,choice){
  const buttons=Array.from(sets.children);
  groups.forEach(({ids},i)=>buttons[i].setAttribute('aria-pressed',String(ids.includes(choice[focus]))));
  for(const button of list.querySelectorAll('button')){
   const slot=choice.indexOf(button.dataset.id);
   button.setAttribute('aria-pressed',String(slot===focus));
   button.querySelector('b').textContent=pair&&slot>=0?'AB'[slot]:'';
  }
 }
 return {ids,caption,build,reflect};
})();
