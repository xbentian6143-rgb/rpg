// Shared presentation for first-time and on-demand home guides and level-ups.
const giftaleHomeGuideTitle='ホーム画面のご案内';
const giftaleHomeGuideItems=[
 ['キャラクター','衣装や称号を変更し、自分らしい冒険者にカスタマイズできます。'],
 ['探索','ダンジョンに挑戦し、物語を進めることができます。'],
 ['魔法書','習得した魔法の確認・装備・改良ができます。'],
 ['仲間','冒険を共にする仲間の情報を確認できます。'],
 ['図鑑','出会った魔物や入手した衣装を確認できます。']
];
function giftaleHomeGuideMarkup(){
 return '<p class="home-guide-intro">ホームでは、冒険の準備やキャラクターの管理ができます。</p><dl class="home-guide-list">'+giftaleHomeGuideItems.map(([name,description])=>'<div><dt>'+esc(name)+'</dt><dd>'+esc(description)+'</dd></div>').join('')+'</dl>';
}
// Store display-only summaries with the current battle. Rewards themselves
// are granted by xp() and never replayed when a checkpoint is restored.
function giftaleGrowthSpells(book,spells){
 return spells.map(s=>({
  id:s.id,core:s.core,name:learnName(s,book),
  reason:typeof giftaleTalentMatch==='function'?giftaleTalentMatch(book,s):''
 }));
}
const giftaleGrowthFlashes=new WeakMap();
function giftaleRecordGrowth(b,start,end,rows){
 const growth=b.floorGrowth??={start,end,rows:[]};
 growth.end=end;
 for(const [i,row] of rows.entries()){
  // Roster order is fixed during battle. Two characters may have the same name.
  const total=growth.rows[i]??={name:row.name,delta:[0,0,0,0],spells:[]};
  for(const [k,value] of row.delta.entries())total.delta[k]+=value;
  if(!row.spells.length)continue;
  if(typeof giftaleMarkNewSpells==='function')giftaleMarkNewSpells(row.owner,row.spells);
  for(const spell of giftaleGrowthSpells(row.book,row.spells)){
   const core=row.newCores.find(card=>card.core===spell.core);
   if(core&&!total.spells.some(s=>s.core===spell.core))spell.description=core.description;
   total.spells.push(spell);
  }
 }
 // A single area attack can trigger several XP awards in the same frame.
 const now=Date.now(),previous=giftaleGrowthFlashes.get(b);
 const combined=previous&&now-previous.time<100;
 giftaleGrowthFlashes.set(b,{start:combined?previous.start:start,end,time:now});
 if(!combined)giftaleAudio.effect('level');
 b.log.unshift('レベルアップ！ Lv.'+start+' → '+end);
}
function giftaleGrowthFlash(b){
 const flash=giftaleGrowthFlashes.get(b);
 if(!flash||b.done||b.phase==='stairs')return '';
 const age=Math.max(0,Date.now()-flash.time);
 if(age>=1350)return '';
 const side=b.pos?.y<2?' bottom':'';
 return '<span class="battle-level-toast'+side+'" style="animation-delay:-'+age+'ms" role="status" aria-label="レベルアップ！ Lv.'+flash.end+'">Lv.'+flash.start+' → '+flash.end+'</span>';
}
function giftaleGrowthSpellItem(spell){
 if(typeof spell==='string')return '<li>'+esc(spell)+'</li>';
 const icon=spell.core?'<span class="level-growth-icon" aria-hidden="true">'+giftaleIcons.icon(spell.core)+'</span>':'';
 return '<li><div>'+icon+esc(spell.name)+'</div>'+
  (spell.description?'<small>'+esc(spell.description)+'</small>':'')+
  (spell.reason?'<small class="level-growth-gift">得意な「'+esc(spell.reason)+'」を活かせます</small>':'')+'</li>';
}
function giftaleLevelUpMarkup(rows){
 const labels=['HP','MP','魔力','防御'];
 return '<div class="level-growth-list">'+rows.map(row=>'<section class="level-growth-member"><h3>'+esc(row.name)+'</h3><div class="level-growth-stats">'+labels.map((name,i)=>'<div><span>'+name+'</span><strong>'+esc((row.delta[i]>=0?'+':'')+row.delta[i])+'</strong></div>').join('')+'</div>'+(row.spells.length?'<div class="level-growth-learned"><span>新習得</span><ul>'+row.spells.map(giftaleGrowthSpellItem).join('')+'</ul></div>':'')+'</section>').join('')+'</div>';
}
function giftaleGrowthResultMarkup(growth,label){
 return '<section class="result-growth"><h3>'+esc(label)+'　Lv.'+esc(growth.start)+' → '+esc(growth.end)+'</h3>'+giftaleLevelUpMarkup(growth.rows)+'</section>';
}
function giftaleQueueFloorGrowth(b){
 if(!b?.floorGrowth||b.done||b.phase!=='stairs')return;
 const growth=b.floorGrowth;
 queueGuide('レベルアップ！ Lv.'+growth.start+' → '+growth.end,{levelGrowth:true,growth,rows:growth.rows});
}
function giftaleJourneyInfoDialog(d,title,body){
 d.className='guide-dialog journey-info-dialog '+(body.homeGuide?'home-guide-dialog':'level-growth-dialog');
 d.setAttribute('aria-label',title);
 const content=body.homeGuide?giftaleHomeGuideMarkup():body.ended?'<p>'+esc(body.ended)+'</p>'+giftaleGrowthResultMarkup(body.growth,'この階の成長'):giftaleLevelUpMarkup(body.rows);
 d.innerHTML='<h2>'+esc(title)+'</h2>'+content+'<button class="primary" data-journey-close>閉じる</button>';
 document.body.append(d);guideOpen=true;
 d.querySelector('[data-journey-close]').onclick=()=>d.close();
 d.addEventListener('close',()=>{
  d.remove();guideOpen=false;
  // A reload before dismissal should reopen exactly this floor's summary.
  if(body.growth&&!body.ended&&b?.floorGrowth===body.growth){
   b.growthReported=true;
   delete b.floorGrowth;
   save();
  }
  showNextGuide();
 },{once:true});d.showModal();d.scrollTop=0;
}
function giftaleEquipmentMember(id){
 return id===3?p.companion:id===6?p.extraCompanions?.[0]:null;
}
// A standalone guide promotes the card heading to the dialog title.
function giftaleGuideContent(title,html){
 const heading=esc(title).replace(/魔法を変更可能に！$/,'<span class="equip-heading-end">$&</span>');
 return '<h2>'+heading+'</h2>'+html.replace(/<h3>[^<]*<\/h3>/,'');
}
const giftaleCoopIntroLines=[
 '冒険者は一人ひとり、属性や才能、得意な魔法が異なります。',
 'あなたの苦手なことを補ってくれる冒険者を探してみましょう。',
 'フレンドになっていなくても、一緒に冒険できます。'
];
const giftaleCoopDetailLine='同じ属性でも、使える魔法やその性能は人それぞれ。どんな魔法を使えるのか確認してみましょう。';
const giftaleCoopTurnLine='一緒に冒険するほかの冒険者も、あなたが操作できます。自分には使えない魔法を試してみましょう！';
const giftaleTrialInviteTitle='無限の塔・共闘 解放！';
function giftaleStoryMilestoneMarkup(id,learning){
 if(id===2)return '<section class="spell-workshop-callout"><h3>無限の塔・ソロ 解放！</h3><p>探索の「塔・ソロ」から、自分の魔法でどこまで登れるか腕試しに挑もう。</p></section>';
 if(id===4)return '<section class="spell-workshop-callout"><h3>'+giftaleTrialInviteTitle+'</h3>'+
  '<p>港の灯台に灯りを取り戻したおふたりに、無限の塔・共闘への参加資格が与えられました。</p>'+
  '<p>探索の「塔・共闘」から、仲間やギルドの冒険者を誘い、三人で塔に挑戦できます。そのまま物語を進めても大丈夫です。</p></section>';
 const member=giftaleEquipmentMember(id);
 if(!member)return '';
 return giftaleAllyEquipCard(companionBuild(member.seed,p.level),member.name);
}
const giftaleAuraIntro='あなたと仲間全員に、星のようにきらめくオーラが宿りました。';
const giftaleAuraHint='「着せ替え」の「オーラ」で輝きを選べます。仲間の衣装や称号も選べるようになりました。';
function giftaleAuraPreview(artOnly=false){
 // The same outfit in both portraits, even when another aura is already equipped.
 const avatar=playerAvatar();
 const comparison='<div class="journey-aura-pair">'+[0,24].map(aura=>
  '<figure><div aria-hidden="true">'+avatarSVG({...avatar,aura})+'</div>'+
  '<figcaption>オーラ'+(aura?'あり':'なし')+'</figcaption></figure>'
 ).join('')+'</div>';
 return artOnly?comparison:comparison+'<div class="guide-help-list"><p>'+giftaleAuraIntro+'</p><p>'+giftaleAuraHint+'</p></div>';
}
const giftaleCaveResistanceLines=[
 '敵の耐性は属性ごとに違います。',
 '一度攻撃すると、頭上の「???」がその属性のダメージ倍率に変わります。',
 '0%は無効、100%が通常、弱点なら最大300%。',
 '今回だけ「魔法発動」を押しましょう。'
];

// The reader uses the same two dialogs but never opens or edits a real deck.
const giftaleWorkshopPromptTitle='新しく覚えた魔法を改良してみよう！';
const giftaleWorkshopIntroTitle='魔法書のご案内';
function giftaleWorkshopGuideDialog(d,title,body){
 const invite=!!body.workshopPrompt;
 const w=giftaleReading?null:renewalEnsureWorkshop();
 const spell=giftaleReading?giftaleSecondSpell(p):p.learning.spells.find(s=>s.id===w?.spellIds[0]);
 const name=spell?esc(learnName(spell,p.learning)):'';
 const content=invite
  ? (spell?'<div class="workshop-spell">'+giftaleIcons.icon(spell.core)+'<strong>'+name+'</strong></div>':'')
  : '<dl class="home-guide-list">'+
    '<div><dt>魔法を確認する</dt><dd>これまでに覚えた魔法の威力や効果を確認できます。</dd></div>'+
    '<div><dt>装備を入れ替える</dt><dd>戦いに持っていく魔法を、最大6つまで選べます。</dd></div>'+
    '<div><dt>魔法を改良する</dt><dd>威力や射程、消費MPなどを自分の戦い方に合わせて調整できます。</dd></div></dl>'+
    '<p class="workshop-next">まずは、さっき覚えた'+(name?'<strong>「'+name+'」</strong>':'魔法')+'を改良してみましょう。</p>';
 d.className='guide-dialog journey-info-dialog workshop-guide';
 d.setAttribute('aria-label',title);
 d.innerHTML='<h2>'+esc(title)+'</h2>'+content+'<button class="primary" data-workshop-next>'+
  (invite?'魔法書へ':giftaleReading?'冒険を続ける':'やってみる')+'</button>';
 d.querySelector('[data-workshop-next]').onclick=()=>{
  if(!d.open)return;
  if(!giftaleReading){
   if(invite){
    if(p.returnMap?.result===body)delete p.returnMap.result;
    if(w)giftaleWorkshopOpen();else save();
   }else if(w){
    w.bookIntroSeen=true;
    save();
   }
  }
  d.close();
 };
 d.addEventListener('cancel',e=>e.preventDefault());
 d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()},{once:true});
 document.body.append(d);guideOpen=true;d.showModal();d.scrollTop=0;
}
