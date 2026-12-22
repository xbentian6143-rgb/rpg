// Short-lived effects belong to the board. Ongoing threats and skipped turns
// belong to the unit cards, where they stay readable while planning a move.
const enemyFeedback=(()=>{
 const status={poison:'毒',burn:'火傷',paralyze:'麻痺'};
 const colors={poison:'poison',burn:'burn',paralyze:'stun',rally:'stun',skip:'stun',
  push:'push',armor:'shell',drain:'mana',charge:'aim',chargedHit:'aim',warning:'danger',bigMiss:'aim',bigHit:'danger',areaHit:'danger'};
 const when=n=>n>1?'あと'+n+'行動':'次の行動';
 const numberName=(b,e)=>(1+b.enemies.indexOf(e))+' '+e.name;
 const arrow=(from,to)=>['↖','↑','↗','←','','→','↙','↓','↘'][4+3*(to.y-from.y)+to.x-from.x];
 // Rebuild once per board render, including movement, actor switches and undo.
 function warnings(b){
  const danger=new Set(),targets=new Set();
  for(const e of b.enemies){
   if(!e.hp||!e.warning||e.effects?.seal)continue;
   const {cells,index}=bossWarningState(b,e);
   for(const cell of cells)danger.add(cell.y*7+cell.x);
   if(cells.length&&index!=null)targets.add(index);
  }
  return {danger,targets};
 }
 function intent(b,e){
  const text=[];
  if(e.warning?.length&&!e.effects?.seal){
   const w=bossWarningState(b,e);
   const target=w?.name?'追尾 → '+esc(w.name)+'<br>'+(w.reason||(w.path?.length?'移動して発動':'射程'+e.range))+'・':'大技まで ';
   text.push('<small class="ef-danger">'+target+'あと'+(e.warningDelay||1)+'行動</small>');
  }else if(e.chargeTarget!=null&&!e.effects?.seal){
   const target=b.party?.[e.chargeTarget];
   const label=b.party?(target?.hp?target.name:'標的を再選択'):combatActor(b);
   text.push('<small class="ef-aim">溜め → '+esc(label)+'</small>');
  }
  const factor=endgameDamageFactor(e);
  if(factor<1)text.push('<small class="ef-shell">外殻　直接攻撃 −'+Math.round((1-factor)*100)+'%</small>');
  return text.join('');
 }
 function member(m,current){
  if(!m.hp)return '戦闘不能';
  const skip=m.acted&&partyParalysisSkips.has(m);
  const action=skip?'<b class="ef-skip">麻痺で行動不能</b>':m.acted?'行動済み':current?'操作中':'未行動';
  const effects=[];
  for(const [k,v] of Object.entries(m.effects||{})){
   if(!(v?.n>0))continue;
   const label=k==='shield'?'障壁':status[k]||learnEffectNames[k]||'状態変化';
   const color=colors[k]||({shield:'shield',manaregen:'mana'})[k]||'buff';
   effects.push('<b class="ef-'+color+'">'+label+' '+v.n+'ターン</b>');
  }
  return action+(effects.length?'<br>'+effects.join(' '):'');
 }
 function shieldStatus(ch,v){
  return '<span class="ef-shield-status"><i class="gt-state-icon">'+giftaleStatus.icon('shield')+'</i>障壁 '+v.n+'ターン</span>';
 }
 function shieldMark(b,member,preview){
  if(!member?.hp)return '';
  const unit=!b.party||member.i===b.actor?b:member;
  const active=unit.effects?.shield?.n>0;
  if(!active&&!preview)return '';
  const label=preview?(active?'障壁を更新':'障壁の対象'):'障壁あり';
  return '<span class="ef-aegis'+(preview?' ef-preview':'')+(active?' ef-active':'')+'" role="img" aria-label="'+label+'">'+giftaleStatus.icon('shield')+'</span>';
 }
 function shieldNotice(f){
  const note=(title,entries)=>'<strong class="ef-note ef-shield" role="status"><b>'+title+'</b> '+entries.map(text=>'<span>'+esc(text)+'</span>').join(' / ')+'</strong>';
  if(f?.shields?.length){
   const names=f.shields.map(v=>v.name);
   return note('障壁付与 '+f.shields[0].turns+'ターン',names);
  }
  if(f?.kind==='enemy'){
   const blocked=f.impacts?.filter(h=>h.defense?.art==='@shield')||[];
   if(blocked.length)return note('障壁消費',blocked.map(h=>h.victim+' '+h.defense.saved+'軽減 → '+h.damage+'ダメージ'));
  }
  return '';
 }
 function notice(b){
  return specialNotice(b)+shieldNotice(b.fx);
 }
 function specialNotice(b){
  const f=b.fx,k=f?.special;
  if(!k)return '';
  const actor=combatActor(b),hits=f.impacts||[];
  const caster=b.enemies.find(e=>e.x===f.source?.x&&e.y===f.source?.y);
  const name=caster?numberName(b,caster):'';
  let label,detail;
  if(status[k]){
   label=status[k];
   if(f.prevented)detail=actor+'がダメージを無効化';
   else if(hits.length)detail=actor+'に'+hits[0].damage+'ダメージ';
   else detail=name+' → '+actor+(k==='paralyze'?'':'（'+b.effects[k].n+'ターン）');
  }else if(k==='skip'||k==='rally'){
   label=k==='skip'?'麻痺':'行動可能';detail=f.message;
  }else if(k==='push'){
   label='押し出し';detail=name+' → '+actor+'　'+arrow(f.from,f.cells[0])+' 1マス';
  }else if(k==='drain'){
   label='魔力吸収';
   const drained=hits.filter(h=>h.mpLost);
   const total=drained.reduce((sum,h)=>sum+h.mpLost,0);
   detail=name+' → '+(drained.length===1?drained[0].victim:drained.length+'人 合計')+' MP−'+total;
  }else if(k==='warning'){
   const w=caster?.warning&&bossWarningState(b,caster);
   label='大技予告';
   detail=w?.name?w.name+'を追尾。'+when(f.count)+'で発動（移動後の射程で判定）':name+'　'+when(f.count)+'で発動。赤いマスから退避';
  }else if(k==='bigMiss'){
   label='回避';detail=f.message;
  }else if(k==='charge'){
   label='溜め';detail=name+' → '+actor+'を狙う';
  }else if(k==='chargedHit'||k==='bigHit'||k==='areaHit'){
   label=k==='bigHit'?'ため範囲攻撃':k==='areaHit'?'範囲攻撃':'溜め攻撃';
   detail=name+'　'+(k==='areaHit'&&!f.message?'発動！':!hits.length?k==='areaHit'&&f.rangeCells?'発動！':'対象なし':hits[0].outOfReach?actor+'に届かない':k!=='chargedHit'?hits.length+'人が対象':actor+'が対象');
  }else if(k==='armor'){
   const parts=hits.filter(h=>h.armorPct).map(h=>{
    const enemy=b.enemies.find(e=>e.x===h.x&&e.y===h.y);
    return (enemy?numberName(b,enemy)+'　':'')+'直接ダメージ '+h.armorPct+'%軽減';
   });
   label='外殻';detail=parts.join(' / ');
  }else return '';
  return '<strong role="status" class="ef-note ef-'+colors[k]+'"><b>'+esc(label)+'</b> '+esc(detail)+'</strong>';
 }
 // A separate layer avoids button clipping and keeps all 49 targets tappable.
 function heads(f){
  if(!f?.labels?.length)return '';
  const groups=new Map();
  for(const {x,y,text,tone} of f.labels){
   if(!text||![x,y].every(n=>Number.isInteger(n)&&n>=0&&n<7))continue;
   const id=y*7+x;
   if(!groups.has(id))groups.set(id,new Map());
   groups.get(id).set(text,tone);
  }
  if(!groups.size)return '';
  let html='';
  for(const [id,tags] of groups){
   const x=id%7,y=Math.floor(id/7);
   const left=x===0||groups.has(id-1),right=x===6||groups.has(id+1);
   const align=left&&right?'tight':left?'left':right?'right':'free';
   html+='<div class="ef-head ef-'+align+(y?'':' ef-top')+'" style="grid-area:'+(y+1)+'/'+(x+1)+'"><div>';
   for(const [text,tone] of tags){
    const type=['harm','mana','good','neutral','muted'].includes(tone)?tone:'neutral';
    html+='<b class="ef-'+type+'">'+String(text).replaceAll('&','&amp;').replaceAll('<','&lt;')+'</b>';
   }
   html+='</div></div>';
  }
  return '<div class="ef-heads" role="status">'+html+'</div>';
 }
 function cell(f,x,y){
  const k=f?.special;
  if(!k)return giftaleCellEffect(f,x,y);
  const here=v=>v?.x===x&&v.y===y;
  const hit=f.impacts?.find(here),target=f.cells?.some(here);
  const tag=(top,bottom='')=>'<span class="ef-tile ef-'+colors[k]+'"><b>'+top+'</b>'+(bottom?'<b>'+bottom+'</b>':'')+'</span>';
  if(hit?.outOfReach)return tag('回避');
  if(k==='drain'&&hit?.mpLost){
   // Preserve the shield/guard art and the HP number, including partial blocks.
   const damage=hit.defense?giftaleArtDefense(f,x,y):'<span class="ef-hp">−'+hit.damage+'</span>';
   return damage+'<span class="ef-loss">MP−'+hit.mpLost+'</span>';
  }
  if(k==='armor'&&hit?.armorPct)return giftaleCellEffect(f,x,y)+'<span class="ef-armor">外殻</span>';
  if(status[k])return target?tag(status[k],f.prevented?'無効':hit?'−'+hit.damage:''):'';
  if(k==='rally'||k==='skip')return target?tag(k==='rally'?'解除':'麻痺'):'';
  if(k==='push'){
   if(here(f.from))return '<span class="ef-arrow" aria-hidden="true">'+arrow(f.from,f.cells[0])+'</span>';
   return target?tag('移動'):'';
  }
  if(k==='charge'||k==='warning'){
   if(here(f.source))return tag(k==='charge'?'溜め':'大技');
   return target&&k==='charge'?tag('標的'):'';
  }
  return giftaleCellEffect(f,x,y);
 }
 return {notice,cell,heads,member,intent,shieldStatus,shieldMark,warnings};
})();
