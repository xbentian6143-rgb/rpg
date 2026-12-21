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
function giftaleLevelUpMarkup(rows){
 const labels=['HP','MP','魔力','防御'];
 return '<div class="level-growth-list">'+rows.map(row=>'<section class="level-growth-member"><h3>'+esc(row.name)+'</h3><div class="level-growth-stats">'+labels.map((name,i)=>'<div><span>'+name+'</span><strong>'+esc((row.delta[i]>=0?'+':'')+row.delta[i])+'</strong></div>').join('')+'</div>'+(row.spells.length?'<div class="level-growth-learned"><span>新習得</span><ul>'+row.spells.map(name=>'<li>'+esc(name)+'</li>').join('')+'</ul></div>':'')+'</section>').join('')+'</div>';
}
function giftaleJourneyInfoDialog(d,title,body){
 d.className='guide-dialog journey-info-dialog '+(body.homeGuide?'home-guide-dialog':'level-growth-dialog');
 d.setAttribute('aria-label',title);
 d.innerHTML='<h2>'+esc(title)+'</h2>'+(body.homeGuide?giftaleHomeGuideMarkup():giftaleLevelUpMarkup(body.rows))+'<button class="primary" data-journey-close>閉じる</button>';
 document.body.append(d);guideOpen=true;
 d.querySelector('[data-journey-close]').onclick=()=>d.close();
 d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()},{once:true});d.showModal();d.scrollTop=0;
}

function giftaleStoryMilestoneMarkup(id,learning){
 return id===2?'<section class="spell-workshop-callout"><h3>無限の塔・ソロ 解放！</h3><p>探索の「塔・ソロ」から、自分の魔法でどこまで登れるか腕試しに挑もう。</p></section>':id===7?'<section class="spell-workshop-callout"><h3>無限の塔・共闘 解放！</h3><p>探索の「塔・共闘」から、三人の魔法を組み合わせて上層を目指そう。</p></section>':id===3?'<section class="spell-workshop-callout"><h3>自分の才能を活かそう</h3><p>覚えた魔法を見比べて、得意な戦い方を見つけよう。後から習得した魔法が必ずしも強いとは限らないよ。</p>'+giftaleTalentPanel(learning,{hero:true})+'</section>':'';
}
const giftaleCaveResistanceLines=[
 '敵の耐性は属性ごとに違います。',
 '一度攻撃すると、頭上の「???」がその属性のダメージ倍率に変わります。',
 '0%は無効、100%が通常、弱点なら最大300%。',
 '今回だけ「魔法発動」を押しましょう。'
];
