// A rehearsal on an empty board. Only geometry and performance are read
// from the spell; no real combatant, resistance history or save is touched.
function giftaleAwakeDemo(host, character, spell) {
 const demo=document.createElement('div');
 demo.className='aw-rehearsal';
 const c=learningPerformance(character.learning,spell,character);
 const same=(a,b)=>a.x===b.x&&a.y===b.y;
 const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
 const board=Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)}));
 const covers=(cells,v)=>cells.some(a=>same(a,v));
 const inBounds=(x,y)=>x>=0&&y>=0&&x<7&&y<7;

 // Select an aim that keeps the whole shape on the board, favoring shots
 // that both shield the caster and strike a distant enemy for crystal.
 let best;
 for(let row=3;row<=6;row++) {
  const pos={x:3,y:row};
  for(let y=0;y<=row;y++) {
   const aim={x:3,y},cells=learningTargetCells(spell,c,pos,aim),self=covers(cells,pos);
   const available=cells.filter(v=>!same(v,pos));
   if(!available.length)continue;
   const score=(c.core==='crystal'&&self?1000:0)+cells.length*25+distance(pos,aim)*4-Math.abs(row-5)-Math.abs(y-2);
   if(!best||score>best.score)best={score,pos,aim,cells,self,available};
  }
 }
 if(!best){host.replaceChildren();return ()=>{}}
 const {pos,aim,cells,self,available}=best;
 const moving=['magnet','blast'].includes(c.core);
 const origin=['aura','emission'].includes(spell.form)?pos:aim;
 const move=v=>{
  const end={...v};
  if(!moving)return end;
  for(let i=0;i<c.special.distance;i++){
   const sign=c.core==='magnet'?-1:1;
   const x=end.x+Math.sign(end.x-origin.x)*sign,y=end.y+Math.sign(end.y-origin.y)*sign;
   if(!inBounds(x,y)||same({x,y},pos)||same(end,origin))break;
   Object.assign(end,{x,y});
  }
  return end;
 };
 // Push is radial around the aimed cell. A target on the near side
 // can move closer to the caster; do not promise a retreat in that case.
 const weight=v=>{
  const shifted=move(v);
  const away=c.core==='blast'&&distance(shifted,pos)>distance(v,pos);
  const farEdge=c.core==='crystal'&&self&&v.y<aim.y;
  return (away||farEdge?50:0)+(moving&&!same(shifted,v)?1000:0)-Math.abs(v.x-3)*8-Math.abs(v.y-2);
 };
 const enemies=[available.slice().sort((a,b)=>weight(b)-weight(a))[0]];
 const center=enemies[0];
 if(available.length>1&&!moving){
  const second=available.filter(v=>!same(v,center)&&v.y<=pos.y&&v.x!==center.x)
   .sort((a,b)=>distance(b,center)-distance(a,center))[0];
  if(second)enemies.push(second);
 }
 const shifted=move(center),delta=[shifted.x-center.x,shifted.y-center.y];
 const hp=character.hp??100,heal=Math.round(30*(character.power??100)/100*c.strength);
 const amount=Math.round(hp*.15*c.strength);
 const hit=distance(center,pos),shield=c.core==='crystal'&&self;
 const time=c.duration+'ターン';
 const effect={
  blast:same(shifted,center)?'爆心の敵はその場でダメージを受ける。':distance(shifted,pos)>hit?'敵を爆心から押し出し、距離をとる。':'爆心から敵を押し出す。狙う位置で飛ぶ向きが変わる。',
  magnet:same(shifted,center)?'中心の敵は動かず、ダメージを受ける。':'中心に向けて敵を引き寄せる。次は範囲攻撃の好機。',
  ice:'凍結が決まれば、'+time+'のあいだ敵の動きを止められる。',
  lava:'火傷で'+time+'にわたり追加のダメージを与える。',
  plant:time+'のあいだ敵の移動を封じる。離れた位置から狙おう。',
  light:'敵を攻撃しながら自分のHPを'+heal+'回復。'+(cells.length>1?'範囲内の仲間も癒せる。':''),
  dark:'敵の視界を奪い、'+time+'のあいだ攻撃を外しやすくする。',
  poison:'毒が'+time+'続く。敵の体力を削りながら距離をとろう。',
  crystal:shield?'敵を攻撃して自分に障壁。次の一撃を最大'+amount+'軽減する。':'敵を狙えば攻撃。'+(cells.length===1?'自分を狙えば次の一撃を最大'+amount+'軽減する。':'範囲内の味方には次の一撃を軽くする障壁を張る。'),
  sound:'共鳴した敵には次の一撃が強く響く。仲間の大技につなげよう。',
  gravity:'敵の残りHPに応じた一撃を先に加える。開幕に狙おう。',
  time:'攻撃後、もう一度行動できることがある。次の魔法のMPも残そう。',
  life:'敵を攻撃し、自分'+(cells.length>1?'と範囲内の仲間':'')+'のHPを'+heal+'回復。状態異常も取り除く。',
  void:'敵の耐性を崩す。'+time+'のあいだ、効きにくい属性でも攻められる。'
 }[c.core];
 const title=enemies.length>1?'敵2体をまとめて狙う':hit+'マス先の敵を狙う';
 const avatar=character.avatarAppearance||character.appearance||avatarData((character.learning.seed||0)^0x7d9a);
 const ground=board.map(v=>{
  const inRange=learningTargetCells(spell,c,pos,v).length>0;
  const hit=covers(cells,v),caster=same(v,pos),enemy=covers(enemies,v);
  const unit=caster?'<span class="awd-hero">'+avatarSVG(avatar,true)+'</span>':enemy?'<span class="awd-foe">'+monsterArt('スライム')+'</span>':'';
  const fx=enemy?'<span class="awd-hit">'+giftaleFxSvg(c.core)+'</span>':caster&&shield?'<span class="awd-shield"></span>':caster&&['life','light'].includes(c.core)?'<span class="awd-heal">'+giftaleFxSvg('@heal')+'</span>':'';
  return '<span class="awd-cell'+(inRange?' awd-range':'')+(hit?' awd-area':'')+(same(aim,v)?' awd-aim':'')+'">'+unit+fx+'</span>';
 }).join('');
 demo.innerHTML='<div class="awd-grid" aria-hidden="true" style="--dx:'+delta[0]*100+'%;--dy:'+delta[1]*100+'%">'+ground+'</div>'+
  '<div class="awd-hint"><div class="awd-key"><span>射程</span><span>効果範囲</span></div><strong>'+title+'</strong><div>'+effect+'</div></div>';
 host.replaceChildren(demo);
 return ()=>demo.remove();
}
