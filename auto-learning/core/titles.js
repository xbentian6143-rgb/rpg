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
var titleCatalogCache;
function titleCatalog(){
 if(titleCatalogCache)return titleCatalogCache;
 let out=[];const add=(id,name,min,test,condition)=>out.push({id,name,min,test,condition});
 const spec=(x,k,min)=>x.elemental&&x.dominant(k)&&x.share(k)>=min;
 for(let [k,n] of titleElements){
  const water=k==='water',coreRate=(x,flag)=>titleRatio(x.core(k)[flag]||0,x.core(k).casts||0);
  add(k+'-mage',water?'蒼流の魔道士':n+'の魔道士',30,x=>spec(x,k,.30),'単独首位の属性が30%以上');
  add(k+'-hunter',water?'水刃の狩人':n+'の狩人',100,x=>spec(x,k,.40)&&1-coreRate(x,'area')>=.8,'首位属性40%以上・その単体魔法80%以上');
  add(k+'-area',water?'大海の支配者':n+'の導師',100,x=>spec(x,k,.40)&&coreRate(x,'area')>=.75&&coreRate(x,'multiHit')>=.2,'首位属性40%以上・その範囲魔法75%以上・複数体命中20%以上');
  add(k+'-destroyer',n+'の破壊者',300,x=>spec(x,k,.40)&&x.event(k,'heavy')>=.5,'首位属性40%以上・敵最大HPの半分以上を削る攻撃50%以上');
  add(k+'-storm',water?'蒼波の殲滅者':n+'の殲滅者',300,x=>spec(x,k,.40)&&coreRate(x,'area')>=.8&&coreRate(x,'multiHit')>=.3&&coreRate(x,'multiKill')>=.1,'首位属性40%以上・範囲80%以上・複数体命中30%以上・複数撃破10%以上');
  add(k+'-master',n+'を極めし者',1000,x=>spec(x,k,.60),'首位属性60%以上');
 }
 // Existing title IDs remain resolvable, including older water-exclusive titles.
 add('water-sage','蒼海の賢者',100,x=>spec(x,'water',.5),'水属性が単独首位かつ50%以上');
 for(let [id,name,flag,ratio] of [['water-heal','癒やしの清流','heal',.25],['water-mana','湧泉の導き手','mana',.25],['water-guard','蒼壁の守護者','defend',.2],['water-support','静水の軍師','control',.25]]){
  add(id,name,100,x=>spec(x,'water',.4)&&x.rate(flag)>=ratio,'水属性が単独首位かつ40%以上・対応する戦闘行動'+Math.round(ratio*100)+'%以上');
 }
 for(let i=0;i<titleElements.length;i++)for(let j=i+1;j<titleElements.length;j++){
  const a=titleElements[i][0],b=titleElements[j][0],key=titlePairKey(a,b),name=titlePairName(a,b);
  const pair=(x,r)=>x.elemental&&x.ranked[2].n<x.elementUses*.3&&x.share(a)>=r&&x.share(b)>=r;
  add('pair-'+key,name+'の双奏者',100,x=>pair(x,.30),'2属性それぞれ30%以上（3番手は30%未満）');
  add('pair-'+key+'-master',name+'の双極導師',300,x=>pair(x,.35),'2属性それぞれ35%以上');
  add('pair-'+key+'-legend',name+'を統べる者',1000,x=>pair(x,.40),'2属性それぞれ40%以上');
 }
 const numerals=['','一','二','三','四','五','六','七','八','九','十'];
 for(let count=3;count<=10;count++){
  const min=count<=6?100:count<=9?300:1000;
  add('palette-'+count,numerals[count]+'彩の魔道士',min,x=>{
   if(!x.elemental||x.share(x.top.k)>=.30)return false;
   const colors=x.ranked.filter(a=>titleRatio(a.n,x.elementUses)>=.10);
   return colors.length===count&&titleRatio(colors.reduce((n,a)=>n+a.n,0),x.elementUses)>=.75;
  },'首位30%未満・10%以上の属性が'+count+'種類・合計75%以上');
 }
 add('mana','魔力の循環者',100,x=>x.rate('mana')>=.15,'MPを回復した魔法15%以上');
 add('healer','慈愛の聖者',100,x=>x.rate('heal')>=.25,'HPを回復した魔法25%以上');
 add('ally-healer','命の導き手',100,x=>x.rate('allyHeal')>=.15,'仲間のHPを回復した魔法15%以上');
 add('guard','不動の城塞',100,x=>x.rate('defend')>=.15&&(x.t.magicDefensePrevented||0)>0,'防御支援魔法15%以上・実際の軽減実績あり');
 add('support','戦友の導き手',100,x=>x.rate('support')>=.2,'味方への有効な支援術式20%以上');
 add('control','戦場の支配者',100,x=>x.rate('control')>=.2,'敵の妨害に成功した魔法20%以上');
 add('sacrifice','命を燃やす者',100,x=>x.rate('sacrifice')>=.15,'最大HPを消費した魔法15%以上');
 add('survivor','不屈の魔道士',100,x=>titleRatio(x.t.lowHpWins||0,x.t.winningRuns||0)>=.25,'瀕死・戦闘不能を経験した勝利25%以上');
 add('versatile','万象の探究者',300,x=>x.elemental&&x.ranked.filter(a=>titleRatio(a.n,x.elementUses)>=.10).length>=6&&x.share(x.top.k)<.3,'10%以上の属性が6種類以上・首位30%未満');
 add('single','一撃の狩人',100,x=>titleRatio(x.t.attack||0,x.total)>=.5&&titleRatio((x.t.attack||0)-x.attackArea,x.t.attack||0)>=.8,'攻撃魔法の単体使用率80%以上');
 add('area','戦場を覆う者',100,x=>titleRatio(x.t.attack||0,x.total)>=.5&&titleRatio(x.attackArea,x.t.attack||0)>=.65,'攻撃魔法の範囲使用率65%以上');
 add('precision','必中の魔道士',300,x=>titleRatio(x.t.attack||0,x.total)>=.5&&titleRatio(x.metrics.totals?.hitAttack||0,x.t.attack||0)>=.95,'ダメージを与えた攻撃魔法95%以上');
 add('executioner','終撃の魔道士',300,x=>titleRatio(x.t.attack||0,x.total)>=.5&&titleRatio(x.metrics.totals?.killAttack||0,x.t.attack||0)>=.5,'敵を撃破した攻撃魔法50%以上');
 add('grand-healer','聖命の導師',300,x=>x.rate('allyHeal')>=.3,'仲間のHPを回復した魔法30%以上');
 add('grand-control','戦律を統べる者',300,x=>x.rate('control')>=.4,'敵の妨害に成功した魔法40%以上');
 add('art-master','万術の賢者',300,x=>titleRatio(x.total-(x.t.attack||0),x.total)>=.5&&x.rate('effectiveArt')>=.4,'術式50%以上・効果を発揮した術式40%以上');
 return titleCatalogCache=out;
}
function titleDiscoverFor(c){const x=titleContext(c),owned=c.titleUnlocked??=[],messages=[];for(let d of titleCatalog())if(x.total>=d.min&&!owned.includes(d.id)&&d.test(x)){owned.push(d.id);messages.push(d.name)}return messages}
function titleDiscover(){let messages=[];for(let c of [p,...roster()])for(let name of titleDiscoverFor(c))messages.push((c===p?giftalePlayerName(p.avatarName):c.name)+'が「'+name+'」を獲得しました。');return messages}
function titleName(c){return (c.titleUnlocked||[]).includes(c.titleEquipped)?titleCatalog().find(d=>d.id===c.titleEquipped)?.name||'':''}
function titleMarkup(c,i){let name=titleName(c);return '<div class="muted">'+(name?esc(name):'二つ名なし')+'</div>'+btn('二つ名を選ぶ','titleOpen('+i+')')}
function titleOpen(i){let c=i<0?p:roster()[i];if(!c)return;let d=document.createElement('dialog');d.className='guide-dialog';d.innerHTML='<h2>二つ名</h2><p class="muted">獲得済みの二つ名から選択できます。</p>'+[['','なし'],...titleCatalog().filter(t=>(c.titleUnlocked||[]).includes(t.id)).map(t=>[t.id,t.name])].map(([id,n])=>'<button class="'+((c.titleEquipped||'')===id?'chosen':'')+'" data-title="'+id+'">'+esc(n)+'</button>').join('')+'<button data-close>閉じる</button>';document.body.append(d);d.addEventListener('close',()=>d.remove());d.querySelectorAll('[data-title]').forEach(el=>el.onclick=()=>{let id=el.dataset.title;if(id&&!(c.titleUnlocked||[]).includes(id))return;c.titleEquipped=id;save();d.close();render()});d.querySelector('[data-close]').onclick=()=>d.close();d.showModal()}
