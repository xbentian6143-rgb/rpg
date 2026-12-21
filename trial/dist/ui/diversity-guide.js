// Count the theoretical combinations directly from the current attack-form pool.
function giftaleDiversityCounts(){
 const basic=learningAttributes.filter(a=>a.tier==='basic');
 const secondary=learningAttributes.filter(a=>a.tier!=='basic'&&a.id!=='space');
 const forms=a=>learningAllowedForms(a,1).reduce((n,f)=>n+(f==='basic'?2:1),0);
 return {attributes:basic.length*secondary.length,attack:basic.reduce((n,a)=>n+forms(a),0)*secondary.reduce((n,a)=>n+forms(a),0)};
}
function giftaleDiversityMarkup(){
 const n=giftaleDiversityCounts(),fmt=v=>v.toLocaleString('ja-JP');
 return '<header class="gt-diversity-heading"><h2>あなただけの才能</h2><div class="gt-diversity-rule" aria-hidden="true"><span></span><b>◆</b><span></span></div></header>'+
 '<section class="gt-diversity-stage"><div class="gt-diversity-value gt-diversity-first">'+fmt(n.attributes)+'<span>通り</span></div><p>属性の組み合わせ</p></section>'+
 '<div class="gt-diversity-arrow" aria-hidden="true">⌄</div>'+
 '<section class="gt-diversity-stage"><div class="gt-diversity-value gt-diversity-second">'+fmt(n.attack)+'<span>通り</span></div><p>得意な攻撃方式まで含めた組み合わせ</p><small>遠距離・近距離・範囲攻撃など</small></section>'+
 '<div class="gt-diversity-arrow" aria-hidden="true">⌄</div>'+
 '<section class="gt-diversity-stage gt-diversity-last"><div class="gt-diversity-value gt-diversity-third">数百万<span>通り以上</span></div><p>使用可能な補助魔法や才能まで<br>含めた組み合わせ</p><small>（理論上）</small></section>'+
 '<p class="gt-diversity-detail">さらに、同じ名前の魔法でも、<br>威力・射程・範囲・消費MPは<br>一人ひとり異なります。</p><p class="gt-diversity-message">あなただけの戦い方を見つけよう。</p>';
}
function giftaleDiversityPage(d,finish,label='冒険を続ける'){
 d.className='guide-dialog gt-diversity-dialog';d.setAttribute('aria-label','あなただけの才能');
 d.innerHTML=giftaleDiversityMarkup()+'<button class="primary gt-diversity-continue"></button>';
 const button=d.querySelector('.gt-diversity-continue');
 button.textContent=label;button.onclick=finish;d.scrollTop=0;button.focus({preventScroll:true});
}
