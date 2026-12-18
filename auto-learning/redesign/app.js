const app=document.getElementById('app');let run=null,notice='',testElement='',enhanceId=null;
try{const s=JSON.parse(localStorage.getItem(RD_KEY)||'null');if(s?.version===RD_VERSION&&s.hero&&s.ally)run=s}catch{}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function save(){if(run)try{localStorage.setItem(RD_KEY,JSON.stringify(run))}catch{notice='端末の保存領域に書き込めません。'}}
function btn(label,action,cls='',attr=''){return '<button type="button" class="btn '+cls+'" data-action="'+action+'" '+attr+'>'+label+'</button>'}
function header(){return '<header class="top"><span class="brand">Giftale</span><span class="badge">属性鍛錬・検証版 v4</span></header>'}
function footer(){return '<footer class="footer small">独立した端末内セーブ・本番データには接続しません。'+(run?'<div>'+btn('新しい検証を始める','reset','subtle')+'</div>':'')+'</footer>'}
function elementBadge(el){const e=RD_ELEMENTS[el];return '<span class="element-tag" style="--accent:'+e.color+'">'+e.icon+' '+e.name+'属性</span>'}
function effectSummary(u){let names={root:'拘束',paralyze:'麻痺',slow:'鈍足',weaken:'攻撃力低下',ccResist:'一時耐性',haste:'雷装',windwalk:'追い風',guard:'岩装',ward:'防御',regen:'再生'};return Object.keys(u.effects).filter(k=>names[k]).map(k=>names[k]).join('・')}
function strengthInfo(p){
 if(!p.effectStrength)return '';
 const label=rdStrengthLabel(p);
 if(rdControlType(p))return label+' '+p.effectStrength;
 if(p.kind==='wall')return label+' '+p.effectStrength+'（壁HP）・'+p.duration+'ターン';
 if(p.kind==='heal')return label+' '+p.effectStrength+'（即時・次ターン）';
 if(p.effect==='windwalk')return '強化力 '+p.effectStrength+'／移動力+'+rdBuffMagnitude(p)+'・'+p.duration+'ターン';
 if(p.effect==='haste')return '強化力 '+p.effectStrength+'／威力+'+p.effectStrength+'%・移動+1・'+p.duration+'ターン';
 if(p.effect==='guard')return '防護力 '+p.effectStrength+'／被ダメージ−'+p.effectStrength+'%・'+p.duration+'ターン';
 if(p.effect==='stoneguard')return '防護力 '+p.effectStrength+'／次の被ダメージ−'+p.effectStrength+'%';
 return label+' '+p.effectStrength;
}
function effectForecast(p,targets){
 if(!rdControlType(p)||!targets.length)return '';
 return '<div class="effect-forecast"><div class="forecast-title">'+esc(rdStrengthLabel(p))+' '+p.effectStrength+'：追加効果の予測</div>'+targets.map(e=>{
  const known=rdKnownResistance(run,e),o=known?rdControlOutcome(e,p):null;
  const resist=known?rdResistance(e)+(e.effects.ccResist?'（一時耐性×2）':''):'？？？';
  return '<div class="forecast-row"><div><b>'+esc(e.name)+'</b><span class="forecast-resist">抵抗力 '+esc(resist)+'</span></div><strong class="'+(known?'':'unknown')+'">'+esc(known?rdOutcomeText(o,true):'未判明')+'</strong></div>';
 }).join('')+(targets.some(e=>!rdKnownResistance(run,e))?'<p class="small">初めて妨害魔法を当てると、抵抗力が判明します。</p>':'')+(rdControlType(p)==='push'?'<p class="small">壁や他のユニットがあると、移動距離は短くなります。</p>':'')+'</div>';
}
function effectReports(){
 if(!run.effectReports?.length)return '';
 return '<div class="effect-forecast last-effect" aria-label="前回の効果結果"><div class="forecast-title">前回の効果結果</div>'+run.effectReports.map(r=>'<div class="forecast-row"><div><b>'+esc(r.enemy)+'</b><span class="forecast-resist">'+esc(r.label)+' '+r.strength+' ／ 抵抗力 '+r.resistance+(r.newlyKnown?'・判明':'')+'</span></div><strong>'+esc(r.result)+'</strong></div>').join('')+'</div>';
}
function spellBlock(id,detail=true){
 const s=rdPerf(run,id),base=RD_SPELLS[id],el=base?RD_ELEMENTS[base.el]:null;
 let numbers=s.kind==='coat'?'<span>初撃 <strong>'+s.baseDamage+' + '+s.damage+'</strong></span><span>MP <strong>'+s.mp+'</strong></span><span>射程 <strong>'+s.range+'</strong></span><span>持続 <strong>'+s.charges+'回</strong></span>':(s.damage?'<span>威力 <strong>'+s.damage+'</strong></span>':'')+'<span>MP <strong>'+s.mp+'</strong></span>'+(s.range?'<span>射程 <strong>'+s.range+'</strong></span>':'')+'<span>'+RD_SHAPES[s.shape]+'</span>';
 if(s.effectStrength)numbers+='<span class="strength-value">'+esc(strengthInfo(s))+'</span>';
 return '<div class="spell-block" style="--accent:'+(el?.color||'#d7b981')+'"><div class="row"><span class="spell-icon">'+(el?.icon||RD_WEAPONS[run.hero.weapon].icon)+'</span><div><div class="spelltitle">'+esc(s.name)+'</div><div class="small">'+(s.kind==='coat'?'武器付与':base?RD_ROLES[s.role]+'魔法':'武器攻撃')+'</div></div></div><div class="spellnumbers">'+numbers+'</div>'+(detail?'<p class="spell-effect">'+esc(s.desc)+'</p>':'')+'</div>';
}
function weaponPicker(){return '<div class="weapon-grid">'+Object.entries(RD_WEAPONS).map(([id,w])=>'<button class="weapon-choice '+(run.hero.weapon===id?'selected':'')+'" data-action="weapon" data-id="'+id+'"><span class="bigicon">'+w.icon+'</span><b>'+w.name+'</b><div>威力 '+Math.round(w.damage*run.hero.power/100)+' ・射程 '+w.range+'</div><span class="small">'+w.desc+'</span>'+(run.hero.weapon===id?'<span class="picked">装備中</span>':'')+'</button>').join('')+'</div>'}
function rivalScene(returning=false){
 const e=RD_ELEMENTS[run.rival],r=RD_RIVALS[run.rival],hero=RD_ELEMENTS[run.el];
 return '<section class="rival-scene" style="--accent:'+e.color+'"><div class="small">'+(returning?'洞窟から帰還した街':'街外れ')+'</div><div class="rival-stage '+(returning?'still':'')+'"><div class="mage-pawn">'+e.icon+'<span>🧙</span></div><div class="magic-trail">✦ ✧ ✦</div><div class="enemy-pawn">'+(returning?'✧':'👹')+'</div></div><div class="rival-title"><h1>'+r.name+'</h1>'+elementBadge(run.rival)+'</div><p class="dialogue">「'+esc(returning?r.return:r.line)+'」</p><p class="rival-caption">'+esc(returning?'ライバルが新しい魔法「'+r.learn+'」を習得した。':r.show)+'</p></section>'+(returning?'':'<div class="card compact"><div class="row">'+elementBadge(run.el)+'<span class="small">あなたの力は '+hero.theme+'。</span></div><p class="steptext">別の魔物が現れた。あなたの魔法を試そう。</p></div>');
}
function intro(){return '<section class="intro"><div class="sigil">✧</div><h1>Giftale</h1><h2>授かった力を、自分の戦い方に。</h2><p>ごくまれに魔法に目覚める者がいる。<br>その力をどう使うかは、あなた次第。</p><div class="actions">'+btn('冒険を始める（男）','start','primary','data-gender="男"')+btn('冒険を始める（女）','start','primary','data-gender="女"')+'</div><details class="test-options" '+(testElement?'open':'')+'><summary>検証用：覚醒属性を指定する</summary><p class="small">通常はランダムに決定します。全属性の試遊用です。</p><div class="element-picker">'+Object.entries(RD_ELEMENTS).map(([id,e])=>btn(e.icon+' '+e.name,'test',testElement===id?'selected-option':'subtle','data-id="'+id+'"')).join('')+btn('ランダム','test',!testElement?'selected-option':'subtle','data-id=""')+'</div></details></section>'}
function reveal(){
 const h=run.hero,e=RD_ELEMENTS[run.el],locked=Object.keys(RD_SPELLS).filter(id=>RD_SPELLS[id].el===run.el&&!h.spells.includes(id)&&!h.potential.includes(id));
 return '<section class="awakening" style="--accent:'+e.color+'"><div class="sigil element-sigil">'+e.icon+'</div><h1>あなたは'+e.name+'の力に目覚めた</h1><p>'+e.intro+'</p><div class="trait-pills"><span>'+e.theme+'</span></div></section><div class="card">'+spellBlock(h.spells[0])+'<div class="statgrid four">'+[['HP',h.maxHp],['MP',h.maxMp],['魔力',h.power],['防御',h.defense]].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div></div><div class="card"><h2 class="heading">あなたに授かった才能</h2><p class="steptext">この3種類の魔法を、鍛錬によって習得できます。</p><div class="potential-list">'+h.potential.map(id=>{let m=RD_SPELLS[id];return '<div class="potential-entry"><span class="potential-icon">✦</span><div><b>'+esc(m.name)+'</b><div class="small">'+(m.kind==='coat'?'武器付与':RD_ROLES[m.role])+'　'+esc(m.desc)+(m.effectStrength?'<div class="potential-strength">'+esc(strengthInfo(rdPerf(run,id)))+'</div>':'')+'</div></div></div>'}).join('')+'</div><details class="talents"><summary>この才能では習得できない魔法</summary>'+locked.map(id=>'<div class="statline"><span>🔒 '+esc(RD_SPELLS[id].name)+'</span></div>').join('')+'</details></div>'+btn('武器を選ぶ','continue','primary full');
}
function join(){const a=run.ally,j=RD_JOBS[a.job];return '<section class="card"><div class="join-portrait">'+j.icon+'</div><h1 class="heading center">'+esc(a.name)+' が仲間になった</h1><p class="dialogue">「魔法使いと組むのは初めてだ。よろしく！」</p><div class="row between"><b>'+j.name+'</b><span class="badge">自動操作</span></div><p>'+j.desc+'</p><div class="spellnumbers"><span>HP <strong>'+a.maxHp+'</strong></span><span>威力 <strong>'+a.damage+'</strong></span><span>射程 <strong>'+j.range+'</strong></span></div></section><div class="card"><h2 class="heading">洞窟へ向かう準備</h2><p class="steptext">あなたが行動した後、仲間が自動で移動・攻撃します。武器は階層の間で変更できます。</p>'+weaponPicker()+'</div>'+btn('洞窟1Fへ','continue','primary full')}
function training(){
 return '<h1 class="heading">Lv.'+run.hero.level+'　新しい魔法の鍛錬</h1><p class="note">授かった才能から、まだ習得していない魔法を1つ選びましょう。</p><div class="card compact"><div class="row between"><b>'+esc(run.ally.name)+'・'+RD_JOBS[run.ally.job].name+'</b><b>'+RD_WEAPONS[run.hero.weapon].icon+' '+RD_WEAPONS[run.hero.weapon].name+'</b></div><p class="small">習得済み：'+run.hero.spells.map(id=>esc(RD_SPELLS[id].name)).join('、')+'</p><details><summary class="small">武器の持ち替え</summary>'+weaponPicker()+'</details></div>'+run.training.map(id=>{const s=RD_SPELLS[id];return '<button class="training-choice" data-action="learn" data-id="'+id+'"><div class="row between"><b>'+(s.kind==='coat'?'武器付与':RD_ROLES[s.role])+'の鍛錬</b><span class="apt good">習得可能</span></div>'+spellBlock(id)+'</button>'}).join('')+'<p class="small">選ばなかった魔法は次の鍛錬でも選べます。</p>';
}
function stairs(){return '<div class="card"><h1 class="heading">'+(run.floor+1)+'F クリア</h1>'+(run.lastLearned?'<p class="success-line">習得：'+esc(RD_SPELLS[run.lastLearned].name)+'</p>':'')+'<p>次の階層に進むとHP・MPが全回復します。</p><h2 class="heading">魔法書</h2>'+run.hero.spells.map(id=>'<div class="book-entry">'+spellBlock(id,false)+'</div>').join('')+'</div><div class="card"><h2 class="heading">武器の持ち替え</h2>'+weaponPicker()+'</div>'+btn(run.floor===1?'3F・ボスへ':'次の階層へ','continue','primary full')}
function enhance(){
 if(!enhanceId||!run.hero.spells.includes(enhanceId))enhanceId=run.hero.spells[0];
 const s=rdPerf(run,enhanceId),opts=[['damage','威力強化',s.damage],['effect',rdStrengthLabel(s)+'強化',s.effectStrength],['mp','燃費改善',s.mp],['range','射程延長',s.range],['charges','付与回数を増やす',s.charges]].filter(([k,_,a])=>k==='damage'||k==='effect'?a>0:k==='range'?s.kind!=='coat'&&a>0&&a<6:k==='charges'?s.kind==='coat':true).map(([k,label,a])=>{const old=run.hero.improved[enhanceId];run.hero.improved[enhanceId]={[k]:1};const after=rdPerf(run,enhanceId);if(old)run.hero.improved[enhanceId]=old;else delete run.hero.improved[enhanceId];return [k,label,a,k==='effect'?after.effectStrength:after[k]]});
 return '<div class="card center"><div class="clear-mark">✧</div><h1 class="heading">最初の洞窟をクリア！</h1><p>魔法を使いこなし、力が成長した。<br>習得済みの魔法を1つ強化できます。</p></div><div class="card"><h2 class="heading">強化する魔法</h2><div class="tabs">'+run.hero.spells.map(id=>btn(RD_SPELLS[id].name,'enhance-select',id===enhanceId?'selected-option':'subtle','data-id="'+id+'"')).join('')+'</div>'+spellBlock(enhanceId)+'<div class="strength-options">'+opts.map(([k,label,a,b])=>btn(label+'　'+a+' → <strong>'+Math.round(b)+'</strong>','enhance','full','data-goal="'+k+'"')).join('')+'</div><p class="small">強化は性能の純粋な向上です。今回は改良・再配分は解放しません。</p></div>'
}
function clear(){const s=run.stats;return '<div class="card center"><div class="clear-mark">✧</div><h1 class="heading">洞窟踏破</h1><p>あなたの'+RD_ELEMENTS[run.el].name+'の魔法は、少しずつあなた自身の戦い方になってきた。</p></div>'+rivalScene(true)+'<div class="card"><h2 class="heading">冒険の記録</h2><div class="statgrid">'+[['主人公のダメージ',s.damage],['武器攻撃ダメージ',s.weaponDamage],['仲間のダメージ',s.allyDamage],['武器付与攻撃回数',s.enchantedHits],['妨害・位置操作',s.control],['HP回復量',s.healing]].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div></div><div class="card"><h2 class="heading">あなたの魔法書</h2>'+run.hero.spells.map(id=>'<div class="book-entry">'+spellBlock(id)+((run.hero.mastery[id]||0)?'<div class="small">使用回数 '+run.hero.mastery[id]+'</div>':'')+'</div>').join('')+'</div><div class="card"><h2 class="heading">もう一度試す</h2><p class="small">習得・強化した魔法を使って洞窟を再挑戦できます。</p>'+weaponPicker()+'</div>'+btn('同じ才能で再挑戦','continue','primary full')+'<p class="note">プロトタイプはここまでです。別属性は下の新しい検証から体験可能。</p>'}
function renderBattle(){
 const h=run.hero,moving=run.step==='move',id=run.selected||'weapon',aim=run.aim,selected=rdPerf(run,id),moves=moving?rdMoves(run,h,rdHeroMoves(run)):[],targets=!moving&&aim?rdPreview(run,id,aim):{cells:[],targets:[],allies:[],valid:false},legal=!moving?rdTiles().filter(v=>rdPreview(run,id,v).valid):[],warnings=rdWarnings(run),plan=rdAllyPlan(run);
 const party=rdParty(run).map(u=>'<div class="partybtn '+(u.id==='hero'?'active':'')+'"><div class="row between"><span class="who">'+(u.id==='hero'?RD_ELEMENTS[run.el].icon:RD_JOBS[u.job].icon)+' '+esc(u.name)+'</span><span class="small">'+(u.id==='hero'?'Lv.'+h.level:'自動')+'</span></div><div class="statline"><span>HP</span><span>'+u.hp+'/'+u.maxHp+'</span></div><div class="bar hp"><i style="width:'+100*u.hp/u.maxHp+'%"></i></div>'+(u.id==='hero'?'<div class="statline"><span>MP</span><span>'+h.mp+'/'+h.maxMp+'</span></div><div class="bar mp"><i style="width:'+100*h.mp/h.maxMp+'%"></i></div><div class="small">'+RD_WEAPONS[h.weapon].icon+' '+RD_WEAPONS[h.weapon].name+(h.coat?' • '+esc(h.coat.name)+' 残り'+h.coat.hits+'回':'')+'</div>':'<div class="small">'+RD_JOBS[u.job].name+' • 威力 '+u.damage+'</div>')+'<div class="effects">'+esc(effectSummary(u))+'</div></div>').join('');
 const grid=rdTiles().map(v=>{
   const u=rdParty(run).find(p=>p.hp>0&&rdSame(p.pos,v)),e=run.enemies.find(e=>e.hp>0&&rdSame(e.pos,v)),wall=rdTerrain(run,v.x,v.y),fx=run.last?.find(x=>rdSame(x,v));
   const cls=['tile',wall?'wall':'',wall&&!wall.fixed?'magicwall '+wall.element:'',moves.some(p=>rdSame(p,v))?'move':'',legal.some(p=>rdSame(p,v))?'aimable':'',warnings.some(p=>rdSame(p,v))?'warning':'',targets.cells.some(p=>rdSame(p,v))?'affected':'',aim&&rdSame(aim,v)?'cursor':'',u?'ally':'',e?'enemy':''].join(' ');
   let content='',label=(v.x+1)+'列 '+(v.y+1)+'行';
   if(u){content='<span class="pawn">'+(u.id==='hero'?(h.gender==='女'?'🧙‍♀️':'🧙‍♂️'):RD_JOBS[u.job].icon)+'</span><span class="minihp">'+(u.id==='hero'?'自分':esc(u.name.slice(0,4)))+'</span>';if(u.id==='hero'&&h.coat)content+='<span class="coat-mark">'+RD_ELEMENTS[run.el].icon+'</span>';label+=' '+u.name+' HP '+u.hp}
   if(e){content='<span class="pawn">'+rdEnemyIcon(e)+'</span><span class="minihp">'+e.hp+'</span>'+(e.effects.root||e.effects.paralyze||e.effects.slow||e.effects.weaken?'<span class="effect-mark">'+(e.effects.root?'拘':e.effects.paralyze?'麻':e.effects.slow?'鈍':'弱')+'</span>':'');label+=' '+e.name+' HP '+e.hp;if(e.effects.root)label+=' 拘束';if(e.effects.paralyze)label+=' 麻痺';if(e.effects.slow)label+=' 鈍足';if(e.effects.weaken)label+=' 攻撃力低下';if(rdKnownResistance(run,e))label+=' 抵抗力 '+rdResistance(e)}
   if(wall){content='<span class="pawn">'+(wall.fixed?'⬛':wall.element==='plant'?'🌳':'🪨')+'</span>'+(!wall.fixed?'<span class="minihp">'+wall.hp+'</span>':'');label+=' 壁'}
   if(fx)content+='<span class="impact '+fx.kind+'">'+esc(fx.value)+'</span>';
   if(moves.some(p=>rdSame(p,v)))label+=' 移動可能';if(legal.some(p=>rdSame(p,v)))label+=' 対象指定可能';
   return '<button class="'+cls+'" aria-label="'+esc(label)+'" data-action="cell" data-x="'+v.x+'" data-y="'+v.y+'">'+content+'</button>';
 }).join('');
 let cmd='';
 if(moving){cmd='<div class="cmdtitle">移動先を選ぶ</div><p class="steptext">緑のマスをタップ（最大'+rdHeroMoves(run)+'マス）。その後、1回行動できます。</p>'+btn('その場で行動','stay','primary full')}
 else {
  const spells=['weapon',...h.spells].map(k=>{const s=rdPerf(run,k),isCoat=s.kind==='coat';return '<button class="spellbtn '+(k===id?'selected':'')+'" data-action="spell" data-id="'+k+'" '+(s.mp>h.mp||isCoat&&h.coat?'disabled':'')+'><span class="label">'+(k==='weapon'?RD_WEAPONS[h.weapon].icon:RD_ELEMENTS[run.el].icon)+' '+esc(s.name)+'</span><small>'+(isCoat?'初撃 '+s.baseDamage+' + '+s.damage+(h.coat?'（付与中）':''):s.damage?'威力 '+s.damage:'支援')+(s.bonus?' +'+s.bonus:'')+'　MP '+s.mp+'<br>'+(s.range?'射程 '+s.range+'・':'')+RD_SHAPES[s.shape]+(s.effectStrength?'<br><span class="strength-inline">'+esc(rdStrengthLabel(s))+' '+s.effectStrength+'</span>':'')+'</small></button>'}).join('');
  let prompt=targets.valid?(targets.targets.length?targets.targets.map(e=>esc(e.name)+' HP '+e.hp).join('、'):selected.kind==='coat'?'自身の'+RD_WEAPONS[h.weapon].name+'に付与':selected.kind==='wall'?targets.cells.length+'マスに壁を生成':targets.allies.length+'人に効果'):['coat','buff'].includes(selected.kind)&&!selected.range?'自分のマスをタップ':'青いマスから対象を選択';
  cmd='<div class="cmdtitle">行動を選ぶ</div><div class="spelllist">'+spells+'</div><div class="targetdetail">'+prompt+'<p class="small">'+esc(selected.desc)+'</p>'+(selected.effectStrength&&!rdControlType(selected)?'<p class="strength-inline">'+esc(strengthInfo(selected))+'</p>':'')+effectForecast(selected,targets.targets)+'</div>'+btn(selected.kind==='weapon'?'攻撃する':selected.kind==='coat'?'付与して攻撃する':'発動する','cast','primary full',targets.valid?'':'disabled')+'<div class="actions">'+btn('MP集中 +24','recover','',h.mp===h.maxMp?'disabled':'')+btn('防御して待機','wait','subtle')+btn('移動を戻す','undo','subtle')+'</div>';
 }
 let title=run.floor<0?'街外れ・初めての戦闘':'草原の洞窟 '+(run.floor+1)+'F';
 return '<div class="battle-head"><h1>'+title+'</h1><span class="badge">ROUND '+run.round+'</span></div><div class="party '+(!run.joined?'solo':'')+'">'+party+'</div><div class="battle-layout"><section class="card board-card"><div class="board" role="group" aria-label="戦闘グリッド">'+grid+'</div><div class="legend">'+(moving?'<span style="--cl:#73af91">移動可能</span>':'<span style="--cl:#77b4eb">対象指定</span><span style="--cl:#fcd477">効果範囲</span>')+'<span style="--cl:#ff8e8a">危険範囲</span></div><div class="enemy-list">'+run.enemies.filter(e=>e.hp>0).map(e=>'<span>'+rdEnemyIcon(e)+' '+esc(e.name)+' '+e.hp+'/'+e.maxHp+(e.kind==='ranged'?' 遠距離':'')+'<small>抵抗力 '+(rdKnownResistance(run,e)?rdResistance(e)+(e.effects.ccResist?'（一時耐性）':''):'？？？')+'</small></span>').join('')+'</div></section><section class="card command">'+cmd+(run.joined&&plan?'<div class="ally-intent"><b>'+esc(run.ally.name)+'の行動予定（自動）</b><div>'+(plan.targets.length?plan.targets.map(e=>esc(e.name)).join('・')+'を攻撃':'攻撃できる位置へ移動')+'</div><span class="small">主人公の行動後に再判断</span></div>':'')+effectReports()+'<div class="log" aria-label="戦闘ログ">'+run.log.slice(0,12).map(l=>'<div>'+esc(l)+'</div>').join('')+'</div></section></div>';
}
function render(){
 let body='';
 if(!run)body=intro();
 else switch(run.phase){
  case 'reveal':body=reveal();break;
  case 'weapon':body='<h1 class="heading">携行武器を選ぶ</h1><p class="note">魔法以外にMPを消費しない武器攻撃を使えます。鍛錬で武器に魔力を纏わせながら攻撃できます。戦闘外で持ち替えられます。</p>'+weaponPicker()+btn('街外れへ','continue','primary full');break;
  case 'rival':body=rivalScene()+btn('自分の力で戦う','continue','primary full');break;
  case 'battle':body=renderBattle();break;
  case 'join':body=join();break;
  case 'training':body=training();break;
  case 'stairs':body=stairs();break;
  case 'enhance':body=enhance();break;
  case 'clear':body=clear();break;
  case 'defeat':body='<section class="card"><h1 class="heading">戦闘不能</h1><p>同じ才能と魔法で再挑戦できます。HP・MPは全回復します。</p>'+weaponPicker()+'</section>'+btn('再挑戦する','continue','primary full');break;
 }
 app.innerHTML='<div class="shell">'+header()+(notice?'<p class="alert">'+esc(notice)+'</p>':'')+body+footer()+'</div>';
}
let tapTime=0,tapCell='';
app.addEventListener('click',e=>{
 const el=e.target.closest('button[data-action]');if(!el||el.disabled)return;
 const a=el.dataset.action;notice='';const oldPhase=run?.phase;
 try{
  if(a==='test'){testElement=el.dataset.id;render();return}
  if(a==='start'){const seed=crypto.getRandomValues(new Uint32Array(1))[0];run=rdNew(seed,el.dataset.gender,testElement||null)}
  else if(a==='reset'){if(!confirm('この検証版のセーブだけを初期化しますか？ 本番データは変更されません。'))return;localStorage.removeItem(RD_KEY);run=null;testElement='';enhanceId=null}
  else if(!run)return;
  else if(a==='continue')rdContinue(run);
  else if(a==='weapon')rdChangeWeapon(run,el.dataset.id);
  else if(a==='stay')rdMove(run,run.hero.pos);
  else if(a==='undo')rdUndo(run);
  else if(a==='recover')rdRecover(run);
  else if(a==='wait')rdWait(run);
  else if(a==='spell'){run.selected=el.dataset.id;run.aim=null;tapCell='';const p=rdPerf(run,run.selected);if(p.shape==='self'||p.shape==='team')run.aim={...run.hero.pos}}
  else if(a==='cell'){
   const v={x:+el.dataset.x,y:+el.dataset.y};
   if(run.step==='move')rdMove(run,v);
   else {const k=rdKey(v),p=rdPreview(run,run.selected,v);if(p.cells.length){if(p.valid&&run.aim&&rdSame(run.aim,v)&&k===tapCell&&Date.now()-tapTime<390){rdCast(run,run.selected,v);tapCell=''}else{run.aim=v;tapTime=Date.now();tapCell=k}}else{notice='そのマスは射程外、または壁で遮られています。'}}
  }else if(a==='cast')rdCast(run,run.selected,run.aim);
  else if(a==='learn')rdLearn(run,el.dataset.id);
  else if(a==='enhance-select')enhanceId=el.dataset.id;
  else if(a==='enhance')rdEnhance(run,enhanceId,el.dataset.goal);
  save();render();if(oldPhase!==run?.phase)window.scrollTo(0,0);
 }catch(err){console.error(err);notice='処理に失敗しました。再読み込みして続けてください。';render()}
});
render();
