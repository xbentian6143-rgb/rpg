// Read-only descriptions of the talents already present in a character's book.
const giftaleTalentForms={melee:'近距離単点',ranged:'遠距離単点',basic:'指定単点',self:'自分単点',aura:'周囲',emission:'放出',area:'範囲',placement:'設置'};
const giftaleTalentTier=value=>typeof value==='number'&&value>=90?'極めて高い':typeof value==='number'&&value>=70?'高い':null;
function giftaleTalentRows(state,{hero=false}={}){
 if(!state?.spells)return [];
 const known=new Set(state.spells.map(s=>s.core));
 const attributes=learningAttributes.filter(a=>known.has(a.id)&&state.active?.includes(a.id));
 if(hero&&attributes.length<2)return [];
 const arts=learningArts.filter(a=>!a.retired&&known.has(a.id));
 return [...attributes,...arts].map(a=>{
  const isArt=a.id.startsWith('@'),shared=state.talents?.[a.id]||[],parts=[];
  const add=(label,value)=>{const tier=giftaleTalentTier(value);if(tier)parts.push({label,tier})};
  const elementForms=state.formTalents?.[a.id],artForms=state.artTalents?.[a.id];
  if(!isArt&&elementForms){
   for(const [key,data] of Object.entries(elementForms)){
    const label=giftaleTalentForms[key];if(!label)continue;
    add(label+'魔法の威力',data.power);
    add(label+'魔法の'+(a.effect==='shield'?'障壁効果':a.effect==='blind'?'暗闇効果':'補助効果'),data.effect);
   }
  }else if(isArt&&artForms){
   const spell=state.spells.find(s=>s.core===a.id);
   for(const key of artForms.order||[]){
    if(!spell?.artVariants?.[key]||!giftaleTalentForms[key]||!artForms.metric)continue;
    add(giftaleTalentForms[key]+'の'+(artForms.metric==='duration'?'持続適性':'効果強度'),artForms.forms?.[key]?.strength);
   }
  }else add(isArt?'効果強度':'威力',shared[0]);
  if(!['@heal','@mana'].includes(a.id)){add('範囲展開',shared[1]);add('射程',shared[2]);}
  add('消費効率',shared[3]);
  const lines=['極めて高い','高い'].flatMap(tier=>{
   const labels=parts.filter(p=>p.tier===tier).map(p=>p.label);
   return labels.length?[{tier,labels}]:[];
  });
  return {id:a.id,name:a.name,isArt,lines};
 }).filter(row=>row.lines.length);
}
function giftaleTalentPanel(state,{hero=false,heading=true}={}){
 const rows=giftaleTalentRows(state,{hero});
 if(!rows.length)return '';
 return '<section class="talent-summary" aria-label="得意な魔法">'+(heading?'<h3>才能</h3>':'')+
 rows.map(row=>'<div class="talent-core"><h4>'+giftaleIcons.icon(row.id)+esc(row.name)+(row.isArt?'':'属性')+'</h4>'+
 row.lines.map(line=>'<div class="talent-line"><span class="talent-tier'+(line.tier==='極めて高い'?' talent-exceptional':'')+'">'+line.tier+'</span><span>'+line.labels.map(esc).join('・')+'</span></div>').join('')+'</div>').join('')+'</section>';
}
function giftaleTalentDialogPage(d,state,name,actor,finish,label='冒険へ'){
 d.className='map-dialog talent-discovery-dialog';d.setAttribute('aria-label',name+'の才能');
 d.innerHTML='<header><small>才能の発見</small><h2>'+esc(name)+'の才能</h2></header><div class="talent-discovery-avatar">'+avatarSVG(actor,true)+'</div>'+
 '<p class="talent-discovery-note">得意な魔法や改良の方向を見つけよう。</p>'+
 (giftaleTalentPanel(state,{heading:false})||'<p class="talent-discovery-note">魔法の使い方を工夫して、得意な戦い方を見つけよう。</p>')+
 '<footer><button class="map-main">'+esc(label)+'</button></footer>';
 d.scrollTop=0;const button=d.querySelector('footer button');button.onclick=finish;button.focus({preventScroll:true});
}
