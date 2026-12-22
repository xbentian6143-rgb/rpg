// Giftale endgame v1. Story indices remain 0..14; append new stages rather than renumbering.
const endgameStoryCount=15,endgameTowerCap=100,endgameDropRate=.05;
const endgameStages=new Map(),endgameMonsters=new Map(),endgameLootSets=[],endgameAuraData=[];
// Keep saved color-valued equipment IDs stable; use separate visual colors for tower regalia.
const endgameTowerModes=[{id:'solo',name:'孤高',label:'ソロ',color:'#b49b76',dark:'#51463d',light:'#e1cfad',legacyColor:'#8bd8f5',legacyDark:'#355779'},{id:'party',name:'共鳴',label:'共闘',color:'#aaa8a2',dark:'#41434a',light:'#e1dbcc',legacyColor:'#e0a0fa',legacyDark:'#604474'}];
const endgameRaidDefs=[
 {key:'fire',name:'灼熱の竜窟',boss:'灼角の焔竜',legacy:'熔獄の焔竜',art:'raid-fire',hue:8,color:'#d34b32',dark:'#76302a',light:'#ffc27d',weak:1,core:0,abilities:['burn'],range:3,hp:16000,atk:285,pattern:4,adds:['炎兵','火蜥蜴'],set:'焔竜',material:['角冠','鱗鎧','翼膜の外套','牙刃','紅玉の首飾り','爪靴'],hint:'火傷と広範囲攻撃。竜は移動してから大技を放つ。狙われたら仲間から離れよう。'},
 {key:'water',name:'深淵海晶の海溝',boss:'深淵の海晶竜',legacy:'深淵の海獣竜',art:'raid-water',hue:205,color:'#358ac7',dark:'#244f80',light:'#b1efff',weak:4,core:1,abilities:['regen'],range:3,hp:14000,atk:255,pattern:3,adds:['月光鳥','海蛇'],set:'海晶竜',material:['珊瑚冠','海晶鱗鎧','大鰭の外套','晶牙杖','深海真珠','鱗爪靴'],hint:'毎行動時に自己再生。治癒役の月光鳥を倒し、回復阻害で押し切ろう。'},
 {key:'wind',name:'翠嵐の空界',boss:'翠嵐の翼獣',legacy:'翠嵐の巨鳥',art:'raid-wind',move:3,hue:142,color:'#48a66d',dark:'#295c4b',light:'#c7f2ac',weak:0,core:2,abilities:['push'],range:3,hp:15000,atk:275,pattern:3,adds:['雷鳥','狼'],set:'翠嵐翼獣',material:['羽角冠','翠羽鎧','大翼の外套','風切羽槍','翠羽の耳飾り','鉤爪靴'],hint:'移動3マス・押し出し。距離と立ち位置を意識しよう。'},
 {key:'earth',name:'地晶岩殻の奈落',boss:'岩殻の地晶竜',legacy:'岩殻の巨人',art:'raid-earth',armor:.7,hue:35,color:'#a77d48',dark:'#594638',light:'#f4d092',weak:2,core:3,abilities:['push'],range:1,hp:19000,atk:320,pattern:4,adds:['石像兵','ゴーレム'],set:'地晶竜',material:['晶岩角冠','地晶殻鎧','鉱鱗の外套','地竜の骨槌','琥珀晶の首飾り','岩爪靴'],hint:'HPが半分より多い間、直接ダメージを30%軽減。防御低下・封印で岩殻を崩せる。'},
 {key:'thunder',name:'轟雷の天蓋',boss:'轟雷の天角獣',legacy:'轟雷の雷獣竜',art:'raid-thunder',hue:49,color:'#d6b63c',dark:'#6e5925',light:'#fff1a0',weak:3,core:4,abilities:['paralyze'],range:4,hp:15500,atk:290,pattern:4,adds:['雷鳥','嵐騎士'],set:'天角獣',material:['雷角冠','雷殻鎧','雷鬣の外套','雷牙槍','雷石の首飾り','雷爪靴'],hint:'遠距離攻撃・麻痺・広範囲攻撃。味方を散開させよう。'}
];
// Both towers use the same ten boss identities and preserve the original stage IDs.
const endgameTowerBosses=[
 {floor:10,boss:'炎角の守塔獣',art:'tower-10',core:0,weak:1,hue:12,color:'#c76838',dark:'#713434',light:'#ffcc7c',range:2,pattern:1,abilities:['burn'],warn:1,hint:'火傷を付与する守護獣。大技は移動後に発動。赤いマスが消えるまで離れよう。'},
 {floor:20,boss:'潮鱗の守塔獣',art:'tower-20',core:1,weak:4,hue:204,color:'#438fbd',dark:'#234868',light:'#b0f2fa',range:2,pattern:1,abilities:['regen'],regen:.015,warn:1,hint:'毎行動時に最大HPの1.5%を再生。回復阻害が有効。'},
 {floor:30,boss:'風羽の守塔獣',art:'tower-30',core:2,weak:0,hue:142,color:'#58a476',dark:'#2d6759',light:'#d4f6bd',range:2,pattern:1,abilities:['push'],move:3,warn:1,hint:'3マス移動と押し出し。間合いを取ろう。'},
 {floor:40,boss:'岩殻の守塔獣',art:'tower-40',core:3,weak:2,hue:35,color:'#a37d52',dark:'#594537',light:'#f6d39b',range:2,pattern:1,abilities:[],armor:.8,warn:1,hint:'HP半分超で直接攻撃を20%軽減。防御低下・封印で解除。'},
 {floor:50,boss:'雷牙の守塔獣',art:'tower-50',core:4,weak:3,hue:48,color:'#c5a63c',dark:'#665229',light:'#fff2a0',range:3,pattern:1,abilities:['paralyze'],warn:2,hint:'遠距離攻撃と麻痺。広い範囲攻撃に備えよう。'},
 {floor:60,boss:'双極の魔獣',art:'tower-60',core:0,weak:1,resistances:[.35,.35,2.4,1,1.8],hue:22,color:'#cf704e',dark:'#523a68',light:'#b5eaff',range:3,pattern:1,abilities:['burn','push'],warn:2,hint:'火・水に強く、風・雷が弱点。火傷と押し出しを使う。'},
 {floor:70,boss:'星喰いの魔竜',art:'tower-70',core:2,weak:0,hue:259,color:'#927bd0',dark:'#35345f',light:'#dce9ff',range:3,pattern:1,abilities:['drain'],warn:2,hint:'攻撃命中時、対象の最大MPの5%を吸収。魔力管理が重要。'},
 {floor:80,boss:'虚影の裁竜',art:'tower-80',core:3,weak:2,hue:285,color:'#7960a6',dark:'#30263f',light:'#e2bcff',range:3,pattern:1,abilities:['push'],armor:.75,warn:2,hint:'HP半分超で直接攻撃を25%軽減。防御低下・封印で解除。'},
 {floor:90,boss:'天輪の聖魔獣',art:'tower-90',core:4,weak:3,hue:44,color:'#d0b979',dark:'#756c86',light:'#fff8db',range:3,pattern:1,abilities:['regen','paralyze'],regen:.02,warn:2,hint:'毎行動時に最大HPの2%を再生し、麻痺も付与する。'},
 {floor:100,boss:'塔覇竜アストラル',art:'tower-100',core:0,weak:1,hue:195,color:'#67b7d2',dark:'#423d73',light:'#f9edb4',range:3,pattern:4,abilities:['drain','push'],armor:.7,warn:2,warningPower:2.5,hint:'最大HP半分超で直接攻撃30%軽減、魔力吸収、押し出し、広範囲の大技。'}
];
function endgameStage(id){return endgameStages.get(id)}
function endgameMonster(n){return endgameMonsters.get(n)}
function endgameBossAbilities(e){return endgameMonster(e.name)?.abilities||[]}
function endgameWarning(e){let m=endgameMonster(e.name);return m?{radius:m.warn??2,delay:1,power:m.warningPower??((m.warn??2)===1?1.8:2.5)}:null}
// High-difficulty enemies retain their core/weakness identities, with stronger
// matchups than most story enemies. Advanced-element profiles follow the theme.
const endgameElementAffinities=[
 {ice:2.4,lava:.35,plant:.6,blast:.8,crystal:1.2},
 {ice:1.8,lava:.6,plant:1.2,poison:.8,sound:1.5},
 {ice:1.5,plant:.8,magnet:1.2,gravity:2.4,sound:1.5},
 {blast:1.8,plant:1.5,crystal:.35,magnet:1.5,sound:1.8,gravity:1.5},
 {ice:1.5,magnet:2.4,crystal:.8,gravity:1.5}
];
function endgameResistance(e,k){
 const m=endgameMonster(e.name);if(!m)return null;
 const core=resistanceCore(k),i=resistanceBasicCores.indexOf(core);
 // Retain legacy identities for in-progress battles; also use the v3 scale.
 if(m.legacy)return i===m.core ? .35 : i===m.weak?2:1;
 if(i<0)return endgameElementAffinities[m.core]?.[core]??1;
 if(m.resistances)return m.resistances[i];
 if(i===m.core)return .35;
 if(i===m.weak)return 2.4;
 return [[1,1,1.2,1.5,.8],[.8,1,1.2,1.5,1],[1,1.2,1,1.5,.8],[.8,1.5,1,1,1.2],[1.2,1.5,.8,1,1]][m.core][i];
}
function endgameDamageFactor(e){let m=endgameMonster(e.name);return m?.armor&&e.hp>e.max/2&&!e.effects?.break?.q&&!e.effects?.seal?m.armor:1}
function endgameTowerReward(mode,floor){return endgameLootSets.find(s=>s.key==='tower-'+mode)?.parts.find(a=>a.floor===floor)}
function endgameAddStage(key,name,floors,xp,meta){let id=D.length;rewards.push(Math.round(xp));D.push([name,rewards.length,floors]);dungeonIds.push(key);endgameStages.set(id,{...meta,id,key,name});return id}
const endgamePartKinds=['hat','outfit','cape','held','accessory','footwear'];
function endgameSet(key,name,colors,names,floors=null){
 let index=endgameLootSets.length,c={key,name,...colors,parts:[]};
 const kinds=floors?['hat','outfit','footwear','cape','accessory','held']:endgamePartKinds;
 for(const [j,slot] of kinds.entries()){
  const kind=slot==='accessory'&&key==='raid-wind'?'earring':slot;
  const v=kind==='outfit'?12+index:kind==='footwear'?(colors.legacyDark||colors.dark):100+index;
  const part={id:key+'-'+kind,kind,v,name:name+'の'+names[j],set:key,floor:floors?.[j]||null};
  if(kind==='footwear'&&!floors)part.legacyId=key+'-shoeColor';
  if(kind==='earring')part.legacyId=key+'-accessory';
  c.parts.push(part);
 }
 endgameLootSets.push(c);return c;
}
function endgameRaidFloors(def){
 const adds=def.adds.map((name,i)=>[name,1800+i*450,120+i*20,i?1:3]);
 const scaled=(i,hp,atk)=>{let a=adds[i];return [a[0],Math.round(a[1]*hp),Math.round(a[2]*atk),a[3]]};
 return [[scaled(0,.75,.85),scaled(1,.75,.85)],[scaled(0,1,1),scaled(1,1,1),scaled(0,.9,1)],[[def.boss,def.hp,def.atk,def.pattern],...adds]];
}
// Retired v62 trials are retained only to finish an already-saved battle.
// Six enemies per floor keep the existing encounter filler from changing the
// line-up. XP is paid by awardBattleKill in the usual 20 / 30 / 50 split.
const endgameRetiredTrials=[
 {key:'guild-trial-swarm',name:'群れを散らせ',rank:'入門',xp:300,
  hint:'小さな魔物が群れで現れる。敵が集まったら、範囲魔法でまとめて狙おう。',
  floors:[
   [['スライム',30,6,0],['スライム',30,6,0],['スライム',30,6,0],['スライム',30,6,0],['ゴブリン',40,10,0],['ゴブリン',40,10,0]],
   [['狼',46,14,0],['狼',46,14,0],['大蜘蛛',52,12,2],['スライム',34,8,0],['スライム',34,8,0],['スライム',34,8,0]],
   [['大蜘蛛',72,18,2],['狼',54,15,0],['狼',54,15,0],['ゴブリン',46,12,0],['ゴブリン',46,12,0],['スライム',38,9,0]]
  ]},
 {key:'guild-trial-reach',name:'間合いの攻防',rank:'初級',xp:450,
  hint:'狼が迫る間に、遠くの敵が狙ってくる。足止めや防御強化で味方を守ろう。',
  floors:[
   [['狼',85,34,0],['狼',85,34,0],['ゴブリン',62,18,0],['ゴブリン',62,18,0],['スライム',36,8,0],['スライム',36,8,0]],
   [['狼',95,36,0],['狼',95,36,0],['炎兵',95,28,3],['大蜘蛛',60,14,2],['ゴブリン',56,15,0],['スライム',40,9,0]],
   [['海蛇',155,44,2],['狼',90,34,0],['雷鳥',95,25,0],['ゴブリン',60,18,0],['ゴブリン',60,18,0],['スライム',46,10,0]]
  ]},
 {key:'guild-trial-endurance',name:'持久の試練',rank:'中級',xp:650,
  hint:'階ごとに敵の弱点が変わる。三人で属性を使い分け、MPを温存しよう。',
  floors:[
   [['炎兵',145,31,3],['火蜥蜴',122,26,0],['火蜥蜴',122,26,0],['大蜘蛛',74,17,2],['スライム',54,12,0],['スライム',54,12,0]],
   [['海蛇',188,42,2],['水精',138,27,0],['水精',138,27,0],['ゴブリン',78,21,0],['大蜘蛛',70,17,2],['スライム',50,11,0]],
   [['嵐騎士',265,46,3],['雷鳥',134,27,0],['雷鳥',134,27,0],['狼',82,22,0],['狼',82,22,0],['大蜘蛛',78,21,2]]
  ]}
];
function endgameInstall(){
 if(endgameStages.size)return;
 if(D.length!==endgameStoryCount||dungeonIds.length!==endgameStoryCount||rewards.length!==16)throw Error('invalid story base');
 for(let mode of endgameTowerModes){
  endgameSet('tower-'+mode.id,mode.name+'の塔守',{color:mode.color,dark:mode.dark,light:mode.light,legacyColor:mode.legacyColor,legacyDark:mode.legacyDark},['兜','戦衣','足元','外套','勲章','塔杖'],[10,30,40,60,70,90]);
  for(let [j,floor] of [20,50,100].entries())endgameAuraData.push({id:67+endgameAuraData.length,mode:mode.id,floor,tier:j+1,name:mode.name+'の塔・'+['踏破者','征服者','頂天'][j],color:mode.color,light:mode.light});
  let prev=null;
  for(let block=0;block<endgameTowerCap/10;block++){
   for(let offset of [1,4,7,10]){
    let first=block*10+offset,last=offset===10?first:first+2,boss=offset===10,modeFactor=mode.id==='solo'?1:2.65;
    let floors=[];
    for(let floor=first;floor<=last;floor++){
     let scale=(1+floor*.047)**2,baseHp=Math.round(85*scale),baseAtk=Math.round(20+floor*2.25);
     if(boss){
      let def=endgameTowerBosses[block],name=def.boss;
      endgameMonsters.set(name,def);
      // Legacy in-progress saves retain their former enemy name and former resistance profile.
      let oldCore=(block+1)%5,oldName=mode.name+'の'+['炎','水','風','岩','雷'][oldCore]+(floor===100?'天帝竜':floor>=50?'守護竜':'守護者')+'・'+floor;
      endgameMonsters.set(oldName,{...def,core:oldCore,weak:[1,4,0,2,3][oldCore],legacy:true});
      floors.push([[name,Math.round(baseHp*(floor===100?7.5:3.8)*modeFactor),Math.round(baseAtk*(floor===100?1.42:1.13)*(mode.id==='party'?1.1:1)),def.pattern]]);

     }else{
      // The solo tower adds its second elite at 41F. Phase in the
      // combined ATK over two blocks, leaving standalone boss floors intact.
      if(mode.id==='solo'&&floor>=41&&floor<61)baseAtk*=.64+.018*(floor-41);
      let pool=['ゴーレム','狼','影蜘蛛','炎兵','雷鳥','海蛇','黒騎士','魔導兵','星狼','虚空竜'];
      let n=mode.id==='solo'?(floor<40?1:2):floor<25?2:floor<65?3:4;
      floors.push(Array.from({length:n},(_,i)=>[pool[(block*2+floor+i*3)%pool.length],Math.round(baseHp*(1+i*.16)*(mode.id==='party'?1.12:1)),Math.round(baseAtk*(1+i*.035)),i%2?3:0]));
     }
    }
    let key='tower-'+mode.id+'-'+String(last).padStart(3,'0'),label='無限の塔・'+mode.label+' '+(boss?last+'階':first+'〜'+last+'階');
    let id=endgameAddStage(key,label,floors,(boss?1.1:1.4)*(120+last*65)*(mode.id==='party'?1.25:1),{type:'tower',mode:mode.id,first,last,boss,prev,partyMax:mode.id==='solo'?1:3,coop:mode.id==='party'});
    prev=dungeonIds[id];
   }
  }
 }
 for(let def of endgameRaidDefs){
  endgameMonsters.set(def.boss,def);endgameMonsters.set(def.legacy,{...def,legacy:true});
  endgameSet('raid-'+def.key,def.set,{color:def.color,dark:def.dark,light:def.light},def.material);
  endgameAddStage('raid-'+def.key,def.name,endgameRaidFloors(def),8000,{type:'raid',raid:def.key,boss:true,partyMax:3,coop:true,hint:def.hint,layoutVersion:2});
 }
 // Append only, keeping saved dungeon indices, reward slots and keys intact.
 for(let [i,t] of endgameRetiredTrials.entries()){
  endgameAddStage(t.key,t.name,t.floors,t.xp,{type:'trial',mode:'trial',boss:false,partyMax:3,rank:t.rank,hint:t.hint,prev:endgameRetiredTrials[i-1]?.key,retired:true});
 }
}
endgameInstall();
function endgamePartyMin(id){
 let m=endgameStage(id);
 if(!m)return chapterSize(id)-1;
 return m.partyMax-1;
}
function endgamePartyValid(id,n){return Number.isInteger(n)&&n>=endgamePartyMin(id)&&n<=chapterSize(id)-1}
function endgameAvailable(id,owner=p){
 let m=endgameStage(id);if(!m)return false;
 let records=owner.records||{};
 if(m.retired)return false;
 if(m.type==='tower')return !!records[dungeonIds[m.mode==='solo'?2:4]]&&(!m.prev||!!records[m.prev]);
 if(m.type==='special')return !!records[m.unlockAfter||'sky-tower']&&(!m.prev||!!records[m.prev]);
 return m.type==='raid'&&!!records[dungeonIds[endgameStoryCount-1]];
}
function endgameAuraUnlocked(owner){return endgameAuraData.filter(a=>owner.records?.['tower-'+a.mode+'-'+String(a.floor).padStart(3,'0')]).map(a=>a.id)}
function endgameLootOwned(owner,part){
 if(part.floor){
  // Old saves may only have the 80F leggings record. It unlocks the same 40F pair.
  return !!(owner.records?.[part.set+'-'+String(part.floor).padStart(3,'0')]||
    (part.kind==='footwear'&&owner.records?.[part.set+'-080']));
 }
 const loot=owner.endgameLoot;
 return !!(loot?.includes(part.id)||(part.legacyId&&loot?.includes(part.legacyId)));
}
function endgamePart(kind,v){return endgameLootSets.flatMap(s=>s.parts).find(p=>p.kind===kind&&p.v===v)}
function endgameOwnedParts(kind,owner=p){return endgameLootSets.flatMap(s=>s.parts).filter(a=>a.kind===kind&&endgameLootOwned(owner,a))}
function endgameEquipmentColor(kind,v){
 if(typeof v!=='string'||!['footwear','legColor','shoeColor'].includes(kind))return v;
 const set=endgameLootSets.find(s=>(kind==='legColor'&&s.legacyColor===v)||
   s.parts.some(a=>a.kind==='footwear'&&a.v===v));
 return set?(kind==='legColor'?set.color:set.dark):v;
}
function endgameOutfits(){return endgameLootSets.map(s=>[s.parts.find(a=>a.kind==='outfit').name,2,s.dark,s.light])}
function endgameReward(owner,id,random=Math.random){
 let m=endgameStage(id);if(!m||!['tower','raid'].includes(m.type))return [];
 let record=owner.records?.[m.key];if(!record)return [];
 if(m.type==='tower'){
  if(record.count!==1||!m.boss)return [];
  let a=endgameAuraData.find(a=>a.mode===m.mode&&a.floor===m.last),item=endgameTowerReward(m.mode,m.last);
  if(item?.kind==='footwear'&&owner.records?.[item.set+'-080'])return [];
  return a?[a.name+'（オーラ）を獲得！']:item?[item.name+' を獲得！']:[];
 }
 let set=endgameLootSets.find(s=>s.key===m.key),pool=set.parts.filter(a=>!endgameLootOwned(owner,a));
 if(!pool.length)return ['限定装備は全種類入手済みです。'];
 if(record.count!==1&&random()>=endgameDropRate)return ['今回は限定装備のドロップなし。'];
 let item=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];(owner.endgameLoot??=[]).push(item.id);
 return [item.name+' を獲得！'+(pool.length===1?'　シリーズコンプリート！':'')];
}
function endgameAuraArt(id,R,P,v){let a=endgameAuraData.find(x=>x.id===id);if(!a)return false;v.push('<g class="'+(a.tier===3?'aura-grand':'aura-float')+'">');let points=[[1,10],[46,14],[3,44],[45,50],[8,3],[40,3],[0,29],[48,31],[18,56],[30,56],[7,53],[41,54]];for(let [x,y] of points.slice(0,a.tier*4)){P(x+','+(y-4)+' '+(x+3)+','+y+' '+x+','+(y+4)+' '+(x-3)+','+y,a.color);R(x,y,1,1,a.light)}if(a.tier>=2)v.push('<ellipse cx="24" cy="43" rx="27" ry="13" fill="none" stroke="'+a.color+'" stroke-width="1.5" stroke-dasharray="7 3"/>');if(a.tier===3){P('1,5 11,26 4,22 12,47 2,37 -3,19',a.color);P('47,5 37,26 44,22 36,47 46,37 51,19',a.color)}v.push('</g>');return true}
function endgameCape(a,R,P){let part=endgamePart('cape',a.cape);if(!part)return false;let s=endgameLootSets.find(s=>s.key===part.set),o='#292631',c=s.color,d=s.dark,l=s.light;
 if(s.key==='raid-wind'){for(let sign of [-1,1]){let f=x=>24+sign*x;P(f(8)+',26 '+f(24)+',21 '+f(20)+',37 '+f(10)+',53 '+f(5)+',44',o);for(let n=0;n<4;n++)P(f(8+n*3)+','+(28+n*3)+' '+f(21-n)+','+(24+n*5)+' '+f(11+n)+','+(40+n*3),n%2?l:c)}}
 else if(s.key==='raid-water'){P('13,25 35,25 46,43 38,53 29,48 24,56 19,48 10,53 2,43',o);P('15,27 33,27 43,43 37,50 29,45 24,52 19,45 11,50 5,43',d);for(let x of [9,17,31,39])P(x+',31 '+(x+3)+',44 '+x+',49 '+(x-2)+',42',l)}
 else if(s.key==='raid-earth'){P('12,24 36,24 44,48 35,53 13,53 4,48',o);for(let y of [28,35,42])for(let x of [11,21,31]){P(x+','+y+' '+(x+5)+','+(y-3)+' '+(x+9)+','+y+' '+(x+7)+','+(y+6)+' '+(x+1)+','+(y+6),c);R(x+2,y,4,2,l)}}
 else {P('12,24 36,24 45,48 37,51 30,47 24,53 18,47 11,51 3,48',o);P('14,26 34,26 42,47 37,49 30,44 24,50 18,44 11,49 6,47',d);for(let x of [13,24,35])P(x+',29 '+(x+3)+',42 '+x+',47 '+(x-2)+',42',c);if(s.key==='raid-thunder')for(let x of [9,33])P(x+',28 '+(x+6)+',36 '+(x+1)+',38 '+(x+7)+',48 '+(x-1)+',39 '+(x+3)+',36',l)}
 return true;
}
function endgameAvatarGear(a,R,P){let o='#292631';for(let kind of ['outfit','hat','accessory','earring','held']){
 let v=kind==='earring'?(a.earring||(a.accessory===104?104:0)):a[kind];
 let part=endgamePart(kind,v);if(!part)continue;let s=endgameLootSets.find(s=>s.key===part.set),c=s.color,l=s.light,d=s.dark,key=s.key,raid=key.startsWith('raid-');
 if(kind==='outfit'){
  for(let x of [11,30]){P(x+',27 '+(x+8)+',26 '+(x+9)+',34 '+(x+3)+',37 '+(x-2)+',32',o);P(x+',28 '+(x+7)+',27 '+(x+7)+',33 '+(x+2)+',35',c)}
  for(let y of [34,38,42]){if(key==='raid-earth'){R(16,y,16,3,c);R(20,y,8,1,l)}else if(key==='raid-wind'){P('15,'+y+' 24,'+(y+3)+' 33,'+y+' 24,'+(y+5),c)}else{for(let x of [17,23,29]){P(x+','+y+' '+(x+5)+','+y+' '+(x+2)+','+(y+4),c);R(x+2,y,1,1,l)}}}
 }
 if(kind==='hat'){
  P('10,13 8,4 14,7 18,2 24,6 30,2 34,7 40,4 38,12 32,15 16,15',o);P('12,12 11,7 15,10 19,5 24,9 29,5 33,10 37,7 36,12 31,14 17,14',c);R(22,9,4,4,l);
  if(key==='raid-fire'){P('12,10 5,0 8,12 14,14',l);P('36,10 43,0 40,12 34,14',l)}
  if(key==='raid-water'){for(let x of [12,32]){R(x,1,3,9,c);R(x-3,4,8,2,l);R(x+1,0,1,4,l)}}
  if(key==='raid-wind'){P('13,12 1,0 7,1 17,10',l);P('35,12 47,0 41,1 31,10',l);P('24,7 19,-2 24,0 29,-2',c)}
  if(key==='raid-earth'){P('9,14 7,5 13,1 19,6 18,12',d);P('30,12 29,6 35,1 41,5 39,14',d);R(10,5,5,3,l);R(33,5,5,3,l)}
  if(key==='raid-thunder'){P('10,13 8,1 16,5 12,6 18,13',l);P('38,13 40,1 32,5 36,6 30,13',l)}
 }
 if(kind==='accessory'){P('18,27 24,33 30,27 29,31 24,36 19,31',l);R(22,31,4,4,c);R(23,32,2,2,l)}
 if(kind==='earring'){for(const x of [11,35]){R(x,21,2,5,c);R(x,21,2,1,l);R(x,25,1,2,l)}}
 if(kind==='held'){
  if(key==='raid-fire'){P('42,1 48,9 46,24 41,40 37,40 39,25 35,19 39,20',o);P('42,5 45,10 43,25 39,36 41,18',l);R(35,39,12,3,c);R(40,42,3,9,d)}
  else if(key==='raid-earth'){R(41,18,4,37,o);R(42,20,2,33,d);P('34,5 48,4 51,9 49,19 35,20 32,14',o);P('35,7 47,6 48,17 36,17',c);R(37,8,8,3,l)}
  else if(key==='raid-wind'||key==='raid-thunder'){R(41,13,3,42,o);R(42,15,1,39,d);P(key==='raid-thunder'?'44,-1 36,12 43,10 38,22 49,9 43,11':'43,0 49,12 43,23 37,12',l);R(39,14,8,2,c)}
  else {R(41,16,3,39,o);R(42,19,1,33,d);P('42,1 49,8 46,18 42,22 36,15 36,8',o);P('42,4 46,9 44,17 42,19 38,14 39,8',c);R(41,8,2,6,l);if(raid)P('37,13 32,8 34,17 40,21',l)}
 }
 }}
function endgameRaidCollection(m){let set=endgameLootSets.find(s=>s.key===m.key);if(!set)return '';let a={...playerAvatar(),hat:0,cape:0,accessory:0,earring:0,held:0,aura:0,...Object.fromEntries(set.parts.map(part=>[part.kind,part.v]))};return '<details><summary>限定装備・全'+set.parts.length+'種を見る</summary><div style="max-width:110px;margin:auto">'+avatarSVG(a)+'</div>'+set.parts.map(part=>'<p style="font-size:12px;margin:4px 0">'+(endgameLootOwned(p,part)?'✓ ':'□ ')+esc(part.name)+'</p>').join('')+'<p class="muted">プレビュー（能力変化なし）</p></details>'}
var endgameTab='story';
const endgameTabs=[['story','物語'],['solo','塔・ソロ'],['party','塔・共闘'],['raid','高難度']];
// Special dungeons join the same navigation and co-op editor when content is registered.
function endgameVisibleTabs(){return [...endgameTabs,...([...endgameStages.values()].some(m=>m.type==='special'&&!m.retired)?[['special','特別']]:[])]}
function endgameTabSet(t){if(!endgameVisibleTabs().some(([key])=>key===t))return;endgameTab=t;render()}
function endgameNav(){return '<div class="store-tabs" style="grid-template-columns:repeat('+endgameVisibleTabs().length+',minmax(0,1fr))">'+endgameVisibleTabs().map(([k,n])=>'<button class="'+(endgameTab===k?'chosen':'')+'" onclick="endgameTabSet(\''+k+'\')">'+n+'</button>').join('')+'</div>'}
function endgameRewardPreview(m){if(m.type==='raid'){if(!p.records?.[m.key])return '<small class="muted">ドロップ報酬：？？？</small>';let s=endgameLootSets.find(s=>s.key===m.key);if(!s)return '';return '<small class="muted">ドロップ報酬：'+esc(s.name)+'装備 '+s.parts.filter(a=>endgameLootOwned(p,a)).length+'/'+s.parts.length+'</small>'+endgameRaidCollection(m)}if(!m.boss)return '';let a=endgameAuraData.find(a=>a.mode===m.mode&&a.floor===m.last),item=endgameTowerReward(m.mode,m.last);if(!a&&!item)return '';return '<small class="muted">初回報酬：'+((item?endgameLootOwned(p,item):p.records?.[m.key])?esc(a?a.name+'（オーラ）':item.name):'？？？')+'</small>'}
function endgameBossPreview(m){
 let floors=D[m.id][2],name=floors[floors.length-1][0][0],def=endgameMonster(name);
 return '<div style="max-width:132px;margin:6px auto">'+monsterArt(name)+'</div><strong style="display:block;text-align:center;font-size:13px">'+esc(name)+'</strong><p style="font-size:12px">'+esc(def?.hint||m.hint||'')+'</p>';
}
function endgameExploration(){
 if(endgameTab==='trial')endgameTab='party';
 if(endgameTab==='special'){
  const cards=[...endgameStages.values()].filter(m=>m.type==='special'&&!m.retired).map(m=>{
   const r=p.records?.[m.key],available=endgameAvailable(m.id);
   return giftaleDungeonCard(r,available,'<strong>'+esc(m.name)+'</strong><p>'+esc(m.hint||'')+'</p>'+btn(r?'再挑戦':'挑戦','start('+m.id+')',!available||!p.learningDeck.length));
  });
  return '<h2>特別ダンジョン</h2><div class="dungeon-grid">'+(cards.join('')||'<p>現在挑戦できる特別ダンジョンはありません。</p>')+'</div>';
 }
 let mode=endgameTab,stages=[...endgameStages.values()].filter(m=>mode==='raid'?m.type==='raid':m.type==='tower'&&m.mode===mode);
 let top=mode==='raid'?'<h2>常設・超高難度</h2><p class="muted">ストーリークリアで解放。推奨Lv.45以上・主人公を含む3人・全3階層。HP・MPを管理しながら最深部のボスに挑もう。</p>':'<h2>無限の塔・'+(mode==='solo'?'ソロ':'共闘')+'</h2><p class="muted">'+(mode==='solo'?'第1章クリアで解放。1人限定。':'2-2クリアで解放。主人公と仲間・冒険者から選んだ2人で上層を目指そう。')+' 到達 '+Math.max(0,...stages.filter(m=>p.records?.[m.key]).map(m=>m.last))+' / '+endgameTowerCap+'階</p>';
 let card=m=>{let r=p.records?.[m.key],available=endgameAvailable(m.id);let legacy=m.type==='raid'&&r&&!r.raidV2;return giftaleDungeonCard(r,available,'<strong>'+esc(m.type==='raid'?m.name:m.first===m.last?m.last+'階・ボス':m.first+'〜'+m.last+'階')+'</strong><p class="muted">'+(r?legacy?'旧1階層版 攻略済み '+r.count+'回 / 3階層版 未攻略':m.type==='raid'?'攻略済み '+r.count+'回 / 3階層 最低Lv.'+r.raidV2.level+' / 最短'+r.raidV2.turn+'ターン':'攻略済み '+r.count+'回 / 最低Lv.'+r.level+' / 最短'+r.turn+'ターン':available?'未攻略':'未解放')+'</p>'+(m.boss?endgameBossPreview(m):'')+endgameRewardPreview(m)+btn(r?'再挑戦':'挑戦','start('+m.id+')',!available||!p.learningDeck.length),legacy)};
 if(mode==='raid')return top+'<div class="dungeon-grid">'+stages.map(card).join('')+'</div>';
 return top+Array.from({length:endgameTowerCap/10},(_,i)=>{let group=stages.filter(m=>Math.ceil(m.last/10)===i+1),current=group.some(m=>endgameAvailable(m.id)&&!p.records?.[m.key]);let done=group.filter(m=>p.records?.[m.key]).length,state=done===group.length?'complete':current?'current':'locked',status=done===group.length?'踏破済み':current?'挑戦可能':'未解放';return '<details class="tower-group '+state+'" '+(current?'open':'')+'><summary class="tower-summary"><span class="tower-floor-badge">'+String((i+1)*10).padStart(2,'0')+'<small>F</small></span><span class="tower-group-main"><strong>'+((i*10)+1)+'〜'+((i+1)*10)+'階</strong><span class="tower-progress">'+group.map(m=>'<i class="'+(p.records?.[m.key]?'cleared':endgameAvailable(m.id)?'available':'')+'"></i>').join('')+'</span><small>'+done+'/'+group.length+' ステージ攻略</small></span><span class="tower-status">'+status+'</span><span class="tower-chevron" aria-hidden="true"></span></summary><div class="dungeon-grid tower-group-content">'+group.map(card).join('')+'</div></details>'}).join('');
}
