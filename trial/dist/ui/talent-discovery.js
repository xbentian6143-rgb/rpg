// Read-only character strengths: one representative talent per learned core.
const giftaleTalentTier=value=>typeof value==='number'&&value>=90?'極めて高い':typeof value==='number'&&value>=70?'高い':null;
const giftaleTalentAttack={melee:'近接攻撃',ranged:'遠距離攻撃',aura:'周囲への攻撃',emission:'放出攻撃',area:'範囲攻撃',placement:'設置攻撃'};
const giftaleTalentEffects={shield:'障壁',blind:'暗闇',freeze:'凍結',burn:'火傷',heal:'回復',poison:'毒',resonance:'共鳴',gravity:'重力',time:'時間加速',life:'生命の回復',pierce:'耐性弱体',push:'吹き飛ばし',pull:'引き寄せ'};
const giftaleTalentArtActions={heal:'自分のHPを回復する',mana:'自分のMPを回復する',guard:'味方の防御を高める',boost:'味方の攻撃力を高める',weak:'敵の攻撃力を下げる',cure:'味方を回復する',supply:'味方のMPを回復する',regen:'味方のHPを再生する',manaregen:'味方のMPを再生する',clean:'状態異常を取り除く',shield:'障壁で身を守る',wall:'壁を作って戦場を守る',evade:'味方の回避力を高める',break:'敵の防御を下げる',root:'敵の動きを封じる',blind:'敵を暗闇にする',block:'敵の回復を妨げる',push:'敵を押し出す',pull:'敵を引き寄せる',dash:'魔法で転移する',reflect:'攻撃を反射する',nullify:'攻撃を無効にする',seal:'敵の魔法を封じる'};
function giftaleTalentHighlights(state,{hero=false,only=null}={}){
 if(!state?.spells)return [];
 const known=new Set(state.spells.map(s=>s.core));
 const attributes=learningAttributes.filter(a=>known.has(a.id)&&state.active?.includes(a.id));
 if(hero&&attributes.length<2)return [];
 const arts=learningArts.filter(a=>!a.retired&&known.has(a.id));
 const highlights=[];
 for(const a of [...attributes,...arts]){
  if(only&&a.id!==only)continue;
  const isArt=a.id.startsWith('@'),shared=state.talents?.[a.id]||[],candidates=[];
  const action=giftaleTalentArtActions[a.id.slice(1)]||a.name+'を使う',name=a.name+(isArt?'':'属性');
  const add=(title,value,bonus=0,tip='')=>{
   if(giftaleTalentTier(value))candidates.push({id:a.id,title,tip,score:value+bonus,value});
  };
  const utility=(i)=>typeof shared[i]==='number'?shared[i]:0;
  const formBonus=key=>['aura','emission','area','placement'].includes(key)?utility(1)*.045:utility(2)*.025;
  const formTip=key=>['aura','emission','area','placement'].includes(key)&&utility(1)>=70?'範囲を広げる改良と好相性':key==='ranged'&&utility(2)>=70?'射程を伸ばす改良と好相性':'';
  const elementForms=state.formTalents?.[a.id],artForms=state.artTalents?.[a.id];
  if(!isArt&&elementForms){
   for(const [key,data] of Object.entries(elementForms)){
    if(!giftaleTalentAttack[key])continue;
    add(name+'の'+giftaleTalentAttack[key]+'が得意',data.power,formBonus(key),formTip(key));
    if(giftaleTalentEffects[a.effect]){
     const title=a.effect==='shield'?name+'の障壁で守るのが得意':name+'の'+giftaleTalentEffects[a.effect]+'効果を活かすのが得意';
     const formLabel={melee:'近距離魔法',ranged:'遠距離魔法',aura:'周囲魔法',emission:'放出魔法',area:'範囲魔法',placement:'設置魔法'}[key];
     add(title,data.effect,formBonus(key),formLabel+'で効果を高めやすい');
    }
   }
  }else if(isArt&&artForms){
   const spell=state.spells.find(s=>s.core===a.id);
   for(const key of artForms.order||[]){
    if(!artForms.metric||(!state.fixedArtForms&&!spell?.artVariants?.[key]))continue;
    const title=artForms.metric==='duration'?a.name+'の効果を長く保つのが得意':action+'のが得意';
    const formLabel={basic:'指定単点',self:'自分単点',aura:'周囲',emission:'放出',area:'範囲',placement:'設置'}[key];
    add(title,artForms.forms?.[key]?.strength,formBonus(key),formLabel+'型の'+a.name+'と好相性');
   }
  }else add(isArt?action+'のが得意':name+'の強力な攻撃が得意',shared[0]);
  // Utility alone is useful but less defining than an outstanding attack/effect.
  if(!['@heal','@mana'].includes(a.id)){
   add(isArt?a.name+'を広い範囲に展開するのが得意':name+'の魔法を広範囲に展開するのが得意',shared[1],-12);
   add(isArt?a.name+'を遠くまで届けるのが得意':name+'の魔法を遠くまで届けるのが得意',shared[2],-12);
  }
  add(isArt?a.name+'を効率よく使うのが得意':name+'の魔法を少ないMPで使うのが得意',shared[3],-12);
  candidates.sort((a,b)=>b.score-a.score||b.value-a.value);
  if(candidates.length)highlights.push(candidates[0]);
 }
 return highlights.sort((a,b)=>b.score-a.score||b.value-a.value).slice(0,only?1:3);
}
function giftaleTalentCards(rows){
 return '<div class="talent-highlights">'+rows.map((row,i)=>'<div class="talent-highlight'+(i===0?' talent-highlight-first':'')+'"><span class="talent-highlight-icon" aria-hidden="true">'+giftaleIcons.icon(row.id)+'</span><div class="talent-highlight-copy"><strong>'+esc(row.title)+'</strong>'+(row.tip?'<small>'+esc(row.tip)+'</small>':'')+'</div></div>').join('')+'</div>';
}
function giftaleTalentPanel(state,{hero=false,heading=true}={}){
 const rows=giftaleTalentHighlights(state,{hero});
 if(!rows.length)return '';
 return '<section class="talent-summary" aria-label="得意な魔法">'+(heading?'<h3>得意な魔法</h3>':'')+giftaleTalentCards(rows)+'</section>';
}
function giftaleTalentDialogPage(d,state,name,actor,finish,label='冒険へ'){
 d.className='map-dialog talent-discovery-dialog';d.setAttribute('aria-label',name+'の才能');
 d.innerHTML='<header><small>才能の発見</small><h2>'+esc(name)+'の才能</h2></header><div class="talent-discovery-avatar">'+avatarSVG(actor,true)+'</div>'+
 (giftaleTalentPanel(state,{heading:false})||'<p class="talent-discovery-note">魔法の使い方を工夫して、得意な戦い方を見つけよう。</p>')+
 '<footer><button class="map-main">'+esc(label)+'</button></footer>';
 d.scrollTop=0;const button=d.querySelector('footer button');button.onclick=finish;button.focus({preventScroll:true});
}
