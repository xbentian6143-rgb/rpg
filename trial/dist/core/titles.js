// A title records one chapter of a character's own casting history.
const titleElements=[['fire','紅蓮'],['water','蒼海'],['wind','疾風'],['earth','大地'],['thunder','迅雷'],['ice','氷晶'],['light','曙光'],['dark','常闇'],['blast','爆裂'],['lava','熔岩'],['plant','翠葉'],['poison','紫毒'],['crystal','晶輝'],['magnet','磁界'],['sound','響鳴'],['gravity','重界'],['time','刻限'],['space','星界'],['life','生命'],['void','虚無']];
const titleElementNames=Object.fromEntries(titleElements);
const titlePairKey=(a,b)=>[a,b].sort().join('-');
const giftaleBondTitles=[['story','はじまりの三人',0],['tower50','変わらぬ絆',50],['tower100','伝説の一行',100],['raids','運命を共にする者',100],['friends','遍歴の冒険者',100],['ally','百戦の盟友',100]];
const titlePrimary=['fire','water','wind','earth','thunder'];
// The columns are 火 / 水 / 風 / 土 / 雷. Each of the 70 pairs has its own name.
const titlePairRows=[
 ['blast',  '爆炎','沸海','爆風','地鳴り','雷轟'],
 ['ice',    '氷焔','氷海','吹雪','凍土','氷雷'],
 ['lava',   '灼熱','沸泉','熱風','火山','火山雷'],
 ['plant',  '燎原','翠泉','翠風','豊穣','翠雷'],
 ['light',  '陽炎','光潮','朝凪','暁山','天光雷'],
 ['dark',   '冥焔','冥海','夜嵐','宵山','黒雷'],
 ['poison', '毒焔','毒霧','瘴風','毒沼','紫電'],
 ['crystal','紅玉','水鏡','晶嵐','晶岩','雷晶'],
 ['magnet', '赤鉄','羅針','磁嵐','磁鉄','雷磁'],
 ['sound',  '爆音','潮騒','風鳴','地響き','鳴雷'],
 ['gravity','墜星','深淵','星巡り','地軸','星震'],
 ['time',   '残火','水時計','刹那','砂時計','瞬雷'],
 ['life',   '命火','生命泉','息吹','芽吹き','鼓動'],
 ['void',   '灰燼','虚海','真空','奈落','虚雷']
];
const titlePairNames=Object.fromEntries(titlePairRows.flatMap(([b,...names])=>titlePrimary.map((a,i)=>[titlePairKey(a,b),names[i]])));
const titleRanks=[30,100,300,600,1000],titleRankNames=['初級','中級','上級','特級','伝説級'];
// Save IDs are independent of display order. v5-3-* always means 1,000 casts.
const titleRankIds=[0,1,2,600,3];
const titleStyles={
 melee:['闘士','魔闘士','拳聖','拳王','闘神'],
 ranged:['狩人','射手','狙撃手','天弓','神射手'],
 emission:['先鋒','突破者','破陣者','破陣将','万軍を裂く者'],
 aura:['踊り手','舞闘士','舞踏家','舞聖','舞神'],
 area:['術師','魔導士','殲滅者','征服者','覇者'],
 balanced:['策士','戦術家','軍師','智将','大軍師'],
 heal:['癒し手','治癒師','聖者','大聖者','命を繋ぐ者'],
 guard:['守り手','守護者','鉄壁','不落城','守護神'],
 support:['助け手','導き手','導師','大導師','大賢者'],
 control:['呪い手','呪術師','封術師','傀儡師','支配者'],
 position:['操り手','操術師','調律者','戦場を操る者','空間を操る者'],
 arts:['助力者','支援術師','賢者','賢王','万術を修めし者'],
 heavy:[null,'一閃','破壊者','破壊王','破壊神'],
 sweep:[null,'掃討者','殲滅将','千軍を薙ぐ者','万軍を屠る者'],
 efficient:[null,'魔巧師','名匠','神匠','魔力を統べる者'],
 sacrifice:[null,'命知らず','命を削る者','命を賭す者','命を燃やす者'],
 survivor:[null,'生還者','勇者','英雄','不死鳥'],
 general:['魔法使い','魔術師','大魔道士','魔道王','魔法を極めし者']
};
const titleStyleLabels={
 melee:'近距離単点',ranged:'遠距離単点',emission:'放出',aura:'周囲',area:'範囲',balanced:'攻撃方式の使い分け',
 heal:'回復・浄化',guard:'防御・壁生成',support:'味方の強化・MP回復',control:'妨害',position:'位置操作',arts:'補助魔法',
 heavy:'全快の敵を一撃で撃破',sweep:'同時に複数撃破',efficient:'消費MP15以下で命中',sacrifice:'HPを使ってMP回復',survivor:'瀕死からの勝利',general:'魔法の使用'
};
const titleRumors={
 melee:'一歩踏み込んだと思ったら、もう目の前の魔物に魔法が届いていたよ。',
 ranged:'ずっと向こうから、狙った一匹にぴたりと魔法を当てるんだ。',
 emission:'手をかざした先へ、魔法が一気に駆け抜けていったんだ。',
 aura:'あの人を中心に、魔法がぐるりと広がったんだ。まるで踊ってるみたいに。',
 area:'あの人が指さした場所に、魔法の花がぱっと咲いたよ。',
 balanced:'次はどんな魔法が飛び出すか、見ていて目が離せなかったよ。',
 heal:'傷も疲れも、あの人の手にかかるとすっと軽くなるんだ。',
 guard:'あの人がいると、どんな魔物の前でも一歩踏み出せるんだって。',
 support:'あの人が手をかざすと、仲間にもうひと踏ん張りする力が湧くんだ。',
 control:'魔物のほうが困ってたよ。ちっとも思いどおりに戦わせてもらえなくてね。',
 position:'さっきまでと立ち位置がまるで違うんだ。あれには目を疑ったよ。',
 arts:'派手な一撃の陰で、何度も仲間を支えてきたんだって。',
 heavy:'元気だった魔物が、たった一撃だよ。信じられるかい？',
 sweep:'ひとつの魔法で、何匹もの魔物がいっぺんに倒れたんだ。',
 efficient:'ほんの少しの魔力で、あんなに何度も魔法を当てられるんだね。',
 sacrifice:'自分の命を魔力に変えてまで、魔法を唱え続けたんだって。',
 survivor:'もうだめだと思っても、あの人は必ず立ち上がるんだ。',
 general:'門を出た日の魔法が、今じゃこんなに頼もしくなったんだね。'
};
const titleArtGroups={
 heal:['heal','cure','regen','clean'],guard:['guard','shield','wall','evade','reflect','nullify'],
 support:['boost','supply','manaregen'],control:['weak','break','root','blind','block','seal'],position:['push','pull','dash']
};
function titlePairName(a,b){return titlePairNames[titlePairKey(a,b)]}
function titlePrefix(cores){
 if(cores.length>1&&titlePairName(...cores))return titlePairKey(...cores);
 return cores.find(k=>k!=='space'&&Object.hasOwn(titleElementNames,k))||'';
}
function titleId(rank,prefix,style){return 'v5-'+titleRankIds[rank]+'-'+(rank?prefix+'-':'')+style}
function titleCatalog(){
 const prefixes=[...Object.entries(titleElementNames).filter(([id])=>id!=='space'),...Object.entries(titlePairNames)];
 const out=[];
 for(const [style,names] of Object.entries(titleStyles)){
  names.forEach((suffix,rank)=>{
   if(!suffix)return;
   for(const [prefix,name] of rank?[...prefixes,['','']]:[['','']]){
    out.push({id:titleId(rank,prefix,style),name:(rank&&prefix?name+'の':'')+suffix,min:titleRanks[rank],rank,style,prefix});
   }
  });
 }
 for(const [id,name,min] of giftaleBondTitles)out.push({id:'bond-'+id,name,min});
 return out.concat({id:'tutorial-original-traveler',name:'原初の旅人',min:0},{id:'beta-dawn-pioneer',name:'黎明の開拓者',min:5001,limited:true});
}
let titleLookupCache;
function titleLookup(){return titleLookupCache??=new Map(titleCatalog().map(d=>[d.id,d]))}

// Keep legacy names, including retired pair and multi-element prefixes, equipable.
// They occupy the grade they came from but cannot be rolled again.
const oldTitlePairs=Object.fromEntries([
 ['fire','water','蒼炎'],['fire','wind','焔嵐'],['fire','earth','焦土'],['fire','thunder','雷焔'],['fire','ice','氷焔'],['fire','plant','燎原'],['fire','light','陽炎'],['fire','dark','冥焔'],['fire','lava','灼熱'],
 ['water','wind','蒼嵐'],['water','earth','水脈'],['water','thunder','蒼雷'],['water','ice','氷海'],['water','plant','翠泉'],['water','light','光潮'],['water','dark','冥海'],
 ['wind','earth','砂嵐'],['wind','thunder','雷嵐'],['wind','ice','吹雪'],['wind','plant','翠風'],['wind','sound','風鳴'],['earth','thunder','鳴動'],['earth','plant','豊穣'],['earth','crystal','晶岩'],
 ['thunder','plant','翠雷'],['thunder','magnet','雷磁'],['thunder','light','天光雷'],['thunder','dark','黒雷'],['thunder','sound','鳴雷'],['thunder','ice','氷雷'],['light','dark','黎明'],['light','life','聖樹'],['plant','life','生命樹'],['plant','poison','毒華'],['plant','crystal','晶華'],['magnet','gravity','星引'],['time','space','時空'],['time','gravity','時重'],['space','void','虚空'],['life','void','生滅'],['ice','lava','氷熔'],['sound','crystal','晶響']
].map(([a,b,n])=>[titlePairKey(a,b),n]));
function titleEntry(id){
 const current=titleLookup().get(id);
 if(current||!id?.startsWith('v4-'))return current;
 const intro={heal:'癒し手',guard:'守護者',support:'導き手',position:'操術師',single:'狩人',control:'軍師',area:'術師',efficient:'魔巧師',finish:'討伐者',general:'魔道士'};
 const special={sacrifice:'命を燃やす者',survivor:'不屈の魔道士',mana:'魔力の循環者','ally-healer':'命の導き手','art-master':'万術の賢者'};
 if(id.startsWith('v4-intro-'))return {id,name:intro[id.slice(9)]||'魔道士',rank:0,min:30,legacy:true};
 if(id.startsWith('v4-special-')){
  const key=id.slice(11),rank=key==='art-master'?titleRanks.indexOf(1000):2;
  return {id,name:special[key],rank,min:titleRanks[rank],legacy:true};
 }
 const m=id.match(/^v4-(.+)-([a-z]+)-([012])$/);
 if(!m)return;
 const [,key,style,i]=m, rank=titleRankIds.indexOf(+i+1);
 const [kind,a,b]=key.split('-');
 const names={single:['狩人','狙撃手','必殺者'],area:['術師','殲滅者','覇者'],balanced:['戦術師','戦術家','戦略家'],heavy:['戦士','破壊者','破壊神'],control:['軍師','策謀者','支配者'],heal:['癒し手','聖騎士','聖者'],guard:['守護者','城塞','守護神'],support:['導き手','導師','賢者'],efficient:['魔巧師','精巧師','大賢者'],finish:['討伐者','処刑者','死神'],position:['操術師','操縦者','調律者']};
 const prefix=kind==='pair'?oldTitlePairs[a+'-'+b]||titleElements.filter(([k])=>k===a||k===b).map(([,n])=>n).join('と'):kind==='palette'?['','一','二','三','四','五','六','七','八','九','十'][a]+'彩':kind==='arts'?'術理':titleElementNames[a];
 if(names[style]&&prefix)return {id,name:prefix+'の'+names[style][i],rank,min:titleRanks[rank],legacy:true};
}
function titleOwned(c){return (c.titleUnlocked||[]).map(titleEntry).filter(t=>t?.name)}
function titleBest(c){
 const list=titleOwned(c);
 return list.filter(t=>t.rank!=null).sort((a,b)=>b.rank-a.rank)[0]||list.sort((a,b)=>b.min-a.min)[0];
}
function titleMigrate(c){
 if(c.titleSchemaVersion===5)return;
 c.titleUnlocked=[...new Set(c.titleUnlocked||[])];
 if(c.dawnRewardV1?.earned&&!c.titleUnlocked.includes('beta-dawn-pioneer'))c.titleUnlocked.push('beta-dawn-pioneer');
 c.titleSchemaVersion=5;
}

// Counters belong to the shared style stats, including when a party member
// is temporarily reconstructed for battle. One record persists per milestone.
function titleWindow(){
 return {n:0,attack:0,elements:{},forms:{},arts:{},effective:0,heavy:0,sweep:0,efficient:0,sacrifice:0,wins:0,low:0};
}
function titleTally(w,e){
 const inc=(map,key)=>{map[key]=(map[key]||0)+1};
 w.n++;
 if(e.attack){
  w.attack++;
  inc(w.elements,e.core);
  // Earlier saves lack reach on single-target casts. Do not infer it from range.
  const form=e.form==='basic'?e.reach:e.form;
  if(['melee','ranged','area','emission','aura'].includes(form))inc(w.forms,form);
  if(e.oneShots>0)w.heavy++;
  if(e.kills>=2||e.multiKill)w.sweep++;
  if(e.mp<=15&&e.damage>0)w.efficient++;
  return;
 }
 if(e.core==='@mana'&&e.hpCost>0)w.sacrifice++;
 const role=Object.keys(titleArtGroups).find(k=>titleArtGroups[k].includes(e.effect));
 if(role&&(e.buffs>0||e.debuffs>0||e.heal>0||e.mana>0||e.cleansed>0||e.movedEnemies>0||e.wallBuilt||e.teleported)){
  inc(w.arts,role);
  w.effective++;
 }
}
// Percentage thresholds, in priority order for ties.
const titleSpecialLimits={heavy:30,sweep:15,efficient:75,sacrifice:25,survivor:40};
function titleDecide(w,rank,active){
 const ordered=m=>Object.entries(m).sort((a,b)=>b[1]-a[1]);
 const elements=ordered(w.elements),primary=elements[0];
 const cores=w.attack*5<w.n||!primary?[...active]:elements.slice(0,4*primary[1]>=3*w.attack?1:2).map(([k])=>k);
 const prefix=titlePrefix(cores)||titlePrimary.find(k=>w.elements[k])||'';
 const pick=(style,count,total)=>({style,count,total});
 let winner;
 if(rank>0){
  let best=0;
  for(const [style,limit] of Object.entries(titleSpecialLimits)){
   const base=style==='survivor'?w.wins:style==='sacrifice'?w.n:w.attack;
   if(!base||style==='survivor'&&base<10)continue;
   // Below the elemental cutoff a single incidental attack must not define a healer.
   if(['heavy','sweep','efficient'].includes(style)&&5*w.attack<w.n)continue;
   const count=style==='survivor'?w.low:w[style];
   const ratio=count*100/(base*limit);
   if(ratio>=1&&ratio>best){best=ratio;winner=pick(style,count,base)}
  }
 }
 const [art,amount]=ordered(w.arts)[0]||[],[form,uses]=ordered(w.forms)[0]||[];
 if(!winner){
  const dominant=form&&uses*100>=55*w.attack;
  // Melee needs adjacency. Prefer it over ranged when both qualify, while
  // preserving the existing 55% awards for area, emission and aura.
  const melee=w.forms.melee||0;
  if(art&&amount*4>=w.n)winner=pick(art,amount,w.n);
  else if(w.effective*100>=35*w.n&&w.n)winner=pick('arts',w.effective,w.n);
  else if(melee&&melee*100>=40*w.attack&&(!dominant||form==='ranged'))winner=pick('melee',melee,w.attack);
  else if(dominant)winner=pick(form,uses,w.attack);
  else if(Object.keys(w.forms).length>=2)winner=pick('balanced',Object.keys(w.forms).length,5);
  else winner=pick('general',w.n,w.n);
 }
 const id=titleId(rank,prefix,winner.style);
 // Support-only and older runs can have no recorded element. Never invent one.
 const name=titleLookup().get(id)?.name||titleStyles[winner.style][rank];
 return {id,rank,name,...winner,cores,attack:w.attack,elements:w.elements,from:(titleRanks[rank-1]||0)+1,to:titleRanks[rank],observed:w.n};
}
function titleAccumulate(j,e,active){
 if(j.total>=1000)return;
 titleTally(j.window,e);
 const rank=titleRanks.indexOf(++j.total);
 if(rank<0)return;
 j.records[rank]=titleDecide(j.window,rank,active);
 j.window=titleWindow();
}
// v74 kept a single 301–1,000 counter. Preserve completed awards verbatim,
// and separate an unfinished interval using the retained cast and run logs.
function titleSplitAt600(s,active,pendingCasts){
 const j=s.honorsV5,old=j.window,records=j.records;
 if(records[3]?.to===1000){
  records[4]={...records[3],rank:4};
  delete records[3];
 }
 if(j.total<600||j.total>=1000||records[3])return;
 const after=j.total-600,tail=titleWindow();
 const events=s.casts||[];
 for(const e of events.slice(Math.max(0,events.length-after)))titleTally(tail,e);
 // A victory belongs to the interval containing the last cast of that run.
 // Finishing exactly at a milestone leaves the next interval empty.
 let remaining=after-pendingCasts,boundaryWin=0,boundaryLow=0;
 for(const run of [...(s.runs||[])].reverse()){
  if(!run.casts)continue;
  if(remaining<0||tail.wins>=old.wins)break;
  if(run.outcome==='clears'){
   const low=Number(run.minHp<=.2);
   if(remaining===0){boundaryWin=1;boundaryLow=low}
   else {tail.wins++;tail.low+=low}
  }
  remaining-=run.casts;
 }
 j.window=tail;
 // Do not manufacture a retroactive award if earlier casts have expired.
 if(tail.n!==after||old.n!==300+after)return;
 const first=titleWindow();
 for(const key of Object.keys(first)){
  if(typeof first[key]==='number'){
   first[key]=old[key]-tail[key];
   if(first[key]<0)return;
  }else{
   for(const [name,value] of Object.entries(old[key])){
    const count=value-(tail[key][name]||0);
    if(count<0)return;
    if(count)first[key][name]=count;
   }
  }
 }
 first.wins-=boundaryWin;first.low-=boundaryLow;
 if(remaining>0||first.low<0||first.low>first.wins)first.wins=first.low=0;
 records[3]=titleDecide(first,3,active);
}
function titleJournal(s,active,pendingCasts=0){
 if(s.honorsV5){
  if(!s.honorsV5.split600){
   titleSplitAt600(s,active,pendingCasts);
   s.honorsV5.split600=true;
  }
  return s.honorsV5;
 }
 const total=s.totals?.casts||0,events=s.casts||[];
 const j=s.honorsV5={split600:true,total:Math.min(1000,Math.max(0,total-events.length)),window:titleWindow(),records:{}};
 // Replay the retained prefix once, never fill gaps with guessed casts.
 for(const e of events.slice(-total))if(j.total<total)titleAccumulate(j,e,active);
 if(j.records[3]?.observed<300)delete j.records[3];
 return j;
}
function titleRecordCast(c,s,e){
 const active=c.learning?.active||[];
 const j=titleJournal(s,active);
 titleAccumulate(j,e,active);
}
function titleRecordVictory(s,minHp){
 const w=s.honorsV5?.window;
 if(!w||!w.n)return;
 w.wins++;
 if(minHp<=.2)w.low++;
}
function titlePercent(n,total){
 const value=n*100/total;
 // Rounding to 75% must never imply a single-element award just below the cutoff.
 return Number(value.toFixed(value<75&&value>=74.95?2:1))+'%';
}
function titleEvidence(r){
 const {style,count,total}=r;
 const lines=['魔法使用 '+r.from+'〜'+r.to+'回目'];
 const label=titleStyleLabels[style];
 if(style==='balanced')lines.push('攻撃方式を'+count+'種類使用');
 else if(style!=='general')lines.push(label+'　'+count+'/'+total+(style==='survivor'?'勝':'回'));
 const limit=titleSpecialLimits[style];
 if(limit&&total){
  const base=style==='survivor'?'勝利数':style==='sacrifice'?'魔法使用数':'攻撃魔法';
  lines.push(base+'の'+titlePercent(count,total)+'（基準'+limit+'%以上）');
 }
 if(r.attack){
  const names=Object.fromEntries(learningAttributes.map(a=>[a.id,a.name]));
  lines.push(Object.entries(r.elements).map(([k,n])=>(names[k]||k)+' '+titlePercent(n,r.attack)).join('　'));
 }
 if(r.observed<r.to-r.from+1)lines.push('保存されている'+r.observed+'回分で判定');
 return lines;
}
function titleRecord(c,t){
 const records=c.achievementStats?.styleV1?.honorsV5?.records;
 return Object.values(records||{}).find(r=>r?.id===t.id)||null;
}
// Switch off after beta. Keep the catalog entry for existing owners.
const giftaleBetaTravelerEnabled=true;
function giftaleGrantBetaTraveler(c){
 if(!giftaleBetaTravelerEnabled||c!==p||!(c.tutorialCompleteV2||c.spellWorkshopV1?.tuned))return null;
 titleMigrate(c);
 const titleId='tutorial-original-traveler',owned=c.titleUnlocked??=[];
 if(owned.includes(titleId))return null;
 owned.push(titleId);
 return {kind:'title',titleId,name:'原初の旅人',sub:'βテスト限定',rare:true,color:'#e9bf70',
  description:'冒険の第一歩を踏み出した、最初の旅人たちに贈られる称号。'};
}
function titleDiscoverFor(c){
 titleMigrate(c);
 const owned=c.titleUnlocked,messages=[],s=c.achievementStats?.styleV1;
 if(s?.totals?.casts>=30){
  const journal=s.honorsV5;
  const needsActive=!journal||(!journal.split600&&journal.total>=600&&journal.total<1000);
  const active=c.learning?.active||(needsActive?companionBuild(c.seed,p.level).learning.active:[]);
  // On battle resume, casts from the open run are not in s.runs yet.
  const pending=needsActive&&typeof b!=='undefined'&&!b?.done&&b?.styleRun
   ?[...b.styleRun].find(([ch])=>ch.achievementStats?.styleV1===s)?.[1]?.casts:0;
  const records=titleJournal(s,active,pending).records;
  for(const r of Object.values(records)){
   if(titleOwned(c).some(t=>t.rank===r.rank))continue;
   const entry=titleLookup().get(r.id);
   if(!entry)continue;
   owned.push(r.id);
   messages.push(entry.name);
  }
 }
 const traveler=giftaleGrantBetaTraveler(c);if(traveler)messages.push(traveler.name);
 let a=c.bondAchievements||{},f=Object.values(a.friends||{});for(let [id,ok] of [['story',a.story],['tower50',a.tower>=50],['tower100',a.tower>=100],['raids',a.raids?.length>=5],['friends',f.length>=10],['ally',f.some(n=>n>=100)]]){let key='bond-'+id;if(ok&&!owned.includes(key)){owned.push(key);messages.push(titleLookup().get(key).name)}}return messages;
}
function titleDiscover(){
 const cards=[];
 for(const [n,c] of [p,...roster()].entries()){
  const before=new Set(c.titleUnlocked||[]);
  titleDiscoverFor(c);
  for(const t of titleOwned(c)){
   if(before.has(t.id))continue;
   const record=titleRecord(c,t);
   cards.push({kind:'title',titleId:t.id,ownerIndex:n-1,name:t.name,owner:n?c.name:giftalePlayerName(p.avatarName),
    rare:t.min>=300||t.id.startsWith('bond-'),description:giftaleTitleDescription(t),
    sub:record?titleRankNames[t.rank]+'　魔法使用 '+t.min.toLocaleString('ja-JP')+'回達成':'冒険の証',
    evidence:record?titleEvidence(record):null});
  }
 }
 return cards;
}
function giftaleTitleDescription(t){
 if(t.style)return titleRumors[t.style];
 const special={'tutorial-original-traveler':'冒険の第一歩を踏み出した、最初の旅人たちに贈られる称号。','beta-dawn-pioneer':'黎明期の世界で、世界樹の頂に到達した冒険者だけに贈られるβテスト限定の称号。',
  'bond-story':'最初の三人で世界樹の頂へ到達した証。','bond-tower50':'最初の三人で共闘の塔50階を踏破した証。','bond-tower100':'最初の三人で共闘の塔100階を踏破した証。',
  'bond-raids':'最初の三人で五つの高難度探索を制した証。','bond-friends':'十人の異なるフレンドと勝利を分かち合った証。','bond-ally':'同じフレンドと百回の勝利を重ねた証。'};
 return special[t.id]||'これまでの冒険で獲得した称号。';
}
function titleName(c){
 if(c!==p&&!companionWardrobeUnlocked())return titleBest(c)?.name||'';
 return (c.titleUnlocked||[]).includes(c.titleEquipped)?titleEntry(c.titleEquipped)?.name||'':'';
}
function titleWear(c,id){
 if(!c||c!==p&&!companionWardrobeUnlocked())return false;
 if(id&&id!=='__auto'&&(!c.titleUnlocked?.includes(id)||!titleEntry(id)))return false;
 c.titleAuto=id==='__auto';
 c.titleEquipped=c.titleAuto?titleBest(c)?.id||'':id;
 save();
 return true;
}
function titleEvidenceMarkup(lines){
 return lines?.length?'<div class="honor-proof"><strong>冒険者ギルドの記録</strong>'+lines.map(l=>'<span>'+esc(l)+'</span>').join('')+'</div>':'';
}
function titleAwardControls(d,card){
 if(!Number.isInteger(card.ownerIndex))return;
 const c=card.ownerIndex<0?p:roster()[card.ownerIndex];
 if(!c?.titleUnlocked?.includes(card.titleId)||c!==p&&!companionWardrobeUnlocked())return;
 const equip=document.createElement('button');
 const on=c.titleEquipped===card.titleId;
 equip.className='primary';equip.textContent=on?'装備中':'称号を装備する';equip.disabled=on;
 equip.onclick=()=>{
  if(!titleWear(c,card.titleId))return;
  equip.textContent='装備しました';equip.disabled=true;
  if(!b||b.done)render();
 };
 const next=d.querySelector('[data-next]');
 next.className='';if(next.textContent==='閉じる')next.textContent='冒険を続ける';
 d.insertBefore(equip,next);
}
function giftaleTitledName(c){let name=titleName(c);return (name?'<span class="character-title">'+esc(name)+'</span> ':'')+'<span class="character-name">'+esc(c===p?giftalePlayerName(p.avatarName):c.name)+'</span>'}
function titleMarkup(c,i){return i<0||companionWardrobeUnlocked()?btn('称号を選ぶ','titleOpen('+i+')'):''}
function titleOpen(i){
 if(i>=0&&!companionWardrobeUnlocked())return;
 const c=i<0?p:roster()[i];if(!c)return;
 const d=document.createElement('dialog'),owned=titleOwned(c),count=c.achievementStats?.styleV1?.totals?.casts||0;
 const next=titleRanks.find(n=>n>count);
 const button=(id,label,detail='')=>'<button class="'+((c.titleAuto?'__auto':c.titleEquipped||'')===id?'chosen':'')+'" data-title="'+esc(id)+'">'+esc(label)+detail+'</button>';
 const rows=owned.filter(t=>t.rank!=null).sort((a,b)=>a.rank-b.rank);
 const other=owned.filter(t=>t.rank==null);
 const row=t=>{
  const r=titleRecord(c,t);
  const grade=t.rank==null?'':titleRankNames[t.rank]+'　'+t.min.toLocaleString('ja-JP')+'回<br>';
  return button(t.id,t.name,'<small class="title-description">'+grade+esc(giftaleTitleDescription(t))+'</small>'+titleEvidenceMarkup(r&&titleEvidence(r)));
 };
 d.className='guide-dialog honor-list';
 d.innerHTML='<h2>称号</h2><p>魔法を'+titleRanks.map(n=>n.toLocaleString('ja-JP')).join('・')+'回使うと、前の節目からの戦い方に応じて称号を一つずつ獲得できます。</p>'+
  '<div class="honor-options">'+button('__auto','最高ランクを自動装備')+button('','なし')+'</div>'+
  '<h3>戦い方の証</h3><p class="muted">'+(next?titleRankNames[titleRanks.indexOf(next)]+'の称号まであと'+(next-count)+'回':'すべての節目に到達しました')+'</p>'+
  rows.map(row).join('')+(other.length?'<h3>冒険の証・記念称号</h3>'+other.map(row).join(''):'')+
  '<button data-close>閉じる</button>';
 document.body.append(d);
 d.addEventListener('close',()=>d.remove());
 d.querySelectorAll('[data-title]').forEach(el=>el.onclick=()=>{if(titleWear(c,el.dataset.title)){d.close();render()}});
 d.querySelector('[data-close]').onclick=()=>d.close();d.showModal();
}
