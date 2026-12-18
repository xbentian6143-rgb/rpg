const app=document.getElementById('app');let run=null,notice='';
try{const saved=JSON.parse(localStorage.getItem(RD_KEY)||'null');if(saved?.version===RD_VERSION&&Array.isArray(saved.party)&&saved.party.length===2)run=saved;}catch{}
function storeRun(){if(run)try{localStorage.setItem(RD_KEY,JSON.stringify(run));}catch{notice='端末の保存領域が使用できません。画面を閉じると進捗が失われる可能性があります。';}}
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Math.round(n);
function btn(label,action,cls='',attr=''){return '<button class="btn '+cls+'" data-action="'+action+'" '+attr+'>'+label+'</button>'}
function header(){return '<div class="top"><span class="brand">Giftale</span><span class="badge">序盤再設計・テスト版</span></div>'}
function footer(){return '<div class="footer small">この端末内の独立セーブです。既存Giftaleのデータには接続しません。'+(run?'<div style="margin-top:8px">'+btn('テストデータを初期化','reset','subtle')+'</div>':'')+'</div>'}
function spellBlock(ch,s){
 const c=rdPerf(ch,s),a=rdDef(s.core),color=rdColors[s.core]||'#b4c9dd';
 return '<div style="--accent:'+color+'"><div class="row"><div class="spell-icon">'+a.icon+'</div><div><div class="spelltitle">'+rdSpellLabel(s)+'</div><div class="small">'+a.name+'属性・'+rdShapes[s.shape]+'</div></div></div><div class="spellnumbers"><span>威力 <strong>'+c.damage+'</strong></span><span>MP <strong>'+c.mp+'</strong></span><span>射程 <strong>'+(s.form==='emission'?'直進'+(2+c.stage):c.range)+'</strong></span><span>範囲 <strong>'+c.tiles+'</strong></span></div><div class="spell-effect">'+rdEffectLabel(c,ch)+'</div></div>';
}
function profile(m){
 const ch=m.character,s=rdSpells(ch)[0],t=ch.learning.talents[s.core];
 return '<article class="card"><div class="unit-intro"><div class="unitname">'+escapeHtml(m.name)+' <span class="small">Lv.'+ch.level+'</span></div><div class="small">'+['バランス型','個性型','特化型','極端型'][ch.growthTier]+'</div></div>'+spellBlock(ch,s)+'<div class="statgrid">'+[['HP',ch.hp],['MP',ch.mp],['魔力',ch.power],['防御',ch.defense]].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div><details style="margin-top:10px"><summary class="small">'+rdDef(s.core).name+'への才能</summary>'+['効果強度','空間展開','射程','消費効率'].map((k,i)=>'<div class="statline"><span>'+k+'</span><strong>'+t[i]+'</strong></div>').join('')+'</details></article>'
}
function render(){
 if(!run){app.innerHTML='<div class="shell">'+header()+'<section class="intro"><div class="sigil">✧</div><h1>Giftale</h1><h2>自分の才能を見つける旅</h2><p>あなたは魔法の才能を授かった冒険者。<br>どんな魔法が目覚めるのかは、まだ分からない。</p><div class="actions">'+btn('男の冒険者','start','primary','data-gender="男"')+btn('女の冒険者','start','primary','data-gender="女"')+'</div><div class="small">一度決まった才能は、このテストデータに保存されます。</div></section>'+footer()+'</div>';return;}
 let body='';
 if(run.phase==='reveal'){
  body='<h1 class="heading">あなたの才能が目覚めた</h1><p class="note">洞窟の入口で、相性の良い才能を持つ冒険者 '+escapeHtml(run.party[1].name)+' と出会った。二人の魔法を生かして最初の探索に向かおう。</p><div class="split">'+run.party.map(profile).join('')+'</div>'+btn('二人で洞窟へ','continue','primary full');
 }else if(run.phase==='battle')body=renderBattle();
 else if(run.phase==='stairs')body='<div class="card"><h1 class="heading">'+(run.floor+1)+'F クリア！</h1><p class="steptext">二人の魔法を組み合わせて魔物を倒した。HP・MPは次の階層に引き継がれます。</p>'+run.party.map(m=>'<div class="statline"><b>'+escapeHtml(m.name)+'</b><span>HP '+m.hp+'/'+m.character.hp+'　MP '+m.mp+'/'+m.character.mp+'</span></div>').join('')+'</div>'+btn('次の階層へ','continue','primary full');
 else if(run.phase==='workshop')body=renderWorkshop();
 else if(run.phase==='clear'){
  body='<div class="card" style="text-align:center"><div class="sigil" style="width:80px;margin-top:14px">✧</div><h1 class="heading">草原の洞窟 クリア！</h1><p class="steptext">二人は新たな魔法の才能に目覚めた。</p><p class="small">Lv.'+run.party[0].character.level+'　探索クリア '+run.clears+'回</p></div>'+run.party.map(m=>'<div class="card"><div class="unitname">'+escapeHtml(m.name)+' の魔法書</div>'+rdSpells(m.character).map(s=>'<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)">'+spellBlock(m.character,s)+'</div>').join('')+'</div>').join('')+'<div class="note">この再設計プレビューは最初のダンジョンまで。習得した新魔法を持って、同じダンジョンを再挑戦できます。</div>'+btn('新しい魔法で再挑戦','continue','primary full');
 }else if(run.phase==='defeat')body='<div class="card"><h1 class="heading">探索終了</h1><p>HP・MPを全回復して、同じ才能で挑み直そう。</p></div>'+btn('再挑戦する','continue','primary full');
 app.innerHTML='<div class="shell">'+header()+(notice?'<p class="alert">'+escapeHtml(notice)+'</p>':'')+body+footer()+'</div>';
}
function renderBattle(){
 const m=run.party[run.active],ch=m.character,spells=rdSpells(ch),moving=run.step==='move',selected=run.selected;
 const moves=moving?rdMoveRange(run,m.pos,2,m):[];
 const aimed=!moving&&run.aim?rdPreview(run,m,selected,run.aim):{cells:[],c:null};
 const aimable=!moving?rdTiles().filter(v=>rdPreview(run,m,selected,v).cells.length):[];
 const warnings=run.enemies.flatMap(e=>e.warning||[]);
 const party=run.party.map((p,i)=>'<button class="partybtn '+(i===run.active?'active ':'')+(p.acted||!p.hp?'acted':'')+'" data-action="switch" data-i="'+i+'" '+(!moving||p.acted||!p.hp?'disabled':'')+'><div class="row between"><span class="who">'+(i?'✦ ':'◆ ')+escapeHtml(p.name)+'</span><span class="small">'+(!p.hp?'戦闘不能':p.acted?'行動済み':i===run.active?'操作中':'')+'</span></div><div class="statline"><span>HP</span><span>'+p.hp+'/'+p.character.hp+'</span></div><div class="bar hp"><i style="width:'+100*p.hp/p.character.hp+'%"></i></div><div class="statline"><span>MP</span><span>'+p.mp+'/'+p.character.mp+'</span></div><div class="bar mp"><i style="width:'+100*p.mp/p.character.mp+'%"></i></div><div class="effects">'+Object.keys(p.effects).map(k=>rdEffects[k]||k).join(' / ')+'</div></button>').join('');
 const grid=rdTiles().map(v=>{
  const ally=run.party.findIndex(p=>p.hp>0&&rdSame(v,p.pos)),enemy=run.enemies.find(e=>e.hp>0&&rdSame(v,e));
  const cls=['tile',rdBlocked(run,v.x,v.y)?'wall':'',moves.some(x=>rdSame(x,v))?'move':'',aimable.some(x=>rdSame(x,v))?'aimable':'',warnings.some(x=>rdSame(x,v))?'warning':'',aimed.cells.some(x=>rdSame(x,v))?'affected':'',run.aim&&rdSame(v,run.aim)?'cursor':'',ally>=0?'ally':'',enemy?'enemy':''].join(' ');
  let mark='',content='',label=(v.x+1)+'列 '+(v.y+1)+'行';
  if(enemy){let known=selected&&selected!=='basic'?enemy.seen[rdSpell(ch,selected)?.core]:null;mark=!moving&&selected!=='basic'&&aimed.cells.some(x=>rdSame(x,v))?'<span class="mark">'+(known==null?'???':known+'%')+'</span>':'';content='<span class="pawn">'+(enemy.boss?'🗿':enemy.name.includes('ゴブリン')?'👹':enemy.name.includes('石')?'🪨':'🟢')+'</span><span class="minihp">'+enemy.hp+'</span>';label+=' '+enemy.name+' HP '+enemy.hp;if(Object.keys(enemy.effects).length)content+='<span class="dot"></span>';}
  if(ally>=0){content='<span class="pawn">'+(ally===0?(run.gender==='女'?'🧙‍♀️':'🧙‍♂️'):(run.party[ally].gender==='女'?'🧝‍♀️':'🧝‍♂️'))+'</span><span class="minihp">'+escapeHtml(ally?'仲間':'自分')+'</span>';label+=' '+run.party[ally].name;}
  if(moves.some(x=>rdSame(x,v)))label+=' 移動可能';
  if(aimable.some(x=>rdSame(x,v)))label+=' 指定可能';
  return '<button class="'+cls+'" aria-label="'+escapeHtml(label)+'" data-action="cell" data-x="'+v.x+'" data-y="'+v.y+'">'+mark+content+'</button>';
 }).join('');
 let commands='';
 if(moving){
  commands='<div class="cmdtitle">移動先を選択</div><p class="steptext">緑のマスをタップ。最大2マス移動後、魔法を発動できます。</p>'+btn('その場で行動','stay','primary full')+'<div class="actions">'+btn('魔力生成 +'+Math.round(ch.mp*.2)+' MP','mana','',m.mpRests>=3||m.mp===ch.mp?'disabled':'')+btn('休息 +'+Math.round(ch.hp*.1)+' HP','rest','',m.hpRests>=3||m.hp===ch.hp?'disabled':'')+btn('待機','wait','subtle')+'</div><div class="small">魔力生成 '+m.mpRests+'/3　休息 '+m.hpRests+'/3（各階層）</div>';
 }else{
  const cards=spells.map(s=>{const c=rdPerf(ch,s),a=rdDef(s.core);return '<button class="spellbtn '+(selected===s.id?'selected':'')+'" data-action="spell" data-id="'+s.id+'" '+(c.mp>m.mp?'disabled':'')+'><span class="label" style="color:'+rdColors[s.core]+'">'+a.icon+' '+rdSpellLabel(s)+'</span><small>威力 '+c.damage+'　MP '+c.mp+'<br>'+rdShapes[s.shape]+'・'+(s.form==='emission'?'到達 '+(2+c.stage):'射程 '+c.range)+'</small></button>';}).join('')+'<button class="spellbtn '+(selected==='basic'?'selected':'')+'" data-action="spell" data-id="basic"><span class="label">✦ 魔力弾</span><small>威力 '+rdBasicDamage(ch)+'　MP 0<br>単点・射程 2</small></button>';
  let target='青のマスをタップして狙いを決める',can=aimed.cells.length&&aimed.c?.mp<=m.mp;
  if(aimed.cells.length){const hits=run.enemies.filter(e=>e.hp>0&&aimed.cells.some(v=>rdSame(e,v)));target=hits.length?hits.map(e=>escapeHtml(e.name)+'（HP '+e.hp+'）').join('、'):'味方への効果';}
  if(selected!=='basic'){const s=rdSpell(ch,selected);if(s){let c=rdPerf(ch,s);target+='<br><span class="spell-effect">'+rdEffectLabel(c,ch)+'</span>';}}
  commands='<div class="cmdtitle">魔法を選択・発動</div><div class="spelllist">'+cards+'</div><div class="targetdetail">'+target+'</div>'+btn('発動する','cast','primary full',can?'':'disabled')+'<div class="actions">'+btn('移動をやり直す','cancel','subtle')+'</div>';
 }
 return '<div class="battle-head"><h1>草原の洞窟 '+(run.floor+1)+'F</h1><span class="badge">ROUND '+run.round+'</span></div><div class="party">'+party+'</div><div class="battle-layout"><div class="card" style="padding:10px;margin-bottom:0"><div class="board" role="group" aria-label="戦闘グリッド">'+grid+'</div><div class="legend">'+(moving?'<span style="--cl:#73af91">移動範囲</span>':'<span style="--cl:#77b4eb">指定可能</span><span style="--cl:#fcd477">効果範囲</span>')+'<span style="--cl:#ff8e8a">攻撃予告</span></div></div><section class="card command">'+commands+'<div class="log" aria-label="戦闘ログ">'+run.log.slice(0,18).map(l=>'<div>'+escapeHtml(l)+'</div>').join('')+'</div></section></div>';
}
function renderWorkshop(){
 const ch=run.party[0].character,s=rdSpells(ch)[0],c=rdPerf(ch,s),opts=rdTuneOptions(ch,s.id),labels={strength:'威力を伸ばす',efficiency:'燃費を改善する',range:'射程を伸ばす',area:'範囲を広げる'};
 return '<h1 class="heading">魔法の改良</h1><p class="note">戦闘で使ったあなたの固有魔法。構築ポイントを振り替えて性能を変化させよう。</p><div class="card">'+spellBlock(ch,s)+'</div><div class="card"><div class="unitname">改良の方向性を選ぶ</div>'+opts.map((o,i)=>'<button class="tune-choice" data-action="tune" data-i="'+i+'"><b>'+labels[o.goal]+'</b><div class="delta">'+[['威力',c.damage,o.c.damage],['MP',c.mp,o.c.mp],['射程',c.range,o.c.range],['範囲',c.tiles,o.c.tiles]].map(([k,a,b])=>'<span>'+k+' '+a+(a!==b?' → <strong>'+b+'</strong>':'')+'</span>').join('')+'</div><div class="spell-effect" style="margin-top:5px">'+rdEffectLabel(o.c,ch)+'</div></button>').join('')+'<p class="small">才能や習得時の構築ポイントによって、可能な改良は異なります。</p></div>'+btn('改良せずボス戦へ','continue','subtle full');
}
let lastTap=0,lastCell='';
app.addEventListener('click',e=>{
 const el=e.target.closest('button[data-action]');if(!el||el.disabled)return;
 const action=el.dataset.action;notice='';
 try{
  if(action==='start'){const seed=crypto.getRandomValues(new Uint32Array(1))[0];run=rdNew(seed,el.dataset.gender);storeRun();render();return;}
  if(action==='reset'){if(confirm('このプレビュー内のテストデータを初期化しますか？ 本番のデータには影響しません。')){localStorage.removeItem(RD_KEY);run=null;render();}return;}
  if(!run)return;
  if(action==='continue')rdContinue(run);
  else if(action==='switch')rdSwitch(run,Number(el.dataset.i));
  else if(action==='stay')rdMove(run,run.party[run.active].pos);
  else if(action==='mana'||action==='rest'||action==='wait')rdRecover(run,action==='mana'?'mp':action==='rest'?'hp':'wait');
  else if(action==='cancel')rdCancelMove(run);
  else if(action==='spell'){run.selected=el.dataset.id;run.aim=null;}
  else if(action==='cell'){
   let v={x:Number(el.dataset.x),y:Number(el.dataset.y)},m=run.party[run.active];
   if(run.step==='move'){
    const k=run.party.findIndex(p=>p.hp>0&&rdSame(p.pos,v));
    if(k>=0&&k!==run.active)rdSwitch(run,k);else rdMove(run,v);
   }else{
    let p=rdPreview(run,m,run.selected,v);
    if(!p.cells.length){let target=run.enemies.find(x=>x.hp&&rdSame(x,v));if(target){const valid=rdTiles().filter(a=>rdPreview(run,m,run.selected,a).cells.some(b=>rdSame(b,target))).sort((a,b)=>rdDist(a,v)-rdDist(b,v));if(valid.length)v=valid[0];}}
    const k=v.x+','+v.y;if(run.aim&&rdSame(run.aim,v)&&k===lastCell&&Date.now()-lastTap<350)rdCast(run,run.selected,v);else run.aim=v;lastCell=k;lastTap=Date.now();
   }
  }else if(action==='cast')rdCast(run,run.selected,run.aim);
  else if(action==='tune'){const ch=run.party[0].character,id=rdSpells(ch)[0].id,o=rdTuneOptions(ch,id)[Number(el.dataset.i)];if(o)rdTune(run,id,o.patch);}
  storeRun();render();
 }catch(err){console.error(err);notice='操作を完了できませんでした。再読み込みして続けてください。';render();}
});
render();
