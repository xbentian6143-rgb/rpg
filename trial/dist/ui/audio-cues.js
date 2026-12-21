// Timings within a spell, attack or awakening follow the game. Gaps between
// player actions are short examples, not a recording of a playthrough.
const giftaleSoundCues=(()=>{
 const audio=giftaleAudio, labels=audio.preview.labels, items=[];
 const cue=(at,label,action={})=>({at,label,...action});
 const music=(at,label,track,also={})=>cue(at,label,{track,...also});
 const sound=(at,label,se,core='')=>cue(at,label,{se,core});
 const add=(tab,group,id,title,detail,icon,seconds,steps,extra={})=>
  items.push({tab,group,id,title,detail,icon,seconds,steps,...extra});
 const first=(core,t=0)=>[[0,'光に手をかざす'],[.94,'魔法が放たれる'],[1.95,'魔法が弾ける'],[giftaleFirstLightMount.duration,'属性が判明する']]
  .map(([offset,label])=>cue(t+offset,label,{first:core,offset}));
 const awaken=(core,t=0)=>[
  cue(t,'BGMが止まり、鼓動が始まる',{awakening:core}),
  cue(t+2,'属性固有の音が重なる'),cue(t+4.2,'覚醒の瞬間'),
  cue(t+6.15,'ボス戦の曲が最初から再開',{resume:true})];
 const scene=(...args)=>add('scene',...args);
 scene('冒険の流れ','adventure','探索からボス戦へ','探索先の選択 → 通常戦 → 階段 → ボス戦','@guard',11,[
  music(0,'探索先を選ぶ','explore'),music(3,'通常の敵と遭遇','battle'),
  cue(6,'階層クリア・階段の出現',{fx:'stairs'}),music(7.5,'ボスのいる階へ進む','boss')]);
 scene('冒険の流れ','opening','はじめての魔法','タイトル曲に風の目覚めが重なり、初戦へ','wind',12,[
  music(0,'はじまりの夜','title'),...first('wind',1.6),music(6.2,'街の外でスライムと戦う','battle'),
  cue(8,'風の魔法を詠唱',{fx:'charge',core:'wind'}),cue(8.3,'風を放つ',{fx:'release',core:'wind'}),
  cue(8.6,'命中してスライムを倒す',{fx:'impact',core:'wind',se:'kill'}),music(9.49,'物語が始まる','story')]);
 scene('冒険の流れ','reveal','第二属性の覚醒','ボス戦の曲が止まり、重力に目覚めて曲頭に戻る','gravity',11,[
  music(0,'草原の洞窟・ゴーレム戦','boss'),...awaken('gravity',2)]);
 scene('冒険の流れ','story-scene','物語を開く・閉じる','ホーム → 物語 → ホーム','@supply',9,[
  music(0,'ホーム','home'),music(2.5,'物語を開く','story'),music(6.5,'物語を閉じる','home')]);
 scene('冒険の流れ','ending-scene','エンディング','探索画面から終幕へ、閉じると元の曲に戻る','light',10,[
  music(0,'探索画面','explore'),music(2,'終幕に入る','ending'),music(7.5,'終幕を閉じる','explore')]);
 scene('戦闘と結果','cast-scene','攻撃魔法の発動','1倍速で詠唱 → 雷の発射 → 命中','thunder',4.5,[
  music(0,'通常戦','battle'),cue(1.5,'詠唱開始',{fx:'charge'}),cue(1.8,'雷を放つ',{fx:'release'}),cue(2.1,'敵に命中',{fx:'impact'})]);
 scene('戦闘と結果','regen-scene','聖域の試練主の行動','自己再生 → 攻撃準備 → 被弾。移動なしの例','@regen',5.3,[
  music(0,'ボス戦','boss'),cue(1,'試練主がHPを回復',{fx:'heal'}),cue(1.95,'敵の行動開始',{fx:'enemy'}),
  cue(2.15,'攻撃範囲を表示',{fx:'enemy'}),cue(2.8,'攻撃開始',{fx:'enemy'}),cue(3.1,'味方がダメージを受ける',{fx:'hurt'})]);
 scene('戦闘と結果','victory','ボス撃破・クリア','レベルアップ → クリア → 報酬の例','@boost',8.5,[
  music(0,'ボス戦','boss'),cue(2,'魔法が命中して最後の敵を倒す',{se:'kill',hit:true}),
  music(2.89,'探索画面に戻ってレベルアップ','explore',{guide:'レベルアップ'}),
  cue(5,'クリア表示',{guide:'ダンジョンクリア！'}),cue(6.8,'報酬を受け取る場合',{guide:'攻略報酬'})]);
 scene('戦闘と結果','retreat','敗北・撤退','探索画面に戻り、探索終了の効果音が重なる','@evade',6,[
  music(0,'通常戦','battle'),music(2.8,'探索終了の表示','explore',{guide:'探索終了'})]);

 const songs={
  title:'タイトル・初めの目覚め・序章の案内',home:'ホーム・魔法書・改良・装備など',
  explore:'探索先の選択・フレンドのパーティ編成',battle:'通常の階層・最初のスライム戦',
  boss:'ボスを含む階層へ入ったとき',story:'物語の会話・戦闘なしの物語モード',
  ending:'終幕の物語・夜明けの演出',lab:'魔法陣研究所用。本編の魔法改良ではホーム曲を使用'};
 Object.keys(songs).forEach((id,i)=>{
  const score=audio.tracks[id],seconds=240/score.bpm*score.chords.length;
  add('bgm',id==='lab'?'本編未使用':'本編のBGM','bgm-'+id,labels[id],songs[id],
   ['light','plant','wind','fire','dark','@supply','life','@mana'][i],seconds,[music(0,songs[id],id)],{song:id,bpm:score.bpm});
 });
 const fx=(group,id,title,detail,icon,kind=id,core='',duration=1.15)=>
  add('se',group,'se-'+id,title,detail,icon,duration,[sound(0,title,kind,core)]);
 const controls='操作と戦闘',result='進行と結果';
 fx(controls,'tap','ボタン操作','一般のボタンを押したとき。盤面と音量設定を除く','@clean');
 fx(controls,'move','移動','戦闘中に味方が移動したとき','@dash');
 fx(controls,'charge','詠唱','魔法を発動する直前','@mana');
 fx(controls,'hit','魔法の命中','魔法の効果が対象に届いたとき','blast');
 fx(controls,'enemy','敵の行動','予備動作・移動・状態異常の付与など','dark');
 fx(controls,'hurt','被弾','敵の攻撃や毒・火傷のダメージ','@weak');
 fx(controls,'heal','HP回復・自己再生','待機による回復、敵の自己再生と治癒','@heal');
 fx(controls,'kill','敵の撃破','敵のHPがゼロになったとき','@break');
 fx(result,'stairs','階段の出現','最終階以外をクリアしたとき','@push');
 fx(result,'win','ダンジョンクリア','クリアの案内が出たとき','light');
 fx(result,'lose','探索終了','敗北・撤退の案内が出たとき','void');
 fx(result,'level','レベルアップ','レベルアップの案内が出たとき','@boost');
 fx(result,'reward','報酬・称号の獲得','報酬や新しい二つ名などの案内','crystal');
 for(const [id,name] of [['fire','火・爆発・溶岩'],['water','水・氷'],['wind','風・音'],['earth','土・結晶・重力'],
  ['thunder','雷・磁力'],['light','光・生命・植物・補助魔法'],['dark','闇・毒・時間・空間・虚無']]){
  fx('魔法発動音・同じ音を使う属性','cast-'+id,name,'戦闘中の発射音',id,'cast',id);
 }
 for(const a of learningAttributes){
  const basic=a.tier==='basic',name=a.name+'の目覚め';
  add('awake',basic?'第一属性':a.id==='space'?'比較用・本編の覚醒対象外':'第二属性',
   'awake-'+a.id,name,basic?'タイトル曲を残し、4つの効果音を重ねる':a.id==='space'?'比較ページでのみ試聴できる覚醒音':'鼓動 → '+a.name+'の音 → 覚醒',
   a.id,basic?4.65:6.45,basic?first(a.id):awaken(a.id).slice(0,-1),{primary:basic});
 }
 // Route samples through the same observer as a battle, including its carry-over logic.
 function player(){
  const b={phase:'enemy',fx:null};
  audio.observe(b);
  const unit={x:3,y:3};
  function switchMusic(id){
   if(id==='lab'||id==='ending'||id==='story'){audio.scene(id);return}
   const screen={title:'intro',explore:'dungeon',home:'home',boss:'battle',battle:'battle'}[id];
   audio.screen(screen,{enemies:[{boss:id==='boss'}]});audio.scene(null);
  }
  function fire(step,offset=0){
   if(step.track)switchMusic(step.track);
   if(step.se)audio.effect(step.se,step.core);
   if(step.hit)audio.effect('hit');
   if(step.guide)audio.guide(step.guide);
   if(step.first)giftaleFirstLightMount.sound(step.first,step.offset-.001,step.offset);
   if(step.awakening)audio.awaken(step.awakening,offset);
   if(step.resume)audio.endAwakening();
   if(!step.fx)return;
   const k=step.fx;
   if(k==='stairs'){b.phase='stairs';b.fx=null}
   else if(k==='release'&&b.fx?.phase==='charge'){b.fx.cells=[unit];b.fx.phase='release'}
   else if(k==='impact'||k==='release'||k==='charge'){
    b.fx={kind:'magic',core:step.core||'thunder',phase:k,cells:k==='charge'?[]:[unit],impacts:k==='impact'?[{...unit,damage:100}]:[]};
   }else b.fx={kind:k==='heal'?'enemy-heal':'enemy',cells:[unit],impacts:k==='heal'?[{...unit,heal:68}]:k==='hurt'?[{...unit,damage:20}]:[]};
   audio.observe(b);
  }
  // A cue jump reconstructs only the backing track and the active awakening.
  // Do not replay every intervening sound or restart a cast on an impact.
  function seek(item,index,backing){
   const before=item.steps.slice(0,index),step=item.steps[index];
   const base=before.filter(x=>x.track).at(-1)?.track||(item.primary?'title':item.tab==='se'?backing:null);
   const awake=step.awakening?step:before.filter(x=>x.awakening||x.resume).at(-1);
   if(awake?.awakening&&!step.resume){
    fire(awake,step.at-awake.at);
    if(base)switchMusic(base);
    return;
   }
   if(base&&!step.track)switchMusic(base);
   if(step.fx==='impact'){
    if(step.se)audio.effect(step.se,step.core);
    audio.effect('hit');
    return;
   }
   fire(step);
  }
  return {fire,seek};
 }
 return {items,player};
})();
