// Titles are cosmetic, permanent discoveries. IDs are stable.
const titleElements=[['fire','紅蓮'],['water','蒼海'],['wind','疾風'],['earth','大地'],['thunder','迅雷'],['ice','氷晶'],['light','曙光'],['dark','常闇'],['blast','爆裂'],['lava','熔岩'],['plant','翠葉'],['poison','紫毒'],['crystal','晶輝'],['magnet','磁界'],['sound','響鳴'],['gravity','重界'],['time','刻限'],['space','星界'],['life','生命'],['void','虚無']];
// V2: permanent style discoveries, based on cumulative recorded magic casts.
const titleRatio=(a,b)=>b>0?a/b:0;
const titleElementNames=Object.fromEntries(titleElements);
const titlePairKey=(a,b)=>[a,b].sort().join('-');
const titlePairNames=Object.fromEntries([
 ['fire','water','蒼炎'],['fire','wind','焔嵐'],['fire','earth','焦土'],['fire','thunder','雷焔'],['fire','ice','氷焔'],['fire','plant','燎原'],['fire','light','陽炎'],['fire','dark','冥焔'],['fire','lava','灼熱'],
 ['water','wind','蒼嵐'],['water','earth','水脈'],['water','thunder','蒼雷'],['water','ice','氷海'],['water','plant','翠泉'],['water','light','光潮'],['water','dark','冥海'],
 ['wind','earth','砂嵐'],['wind','thunder','雷嵐'],['wind','ice','吹雪'],['wind','plant','翠風'],['wind','sound','風鳴'],['earth','thunder','鳴動'],['earth','plant','豊穣'],['earth','crystal','晶岩'],
 ['thunder','plant','翠雷'],['thunder','magnet','雷磁'],['thunder','light','天光雷'],['thunder','dark','黒雷'],['thunder','sound','鳴雷'],['thunder','ice','氷雷'],['light','dark','黎明'],['light','life','聖樹'],['plant','life','生命樹'],['plant','poison','毒華'],['plant','crystal','晶華'],['magnet','gravity','星引'],['time','space','時空'],['time','gravity','時重'],['space','void','虚空'],['life','void','生滅'],['ice','lava','氷熔'],['sound','crystal','晶響']
].map(([a,b,n])=>[titlePairKey(a,b),n]));
function titlePairName(a,b){return titlePairNames[titlePairKey(a,b)]||titleElementNames[a]+'と'+titleElementNames[b]}
function titleContext(c){
 const s=c.achievementStats?.styleV1||{totals:{},byCore:{},casts:[]},t=s.totals||{},total=t.casts||0;
 const elements=titleElements.map(([k])=>({k,n:s.byCore?.[k]?.casts||0,d:Math.max(0,s.byCore?.[k]?.damage||0)})),elementUses=elements.reduce((n,v)=>n+v.n,0),elementDamage=elements.reduce((n,v)=>n+v.d,0);
 const share=k=>{let v=elements.find(e=>e.k===k);if(!v)return 0;let r=titleRatio(v.n,elementUses);return elementDamage>0?(r+v.d/elementDamage)/2:r};
 const ranked=elements.map(v=>({...v,share:share(v.k)})).sort((a,b)=>b.share-a.share||b.n-a.n||a.k.localeCompare(b.k));
 const attackArea=titleElements.reduce((n,[k])=>n+(s.byCore?.[k]?.area||0),0),top=ranked[0],next=ranked[1],metrics=styleTitleMetrics(s);
 return {s,t,total,elementUses,attackArea,ranked,share,top,next,metrics,elemental:titleRatio(elementUses,total)>=.5,
  dominant:k=>top.k===k&&top.share>next.share,
  core:k=>s.byCore?.[k]||{},
  event:(k,flag)=>titleRatio(metrics.byCore?.[k]?.[flag]||0,s.byCore?.[k]?.casts||0),
  rate:flag=>titleRatio(metrics.totals?.[flag]||0,total)};
}
// V4: one introductory title, followed by attribute identity and combat style.
const titleNumerals=['','一','二','三','四','五','六','七','八','九','十'];
const titleStyles=[
 {id:'single',names:['狩人','狙撃手','必殺者'],score:x=>x.attackShare>=.5?x.singleScore:0,limits:[.65,.65,.65]},
 {id:'area',names:['術師','殲滅者','覇者'],score:x=>x.attackShare>=.5?x.areaScore:0,limits:[.65,.65,.65]},
 {id:'balanced',names:['戦術師','戦術家','戦略家'],score:x=>x.attackShare>=.5&&x.singleScore>.35+1e-10&&x.areaScore>.35+1e-10&&x.singleCastRate>=.25&&x.areaCastRate>=.25?Math.min(x.singleScore,x.areaScore):0,limits:[.35,.35,.35]},
 {id:'heavy',names:['戦士','破壊者','破壊神'],score:x=>x.attackShare>=.5?x.attackEvent('heavy'):0,limits:[.35,.35,.35]},
 {id:'control',names:['軍師','策謀者','支配者'],score:x=>x.rate('control'),limits:[.2,.2,.2]},
 {id:'heal',names:['癒し手','聖騎士','聖者'],score:x=>x.rate('heal'),limits:[.15,.15,.15]},
 {id:'guard',names:['守護者','城塞','守護神'],score:x=>x.rate('defend'),limits:[.15,.15,.15],extra:x=>(x.t.magicDefensePrevented||0)>0},
 {id:'support',names:['導き手','導師','賢者'],score:x=>x.rate('boostSupport'),limits:[.15,.15,.15]},
 {id:'efficient',names:['魔巧師','精巧師','大賢者'],score:x=>x.attackShare>=.5?x.attackEvent('efficientAttack'):0,limits:[.6,.6,.6]},
 {id:'finish',names:['討伐者','処刑者','死神'],score:x=>x.attackShare>=.5?x.attackEvent('killAttack'):0,limits:[.35,.35,.35]},
 {id:'position',names:['操術師','操縦者','調律者'],score:x=>x.rate('position'),limits:[.15,.15,.15]}
];
// One identity at any moment. Evaluate the broadest qualifying multi-element style first.
const titlePaletteRules=[
 [3,15,65,100],[4,12,70,100],[5,10,70,100],[6,8,70,100],
 [7,8,70,300],[8,7,70,300],[9,6,70,300],[10,5,70,1000]
];
function titlePrefixes(){
 let out=titleElements.map(([id,name])=>({id:'element-'+id,name,min:100}));
 for(let i=0;i<titleElements.length;i++)for(let j=i+1;j<titleElements.length;j++){
  let a=titleElements[i][0],b=titleElements[j][0];out.push({id:'pair-'+titlePairKey(a,b),name:titlePairName(a,b),min:100});
 }
 for(let [n,,,min] of titlePaletteRules)out.push({id:'palette-'+n,name:titleNumerals[n]+'彩',min});
 out.push({id:'arts',name:'術理',min:100});
 return out;
}
function titleIdentity(x){
 if(!x.total)return null;
 if(!x.elemental)return 'arts';
 const {ranked,elementUses}=x;
 if(!elementUses)return null;
 const top=ranked[0],next=ranked[1],atLeast=(v,p)=>100*v+1e-8>=p;
 for(let [n,each,sum,min] of [...titlePaletteRules].reverse()){
  if(x.total>=min&&atLeast(ranked[n-1].share,each)&&atLeast(ranked.slice(0,n).reduce((a,b)=>a+b.share,0),sum))return 'palette-'+n;
 }
 if(atLeast(next.share,20)&&atLeast(top.share+next.share,55))return 'pair-'+titlePairKey(top.k,next.k);
 if(atLeast(top.share,45)&&!atLeast(next.share,25)&&top.share>next.share)return 'element-'+top.k;
 return null;
}
// The first title is a permanent snapshot of the first 30 recorded casts.
const titleIntroRules=[
 ['heal','癒し手',x=>x.rate('heal')>=.10],
 ['guard','守護者',x=>x.rate('defend')>=.15],
 ['support','導き手',x=>x.rate('boostSupport')>=.15],
 ['position','操術師',x=>x.rate('position')>=.15],
 ['single','狩人',x=>x.attackShare>=.5&&x.singleScore>=.65-1e-10],
 ['control','軍師',x=>x.rate('control')>=.20],
 ['area','術師',x=>x.attackShare>=.5&&x.areaScore>=.65-1e-10],
 ['efficient','魔巧師',x=>x.attackShare>=.5&&x.attackEvent('efficientAttack')>=.60],
 ['finish','討伐者',x=>x.attackShare>=.5&&x.attackEvent('killAttack')>=.50],
 ['general','魔道士',()=>true]
];
function titleIntroContext(c,x){
 const s=x.s,casts=s.casts||[];
 // A truncated old history cannot reconstruct the first 30; use actual lifetime data instead.
 if(casts.length!==x.total||casts.length<30)return x;
 const sample={totals:{},byCore:{},casts:casts.slice(0,30),runs:[]};
 for(let e of sample.casts){
  const {core,form,shape,effect,...n}=e;
  styleSum(sample.totals,{...n,casts:1});
  styleSum(sample.byCore[core]??={}, {...n,casts:1});
 }
 return titleStyleContext({achievementStats:{styleV1:sample}});
}
function titleStyleContext(c){
 let x=titleContext(c),attack=x.t.attack||0,mt=x.metrics.totals||{},m=styleAttackDamage(x.s),observed=m.singleCasts+m.areaCasts,damage=m.singleDamage+m.areaDamage;
 const areaCastRate=observed?m.areaCasts/observed:titleRatio(x.attackArea,attack),singleCastRate=observed?m.singleCasts/observed:attack?1-areaCastRate:0;
 const areaScore=damage>0?(areaCastRate+m.areaDamage/damage)/2:areaCastRate,singleScore=damage>0?(singleCastRate+m.singleDamage/damage)/2:singleCastRate;
 return {...x,attackShare:titleRatio(attack,x.total),areaRate:areaCastRate,areaCastRate,singleCastRate,areaScore,singleScore,
  attackEvent:key=>titleRatio(mt[key]||0,attack),
  multiRate:titleRatio(x.t.multiHit||0,attack),multiKillRate:titleRatio(x.t.multiKill||0,attack)};
}
const titleGrades=[100,300,1000];
const titleSpecials=[
 {id:'sacrifice',name:'命を燃やす者',min:300,test:x=>x.rate('sacrifice')>=.25},
 {id:'survivor',name:'不屈の魔道士',min:500,test:x=>titleRatio(x.t.lowHpWins||0,x.t.winningRuns||0)>=.4},
 {id:'mana',name:'魔力の循環者',min:300,test:x=>x.rate('mana')>=.25},
 {id:'ally-healer',name:'命の導き手',min:500,test:x=>x.rate('allyHeal')>=.35},
 {id:'art-master',name:'万術の賢者',min:1000,test:x=>1-x.attackShare>=.6&&x.rate('effectiveArt')>=.5}
];
var titleCatalogCache;
const giftaleBondTitles=[['story','はじまりの三人',0],['tower50','変わらぬ絆',50],['tower100','伝説の一行',100],['raids','運命を共にする者',100],['friends','遍歴の冒険者',100],['ally','百戦の盟友',100]];
function titleCatalog(){
 if(titleCatalogCache)return titleCatalogCache;
 const out=titleIntroRules.map(([id,name])=>({id:'v4-intro-'+id,name,min:30}));
 for(let prefix of titlePrefixes()){
  for(let style of titleStyles)for(let i=0;i<titleGrades.length;i++)out.push({id:'v4-'+prefix.id+'-'+style.id+'-'+i,name:prefix.name+'の'+style.names[i],min:Math.max(prefix.min,titleGrades[i])});
 }
 for(let d of titleSpecials)out.push({...d,id:'v4-special-'+d.id});
 for(let [id,name,min] of giftaleBondTitles)out.push({id:'bond-'+id,name,min});out.push({id:'tutorial-original-traveler',name:'原初の旅人',min:0});out.push({id:'beta-dawn-pioneer',name:'黎明の開拓者',min:5001,limited:true});return titleCatalogCache=out;
}
var titleLookupCache;
function titleLookup(){return titleLookupCache??=new Map(titleCatalog().map(d=>[d.id,d]))}
function titleMigrate(c){
 if(c.titleSchemaVersion===4)return false;
 // One-time dev rebalance: discard obsolete V3 titles, never change gameplay or cast records.
 c.titleUnlocked=c.dawnRewardV1?.earned?['beta-dawn-pioneer']:[];c.titleEquipped=c.titleUnlocked.includes(c.titleEquipped)?c.titleEquipped:'';c.titleSchemaVersion=4;return true;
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
 const x=titleStyleContext(c),owned=c.titleUnlocked??=[],messages=[],identity=titleIdentity(x);
 const award=id=>{let d=titleLookup().get(id);if(d&&x.total>=d.min&&!owned.includes(id)){owned.push(id);messages.push(d.name)}};
 if(x.total>=30&&!owned.some(id=>id.startsWith('v4-intro-'))){
  const snapshot=titleIntroContext(c,x),intro=titleIntroRules.find(d=>d[2](snapshot));
  award('v4-intro-'+intro[0]);
 }
 if(identity&&x.total>=100){
  for(let i=0;i<titleGrades.length;i++){
   if(x.total<titleGrades[i])continue;
   const candidates=titleStyles.map((s,order)=>({s,order,value:s.score(x)})).filter(a=>a.value+1e-10>=a.s.limits[i]&&(!a.s.extra||a.s.extra(x,i))).sort((a,b)=>b.value/b.s.limits[i]-a.value/a.s.limits[i]||a.order-b.order);
   // Award the attack-form identity and the strongest other combat style independently.
   const attackStyle=candidates.find(a=>['single','area','balanced'].includes(a.s.id)),otherStyle=candidates.find(a=>!['single','area','balanced'].includes(a.s.id));
   for(let a of [attackStyle,otherStyle])if(a)award('v4-'+identity+'-'+a.s.id+'-'+i);
  }
 }
 for(let d of titleSpecials)if(x.total>=d.min&&d.test(x))award('v4-special-'+d.id);
 const traveler=giftaleGrantBetaTraveler(c);if(traveler)messages.push(traveler.name);
 let a=c.bondAchievements||{},f=Object.values(a.friends||{});for(let [id,ok] of [['story',a.story],['tower50',a.tower>=50],['tower100',a.tower>=100],['raids',a.raids?.length>=5],['friends',f.length>=10],['ally',f.some(n=>n>=100)]]){let key='bond-'+id;if(ok&&!owned.includes(key)){owned.push(key);messages.push(titleLookup().get(key).name)}}return messages;
}
function titleDiscover(){let cards=[];for(let c of [p,...roster()]){let before=new Set(c.titleSchemaVersion===4?c.titleUnlocked||[]:[]);titleDiscoverFor(c);for(let id of c.titleUnlocked||[]){if(before.has(id))continue;let t=titleLookup().get(id);if(t)cards.push({kind:'title',titleId:id,name:t.name,owner:c===p?giftalePlayerName(p.avatarName):c.name,rare:t.min>=300||id.startsWith('bond-'),description:giftaleTitleDescription(t),sub:id.startsWith('bond-')?'冒険の証':'戦い方の証'})}}return cards}
function giftaleTitleDescription(t){if(t.id==='tutorial-original-traveler')return 'Giftaleの黎明期を共に歩んだ、原初のプレイヤーにのみ贈られるβテスト限定の称号。';if(t.id==='beta-dawn-pioneer')return '黎明期の世界で、世界樹の頂に到達した冒険者だけに贈られるβテスト限定の称号。';let id=t.id,style=titleStyles.find(s=>id.startsWith('v4-intro-'+s.id)||new RegExp('-'+s.id+'-[012]$').test(id)),desc={single:'一撃を研ぎ澄まし、狙った敵を確実に仕留める',area:'広範囲の魔法で戦場を切り開く',balanced:'単体と範囲の魔法を戦況に応じて使い分ける',heavy:'強大な魔力で敵を圧倒する',control:'敵の行動を妨げ、戦況を操る',heal:'傷ついた仲間を癒し、命をつなぐ',guard:'防御の力で仲間を守る',support:'支援の魔法で仲間の力を引き出す',efficient:'限られた魔力を巧みに使いこなす',finish:'敵にとどめを刺し、勝利をつかむ',position:'位置を操り、戦場を自在に動かす'},special={'v4-special-sacrifice':'己の命を削りながらも魔法を使い続ける','v4-special-survivor':'窮地に立たされても勝利を諦めない','v4-special-mana':'魔力の流れを自在に操る','v4-special-ally-healer':'仲間の命を幾度も救う','v4-special-art-master':'多彩な補助魔法で戦局を導く','bond-story':'最初の三人で世界樹の頂へ到達した','bond-tower50':'最初の三人で共鳴の塔50階を踏破した','bond-tower100':'最初の三人で共鳴の塔100階を踏破した','bond-raids':'最初の三人で五つの高難度探索を制した','bond-friends':'十人の異なるフレンドと勝利を分かち合った','bond-ally':'同じフレンドと百回の勝利を重ねた'};let prefix=titlePrefixes().find(x=>id.startsWith('v4-'+x.id+'-'));return (special[id]||(prefix?prefix.name+'の力を活かし、':'')+(desc[style?.id]||'魔法の道を歩み続ける'))+'者に贈られる称号。'}

function titleName(c){if(c!==p&&!companionWardrobeUnlocked()){let t=(c.titleUnlocked||[]).map(id=>titleLookup().get(id)).filter(Boolean).sort((a,b)=>b.min-a.min)[0];return t?.name||''}return (c.titleUnlocked||[]).includes(c.titleEquipped)?titleLookup().get(c.titleEquipped)?.name||'':''}
function giftaleTitledName(c){let name=titleName(c);return (name?'<span class="character-title">'+esc(name)+'</span> ':'')+'<span class="character-name">'+esc(c===p?giftalePlayerName(p.avatarName):c.name)+'</span>'}
function titleMarkup(c,i){return i<0||companionWardrobeUnlocked()?btn('称号を選ぶ','titleOpen('+i+')'):''}
function titleOpen(i){if(i>=0&&!companionWardrobeUnlocked())return;let c=i<0?p:roster()[i];if(!c)return;let d=document.createElement('dialog');d.className='guide-dialog';d.innerHTML='<h2>称号</h2><p class="muted">獲得済みの称号から選択できます。</p>'+[...(companionWardrobeUnlocked()?[['__auto','最高ランクを自動装備']]:[]),['','なし'],...(c.titleUnlocked||[]).map(id=>titleLookup().get(id)).filter(Boolean).sort((a,b)=>a.min-b.min||a.name.localeCompare(b.name,'ja')).map(t=>[t.id,t.name])].map(([id,n])=>'<button class="'+((c.titleEquipped||'')===id?'chosen':'')+'" data-title="'+id+'">'+esc(n)+(titleLookup().has(id)?'<small class="title-description">'+esc(giftaleTitleDescription(titleLookup().get(id)))+'</small>':'')+'</button>').join('')+'<button data-close>閉じる</button>';document.body.append(d);d.addEventListener('close',()=>d.remove());d.querySelectorAll('[data-title]').forEach(el=>el.onclick=()=>{let id=el.dataset.title;if(id==='__auto'){c.titleAuto=true;c.titleEquipped=(c.titleUnlocked||[]).map(k=>titleLookup().get(k)).filter(Boolean).sort((a,b)=>b.min-a.min)[0]?.id||''}else{if(id&&!(c.titleUnlocked||[]).includes(id))return;c.titleAuto=false;c.titleEquipped=id;}save();d.close();render()});d.querySelector('[data-close]').onclick=()=>d.close();d.showModal()}
