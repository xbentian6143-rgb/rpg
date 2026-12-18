const app=document.getElementById('app');let run=null,notice='',testElement='',enhanceId=null,playback=null,frameTimer=null,fxSpeed=1,cardArtReady=Promise.resolve();
try{fxSpeed=Number(localStorage.getItem('giftale-redesign-fx-speed'))===2?2:1}catch{}
try{const s=JSON.parse(localStorage.getItem(RD_KEY)||'null');if(s?.version===RD_VERSION&&s.hero&&s.ally)run=s}catch{}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function save(){if(run)try{localStorage.setItem(RD_KEY,JSON.stringify(run))}catch{notice='端末の保存領域に書き込めません。'}}
function btn(label,action,cls='',attr=''){return '<button type="button" class="btn '+cls+'" data-action="'+action+'" '+attr+'>'+label+'</button>'}
function header(){return '<header class="top"><span class="brand">Giftale</span><span class="badge">はじまりの冒険 · v5.1</span><button type="button" class="audio-toggle" id="giftale-audio-button" data-action="audio">♪ 音量</button></header>'}
function footer(){return '<footer class="footer small">独立した端末内セーブ・本番データには接続しません。'+(run?'<div>'+btn('新しい検証を始める','reset','subtle')+'</div>':'')+'</footer>'}
function elementBadge(el){const e=RD_ELEMENTS[el];return '<span class="element-tag" style="--accent:'+e.color+'">'+e.icon+' '+e.name+'属性</span>'}
function effectSummary(u){let names={root:'拘束',paralyze:'麻痺',slow:'鈍足',weaken:'攻撃力低下',ccResist:'一時耐性',haste:'雷装',windwalk:'追い風',guard:'岩装',ward:'防御',regen:'再生'};return [...Object.keys(u.effects).filter(k=>names[k]).map(k=>names[k]),...(u.boons?.chargeAttack?['雷の加護 '+u.boons.chargeAttack.hits+'回']:[]),...(u.boons?.chargeGuard?['岩の加護 '+u.boons.chargeGuard.hits+'回']:[])].join('・')}
function strengthInfo(p){
 if(!p.effectStrength)return '';
 const label=rdStrengthLabel(p);
 if(rdControlType(p))return label+' '+p.effectStrength;
 if(p.effect==='chargeAttack'||p.effect==='chargeGuard')return (p.effect==='chargeAttack'?'武器威力 +':'被ダメージ −')+p.effectStrength+'%・'+p.duration+'回';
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
 return '<div class="effect-forecast"><div class="forecast-title">'+esc(rdStrengthLabel(p))+' '+p.effectStrength+'：効果の予測</div>'+targets.map(e=>{
  const known=rdKnownResistance(run,e),o=known?rdControlOutcome(e,p):null;
  const resist=known?rdResistance(e)+(e.effects.ccResist?'（一時耐性×2）':''):'？？？';
  return '<div class="forecast-row"><div><b>'+esc(e.name)+'</b><span class="forecast-resist">抵抗力 '+esc(resist)+'</span></div><strong class="'+(known?'':'unknown')+'">'+esc(known?rdOutcomeText(o,true):'未判明')+'</strong></div>';
 }).join('')+(targets.some(e=>!rdKnownResistance(run,e))?'<p class="small">初めて妨害すると、抵抗力が判明します。</p>':'')+(['push','pull'].includes(rdControlType(p))?'<p class="small">壁や他のユニットがあると、移動距離は短くなります。</p>':'')+'</div>';
}
function effectReports(){
 if(!run.effectReports?.length)return '';
 return '<div class="effect-forecast last-effect" aria-label="前回の効果結果"><div class="forecast-title">前回の効果結果</div>'+run.effectReports.map(r=>'<div class="forecast-row"><div><b>'+esc(r.enemy)+'</b><span class="forecast-resist">'+esc(r.label)+' '+r.strength+' ／ 抵抗力 '+r.resistance+(r.newlyKnown?'・判明':'')+'</span></div><strong>'+esc(r.result)+'</strong></div>').join('')+'</div>';
}
function spellBlock(id,detail=true){
 const s=rdPerf(run,id),base=RD_SPELLS[id],el=base?RD_ELEMENTS[base.el]:null;
 let numbers=s.kind==='coat'?'<span>武器威力 <strong>'+s.baseDamage+' + '+s.damage+'</strong></span><span>MP <strong>'+s.mp+'</strong></span><span>射程 <strong>'+s.range+'</strong></span><span>持続 <strong>'+s.charges+'回</strong></span>':(s.damage?'<span>威力 <strong>'+s.damage+'</strong></span>':'')+'<span>MP <strong>'+s.mp+'</strong></span>'+(s.range?'<span>射程 <strong>'+s.range+'</strong></span>':'')+'<span>'+RD_SHAPES[s.shape]+'</span>';
 if(s.effectStrength)numbers+='<span class="strength-value">'+esc(strengthInfo(s))+'</span>';
 return '<div class="spell-block" style="--accent:'+(el?.color||'#d7b981')+'"><div class="row"><span class="spell-icon">'+(el?giftaleFxSvg(base.el):RD_WEAPONS[run.hero.weapon].icon)+'</span><div><div class="spelltitle">'+esc(s.name)+'</div><div class="small">'+(s.kind==='coat'?'武器付与':base?RD_ROLES[s.role]+'魔法':'武器攻撃')+'</div></div></div><div class="spellnumbers">'+numbers+'</div>'+(detail?'<p class="spell-effect">'+esc(s.desc)+'</p>':'')+'</div>';
}
function weaponPicker(){return '<div class="weapon-grid">'+Object.entries(RD_WEAPONS).map(([id,w])=>'<button class="weapon-choice '+(run.hero.weapon===id?'selected':'')+'" data-action="weapon" data-id="'+id+'"><span class="bigicon">'+w.icon+'</span><b>'+w.name+'</b><div>威力 '+Math.round(w.damage*run.hero.power/100)+' ・射程 '+w.range+'</div><span class="small">'+w.desc+'</span>'+(run.hero.weapon===id?'<span class="picked">装備中</span>':'')+'</button>').join('')+'</div>'}
function rivalScene(returning=false){
 const e=RD_ELEMENTS[run.rival],r=RD_RIVALS[run.rival],hero=RD_ELEMENTS[run.el];
 return '<section class="rival-scene" style="--accent:'+e.color+'"><div class="small">'+(returning?'洞窟から帰還した街':'街外れ')+'</div><div class="rival-stage '+(returning?'still':'')+'"><div class="mage-pawn">'+rdCharacterArt((run.seed^0x4b1)>>>0,run.rival==='plant'||run.rival==='wind'?'女':'男','sword',false)+'</div><div class="magic-trail">'+giftaleFxSvg(run.rival)+'</div><div class="enemy-pawn">'+(returning?'✧':monsterArt('狼'))+'</div></div><div class="rival-title"><h1>'+r.name+'</h1>'+elementBadge(run.rival)+'</div><p class="dialogue">「'+esc(returning?r.return:r.line)+'」</p><p class="rival-caption">'+esc(returning?'ライバルが新しい魔法「'+r.learn+'」を習得した。':r.show)+'</p></section>'+(returning?'':'<div class="card compact"><div class="row">'+elementBadge(run.el)+'<span class="small">あなたの力は '+hero.theme+'。</span></div><p class="steptext">同じ魔法使いでも、戦い方は異なる。あなたも次の鍛錬を選ぼう。</p></div>');
}
function intro(){return '<section class="intro intro-v5"><div class="sigil">✧</div><h1>Giftale</h1><h2>はじまりの冒険</h2><p>世界に、まだ知らない魔法がある。<br>あなたは、その力で誰を救うだろう。</p><div class="adventure-length"><span>約10分</span><span>登録不要</span><span>自分だけの結末</span></div><div class="actions">'+btn('冒険を始める（男）','start','primary','data-gender="男"')+btn('冒険を始める（女）','start','primary','data-gender="女"')+'</div><details class="test-options" '+(testElement?'open':'')+'><summary>開発者用：覚醒属性を指定</summary><div class="element-picker">'+Object.entries(RD_ELEMENTS).map(([id,e])=>btn(e.icon+' '+e.name,'test',testElement===id?'selected-option':'subtle','data-id="'+id+'"')).join('')+btn('ランダム','test',!testElement?'selected-option':'subtle','data-id=""')+'</div></details></section>'}
function reveal(){const h=run.hero,e=RD_ELEMENTS[run.el];return '<section class="awakening" style="--accent:'+e.color+'"><div class="sigil element-sigil">'+giftaleFxSvg(run.el)+'</div><h1>'+e.name+'の魔法に目覚めた</h1><p>'+e.intro+'</p></section><div class="card">'+spellBlock(h.spells[0])+'</div><div class="card compact"><h2 class="heading">携行する武器</h2>'+weaponPicker()+'<p class="small">魔法は支援・妨害、武器は攻撃に使う。武器は戦闘外で持ち替えられる。</p></div><div class="story-callout">森の小道から、助けを求める声が聞こえた。</div>'+btn('声のする方へ','continue','primary full')}
function join(){const a=run.ally,j=RD_JOBS[a.job];return '<section class="card center join-card"><div class="join-portrait">'+rdUnitArt(run,a,false)+'</div><h1 class="heading">'+esc(a.name)+'が仲間になった</h1><p class="dialogue">「助かったよ。君の魔法、すごいな。<br>よかったら、一緒に冒険しないか？」</p><div class="trait-pills"><span>'+j.name+'</span><span>'+esc(a.personality)+'</span></div><p>'+j.desc+'</p><p class="small">仲間はあなたの行動後、自動で移動・攻撃する。</p></section>'+btn('一緒に村へ向かう','continue','primary full')}
function quest(){return '<div class="story-callout">'+(run.lastLearned?'新しい魔法「'+esc(RD_SPELLS[run.lastLearned].name)+'」を習得した。':'次の冒険を選ぼう。')+'</div><h1 class="heading">どんな冒険を選ぶ？</h1><p class="note">村人から二つの依頼が届いた。選択によって結末とボス戦の目標が変わる。</p>'+Object.entries(RD_QUESTS).map(([id,q])=>'<button class="quest-choice" data-action="quest" data-id="'+id+'"><span class="quest-symbol">'+q.icon+'</span><div><strong>'+q.name+'</strong><p>'+q.desc+'</p></div></button>').join('')+'<details class="card"><summary>武器を持ち替える</summary>'+weaponPicker()+'</details>'}
function bossReady(){return '<section class="card center"><div class="clear-mark">✦</div><h1 class="heading">洞窟の奥へ</h1><p>'+ (run.quest==='rescue'?'奥から声が聞こえる。捕らわれた冒険者を解放し、守護者を倒そう。':'巨大な守護者が待ち構えている。魔物をすべて倒そう。')+'</p><p class="small">HP・MPは全回復。ボスの赤い予告範囲を避けよう。</p></section><div class="card"><h2 class="heading">携行武器</h2>'+weaponPicker()+'</div>'+btn('守護者に挑む','continue','primary full')}

function training(){
 return '<h1 class="heading">Lv.'+run.hero.level+'　新しい魔法の鍛錬</h1><p class="note">授かった才能から、まだ習得していない魔法を1つ選びましょう。</p><div class="card compact"><div class="row between"><b>'+esc(run.ally.name)+'・'+RD_JOBS[run.ally.job].name+'</b><b>'+RD_WEAPONS[run.hero.weapon].icon+' '+RD_WEAPONS[run.hero.weapon].name+'</b></div><p class="small">習得済み：'+run.hero.spells.map(id=>esc(RD_SPELLS[id].name)).join('、')+'</p><details><summary class="small">武器の持ち替え</summary>'+weaponPicker()+'</details></div>'+run.training.map(id=>{const s=RD_SPELLS[id];return '<button class="training-choice" data-action="learn" data-id="'+id+'"><div class="row between"><b>'+(s.kind==='coat'?'武器付与':RD_ROLES[s.role])+'の鍛錬</b><span class="apt good">習得可能</span></div>'+spellBlock(id)+'</button>'}).join('')+'<p class="small">今回は1つだけ習得できる。</p>';
}

function enhance(){
 if(!enhanceId||!run.hero.spells.includes(enhanceId))enhanceId=run.hero.spells[0];
 const s=rdPerf(run,enhanceId),opts=[['damage','威力強化',s.damage],['effect',rdStrengthLabel(s)+'強化',s.effectStrength],['mp','燃費改善',s.mp],['range','射程延長',s.range],['charges','付与回数を増やす',s.charges]].filter(([k,_,a])=>k==='damage'||k==='effect'?a>0:k==='range'?s.kind!=='coat'&&a>0&&a<6:k==='charges'?s.kind==='coat':true).map(([k,label,a])=>{const old=run.hero.improved[enhanceId];run.hero.improved[enhanceId]={[k]:1};const after=rdPerf(run,enhanceId);if(old)run.hero.improved[enhanceId]=old;else delete run.hero.improved[enhanceId];return [k,label,a,k==='effect'?after.effectStrength:after[k]]});
 return '<div class="card center"><div class="clear-mark">✧</div><h1 class="heading">次の冒険への鍛錬</h1><p>今回の冒険で得た経験から、習得済みの魔法を1つ強化できる。</p></div><div class="card"><h2 class="heading">強化する魔法</h2><div class="tabs">'+run.hero.spells.map(id=>btn(RD_SPELLS[id].name,'enhance-select',id===enhanceId?'selected-option':'subtle','data-id="'+id+'"')).join('')+'</div>'+spellBlock(enhanceId)+'<div class="strength-options">'+opts.map(([k,label,a,b])=>btn(label+'　'+a+' → <strong>'+Math.round(b)+'</strong>','enhance','full','data-goal="'+k+'"')).join('')+'</div><p class="small">強化した魔法を次の冒険で試せる。</p></div>'
}
function shareText(){const x=run.result;return '【Giftale｜はじまりの冒険】\n「'+x.title+'」\n'+x.element+'属性・'+x.spellNames.join('／')+'\n仲間：'+x.ally+'（'+x.allyRole+'）\n結末：'+x.quest+' 成功\n'+x.story+'\n#Giftale #自分だけの冒険'}
function result(){const x=run.result,e=RD_ELEMENTS[run.el],s=x.stats;return '<section class="result-page"><div class="result-status">冒険完結</div><h1 class="heading result-heading">あなたのはじまりの物語</h1><canvas id="result-art" width="1080" height="1350" aria-label="'+esc(x.title+'、'+x.element+'属性、仲間'+x.ally+'、'+x.story)+'"></canvas><div class="share-actions">'+btn('Xで結果を共有','share-x','primary full')+'<div class="split">'+btn('結果画像を保存','save-card','full')+btn('文章をコピー','copy-result','full')+'</div>'+('<button class="btn subtle full" data-action="native-share" id="native-share" hidden>画像と文章を共有</button>')+'</div><p class="small center">非公開の検証版です。共有する結果には公開URLを含めません。</p><details class="card"><summary>冒険の戦闘記録</summary><div class="statgrid">'+[['行動したターン',s.turns],['武器ダメージ',s.weaponDamage],['仲間のダメージ',s.allyDamage],['魔法による追加威力',s.bonusDamage],['拘束・位置操作',s.control],['魔法で防いだダメージ',s.magicBlocked],['回復したHP',s.healing],['武器付与攻撃',s.enchantedHits]].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div><p class="small">再挑戦 '+x.attempts+'回'+(x.allyStanding?'・仲間は無事に帰還':'・仲間は戦闘後に治療を受けた')+'</p></details><section class="card next-adventure"><h2 class="heading">物語は、まだ続く。</h2><p>この仲間、この魔法で次の冒険へ。冒険で得た経験を使って魔法を強化できる。</p>'+btn('同じキャラクターで続ける','continue','primary full')+'</section></section>'}
function continuation(){return '<section class="card center"><div class="clear-mark">✧</div><h1 class="heading">次の冒険の準備</h1><p>強化した魔法を試しに行こう。<br>最初の冒険の記録は保存されている。</p>'+run.hero.spells.map(id=>spellBlock(id)).join('')+'</section><details class="card"><summary>武器を持ち替える</summary>'+weaponPicker()+'</details>'+btn('新しい依頼を選ぶ','continue','primary full')+'<p class="note">この検証版では、別の依頼または同じ洞窟に再挑戦できます。本編の続きは未実装です。</p>'}
function drawResult(){
 const c=document.getElementById('result-art');if(!c||!run.result)return;
 const g=c.getContext('2d'),x=run.result,e=RD_ELEMENTS[run.el],W=c.width,H=c.height;
 const palette={plant:['#153a33','#87c67f','#071c19'],thunder:['#35304a','#f4d27d','#17172b'],wind:['#194351','#7fced8','#0a202e'],earth:['#53382c','#dbb486','#211a17']}[run.el];
 const [sky,light,dark]=palette,gradient=g.createLinearGradient(0,0,0,H);
 gradient.addColorStop(0,sky);gradient.addColorStop(.58,dark);gradient.addColorStop(1,'#101720');g.fillStyle=gradient;g.fillRect(0,0,W,H);
 const rnd=learningRandom(run.seed^0x5a5a5a5a);
 // An original mountain landscape and element crest, rendered locally for portable PNG sharing.
 const glow=g.createRadialGradient(540,440,20,540,440,470);glow.addColorStop(0,light+'70');glow.addColorStop(1,light+'00');g.fillStyle=glow;g.fillRect(0,0,W,950);
 for(let i=0;i<130;i++){g.globalAlpha=.15+rnd()*.5;g.fillStyle=light;const px=rnd()*W,py=80+rnd()*650;g.fillRect(px,py,2+rnd()*4,2+rnd()*4)}g.globalAlpha=1;
 for(let layer=0;layer<3;layer++){g.fillStyle=[sky,'#193132',dark][layer];g.beginPath();g.moveTo(0,720);for(let j=0;j<=10;j++)g.lineTo(j*108,550+layer*90-rnd()*(130-layer*20));g.lineTo(W,910);g.lineTo(0,910);g.fill()}
 g.strokeStyle=light+'88';g.lineWidth=2;g.strokeRect(25,25,W-50,H-50);g.strokeRect(39,39,W-78,H-78);
 g.textAlign='center';g.fillStyle='#f0dfb6';g.font='bold 52px Georgia, serif';g.fillText('G I F T A L E',540,108);
 g.font='26px sans-serif';g.fillText('はじまりの冒険',540,155);
 // Draw a geometric elemental crest rather than relying on emoji fonts in downloaded cards.
 g.save();g.translate(540,378);g.strokeStyle=light;g.shadowBlur=30;g.shadowColor=light;g.lineWidth=3;
 for(const radius of [180,155,125]){g.beginPath();g.arc(0,0,radius,0,Math.PI*2);g.stroke()}
 for(let j=0;j<8;j++){const a=j*Math.PI/4;g.beginPath();g.moveTo(Math.cos(a)*158,Math.sin(a)*158);g.lineTo(Math.cos(a)*176,Math.sin(a)*176);g.stroke()}
 g.lineWidth=8;g.lineCap='round';g.lineJoin='round';g.beginPath();
 if(run.el==='plant'){g.moveTo(-60,90);g.quadraticCurveTo(35,0,55,-80);g.moveTo(-5,20);g.bezierCurveTo(-100,15,-100,-60,-15,-35);g.moveTo(24,-15);g.bezierCurveTo(110,-25,105,-95,36,-66)}
 if(run.el==='thunder'){g.moveTo(15,-96);g.lineTo(-62,10);g.lineTo(-3,10);g.lineTo(-25,94);g.lineTo(71,-27);g.lineTo(10,-27);g.closePath()}
 if(run.el==='wind'){g.moveTo(-95,24);g.bezierCurveTo(-5,24,80,-5,80,-49);g.bezierCurveTo(80,-90,20,-98,3,-59);g.moveTo(-78,55);g.bezierCurveTo(15,45,101,50,100,80);g.moveTo(-96,-17);g.lineTo(-24,-17)}
 if(run.el==='earth'){g.moveTo(-90,65);g.lineTo(-25,-66);g.lineTo(19,5);g.lineTo(49,-44);g.lineTo(95,65);g.closePath();g.moveTo(-25,-66);g.lineTo(-20,65)}
 g.stroke();g.restore();
 function txt(t,y,size=30,fill='#e9e9dd',weight='normal'){g.font=weight+' '+size+'px sans-serif';g.fillStyle=fill;g.textAlign='center';g.fillText(t,540,y,930)}
 function wrap(t,y,size=29){g.font=size+'px sans-serif';let line='',yy=y;for(const ch of t){if(g.measureText(line+ch).width>870){txt(line,yy,size);yy+=43;line=''}line+=ch}if(line)txt(line,yy,size);return yy+43}
 txt('冒険を終えたあなたの二つ名',606,28,light);txt(x.title,683,72,'#fff0cc','bold');
 g.strokeStyle=light+'80';g.beginPath();g.moveTo(110,723);g.lineTo(970,723);g.stroke();
 txt(x.element+'属性  ・  '+x.weapon,777,38,light,'bold');
 txt('習得魔法　'+x.spellNames.join('  /  '),833,32);txt('仲間　'+x.ally+'（'+x.allyRole+'）',888,32);
 txt(x.quest+'　成功',950,37,'#f3deb4','bold');
 let y=wrap(x.ending,1010,30);y=wrap(x.story,y+10,30);
 g.strokeStyle=light+'55';g.beginPath();g.moveTo(110,1205);g.lineTo(970,1205);g.stroke();
 txt('あなたなら、どんな冒険になる？',1255,29,light);txt('#Giftale　#自分だけの冒険',1300,25,'#b9c5bf');
 // Draw the same two avatars that appear on the live battle board.
 const drawAvatar=(unit,x,y)=>new Promise(resolve=>{const img=new Image();img.onload=()=>{if(document.getElementById('result-art')===c){g.save();g.imageSmoothingEnabled=false;g.shadowColor='#0009';g.shadowBlur=18;g.drawImage(img,x,y,230,262);g.restore()}resolve()};img.onerror=()=>resolve();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(rdUnitArt(run,unit,false))});
 cardArtReady=Promise.all([drawAvatar(run.hero,70,324),drawAvatar(run.ally,780,324)]);
 const native=document.getElementById('native-share');if(native&&navigator.share&&navigator.canShare)native.hidden=false;
}
async function cardBlob(){await cardArtReady;return new Promise((resolve,reject)=>{const c=document.getElementById('result-art');if(!c)return reject(Error('no card'));c.toBlob(b=>b?resolve(b):reject(Error('画像を作れません')),'image/png')})}
async function shareResult(action){
 if(action==='share-x'){window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(shareText()),'_blank','noopener,noreferrer');return}
 if(action==='copy-result'){try{await navigator.clipboard.writeText(shareText());notice='冒険結果をコピーしました。';render()}catch{window.prompt('コピーする文章',shareText())}return}
 try{const blob=await cardBlob(),file=new File([blob],'Giftale-adventure.png',{type:'image/png'});if(action==='native-share'&&navigator.canShare?.({files:[file]})){await navigator.share({text:shareText(),files:[file]});return}
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Giftale-adventure.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);notice='結果画像の保存を開始しました。';render()
 }catch(e){if(e.name!=='AbortError'){notice='共有できませんでした。画像保存または文章のコピーをお試しください。';render()}}
}

function actorLabel(who){return who==='hero'?'あなた':who==='ally'?'仲間':'敵'}
function rdFrameDuration(f){return ({move:280,cast:420,hit:650,control:710,buff:680,heal:620,wall:620,miss:500,warning:900,blast:780,victory:1050,defeat:900,rescue:830,focus:550})[f.kind]||500}
function hpBar(u,cls=''){return '<span class="unit-hp '+cls+'"><i style="width:'+Math.max(0,100*u.hp/u.maxHp)+'%"></i></span>'}
function eventRibbon(f,moving){
 const last=run.turnRecap?.at(-1),color=f?.actor||'hero';
 return '<div class="battle-ribbon '+color+(f?' processing':'')+'" role="status"><div class="ribbon-top"><div class="phase-pill">'+(f?actorLabel(f.actor)+'の行動':moving?'あなたのターン':'あなたの行動')+'</div><button type="button" class="speed-toggle" data-action="speed" aria-label="戦闘演出速度">'+(fxSpeed===2?'2倍速':'1倍速')+'</button>'+('<button type="button" class="speed-toggle skip" data-action="skip-fx"'+(f?'':' disabled aria-hidden="true"')+'>演出スキップ</button>')+'</div><strong>'+esc(f?.title||(moving?'移動先を選ぶ':'魔法・武器を選ぶ'))+'</strong><span class="ribbon-detail">'+esc(f?.detail||(moving?'緑のマスを選択、またはその場で行動':'対象を指定して発動'))+'</span></div>'
}
function traceMarkup(f){
 if(!f?.source||!f.targets?.length||['move','miss','victory','defeat','warning','blast','rescue'].includes(f.kind))return '';
 const t=f.aim||f.targets[0],a=f.source;
 if(f.kind==='cast'||f.kind==='control'||f.kind==='buff'||f.kind==='heal'||f.kind==='wall'||f.kind==='focus'){
  return giftaleBattleTrajectory({kind:'magic',phase:'release',source:a,aim:t,form:rdSame(a,t)?'aura':f.targets.length>1?'area':'basic',core:f.core||run.el});
 }
 if(f.kind==='hit'){
  const dx=t.x-a.x,dy=t.y-a.y,d=Math.hypot(dx,dy),deg=Math.atan2(dy,dx)*180/Math.PI;
  if(!d)return '';
  return '<span aria-hidden="true" class="weapon-trace '+(f.weapon==='bow'?'arrow':'slash')+'" style="left:'+((a.x+.5)/7*100)+'%;top:'+((a.y+.5)/7*100)+'%;width:'+(d/7*100)+'%;--rot:'+deg+'deg;--trace:'+(f.actor==='enemy'?'#ff827c':f.core?RD_ELEMENTS[run.el].color:'#fff1d1')+'"></span>';
 }
 return ''
}
function renderBattle(){
 const f=playback?.frame||null,h=run.hero,moving=run.step==='move',id=run.selected||'weapon',aim=run.aim,selected=rdPerf(run,id),moves=!f&&moving?rdMoves(run,h,rdHeroMoves(run)):[],targets=!f&&!moving&&aim?rdPreview(run,id,aim):{cells:[],targets:[],allies:[],valid:false},legal=!f&&!moving?rdTiles().filter(v=>rdPreview(run,id,v).valid):[],warnings=rdWarnings(run),plan=!f?rdAllyPlan(run):null;
 const party=rdParty(run).map(u=>{
  const isHero=u.id==='hero',eff=effectSummary(u),active=(f?f.actor===(isHero?'hero':'ally'):isHero);
  return '<div class="partybtn '+(active?'active':'')+(!u.hp?' down':'')+'"><div class="party-avatar">'+rdUnitArt(run,u)+'</div><div class="party-vitals"><div class="row between"><span class="who">'+esc(u.name)+'</span><span class="small">'+(isHero?'Lv.'+h.level:RD_JOBS[u.job].name)+'</span></div><div class="statline"><span>HP</span><span>'+u.hp+'/'+u.maxHp+'</span></div><div class="bar hp"><i style="width:'+100*u.hp/u.maxHp+'%"></i></div>'+(isHero?'<div class="statline"><span>MP</span><span>'+h.mp+'/'+h.maxMp+'</span></div><div class="bar mp"><i style="width:'+100*h.mp/h.maxMp+'%"></i></div>':'<div class="small">武器威力 '+Math.round(u.damage*rdAttackFactor(u))+'</div>')+'<div class="effects">'+esc(eff||(isHero?RD_WEAPONS[h.weapon].name:'自動操作'))+(isHero&&h.coat?' · '+esc(h.coat.name)+' '+h.coat.hits+'回':'')+'</div></div></div>'
 }).join('');
 const grid=rdTiles().map(v=>{
  const captive=run.floor===1&&run.quest==='rescue'&&!run.rescued&&run.captive&&rdSame(run.captive,v);
  const u=rdParty(run).find(p=>p.hp>0&&rdSame(p.pos,v)),e=run.enemies.find(e=>e.hp>0&&rdSame(e.pos,v)),wall=rdTerrain(run,v.x,v.y);
  const impact=f?.targets?.find(t=>rdSame(t,v)),ghost=(!u&&!e&&impact?.defeated)?impact.unit:null,unit=u||e||ghost;
  const allied=!!u||ghost&&['hero','ally'].includes(ghost.id),enemy=!!e||ghost&&!allied;
  const activeSource=f?.source&&rdSame(f.source,v),isMove=f?.move&&unit?.id===f.move.id&&rdSame(f.move.to,v);
  const cls=['tile',wall?'wall':'',wall&&!wall.fixed?'magicwall '+wall.element:'',moves.some(p=>rdSame(p,v))?'move':'',legal.some(p=>rdSame(p,v))?'aimable':'',warnings.some(p=>rdSame(p,v))?'warning':'',targets.cells.some(p=>rdSame(p,v))?'affected':'',!f&&aim&&rdSame(aim,v)?'cursor':'',allied?'ally':'',enemy?'enemy':'',e?.kind==='boss'?'boss-tile':'',activeSource?'fx-source':'',impact?'has-impact':''].join(' ');
  let content='',label=(v.x+1)+'列 '+(v.y+1)+'行';
  if(captive){content='<span class="pawn captive-art">'+rdCharacterArt((run.seed^0x240c)>>>0,'男','sword',true)+'</span><span class="minihp captive-mark">救出</span>';label+=' 捕らわれた冒険者'}
  if(unit){
   const movingStyle=isMove?' style="--from-x:'+((f.move.from.x-f.move.to.x)*105)+'%;--from-y:'+((f.move.from.y-f.move.to.y)*105)+'%"':'';
   const attr=(isMove?' sprite-moving':'')+(impact?.type==='damage'||impact?.type==='hurt'?' sprite-hit':'')+(ghost?' sprite-defeat':'');
   const art=allied?rdUnitArt(run,unit):rdMonsterArt(unit);
   content='<span class="battle-sprite'+attr+'"'+movingStyle+'>'+art+'</span>'+hpBar(unit,allied?'friendly':'hostile')+'<span class="minihp">'+(unit.id==='hero'?'自分':allied?esc(unit.name.slice(0,4)):unit.hp+'/'+unit.maxHp)+'</span>';
   label+=' '+unit.name+' HP '+unit.hp;
   if(allied){
    if(unit.id==='hero'&&h.coat)content+='<span class="coat-mark">'+giftaleFxSvg(run.el)+'</span>';
    if(unit.boons?.chargeAttack||unit.boons?.chargeGuard||unit.effects.guard||unit.effects.haste||unit.effects.windwalk||unit.effects.regen)content+='<span class="status-mark positive">強化</span>';
   }else{
    const states=[['root','拘束'],['paralyze','麻痺'],['slow','鈍足'],['weaken','弱体']].filter(([k])=>unit.effects[k]);
    if(states.length){content+='<span class="status-mark negative">'+states[0][1]+'</span>';label+=' '+states.map(x=>x[1]).join(' ')}
    if(rdKnownResistance(run,unit))label+=' 抵抗力 '+rdResistance(unit);
   }
  }
  if(wall){content='<span class="terrain-object">'+terrainObstacle(!wall.fixed&&wall.element==='plant'?1:run.floor===-1?1:0)+'</span>'+(!wall.fixed?'<span class="minihp">'+wall.hp+'</span>':'');label+=' 壁'}
  if(captive&&unit)content+='<span class="captive-mark">救</span>';
  if(impact){
   const color=f.actor==='enemy'?'#ff827c':f.core?magicFxColors[f.core]||'#d5f5c9':'#fff1cf';
   if(impact.type!=='danger'&&(f.kind==='cast'||f.kind==='control'||f.kind==='buff'||f.kind==='heal'||f.kind==='focus'||f.kind==='wall'||f.core))content+='<span class="cell-magic" style="--fx-color:'+color+'">'+giftaleFxSvg(f.core||run.el)+'</span>';
   if(impact.type==='danger')content+='<span class="danger-wave"></span>';
   if(impact.text)content+='<span class="combat-float '+impact.type+'">'+esc(impact.text)+(impact.bonus?'<small>魔法 +'+impact.bonus+'</small>':'')+(impact.blocked?'<small>防護 −'+impact.blocked+'</small>':'')+(impact.defeated?'<small>撃破</small>':'')+'</span>';
  }
  if(moves.some(p=>rdSame(p,v)))label+=' 移動可能';if(legal.some(p=>rdSame(p,v)))label+=' 対象指定可能';
  const ground=terrainGround(v.x,v.y,run.floor<0?0:2);
  return '<button class="'+cls+'" style="--ground:'+ground+'" aria-label="'+esc(label)+'" data-action="cell" data-x="'+v.x+'" data-y="'+v.y+'" '+(f?'disabled':'')+'>'+content+'</button>';
 }).join('');
 let cmd='';
 if(f)cmd='<div class="turn-playback"><div class="phase-pill">'+actorLabel(f.actor)+'の行動中</div><h2>'+esc(f.title)+'</h2><p>'+esc(f.detail)+'</p><span class="small">行動結果を順番に再生しています。</span></div>';
 else if(moving)cmd=rdFreeRescue(run)?'<div class="cmdtitle">捕らわれた冒険者を救出</div><p class="steptext">冒険者のマスか隣のマスをタップして救出。</p>':'<div class="cmdtitle">移動先を選ぶ</div><p class="steptext">緑のマスをタップ（最大'+rdHeroMoves(run)+'マス）。</p>'+btn('その場で行動','stay','primary full');
 else{
  const spells=['weapon',...h.spells].map(k=>{const s=rdPerf(run,k),isCoat=s.kind==='coat';return '<button class="spellbtn '+(k===id?'selected':'')+'" data-action="spell" data-id="'+k+'" '+(s.mp>h.mp||isCoat&&h.coat?'disabled':'')+'><span class="command-icon">'+(k==='weapon'?RD_WEAPONS[h.weapon].icon:giftaleFxSvg(run.el))+'</span><span><span class="label">'+esc(s.name)+'</span><small>'+(isCoat?'武器 '+s.baseDamage+' + '+s.damage+(h.coat?'（付与中）':''):s.damage?'威力 '+s.damage:RD_ROLES[s.role]||'支援')+(s.bonus?' +'+s.bonus:'')+'　MP '+s.mp+'<br>'+(s.range?'射程 '+s.range+'・':'')+RD_SHAPES[s.shape]+(s.effectStrength?'<br><span class="strength-inline">'+esc(rdStrengthLabel(s))+' '+s.effectStrength+'</span>':'')+'</small></span></button>'}).join('');
  const prompt=targets.valid?(targets.targets.length?targets.targets.map(e=>esc(e.name)+' HP '+e.hp).join('、'):selected.kind==='wall'?targets.cells.length+'マスに壁を生成':targets.allies.map(u=>esc(u.name)).join('・')+'に効果'):['coat','buff'].includes(selected.kind)&&!selected.range?'自分のマスをタップ':'青いマスから対象を選択';
  cmd='<div class="cmdtitle">行動を選ぶ</div><div class="spelllist">'+spells+'</div><div class="targetdetail">'+prompt+'<p class="small">'+esc(selected.desc)+'</p>'+(selected.effectStrength&&!rdControlType(selected)?'<p class="strength-inline">'+esc(strengthInfo(selected))+'</p>':'')+effectForecast(selected,targets.targets)+'</div>'+btn(selected.kind==='weapon'?'攻撃する':selected.kind==='coat'?'付与して攻撃する':'発動する','cast','primary full',targets.valid?'':'disabled')+'<div class="actions">'+btn('MP集中 +24','recover','',h.mp===h.maxMp?'disabled':'')+btn(run.floor===1&&run.quest==='rescue'&&!run.rescued&&rdDist(h.pos,run.captive)<=1?'冒険者を解放する':'防御して待機','wait','subtle')+btn('移動を戻す','undo','subtle')+'</div>';
 }
 const title=run.floor<0?'森の小道・救出戦':run.floor===0?'草原の洞窟':'洞窟の守護者',recap=!f&&run.turnRecap?.length?'<details class="turn-recap" open><summary>前ターンの行動結果</summary>'+run.turnRecap.map(v=>'<div class="recap-line '+v.actor+'"><span>'+actorLabel(v.actor)+'</span><div><b>'+esc(v.title)+'</b><small>'+esc(v.detail)+'</small></div></div>').join('')+'</details>':'';
 return '<div class="battle-head"><h1>'+title+'</h1><span class="badge">ターン '+run.round+'</span></div>'+(run.floor===1&&run.quest==='rescue'?'<div class="objective '+(run.rescued?'done':'')+'">'+(run.rescued?'✓ 冒険者を解放済み':!run.enemies.some(e=>e.hp>0)?'敵を全て倒した！ 冒険者の隣へ移動して解放しよう。':'救出目標：右上の冒険者を解放する')+'</div>':'')+'<div class="party">'+party+'</div><div class="battle-layout"><section class="card board-card">'+eventRibbon(f,moving)+'<div class="board battle-board '+(f?'playing':'')+'" role="group" aria-label="戦闘グリッド" style="--battle-speed:'+fxSpeed+'">'+grid+traceMarkup(f)+'</div><div class="legend">'+(f?'<span style="--cl:#edcf92">行動演出中</span>':moving?'<span style="--cl:#73af91">移動可能</span>':'<span style="--cl:#77b4eb">対象指定</span><span style="--cl:#fcd477">効果範囲</span>')+'<span style="--cl:#ff8e8a">危険範囲</span></div><div class="enemy-list">'+run.enemies.filter(e=>e.hp>0).map(e=>'<span><span class="enemy-thumb">'+rdMonsterArt(e)+'</span><div>'+esc(e.name)+' '+e.hp+'/'+e.maxHp+'<small>抵抗力 '+(rdKnownResistance(run,e)?rdResistance(e)+(e.effects.ccResist?'（一時耐性）':''):'？？？')+'</small></div></span>').join('')+'</div>'+(!f&&run.floor<0&&run.round<=2?'<div class="battle-tip">'+esc(RD_ELEMENTS[run.el].tip)+'</div>':'')+'</section><section class="card command">'+cmd+(plan?'<div class="ally-intent"><b>'+esc(run.ally.name)+'の行動予定（自動）</b><div>'+(plan.targets.length?plan.targets.map(e=>esc(e.name)).join('・')+'を攻撃':'攻撃できる位置へ移動')+'</div><span class="small">主人公の行動後に再判断</span></div>':'')+recap+(!f?effectReports():'')+'<details class="battle-log"><summary>詳細ログ</summary><div class="log" aria-label="戦闘ログ">'+run.log.slice(0,16).map(l=>'<div>'+esc(l)+'</div>').join('')+'</div></details></section></div>';
}
function rdSound(f){try{let k=f.kind==='move'?'move':f.kind==='cast'?'charge':f.kind==='hit'?(f.actor==='enemy'?'hurt':'hit'):f.kind==='victory'?'win':f.kind==='defeat'?'lose':f.kind==='warning'||f.kind==='blast'?'enemy':f.kind==='heal'?'heal':f.kind==='rescue'?'reward':f.core?'cast':'tap';giftaleAudio.effect(k,f.core||'')}catch{}}
function finishPlayback(){
 if(frameTimer!==null)clearTimeout(frameTimer);frameTimer=null;if(!playback)return;
 const old=playback.oldPhase;playback=null;render();if(old!==run.phase)window.scrollTo(0,0);
}
function showFrame(i){
 if(!playback)return;
 if(i>=playback.frames.length){finishPlayback();return}
 playback.index=i;playback.frame=playback.frames[i];render();rdSound(playback.frame);
 if(i===0){const b=document.querySelector('.battle-ribbon');if(b){const rect=b.getBoundingClientRect();if(rect.top<0||rect.bottom>innerHeight)b.scrollIntoView({block:'start',behavior:'instant'})}}
 frameTimer=setTimeout(()=>showFrame(i+1),rdFrameDuration(playback.frame)/fxSpeed)
}
function startPlayback(frames,oldPhase){
 if(!frames.length){render();if(oldPhase!==run?.phase)window.scrollTo(0,0);return}
 playback={frames,index:0,frame:null,oldPhase};showFrame(0)
}

function render(){
 const realRun=run;if(playback?.frame)run=playback.frame.state;
 try{let body='';
 if(!run)body=intro();
 else switch(run.phase){
  case 'reveal':body=reveal();break;
  case 'weapon':body='<h1 class="heading">携行武器を選ぶ</h1><p class="note">魔法以外にMPを消費しない武器攻撃を使えます。鍛錬で武器に魔力を纏わせながら攻撃できます。戦闘外で持ち替えられます。</p>'+weaponPicker()+btn('街外れへ','continue','primary full');break;
  case 'rival':body=rivalScene()+btn('鍛錬を始める','continue','primary full');break;
  case 'battle':body=renderBattle();break;
  case 'join':body=join();break;
  case 'training':body=training();break;
  case 'quest':body=quest();break;
  case 'bossReady':body=bossReady();break;
  case 'enhance':body=enhance();break;
  case 'result':body=result();break;
  case 'continuation':body=continuation();break;
  case 'defeat':body='<section class="card"><h1 class="heading">戦闘不能</h1><p>同じ才能と魔法で再挑戦できます。HP・MPは全回復します。</p>'+weaponPicker()+'</section>'+btn('再挑戦する','continue','primary full');break;
 }
 app.innerHTML='<div class="shell">'+header()+(notice?'<p class="alert">'+esc(notice)+'</p>':'')+body+footer()+'</div>';if(run?.phase==='result')drawResult();}finally{run=realRun}try{giftaleAudio.screen(playback?'battle':!run?'intro':run.phase==='battle'?'battle':run.phase==='rival'||run.phase==='join'?'story':'dungeon',{enemies:(playback?.frame?.state?.enemies||run?.enemies||[]).map(e=>({...e,boss:e.kind==='boss'}))})}catch{}
}
let tapTime=0,tapCell='';
app.addEventListener('click',e=>{
 const el=e.target.closest('button[data-action]');if(!el||el.disabled)return;
 const a=el.dataset.action;
 if(a==='audio'){giftaleAudio.open();return}
 if(a==='speed'){fxSpeed=fxSpeed===1?2:1;try{localStorage.setItem('giftale-redesign-fx-speed',fxSpeed)}catch{};const b=document.querySelector('.speed-toggle');if(b)b.textContent=fxSpeed===2?'2倍速':'1倍速';return}
 if(a==='skip-fx'){finishPlayback();return}
 if(playback)return;
 notice='';const oldPhase=run?.phase,record=oldPhase==='battle'&&['cell','stay','cast','recover','wait'].includes(a);
 if(record)rdBeginTimeline(run);
 try{
  if(a==='test'){testElement=el.dataset.id;render();return}
  if(a==='start'){const seed=crypto.getRandomValues(new Uint32Array(1))[0];run=rdNew(seed,el.dataset.gender,testElement||null)}
  else if(a==='reset'){if(!confirm('この検証版のセーブだけを初期化しますか？ 本番データは変更されません。'))return;localStorage.removeItem(RD_KEY);run=null;testElement='';enhanceId=null}
  else if(!run)return;
  else if(a==='continue')rdContinue(run);
  else if(a==='quest')rdChooseQuest(run,el.dataset.id);
  else if(['share-x','save-card','copy-result','native-share'].includes(a)){shareResult(a);return}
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
  const frames=record?rdFinishTimeline(run):[];
 if(record&&frames.some(f=>f.kind!=='move'))run.turnRecap=frames.filter(f=>f.kind!=='move'&&f.kind!=='cast').map(({actor,title,detail,kind})=>({actor,title,detail,kind}));
 save();startPlayback(frames,oldPhase);
 }catch(err){if(record)rdFinishTimeline(run);console.error(err);playback=null;notice='処理に失敗しました。再読み込みして続けてください。';render()}
});
render();
