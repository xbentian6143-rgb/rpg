// The caller commits the new spell before the scene. Replaying never grants a reward.
function giftaleSecondSpell(ch){
 return ch.learning?.spells?.find(s=>s.core===ch.learning.renewalSecondary&&giftaleAwakeStage.lines[s.core]&&s.core!=='space');
}
// Keep the old Lv.2 arrival and resume path for saves made before the cave encounter.
function giftaleAwakeArrival(owner,old,delta){
 if(old!==1||owner.level!==2||!giftaleSecondSpell(owner))return false;
 owner.awakeArrival={delta};
 giftaleAwakeResume();
 return true;
}
function giftaleAwakeResume(){
 if(p.level===2&&p.awakeArrival&&giftaleSecondSpell(p))
  queueGuide('第二属性の覚醒',{awakening:true,delta:p.awakeArrival.delta});
}
function giftaleAwakeEntry(){
 const mine=giftaleSecondSpell(p);
 return '<div class="aw-memory">'+(mine?'<button class="aw-entry" onclick="giftaleAwakeRecall()">'+giftaleIcons.icon(mine.core)+'自分の覚醒を再生</button>':'')+
  (mine&&p.renewalFirstClear&&p.tutorialCompleteV2?'<button class="aw-entry aw-mage-entry" onclick="renewalShareFirstClear()">'+giftaleIcons.icon(p.learning.renewalPrimary)+giftaleIcons.icon(mine.core)+'魔法使いカードを共有</button>':'')+
  '<a class="aw-entry read-link" href="./?story=1">物語を読む（戦闘なし）</a><div class="aw-compare-links"><a class="aw-entry" href="./awakening.html">'+giftaleIcons.icon('crystal')+'覚醒を見比べる</a><a class="aw-entry" href="./casting.html">'+giftaleIcons.icon('fire')+'発動を見比べる</a></div></div>';
}
function giftaleAwakeRecall(){
 if(!guideOpen&&giftaleSecondSpell(p))queueGuide('覚醒の記憶',{awakening:true,replay:true});
}
function giftaleAwakeDialog(d,body){
 const ally=body.ally,owner=ally||p,spell=giftaleSecondSpell(owner);
 const legacy=!!body.delta&&!ally&&!body.boss;
 const resume=()=>{
  try{body.onFinish?.()}finally{showNextGuide();giftaleWorkshopSpotlightSchedule()}
 };
 if(!spell){resume();return}
 // Only the live event owns this bookmark. Recalling a memory cannot move it.
 const map=body.replay||body.recallAlly?null:(p.returnMap??={});
 const diversity=!ally&&!body.replay&&!body.recallAlly;
 function checkpoint(step){
  if(!map||map.awakeStep===step)return;
  map.awakeStep=step;
  save();
 }
 guideOpen=true;giftaleWorkshopSpotlightClear();
 const core=spell.core,name=giftaleIcons.name(core);
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const scene=giftaleAwakeStage,tint=giftaleIcons.color(core);
 const actor=ally?(body.allyAvatar||ally.avatarAppearance||ally.appearance||avatarData(ally.seed??ally.learning.seed)):playerAvatar();
 const allyName=ally?String(body.allyName||ally.name||'仲間'):'';
 const header=body.replay?'覚醒の記憶':ally?'第四章　星空の下':body.boss?'草原の洞窟　3F':legacy?'レベルアップ　Lv.1 → Lv.2':'第二属性の覚醒';
 d.className='aw-film aw-skin';d.setAttribute('aria-label',header);
 d.innerHTML='<header><span class="aw-lv">'+header+'</span><button type="button" class="aw-text" data-sound>音量設定</button></header>'+
  '<div class="aw-hold"><div class="aw-subject"><div class="aw-stage" aria-hidden="true"></div><div class="aw-caption" role="status" aria-live="polite"></div></div>'+
  '<section class="aw-gained" hidden></section><div class="aw-buttons"><button data-again></button><button class="aw-gold" data-go></button></div></div>';
 const at=q=>d.querySelector(q),hold=at('.aw-hold'),title=at('.aw-caption'),next=at('[data-go]'),again=at('[data-again]'),gained=at('.aw-gained');
 d.style.setProperty('--aw-tint',tint);
 const paint=scene.create(at('.aw-stage'),core,avatarSVG(actor,true),ally?null:body.boss||body.replay?'cave':null);
 let phase='story',last=-1,clean=null;
 const say=step=>{
  if(last===step)return;
  last=step;
  title.className='aw-caption aw-reveal';
  if(step===0)title.innerHTML=ally?'<p>……とくん。<br>その手に、もうひとつの力が宿る。</p>':'<p>……とくん。<br>胸の奥で、もうひとつの力が脈打つ。</p>';
  if(step===1)title.innerHTML='<p>'+scene.lines[core]+'</p>';
  if(step===2){
   d.setAttribute('aria-label',name+'属性の覚醒');
   title.innerHTML='<span class="aw-kicker"></span><strong class="aw-name aw-reveal">'+giftaleIcons.icon(core)+name+'属性</strong>';
   title.querySelector('.aw-kicker').textContent=ally?allyName+'の新たな適性':'新たな適性';
  }
 };
 const clock=scene.clock(seconds=>{
  paint(seconds);
  if(phase==='play')say(seconds<2?0:seconds<4.18?1:2);
 },()=>core,()=>{if(phase==='play')reveal()});
 function actions(label,fn,alt,other){
  next.textContent=label;next.onclick=fn;
  again.hidden=!alt;again.textContent=alt||'';again.onclick=other||null;
 }
 function close(){d.close()}
 function play(){
  clean?.();clean=null;last=-1;phase='play';
  checkpoint(phase);
  hold.classList.remove('aw-summary','aw-reading');gained.hidden=true;
  at('.aw-subject .aw-discovery')?.remove();
  d.setAttribute('aria-label','眠っていた才能');d.scrollTop=0;
  actions('演出をスキップ',()=>{clock.seek(5.99);reveal()});
  next.focus({preventScroll:true});clock.start();
 }
 function reveal(){
  phase='revealed';say(2);
  checkpoint(phase);
  actions('魔法を確かめる',summary,'もう一度',play);
 }
 function summary(){
  if(phase==='result')return;
  phase='result';clock.seek(5.98);
  checkpoint(phase);
  hold.classList.remove('aw-reading');hold.classList.add('aw-summary');gained.hidden=false;
  const discovery=document.createElement('h2');
  discovery.className='aw-name aw-discovery';
  discovery.innerHTML=giftaleIcons.icon(core);
  discovery.append(name+'に目覚めた');
  at('.aw-subject').append(discovery);
  const mana=legacy&&owner.learning.spells.find(s=>s.core==='@mana'&&s.level===2);
  const mp=mana&&learningPerformance(owner.learning,mana,owner);
  const growth=legacy?['HP','MP','魔力','防御'].map((n,i)=>n+' +'+body.delta[i]).join('　'):'';
  gained.innerHTML='<p class="aw-kicker"></p><div class="aw-spell"></div>'+
   (ally?'<p class="aw-coda">「そっかあ。私の中に、こんな力があったんだ」</p>':'')+
   (mana?'<div class="aw-mana">'+giftaleIcons.icon('@mana')+'<div><b>補助魔法　マナチャージ</b><p class="aw-note">最大HPを'+mp.hpCost+'消費し、MPを'+Math.round(owner.mp*.15*mp.strength)+'回復</p></div></div>':'')+
   (growth?'<p class="aw-growth">'+growth+'</p>':'');
  gained.querySelector('.aw-kicker').textContent=body.replay?'習得時の魔法・現在の能力で試す':ally?allyName+'が覚えた魔法':'新しい魔法を覚えた';
  const finishLabel=body.replay?'ホームへ戻る':body.boss?(body.reading?'新しい魔法で道を開く':'戦闘に戻る'):ally?(body.recallAlly?'第四章の記録へ':'そばへ駆け寄る'):'冒険へ';
  const showTalent=typeof giftaleTalentDialogPage==='function'&&!body.replay&&!body.recallAlly;
  const afterTalent=diversity?showDiversity:close;
  actions(showTalent?'才能を確認する':diversity?'次へ':finishLabel,showTalent?()=>{clean?.();clean=null;checkpoint('talents');giftaleTalentDialogPage(d,owner.learning,ally?allyName:giftalePlayerName(p.avatarName),actor,afterTalent,diversity?'次へ':finishLabel)}:afterTalent,'もう一度',play);
  clean=giftaleAwakeSpellPanel(at('.aw-spell'),{...owner,avatarAppearance:actor},spell,learnName(spell,owner.learning));
  d.scrollTop=0;
 }
 function showDiversity(){
  clean?.();clean=null;clock.close();checkpoint('diversity');
  giftaleDiversityPage(d,close);
 }
 function release(){
  if(!reduced){play();return}
  hold.classList.remove('aw-reading');clock.seek(5.99);reveal();d.scrollTop=0;
 }
 // Each page waits for a gesture. No timed copy or moving buttons while reading.
 function page(lines,label,action){
  hold.classList.add('aw-reading');
  title.replaceChildren();
  for(const line of lines){
   const el=document.createElement(line.emphasis?'h2':'p');
   el.textContent=line.text;title.append(el);
  }
  actions(label,action);d.scrollTop=0;
 }
 function story(){
  // Resume at a page boundary. Restart a playing movie, never the spell grant.
  if(map?.awakeStep==='play')return release();
  if(map?.awakeStep==='revealed'){clock.seek(5.99);reveal();return}
  if(map?.awakeStep==='diversity'&&diversity)return showDiversity();
  if(map?.awakeStep==='talents'&&typeof giftaleTalentDialogPage==='function')return giftaleTalentDialogPage(d,owner.learning,ally?allyName:giftalePlayerName(p.avatarName),actor,diversity?showDiversity:close,diversity?'次へ':ally?'そばへ駆け寄る':body.boss?'戦闘に戻る':'冒険へ');
  if(map?.awakeStep==='result')return summary();
  if(body.replay){
   if(!reduced)play();
   else{clock.seek(5.99);say(2);actions('魔法を確かめる',summary)}
  }else if(ally){
   page([
    {text:'「……あれ。これ、もしかして」',emphasis:true},
    {text:'月の回廊を抜けた夜。たき火を囲んでいた'+allyName+'が、ふいに胸に手を当てた。'},
    {text:p.returnMap?.guess?'「あの日の予想、答え合わせできそう」':'「胸の奥が、どくん、って。あの話と同じだ」'},
    {text:'「待って。ふたりとも、ちゃんと見えるところにいて」'}
   ],'ふたりで見守る',release);
  }else if(body.boss){
   function heartbeat(){
    checkpoint('heartbeat');
    page([
     {text:'そのとき、胸の奥がかすかに震えた。'},
     {text:'初めて魔法に目覚めたときと同じ感覚だ。'},
     {text:'ふたつの属性に目覚める人もいると聞いたことがある。'},
     {text:'もしかして、自分にも――',emphasis:true}
    ],'鼓動に耳を澄ます',release);
   }
   if(map.awakeStep==='heartbeat')return heartbeat();
   page([
    ...(body.reading?[{text:'洞窟の奥で、ゴーレムの障壁が魔法を弾いた。'}]:[]),
    {text:giftaleIcons.name(owner.learning.renewalPrimary)+'属性の魔法が効かない……？',emphasis:true},
    {text:'どうしたら……'}
   ],'次へ',heartbeat);
  }else{
   page([{text:'眠っていた才能',emphasis:true},{text:'魔法使いの中には、ふたつの属性に適性を持つ人もいるという。'}],'力を解き放つ',release);
  }
 }
 at('[data-sound]').onclick=()=>giftaleAudio.open();
 d.addEventListener('cancel',e=>e.preventDefault());
 d.addEventListener('close',()=>{
  clock.close();clean?.();d.remove();guideOpen=false;
  // The live finish callback (or reader) commits the next page in the same save.
  if(map)delete map.awakeStep;
  if(legacy&&owner===p&&owner.awakeArrival){delete owner.awakeArrival;save()}
  resume();
 },{once:true});
 document.body.append(d);d.showModal();
 paint(0);story();next.focus({preventScroll:true});
}

// An already awakened companion tells a memory only after joining.
// Replaying the scene keeps the same memory and voice.
function giftaleAwakeMemory(c,learning){
 const s=giftaleSecondSpell({learning});
 if(!s)return '私が使うのは'+learning.active.map(id=>giftaleIcons.name(id)).join('と')+'の魔法だよ。';
 const memory={
  ice:['川に足を入れたら、足跡の形に氷が張った','水を飲もうとしたら、コップの中で氷が鳴った'],
  crystal:['転んだ子をかばったら、手のひらに透き通った盾ができた','落石が頭の上で砕けて、紫の結晶が降ってきた'],
  magnet:['なくした針を探していたら、針のほうが飛んできた','手を伸ばしたら、鍋も包丁もついてきた'],
  plant:['枯れかけた鉢に触れたら、一晩で天井まで蔓が伸びた','転びかけたとき、道端の草が腕を支えてくれた'],
  blast:['くしゃみの拍子に、庭の落ち葉が一斉に吹き飛んだ','小さな焚き火を起こすつもりが、薪が空まで飛んでいった'],
  poison:['指先から紫の霧が出て、庭の虫が逃げていった','花瓶に水を差したら、花が一瞬でしおれた'],
  dark:['かくれんぼのとき、自分の影にすっぽり包まれた','明かりを消そうとしたら、隣の部屋まで真っ暗になった'],
  light:['泣いていた子の膝に手を当てたら、光が傷をふさいだ','夜道で迷ったとき、両手の間に小さな朝日が昇った'],
  lava:['冷めたかまどに触れたら、石が赤く溶け出した','凍えた手で握った小石が、真っ赤にとろけた'],
  sound:['鼻歌を歌ったら、村じゅうの鐘が一緒に鳴った','笛を吹くのをやめても、谷が続きを奏でてくれた'],
  time:['落とした皿が割れる直前、世界がぴたりと止まった','散った花びらが、いっせいに枝に戻っていった'],
  gravity:['重い荷物を持ち上げたら、荷車ごと宙に浮いた','石を投げたら、空に向かって落ちていった'],
  life:['ぐったりしていた小鳥を両手で包んだら、元気に飛んでいった','病気の苗木に触れたら、葉がまっすぐに開いた'],
  void:['目の前に迫った火の玉が、音もなく消えた','魔法で閉ざされた門が、手をかざしただけで開いた']
 }[s.core][c.seed&1];
 const first=giftaleIcons.name(learning.renewalPrimary),second=giftaleIcons.name(s.core);
 return [first+'と'+second+'が使えるよ！　初めて'+second+'に目覚めた日、'+memory+'んだ！',
 '最初は'+first+'だけだったよ。ある日、'+memory+'の。それが初めての'+second+'の魔法。',
 '得意な属性は'+first+'と'+second+'です。'+memory+'のが、'+second+'に目覚めたきっかけでした。',
 '……'+first+'と'+second+'が使える。ある日、'+memory+'。あの時が最初だった。'][giftalePersonality(c)];
}
