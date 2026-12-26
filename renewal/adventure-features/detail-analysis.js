/* Read-only adventure report; membership is checked at render time. */
const giftaleDetailAnalysis=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=n=>Number.isFinite(Number(n))?Math.max(0,Number(n)):0,fmt=n=>Math.round(num(n)).toLocaleString('ja-JP');
 const rate=(n,total)=>total?Math.round(n/total*1000)/10:0;
 const preview=()=>typeof giftaleProduction!=='undefined'&&giftaleProduction===false;
 const enabled=()=>typeof giftaleProduction!=='undefined'&&typeof giftaleReading!=='undefined'&&!giftaleReading;
 const forms={basic:'基本',emission:'放出',area:'範囲',aura:'周囲',placement:'設置'};
 const status={shield:'防御付与',guard:'被ダメージ軽減',boost:'攻撃強化',regen:'継続回復',manaregen:'MP継続回復',reflect:'反射',evade:'回避強化',rangebuff:'射程強化',movebuff:'移動強化',mpbuff:'MP消費軽減',effectbuff:'効果強化',burn:'火傷',poison:'毒',root:'拘束',freeze:'凍結',paralyze:'麻痺',weak:'攻撃低下',break:'防御低下',blind:'盲目',seal:'封印',voidWeak:'耐性無効化',resonance:'共鳴',gravity:'重力',slow:'鈍足'};
 const cores={fire:'火',water:'水',wind:'風',earth:'土',thunder:'雷',blast:'爆発',ice:'氷',lava:'溶岩',plant:'植物',light:'光',dark:'闇',gravity:'重力',time:'時間',space:'空間',life:'生命',void:'虚無',poison:'毒',sound:'音','@heal':'ヒール','@mana':'マナチャージ',crystal:'結晶',magnet:'磁力'};
 const colors={fire:'#e77857',water:'#5daddb',wind:'#61bba4',earth:'#bd9662',thunder:'#e7ca65',blast:'#ef9b5f',ice:'#94d8ec',lava:'#c95a4d',plant:'#8ab96b',light:'#efd98f',dark:'#a48ad7',gravity:'#9c8cdb',time:'#d8b17e',space:'#729bdf',life:'#81c99e',void:'#c38ee4',poison:'#a6bd5b',sound:'#46b8cc',crystal:'#b9a3df',magnet:'#c889b3','@heal':'#77c5a0','@mana':'#83afd8'};
 const palette=['#e7b96b','#6eabd5','#a48bd2','#78baa8','#ca8793','#95ad68','#cb9b78','#8c9ab9'];
 const coreName=k=>typeof learningAttributes!=='undefined'?[...learningAttributes,...learningArts].find(a=>a.id===k)?.name||cores[k]||k:cores[k]||k;
 const rows=(entries)=>entries.filter(r=>r.value>0).sort((a,b)=>b.value-a.value);
 const merge=(items,key,fields)=>{const map=new Map();for(const item of items.flat()){const id=item[key];if(!map.has(id))map.set(id,{...item,...Object.fromEntries(fields.map(f=>[f,0]))});const t=map.get(id);for(const f of fields)t[f]+=num(item[f]);}return [...map.values()]};
 // Reuse the title judgement, not the title the character happens to wear.
 const styleLabels={melee:'近距離・魔闘士',ranged:'遠距離・狙撃手',emission:'放出・突破者',aura:'周囲・舞闘士',area:'範囲・魔導士',balanced:'戦術家',heal:'治癒師',guard:'守護者',support:'導師',control:'呪術師',position:'操術師',arts:'支援術師',heavy:'一閃',sweep:'掃討者',efficient:'魔巧師',sacrifice:'命知らず'};
 const formLabels={melee:'近距離単点',ranged:'遠距離単点',emission:'放出魔法',aura:'周囲魔法',area:'範囲魔法'};
 const profileLabels={...formLabels,heal:'回復・浄化',guard:'防御・壁生成',support:'強化・MP回復',control:'妨害',position:'位置操作',arts:'有効な補助魔法',heavy:'全快の敵を一撃で撃破',sweep:'複数の敵を同時撃破',efficient:'消費MP15以下で命中',sacrifice:'HPを使ってMP回復'};
 function styleProfile(w){
  if(!w||w.n<30)return {style:'pending',label:'まだ分析中',detail:'30回以上の魔法使用記録で判定',n:w?.n||0};
  const winner=titleDecide(w,1,[]),style=winner.style;
  const share=(key,value,total)=>profileLabels[key]+' '+rate(value,total)+'%';
  const sorted=Object.entries(w.forms).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
  if(style==='general')return {style:'pending',label:'特徴を集計中',detail:'戦い方を特定できる記録がまだ少なめです',n:w.n};
  let detail=style==='balanced'?sorted.slice(0,3).map(([k,v])=>share(k,v,w.attack)).join(' / '):share(style,winner.count,winner.total);
  const secondary=sorted.filter(([k])=>k!==style).slice(0,1)[0];
  const hint=style!=='balanced'&&secondary&&secondary[1]*100>=30*w.attack?share(secondary[0],secondary[1],w.attack):'';
  const base=style==='balanced'?'攻撃魔法の内訳':winner.total===w.attack&&['melee','ranged','area','emission','aura','heavy','sweep','efficient'].includes(style)?'攻撃魔法に占める割合':'全魔法使用に占める割合';
  return {style,label:styleLabels[style]||'特徴を集計中',detail,hint,base,n:w.n};
 }
 function castProfile(events){
  const w=titleWindow();for(const e of (Array.isArray(events)?events.slice(-300):[]))if(e&&typeof e==='object')titleTally(w,e);
  return styleProfile(w);
 }
 function styleInsight(d,paid=true){
  const members=d.members||[{stats:d}],cards=members.map(m=>{
   const v=m.stats.styleProfile||styleProfile(null);
   return '<div class="da-style-person'+(v.style==='pending'?' da-style-pending':'')+'">'+(m.name?'<span class="da-style-name">'+esc(m.name)+'</span>':'')+'<strong>'+esc(v.label)+'</strong>'+(paid?'<span>'+esc(v.detail)+'</span>'+(v.hint?'<span class="da-style-hint">'+esc(v.hint)+'</span>':'')+'<small>'+ (v.base?esc(v.base)+'・':'')+'直近 '+fmt(v.n)+'回</small>':v.style==='pending'?'<small>'+esc(v.detail)+'</small>':'')+'</div>';
  }).join('');
  return '<section class="da-style"><h3>戦い方の傾向</h3><div class="da-style-list">'+cards+'</div><p>'+(paid?'直近最大300回の魔法使用から、称号と同じ基準で判定。戦い方に応じて変化します。':'戦い方に応じて変化します。')+'</p></section>';
 }
 function data(owner){
  const a=owner?.achievementStats||{},s=a.styleV1||{},t=s.totals||{},c=s.contributionV1||{},ct=c.totals||{},ac=a.counters||{};
  const casts=num(t.casts),attack=Math.min(casts,num(t.attack)),support=casts-attack;
  const byCore=[...new Set([...Object.keys(s.byCore||{}),...Object.keys(c.byCore||{})])].map(k=>({key:k,name:coreName(k),casts:num(s.byCore?.[k]?.casts),damage:num(s.byCore?.[k]?.damage)+num(c.byCore?.[k]?.indirectDamage)})).sort((a,b)=>b.casts-a.casts);
  const byForm={};for(const v of Object.values(s.byCore||{}))for(const [k,n] of Object.entries(v))if(k.startsWith('form:'))byForm[k.slice(5)]=(byForm[k.slice(5)]||0)+num(n);
  const statuses=Object.entries(ac).filter(([k])=>k.startsWith('statusApplied:')&&k!=='statusApplied:ccCooldown').map(([k,v])=>({key:k,name:status[k.slice(14)]||k.slice(14),value:num(v)})).filter(v=>v.value>0).sort((a,b)=>b.value-a.value);
  const bySpell=Object.entries(c.bySpell||{}).map(([key,v])=>{let name=coreName(v.core)+'・'+(forms[v.form]||v.form||'魔法');try{const spell=owner.learning?.spells?.find(x=>x.id===key);if(spell&&typeof learnName==='function')name=learnName(spell,owner.learning)}catch{}return {key,name,value:num(v.totals?.casts),damage:num(v.totals?.damageDealt)}});
  return {styleProfile:castProfile(s.casts),recorded:!!s.totals,casts,support,attack,kills:num(t.kills)+num(ct.indirectKills),damage:num(t.damage)+num(ct.indirectDamage),byCore,byForm,statuses,bySpell,healing:num(t.heal)+num(ct.regenHpRestored),allyHealing:num(t.allyHeal),buffs:num(t.buffs),debuffs:num(t.debuffs),mp:num(t.mp),indirect:num(ct.indirectDamage),burn:num(ct.burnDamage),poison:num(ct.poisonDamage),field:num(ct.fieldDamage),reflection:num(ct.reflectedDamage),percent:num(t.gravityDamage),runs:num(c.completeRuns)+num(c.partialRuns),partial:num(c.partialRuns),percentSamples:num(t.gravityTracked),coverage:num(ct.casts),maxHit:Math.max(0,...(s.casts||[]).map(v=>num(v.maxHit))),maxHitSamples:(s.casts||[]).length};
 }
 function aggregate(members,seconds){
  const list=members.map(m=>m.stats),sum=k=>list.reduce((n,v)=>n+num(v[k]),0);
  const out=Object.fromEntries(['casts','support','attack','kills','damage','healing','allyHealing','buffs','debuffs','mp','indirect','burn','poison','field','reflection','percent','runs','partial','percentSamples','coverage','maxHitSamples'].map(k=>[k,sum(k)]));
  out.recorded=list.some(v=>v.recorded||v.casts>0);out.byCore=merge(list.map(v=>v.byCore||[]),'key',['casts','damage']);out.statuses=merge(list.map(v=>v.statuses||[]),'key',['value']);out.bySpell=[];out.byForm={};for(const v of list)for(const [k,n] of Object.entries(v.byForm||{}))out.byForm[k]=(out.byForm[k]||0)+num(n);
  out.maxHit=Math.max(0,...list.map(v=>num(v.maxHit)));out.seconds=Number.isFinite(seconds)?seconds:null;out.members=members;return out;
 }
 const metric=(title,v,note='')=>'<div class="da-metric"><span>'+esc(title)+'</span><strong>'+esc(v)+'</strong>'+(note?'<small>'+esc(note)+'</small>':'')+'</div>';
 const empty='<p class="da-empty">まだ集計できる記録がありません。</p>';
 function donut(title,items,center,sub){
  const data=rows(items),total=data.reduce((n,x)=>n+x.value,0);if(!total)return '<section class="da-section"><h3>'+esc(title)+'</h3>'+empty+'</section>';
  let at=0;const slices=data.map((x,i)=>{const start=at;at+=x.value/total*100;return {...x,color:x.color||palette[i%palette.length],start,end:at}});
  const gradient=slices.map(s=>s.color+' '+s.start+'% '+s.end+'%').join(',');
  return '<section class="da-section"><h3>'+esc(title)+'</h3><div class="da-chart"><div class="da-donut" aria-hidden="true" style="--da-ring:conic-gradient('+gradient+')"><div><strong>'+esc(center||fmt(total))+'</strong><small>'+esc(sub||'合計')+'</small></div></div><div class="da-legend">'+slices.map(s=>'<div><i style="background:'+s.color+'"></i><span>'+esc(s.name)+'</span><strong>'+rate(s.value,total)+'%</strong><small>'+fmt(s.value)+(s.unit||'')+'</small></div>').join('')+'</div></div></section>';
 }
 function bars(title,items,unit='回',detail=false){const list=rows(items);const max=Math.max(1,...list.map(r=>r.value));return '<section class="da-section"><h3>'+esc(title)+'</h3>'+(list.map((v,i)=>'<div class="da-row"><div><span>'+esc(v.name)+'</span><strong>'+fmt(v.value)+unit+'</strong></div><div class="da-track"><i style="width:'+v.value/max*100+'%;background:'+(v.color||palette[i%palette.length])+'"></i></div>'+(detail&&v.damage?'<small>与ダメージ '+fmt(v.damage)+'</small>':'')+'</div>').join('')||empty)+'</section>'}
 const time=s=>s==null?'未計測':Math.floor(num(s)/3600)+'時間 '+Math.floor(num(s)%3600/60)+'分';
 function render(d,paid=false){
  const known=d.recorded||d.casts>0, v=(n,unit='')=>known?fmt(n)+unit:'未計測', indirectValue=n=>d.runs?fmt(n):'未計測';
  const free='<div class="da-grid">'+(Object.hasOwn(d,'seconds')?metric('累計プレイ時間',time(d.seconds)):'')+metric('魔法使用回数',v(d.casts,'回'))+metric('敵撃破数',v(d.kills,'体'))+metric('累計与ダメージ',v(d.damage))+metric('補助魔法比率',d.casts?rate(d.support,d.casts)+'%':'—')+metric('最大単発ダメージ',d.maxHitSamples?fmt(d.maxHit):'未計測','直近の記録から')+'</div>'+
  donut('攻撃・補助魔法の比率',[{name:'攻撃魔法',value:d.attack,color:'#e7b96b',unit:'回'},{name:'補助魔法',value:d.support,color:'#6eabd5',unit:'回'}],d.casts?rate(d.attack,d.casts)+'%':'—','攻撃魔法');
  const foot='<p class="da-foot">保存済みの戦闘記録を集計しています。未計測の過去データは復元せず、チュートリアル・貸出キャラクターは対象外です。補助魔法は非攻撃魔法の割合です。</p>';
  if(!paid)return styleInsight(d,false)+free+'<section class="da-locked"><h3>詳細分析 🔒</h3><p>戦い方の判定根拠、属性・形式ごとの円グラフ、ダメージの内訳や状態異常まで確認できます。</p><button type="button" data-analysis-offer>月額パスの詳細を見る</button></section>'+foot;
  return styleInsight(d)+free+donut('属性・補助術式の使用比率',d.byCore.map(v=>({name:v.name,value:v.casts,unit:'回',color:colors[v.key]})),fmt(d.casts),'使用回数')+
  donut('魔法の形式別使用比率',Object.entries(d.byForm).map(([k,value])=>({name:forms[k]||k,value,unit:'回'})),null,'記録回数')+
  bars('属性別の累計与ダメージ',d.byCore.map(v=>({name:v.name,value:v.damage,color:colors[v.key]})),'')+
  (d.members?bars('パーティの与ダメージ比較',d.members.map(m=>({name:m.name,value:m.stats.damage})),''):'')+
  (d.members?bars('パーティの回復量比較',d.members.map(m=>({name:m.name,value:m.stats.healing})),''):'')+
  (!(d.members)?bars('魔法使用回数 TOP 10（終了済み戦闘）',rows(d.bySpell||[]).slice(0,10),'回',true):'')+
  donut('ダメージの内訳',[{name:'直接攻撃',value:Math.max(0,d.damage-d.indirect),color:'#e7b96b'},{name:'火傷',value:d.burn,color:colors.fire},{name:'毒',value:d.poison,color:colors.poison},{name:'設置・持続床',value:d.field,color:'#8e9fd9'},{name:'反射',value:d.reflection,color:'#66c4c1'},{name:'その他の間接ダメージ',value:Math.max(0,d.indirect-d.burn-d.poison-d.field-d.reflection),color:'#a48bd2'}],fmt(d.damage),'累計')+
  bars('状態異常・効果の付与',d.statuses,'回')+
  '<section class="da-section"><h3>支援・特殊ダメージの内訳</h3><div class="da-grid">'+(d.indirect>0?metric('間接ダメージ',indirectValue(d.indirect)):'')+(d.burn>0?metric('火傷',fmt(d.burn)):'')+(d.poison>0?metric('毒',fmt(d.poison)):'')+(d.field>0?metric('設置・持続床',fmt(d.field)):'')+(d.reflection>0?metric('反射',fmt(d.reflection)):'')+(d.percent>0?metric('重力の割合ダメージ',fmt(d.percent),'直接ダメージの一部'):'')+metric('HP回復量',v(d.healing))+metric('仲間への直接回復量',v(d.allyHealing))+metric('強化付与',v(d.buffs,'回'))+metric('弱体付与',v(d.debuffs,'回'))+metric('消費MP',v(d.mp))+'</div><p class="da-foot">間接ダメージ・魔法別記録は終了済み戦闘のみ（'+fmt(d.runs)+'人・戦分、部分記録 '+fmt(d.partial)+'人・戦分）。内訳は累計に重複加算しません。</p></section>'+foot;
 }
 const sample={styleProfile:styleProfile({...titleWindow(),n:240,attack:156,forms:{ranged:132,area:14,emission:10}}),recorded:true,casts:240,attack:156,support:84,kills:142,damage:56820,byCore:[{key:'earth',name:'土',casts:90,damage:23100},{key:'blast',name:'爆発',casts:66,damage:31920},{key:'@heal',name:'ヒール',casts:54,damage:0},{key:'@root',name:'拘束',casts:30,damage:1800}],byForm:{basic:80,emission:40,area:70,aura:30,placement:20},statuses:[{key:'root',name:'拘束',value:32},{key:'poison',name:'毒',value:18},{key:'burn',name:'火傷',value:12},{key:'shield',name:'防御付与',value:6}],bySpell:[{key:'demo1',name:'土・範囲',value:70,damage:21000},{key:'demo2',name:'爆発・放出',value:40,damage:19000}],healing:1700,allyHealing:1200,buffs:12,debuffs:62,mp:2270,indirect:3600,burn:900,poison:1500,field:800,reflection:400,percent:0,percentSamples:240,runs:31,partial:0,maxHit:810,maxHitSamples:240};
 function sampleMembers(){return [{name:'冒険者',stats:sample},{name:'仲間A',stats:{...sample,styleProfile:styleProfile({...titleWindow(),n:100,attack:85,forms:{area:54,ranged:31},sweep:18}),casts:100,attack:85,support:15,damage:25500,kills:45,byCore:[{key:'thunder',name:'雷',casts:85,damage:25500},{key:'@heal',name:'ヒール',casts:15,damage:0}],byForm:{basic:70,area:30},indirect:0,burn:0,poison:0,field:0,reflection:0,healing:900,allyHealing:600,statuses:[{key:'paralyze',name:'麻痺',value:20}],buffs:2,debuffs:20,mp:1050,maxHit:560,maxHitSamples:100,bySpell:[{key:'demo3',name:'雷・基本',value:70,damage:21000},{key:'demo4',name:'雷・範囲',value:15,damage:4500},{key:'demo5',name:'ヒール',value:15,damage:0}]}},{name:'仲間B',stats:{...sample,styleProfile:styleProfile({...titleWindow(),n:100,attack:25,forms:{ranged:25},arts:{heal:75},effective:75}),casts:100,attack:25,support:75,damage:7500,kills:12,byCore:[{key:'water',name:'水',casts:25,damage:7500},{key:'@heal',name:'ヒール',casts:75,damage:0}],byForm:{basic:50,aura:50},indirect:0,burn:0,poison:0,field:0,reflection:0,healing:7500,allyHealing:6100,statuses:[{key:'freeze',name:'凍結',value:8}],buffs:0,debuffs:8,mp:960,maxHit:350,maxHitSamples:100,bySpell:[{key:'demo6',name:'水・基本',value:25,damage:7500},{key:'demo7',name:'ヒール',value:75,damage:0}]}}]}
 function open(sampleOnly=false){
  if(!enabled()||document.querySelector('.da-dialog')||screen!=='home')return;
  const actual=[{name:giftalePlayerName(p.avatarName),owner:p},...roster().map(c=>({name:c.name,owner:c}))].map(m=>({...m,stats:data(m.owner)}));
  const isDev=preview(),owner=p;let paid=storeMembershipActive(), demo=sampleOnly&&isDev,index=0;
  const d=document.createElement('dialog');d.className='da-dialog';d.setAttribute('aria-label','冒険の記録');
  d.innerHTML='<header class="da-header"><div><h2>冒険の記録</h2><small>パーティと仲間の戦い方</small></div><button type="button" data-da-close aria-label="閉じる">×</button></header><div class="da-toolbar"></div><div class="da-tabs"></div><main data-da-content></main>';
  const fill=()=>{if(p!==owner){d.close();return}const active=storeMembershipActive();if(!isDev)paid=active;const members=demo?sampleMembers():actual;if(index>members.length)index=0;
   d.querySelector('.da-toolbar').innerHTML=(isDev?'<div class="da-dev"><span>開発環境プレビュー</span><div class="da-segments"><button data-mode="free" aria-pressed="'+!paid+'">無料版</button><button data-mode="paid" aria-pressed="'+paid+'">詳細版</button></div><button class="da-source" data-da-source>'+ (demo?'実際の記録に戻す':'サンプルで確認')+'</button></div>':active?'<div class="da-pass-note">ギフテイルパス・詳細分析</div>':'');
   if(isDev&&sampleOnly)d.querySelector('[data-da-source]')?.remove();
   d.querySelector('.da-tabs').innerHTML=['パーティ全体',...members.map(m=>m.name)].map((n,i)=>'<button type="button" data-da-member="'+i+'" aria-pressed="'+(i===index)+'">'+esc(n)+'</button>').join('');
   const sec=demo?67320:accountSave?.playStats?.activeSeconds;
   d.querySelector('[data-da-content]').innerHTML=(demo?'<p class="da-demo-note">表示例：架空のサンプルデータ</p>':'')+render(index?members[index-1].stats:aggregate(members,sec),paid);
  };
  d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-da-close'))d.close();else if(b.dataset.daMember!==undefined){index=Number(b.dataset.daMember);fill()}else if(isDev&&b.dataset.mode){paid=b.dataset.mode==='paid';fill()}else if(isDev&&b.hasAttribute('data-da-source')){demo=!demo;index=0;fill()}else if(b.hasAttribute('data-analysis-offer')){if(isDev&&sampleOnly){paid=true;fill()}else{d.close();void storeOpen('shop','membership')}}});
  d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();fill();if(!isDev&&!storeMembership()&&storeAvailable())void storeRefresh().then(()=>{if(d.open&&p===owner)fill()});
 }
 function entry(){return enabled()?'<button class="home-leader-button da-home-button" type="button" aria-label="冒険の記録" onclick="giftaleDetailAnalysis.open()"><span aria-hidden="true" class="da-home-icon"><i></i><i></i><i></i></span><span>冒険の<br>記録</span></button>':''}
 return {data,render,open,entry,sample,styleProfile,castProfile,styleInsight,enabled,preview,aggregate,sampleMembers};
})();
