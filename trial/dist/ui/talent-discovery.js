// One strength per known affinity, shared by portraits, the book, level-ups
// and automatic equipment. This pass never generates, unlocks or equips magic.
const giftaleTalentTier=value=>typeof value==='number'&&value>=90?'極めて高い':typeof value==='number'&&value>=70?'高い':null;
const giftaleTalentAttack={melee:'近接攻撃',ranged:'遠距離攻撃',aura:'周囲への攻撃',emission:'放出攻撃',area:'範囲攻撃',placement:'設置攻撃'};
const giftaleTalentForms={basic:'指定単点',self:'自分単点',melee:'近接',ranged:'遠距離',aura:'周囲',emission:'放出',area:'範囲',placement:'設置'};
const giftaleTalentEffects={shield:'障壁',blind:'暗闇',freeze:'凍結',burn:'火傷',heal:'回復',poison:'毒',resonance:'共鳴',gravity:'重力',time:'時間加速',life:'回復',pierce:'耐性弱体',push:'吹き飛ばし',pull:'引き寄せ'};

const giftaleTalentActions={
 shield:'障壁を張る',blind:'敵の視界を奪う',freeze:'敵を凍らせる',burn:'敵を燃やす',heal:'回復する',
 poison:'敵を毒にする',resonance:'共鳴を起こす',gravity:'重力を操る',time:'時間を早める',
 life:'回復する',pierce:'耐性を弱める',push:'敵を吹き飛ばす',pull:'敵を引き寄せる'
};

function giftaleTalentOverview(state,{hero=false,only=null}={}){
 const learned=[],future=[];
 if(!state?.spells?.length)return {learned,future};
 // Both attributes may already be rolled before the hero's second awakening.
 const known=new Set(state.spells.map(s=>s.core));
 const attributes=learningAttributes.filter(a=>known.has(a.id)&&state.active?.includes(a.id));
 if(hero&&attributes.length<2)return {learned,future};
 const arts=learningArts.filter(a=>!a.retired&&known.has(a.id));
 const rank=(a,b)=>b.score-a.score||b.value-a.value;
 for(const a of [...attributes,...arts]){
  const id=a.id;
  if(only&&id!==only)continue;
  const isArt=id.startsWith('@'),name=a.name+(isArt?'':'属性');
  const shared=state.talents?.[id]||[],element=state.formTalents?.[id],art=state.artTalents?.[id];
  const originals=state.spells.filter(s=>s.core===id);
  // Legacy support magic can have several unlocked variants. Only the
  // selected one actually appears in this book or on the battlefield.
  const spells=originals.map(s=>{
   const key=state.tuning?.[s.id]?.artForm;
   return key&&s.artVariants?.[key]?{...s,...s.artVariants[key],artForm:key,id:s.id}:s;
  });
  const now=[],later=[];
  function add(reason,value,matches,{bonus=0,key=null,title=reason+'が得意'}={}){
   if(!giftaleTalentTier(value))return;
   const row={id,title,reason,value,score:value+bonus,spellIds:matches.map(s=>s.id)};
   if(matches.length)now.push(row);
   else if(key&&value>=90&&!originals.some(s=>s.artVariants?.[key]))later.push(row);
  }
  function formBonus(key){
   return ['aura','emission','area','placement'].includes(key)?(shared[1]||0)*.045:
     ['basic','ranged'].includes(key)?(shared[2]||0)*.025:0;
  }
  if(!isArt&&element){
   for(const [key,data] of Object.entries(element)){
    if(!giftaleTalentAttack[key])continue;
    const hits=spells.filter(s=>(s.form==='basic'?s.reach:s.form)===key);
    const opts={key,bonus:formBonus(key)};
    add(name+'の'+giftaleTalentAttack[key],data.power,hits,opts);
    const effect=giftaleTalentEffects[a.effect];
    if(effect){
     const mode=a.name+'の'+giftaleTalentForms[key]+'魔法';
     add(mode+'による'+effect,data.effect,hits,{...opts,title:mode+'で'+giftaleTalentActions[a.effect]+'のが得意'});
    }
   }
  }else if(isArt&&art){
   if(art.metric)for(const key of art.order||[]){
    if(!giftaleTalentForms[key])continue;
    const label=giftaleTalentForms[key]+'型の'+a.name;
    const duration=art.metric==='duration';
    add(label+(duration?'の持続延長':''),art.forms?.[key]?.strength,spells.filter(s=>s.artForm===key),
        {key,bonus:formBonus(key),title:label+(duration?'を長持ちさせるのが得意':'が得意')});
   }
  }else{
   const label=({'@heal':'自分のHP回復','@mana':'自分のMP回復'})[id]||(isArt?name:name+'の攻撃');
   add(label,shared[0],spells.filter(s=>!s.fixedStrength));
  }
  // Rank shared utility below an outstanding form, and only list spells
  // whose construction actually allows that kind of improvement.
  if(id!=='@heal'&&id!=='@mana'){
   add(name+'の範囲拡大',shared[1],spells.filter(s=>s.form!=='basic'&&s.shape!=='point'),
       {bonus:-12,title:(isArt?name:a.name+'の魔法')+'の範囲を広げるのが得意'});
   add(name+'の射程延長',shared[2],spells.filter(s=>s.target!=='self'&&s.reach!=='melee'&&!['aura','emission'].includes(s.form)),
       {bonus:-12,title:name+'の射程を伸ばすのが得意'});
  }
  add(name+'の消費効率',shared[3],spells,{bonus:-12,title:(isArt?name+'を効率よく使う':name+'の魔法を少ないMPで使う')+'のが得意'});
  now.sort(rank);later.sort(rank);
  if(now.length)learned.push(now[0]);
  if(later.length&&(!now.length||rank(later[0],now[0])<0))future.push(later[0]);
 }
 return {learned:learned.sort(rank).slice(0,only?1:3),future:future.sort(rank).slice(0,1)};
}

function giftaleTalentHighlights(state,options){
 return giftaleTalentOverview(state,options).learned;
}
function giftaleTalentMatch(state,spell){
 if(!spell?.id)return '';
 return giftaleTalentHighlights(state).find(row=>row.id===spell.core&&row.spellIds.includes(spell.id))?.reason||'';
}

function giftaleTalentSpellList(row,{state,ownerIndex,deck=[],compact=false}){
 if(!state||!row.spellIds?.length)return '';
 const equipped=id=>deck.includes(id);
 const spells=row.spellIds.map(id=>state.spells.find(s=>s.id===id)).filter(Boolean)
  .sort((a,b)=>Number(equipped(b.id))-Number(equipped(a.id)));
 const button=Number.isInteger(ownerIndex);
 const spellLine=s=>{
  const name=typeof learnName==='function'?learnName(s,state):(s.name||s.id);
  const words='<span>'+esc(name)+'</span>'+(equipped(s.id)?'<small>装備中</small>':'');
  if(!button)return '<div class="talent-spell">'+words+'</div>';
  return '<button type="button" class="talent-spell" aria-haspopup="dialog" data-spell="'+esc(s.id)+'" onclick="giftaleOpenSpellDetail('+ownerIndex+',this.dataset.spell)">'+words+'</button>';
 };
 const count=compact?1:2;
 const rest=spells.length>count&&!compact?'<details class="talent-more"><summary>ほか'+(spells.length-count)+'つの魔法</summary>'+spells.slice(count).map(spellLine).join('')+'</details>':'';
 return '<div class="talent-spells">'+spells.slice(0,count).map(spellLine).join('')+rest+'</div>';
}
function giftaleTalentCards(rows,options={}){
 return '<div class="talent-highlights">'+rows.map((row,i)=>'<div class="talent-highlight'+(i===0?' talent-highlight-first':'')+'"><span class="talent-highlight-icon" aria-hidden="true">'+giftaleIcons.icon(row.id)+'</span><div class="talent-highlight-copy"><strong>'+esc(row.title)+'</strong>'+giftaleTalentSpellList(row,options)+'</div></div>').join('')+'</div>';
}
function giftaleTalentPanel(state,{hero=false,heading=true,compact=false,limit=compact?2:3,deck,ownerIndex}={}){
 const {learned,future}=giftaleTalentOverview(state,{hero});
 const rows=learned.slice(0,limit);
 if(!rows.length&&!future.length)return '';
 if(compact&&!rows.length)return '<section class="talent-summary talent-compact talent-future"><small>これから楽しみな才能（魔法は未習得）</small>'+giftaleTalentCards(future)+'</section>';
 const later=!compact&&future.length?'<details class="talent-future"'+(rows.length<2?' open':'')+'><summary>これから楽しみな才能</summary>'+giftaleTalentCards(future)+'<small>このタイプの魔法を覚えたら、試してみよう。</small></details>':'';
 return '<section class="talent-summary'+(compact?' talent-compact':'')+'" aria-label="得意な魔法">'+(heading&&rows.length?'<h3>才能を活かせる魔法</h3>':'')+
  (rows.length?giftaleTalentCards(rows,{state,deck,ownerIndex,compact}):'')+later+'</section>';
}
function giftaleCharacterTalents(member){
 const ownerIndex=member?roster().indexOf(member):-1;
 if(member&&ownerIndex<0)return '';
 const build=member?companionBuild(member.seed,p.level):p;
 return giftaleTalentPanel(build.learning,{hero:!member,ownerIndex,deck:build.learningDeck});
}
function giftaleTalentDialogPage(d,state,name,actor,finish,label='冒険へ'){
 d.className='map-dialog talent-discovery-dialog';d.setAttribute('aria-label',name+'の才能');
 d.innerHTML='<header><small>才能の発見</small><h2>'+esc(name)+'の才能</h2></header><div class="talent-discovery-avatar">'+avatarSVG(actor,true)+'</div>'+
 (giftaleTalentPanel(state,{heading:false})||'<p class="talent-discovery-note">魔法の使い方を工夫して、得意な戦い方を見つけよう。</p>')+
 '<footer><button class="map-main">'+esc(label)+'</button></footer>';
 d.scrollTop=0;const button=d.querySelector('footer button');button.onclick=finish;button.focus({preventScroll:true});
}
