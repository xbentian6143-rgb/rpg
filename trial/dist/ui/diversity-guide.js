// Derived from the same pool as the second awakening; no odds or tiers are shown.
function giftaleDiversityCounts(){
 const basic=learningAttributes.filter(a=>a.tier==='basic');
 const secondary=learningAttributes.filter(a=>a.tier!=='basic'&&a.id!=='space');
 const forms=a=>learningAllowedForms(a,1).reduce((n,f)=>n+(f==='basic'?2:1),0);
 return {attributes:basic.length*secondary.length,attack:basic.reduce((n,a)=>n+forms(a),0)*secondary.reduce((n,a)=>n+forms(a),0)};
}
function giftaleDiversityMarkup(){
 const count=giftaleDiversityCounts().attributes.toLocaleString('ja-JP');
 return '<div class="mage-diversity"><p>属性の組み合わせだけでも<strong>'+count+'通り</strong>。'+
  '得意な攻撃方式（遠距離・近距離など）、ステータスの伸び方、覚える補助魔法まで含めると、組み合わせは<strong>数百万通り</strong>にのぼります。</p>'+
  '<p>自分の個性に合わせた戦い方を目指しましょう。</p></div>';
}
