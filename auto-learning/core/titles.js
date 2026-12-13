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
 const ranked=titleElements.map(([k])=>({k,n:s.byCore?.[k]?.casts||0})).sort((a,b)=>b.n-a.n||a.k.localeCompare(b.k));
 const attackArea=titleElements.reduce((n,[k])=>n+(s.byCore?.[k]?.area||0),0),elementUses=ranked.reduce((n,v)=>n+v.n,0),share=k=>titleRatio(s.byCore?.[k]?.casts||0,elementUses),top=ranked[0],next=ranked[1],metrics=styleTitleMetrics(s);
 return {s,t,total,elementUses,attackArea,ranked,share,top,next,metrics,elemental:titleRatio(elementUses,total)>=.5,
  dominant:k=>top.k===k&&top.n>next.n,
  core:k=>s.byCore?.[k]||{},
  event:(k,flag)=>titleRatio(metrics.byCore?.[k]?.[flag]||0,s.byCore?.[k]?.casts||0),
  rate:flag=>titleRatio(metrics.totals?.[flag]||0,total)};
}
// V3: an attribute identity and a combat style must be satisfied at the same time.
const titleNumerals=['','一','二','三','四','五','六','七','八','九','十'];
const titleStyles=[
 {id:'single',names:['狩人','狙撃手','必殺者'],score:x=>x.attackShare>=.5?1-x.areaRate:0,limits:[.8,.9,.95],extra:(x,i)=>i===0||x.attackEvent('hitAttack')>=(i===1?.9:.95)},
 {id:'area',names:['術師','殲滅者','覇者'],score:x=>x.attackShare>=.5?x.areaRate:0,limits:[.75,.8,.85],extra:(x,i)=>i===0||x.multiRate>=(i===1?.25:.35)&&(i!==2||x.multiKillRate>=.1)},
 {id:'heavy',names:['戦士','破壊者','破壊神'],score:x=>x.attackShare>=.5?x.attackEvent('heavy'):0,limits:[.6,.7,.8]},
 {id:'control',names:['軍師','策謀者','支配者'],score:x=>x.rate('control'),limits:[.2,.35,.5]},
 {id:'heal',names:['癒し手','聖騎士','聖者'],score:x=>x.rate('heal'),limits:[.2,.3,.45],extra:(x,i)=>i===0||x.rate('allyHeal')>=(i===1?.2:.35)},
 {id:'guard',names:['守護者','城塞','守護神'],score:x=>x.rate('defend'),limits:[.2,.3,.4],extra:x=>(x.t.magicDefensePrevented||0)>0},
 {id:'support',names:['導き手','導師','賢者'],score:x=>x.rate('boostSupport'),limits:[.2,.35,.5]},
 {id:'efficient',names:['魔巧師','精巧師','大賢者'],score:x=>x.attackShare>=.5?x.attackEvent('efficientAttack'):0,limits:[.7,.8,.9]},
 {id:'finish',names:['討伐者','処刑者','死神'],score:x=>x.attackShare>=.5?x.attackEvent('killAttack'):0,limits:[.5,.6,.75]},
 {id:'position',names:['操術師','操縦者','調律者'],score:x=>x.rate('position'),limits:[.15,.25,.4]}
];
function titlePrefixes(){
 let out=titleElements.map(([id,name])=>({id:'element-'+id,name,min:30,base:'魔道士'}));
 for(let i=0;i<titleElements.length;i++)for(let j=i+1;j<titleElements.length;j++){
  let a=titleElements[i][0],b=titleElements[j][0];out.push({id:'pair-'+titlePairKey(a,b),name:titlePairName(a,b),min:100,base:'双奏者'});
 }
 for(let n=3;n<=10;n++)out.push({id:'palette-'+n,name:titleNumerals[n]+'彩',min:n<=6?100:n<=9?300:1000,base:'魔道士'});
 // A support specialist is not forced to acquire an elemental identity.
 out.push({id:'arts',name:'術理',min:100,base:null});
 return out;
}
function titleIdentity(x){
 if(!x.total)return null;
 if(!x.elemental)return 'arts';
 const {top,next,ranked,elementUses}=x;
 const ratio=n=>titleRatio(n,elementUses);
 // Prefer the more descriptive dual or multi-element identity once eligible.
 if(x.total>=100&&ratio(next.n)>=.30&&ratio(ranked[2].n)<.30)return 'pair-'+titlePairKey(top.k,next.k);
 if(ratio(top.n)<.30){
  let colors=ranked.filter(a=>ratio(a.n)>=.10),n=colors.length,min=n<=6?100:n<=9?300:1000;
  if(n>=3&&n<=10&&x.total>=min&&ratio(colors.reduce((a,b)=>a+b.n,0))>=.75)return 'palette-'+n;
 }
 if(top.n>next.n&&ratio(top.n)>=.30)return 'element-'+top.k;
 return null;
}
function titleStyleContext(c){
 let x=titleContext(c),attack=x.t.attack||0,mt=x.metrics.totals||{};
 return {...x,attackShare:titleRatio(attack,x.total),areaRate:titleRatio(x.attackArea,attack),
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
function titleCatalog(){
 if(titleCatalogCache)return titleCatalogCache;
 const out=[];
 for(let prefix of titlePrefixes()){
  if(prefix.base)out.push({id:'v3-'+prefix.id+'-base',name:prefix.name+'の'+prefix.base,min:prefix.min});
  for(let style of titleStyles)for(let i=0;i<titleGrades.length;i++)out.push({id:'v3-'+prefix.id+'-'+style.id+'-'+i,name:prefix.name+'の'+style.names[i],min:Math.max(prefix.min,titleGrades[i])});
 }
 for(let d of titleSpecials)out.push({...d,id:'v3-special-'+d.id});
 return titleCatalogCache=out;
}
var titleLookupCache;
function titleLookup(){return titleLookupCache??=new Map(titleCatalog().map(d=>[d.id,d]))}
function titleMigrate(c){
 if(c.titleSchemaVersion===3)return false;
 // The one-time development migration intentionally removes old equipped/unlocked titles only.
 c.titleUnlocked=[];c.titleEquipped='';c.titleSchemaVersion=3;return true;
}
function titleDiscoverFor(c){
 titleMigrate(c);
 const x=titleStyleContext(c),owned=c.titleUnlocked??=[],messages=[],identity=titleIdentity(x);
 const award=id=>{let d=titleLookup().get(id);if(d&&x.total>=d.min&&!owned.includes(id)){owned.push(id);messages.push(d.name)}};
 // At 30 casts the unique leading element earns its basic title even when another identity later takes priority.
 if(x.elemental&&x.top.n>x.next.n&&x.share(x.top.k)>=.3)award('v3-element-'+x.top.k+'-base');
 if(identity){
  award('v3-'+identity+'-base');
  // One strongest currently qualifying style per grade. Another style can be earned if play changes.
  for(let i=0;i<titleGrades.length;i++){
   if(x.total<titleGrades[i])continue;
   const candidates=titleStyles.map((s,order)=>({s,order,value:s.score(x)})).filter(a=>a.value>=a.s.limits[i]&&(!a.s.extra||a.s.extra(x,i))).sort((a,b)=>b.value/b.s.limits[i]-a.value/a.s.limits[i]||a.order-b.order);
   if(candidates.length)award('v3-'+identity+'-'+candidates[0].s.id+'-'+i);
  }
 }
 for(let d of titleSpecials)if(x.total>=d.min&&d.test(x))award('v3-special-'+d.id);
 return messages;
}
function titleDiscover(){let messages=[];for(let c of [p,...roster()])for(let name of titleDiscoverFor(c))messages.push((c===p?giftalePlayerName(p.avatarName):c.name)+'が「'+name+'」を獲得しました。');return messages}
function titleName(c){return (c.titleUnlocked||[]).includes(c.titleEquipped)?titleLookup().get(c.titleEquipped)?.name||'':''}
function titleMarkup(c,i){let name=titleName(c);return '<div class="muted">'+(name?esc(name):'二つ名なし')+'</div>'+btn('二つ名を選ぶ','titleOpen('+i+')')}
function titleOpen(i){let c=i<0?p:roster()[i];if(!c)return;let d=document.createElement('dialog');d.className='guide-dialog';d.innerHTML='<h2>二つ名</h2><p class="muted">獲得済みの二つ名から選択できます。</p>'+[['','なし'],...(c.titleUnlocked||[]).map(id=>titleLookup().get(id)).filter(Boolean).sort((a,b)=>a.min-b.min||a.name.localeCompare(b.name,'ja')).map(t=>[t.id,t.name])].map(([id,n])=>'<button class="'+((c.titleEquipped||'')===id?'chosen':'')+'" data-title="'+id+'">'+esc(n)+'</button>').join('')+'<button data-close>閉じる</button>';document.body.append(d);d.addEventListener('close',()=>d.remove());d.querySelectorAll('[data-title]').forEach(el=>el.onclick=()=>{let id=el.dataset.title;if(id&&!(c.titleUnlocked||[]).includes(id))return;c.titleEquipped=id;save();d.close();render()});d.querySelector('[data-close]').onclick=()=>d.close();d.showModal()}
