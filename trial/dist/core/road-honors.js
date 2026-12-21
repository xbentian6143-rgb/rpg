// Freeze equipped titles or the highest unlocked battle title for this ending.
// Reading mode has no battles or awards, so it uses labelled examples.
// Each entry describes a spell's appearance, never its damage or an unobserved kill.
const giftaleRoadNames = {
 fire:    ['紅蓮の矢','野火の舞い手','火の粉がまるで、夕焼けのかけらだった。'],
 water:   ['清流の射手','潮騒の奏者','頬にしぶきが当たって、海を思い出したよ。'],
 wind:    ['風切り','嵐の笛吹き','あの風の音、今でも耳に残ってる。'],
 earth:   ['大地の槍','大地の太鼓','足の裏まで、どんと響いたんだ。'],
 thunder: ['雷光の射手','雷雲の奏者','目を閉じても、稲妻の跡が焼きついてた。'],
 blast:   ['爆ぜ星','轟きの主','空気がびりっと震えて、胸の奥まで鳴った。'],
 ice:     ['氷の穂先','霜の織り手','息をのむほど、氷の青がきれいだった。'],
 lava:    ['溶岩の牙','火山の鼓動','あの赤い光、炉の火よりも熱そうだったよ。'],
 plant:   ['若枝の使い手','深緑の織り手','一瞬で、木々の間に迷い込んだ気がした。'],
 light:   ['明けの星','暁の灯','夜明けをひと足先に連れてきたみたいだ。'],
 dark:    ['夜の棘','宵闇の織り手','地面から、夜が伸びてくるようだった。'],
 poison:  ['紫の牙','毒霧の主','あんなにきれいな紫なのに、毒なんだね。'],
 crystal: ['水晶の矢','結晶の嵐','一枚一枚、違う色の光を返してたんだ。'],
 magnet:  ['磁針の導き手','磁場の織り手','赤と青の糸が、空に模様を描いていたよ。'],
 sound:   ['一音の射手','響きの指揮者','音が消えたあとも、まだ胸が震えてた。'],
 gravity: ['星砕き','重力の主','空まで地面に引き寄せられるかと思った。'],
 time:    ['時の針','時の織り手','ひと呼吸が、妙に長く感じられたよ。'],
 space:   ['星の渡し守','天空の旅人','空の向こうに、もうひとつ空が見えた。'],
 life:    ['魂の灯','命の灯守','あの光、ひとつずつ息をしてたみたいだ。'],
 void:    ['虚空の矢','深淵の窓','覗き込んだら、こっちまで吸われそうだ。']
};

const giftaleHarborLine='あの子が灯台に火をともした夜、父さんの船が帰ってきたんだ。';
function giftaleRoadDeed(c,cores,index){
 const state=c.learning,stats=c.achievementStats?.styleV1?.byCore||{};
 const spells=state.spells.filter(s=>cores.includes(s.core)||learningArts.some(a=>a.id===s.core&&!a.retired));
 const use=s=>c.spellUses?.[s.id]||0;
 const totals=new Map();
 for(const s of spells)totals.set(s.core,(totals.get(s.core)||0)+use(s));
 const count=k=>Math.max(c.uses?.[k]||0,stats[k]?.casts||0,totals.get(k));
 const key=[...totals.keys()].sort((a,b)=>count(b)-count(a))[0];
 if(!key||!count(key))return [
  ['北の先駆け','あの門を出た子が、北への道を見つけたんだね。'],
  ['帰り道の星',giftaleHarborLine],
  ['峠の道しるべ','あの人が案内した峠の先へ、私も行ってみたい。']
 ][index];
 const top=spells.filter(s=>s.core===key).sort((a,b)=>use(b)-use(a))[0];
 const seen=stats[key]||{};
 // Some old records only contain totals by element. Never guess a spell's name
 // or shape from those totals when that spell has no recorded uses.
 const known=use(top)>0;
 const spell=known?learnName(top,state):learnDef(top).name+(key.startsWith('@')?'':'の魔法');
 const prefix=titleElementNames[cores[0]]||'星';
 if(key.startsWith('@')){
  if(seen.allyHeal>0)return [prefix+'の癒し手','あの人の'+spell+'で、仲間の傷がふさがっていった。'];
  if(seen.allyMana>0)return [prefix+'の泉','仲間に魔力が戻るのを見たよ。'+spell+'だ。'];
  if(seen.movedEnemies>0||seen.debuffs>0)return [prefix+'の策士','魔物の出鼻をくじいた、あの'+spell+'を覚えてる。'];
  if(seen.buffs>0)return [prefix+'の守り手','あの人が'+spell+'を使うと、ほっとするんだ。'];
  if(seen.heal>0||seen.mana>0)return [prefix+'の灯守','あの'+spell+'を見ると、こっちまで力が湧くんだ。'];
  return [prefix+'の術師','あの人の'+spell+'、一度そばで見てほしい。'];
 }
 if(cores.includes('water')&&cores.includes('life')&&stats.life?.allyHeal>0)
  return ['命の泉','仲間の傷を癒すあの子は、歩いてくる泉みたいだ。'];
 if(key==='crystal'&&seen.buffs>0&&seen.buffs*2>=count(key))
  return ['水晶の盾','結晶が立ち上がって、透き通った盾になったんだ。'];
 if(key==='plant'&&seen.debuffs>0)
  return ['茨の番人','あの根にからまって、魔物の足が止まったよ。'];
 if(cores.includes('thunder')&&cores.includes('time')&&['thunder','time'].includes(key))
  return ['刹那の雷光','あの一瞬のきらめき、まばたきするのも惜しいよ。'];
 const [point,wide,line]=giftaleRoadNames[key];
 const area=known?learningEffectiveSpell(state,top.id).shape!=='point':seen.area*2>seen.casts;
 if(area&&cores.includes('wind')&&cores.includes('crystal')&&['wind','crystal'].includes(key))
  return ['晶嵐の魔導師',key==='crystal'?'あのきらきらした嵐、目に焼きついてるよ。':'風が渦を巻くたびに、谷じゅうが歌うんだ。'];
 if(area&&seen.multiHit>0)return [wide,'ひと息で、何匹もの魔物に'+learnDef(top).name+'の魔法が届いた。'];
 return [area?wide:point,known?spell+'だね。'+line:line];
}

// Older endings froze the text alone. Resolve known names for display only,
// preserving the original element, the eyewitness line and the saved party.
const oldRoadNames=new Map([
 ['潮を呼ぶ人',giftaleRoadNames.water[1]],['岩を穿つ者',giftaleRoadNames.earth[0]],
 ['森を呼ぶ人',giftaleRoadNames.plant[1]],['星を落とす者',giftaleRoadNames.gravity[0]],
 ['空を渡る者',giftaleRoadNames.space[1]],['運命を共にする者','戦友']
]);
const oldRoadSuffixes=new Map([
 ['万軍を裂く者',titleStyles.emission[4]],['命を繋ぐ者',titleStyles.heal[4]],
 ['戦場を操る者',titleStyles.position[3]],['空間を操る者',titleStyles.position[4]],
 ['万術を修めし者',titleStyles.arts[4]],['千軍を薙ぐ者',titleStyles.sweep[3]],
 ['万軍を屠る者',titleStyles.sweep[4]],['神匠',titleStyles.efficient[3]],
 ['魔力を統べる者',titleStyles.efficient[4]],['命を削る者',titleStyles.sacrifice[2]],
 ['命を賭す者',titleStyles.sacrifice[3]],['命を燃やす者',titleStyles.sacrifice[4]],
 ['魔法を極めし者',titleStyles.general[4]],['一撃の使い手',titleStyles.heavy[1]],
 ['捨身の術師',titleStyles.sacrifice[1]],['不屈の勇者',titleStyles.survivor[2]],
 ['万術の賢者',titleStyles.arts[4]],['魔力の支配者',titleStyles.efficient[4]]
]);
function giftaleRoadTitle({titleId,title}){
 if(titleId)return titleEntry(titleId)?.name||title;
 if(oldRoadNames.has(title))return oldRoadNames.get(title);
 const start=title.indexOf('の')+1;
 const suffix=oldRoadSuffixes.get(title.slice(start));
 return suffix?title.slice(0,start)+suffix:title;
}
function giftaleRoadHonors(){
 const used=new Set();
 return [p,...roster().slice(0,2)].map((member,i)=>{
  const c=i?companionBuild(member.seed,p.level):p;
  const cores=[...c.learning.active].filter(k=>Object.hasOwn(giftaleRoadNames,k));
  const equipped=member.titleUnlocked?.includes(member.titleEquipped)&&titleEntry(member.titleEquipped);
  const sample=typeof giftaleReading!=='undefined'&&giftaleReading;
  const award=sample?titleEntry(titleId(1,titlePrefix(cores),['ranged','heal','guard'][i])):member.titleAuto?titleBest(member):equipped||titleBest(member);
  let [title,line]=award?[award.name,titleRumors[award.style]||({
   'tutorial-original-traveler':'あの門から旅立った日のこと、今でも覚えているよ。',
   'beta-dawn-pioneer':'みんなが知らない頃から、あの道を歩いていたんだ。',
   'bond-story':'三人で世界樹の頂まで行ったんだって。あの灯り、ここからでも見えたよ。'
  }[award.id]||giftaleRoadDeed(c,cores,i)[1])]:giftaleRoadDeed(c,cores,i);
  // A legacy party may have the very same spells and affinities.
  if(!award&&used.has(title))title=['門の','街道の','峠の'][i]+title.split('の').at(-1);
  used.add(title);
  const name=i?member.name:giftalePlayerName(p.avatarName);
  const appearance=i?member.appearance||avatarData(member.seed):playerAvatar();
  return {name,title,...(award?{titleId:award.id}:{}),line,cores,appearance:{...appearance}};
 });
}
