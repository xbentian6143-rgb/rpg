// Optional tutorial coaching: reads the actual battle rules, never changes them.
function giftaleTutorialCoach(ch,b){
 if(!b?.tutorial||b.done||b.busy||!['move','magic'].includes(b.phase))return null;
 const enemies=b.enemies.filter(e=>e.hp>0);
 if(!enemies.length)return null;
 const distance=v=>Math.min(...enemies.map(e=>Math.abs(e.x-v.x)+Math.abs(e.y-v.y)));
 if(b.phase==='move'){
  const reach=playerReach(b).sort((a,z)=>distance(a)-distance(z));
  return {step:'move',cell:reach[0]||null};
 }
 const hits=(id,aim)=>{
  const {c,cells}=learningBattlePreview(ch,b,id,aim);
  return c.attack&&c.mp<=b.mp&&canPayHP(ch,b,c)&&enemies.some(e=>cells.some(v=>v.x===e.x&&v.y===e.y));
 };
 // Aim can be the enemy itself or an adjacent/area targeting square.
 const aims=[...enemies.map(e=>({x:e.x,y:e.y})),...Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)}))];
 const findAim=id=>aims.find(a=>hits(id,a));
 const selected=b.deck.includes(b.selected)?b.selected:null;
 const currentAim=selected!=null?findAim(selected):null;
 const flags=b.tutorialGuide||{};
 if(flags.aimed&&selected!=null&&hits(selected,b.aim))return {step:'cast'};
 if(flags.picked&&currentAim)return {step:'aim',cell:currentAim};
 const recommended=currentAim?selected:b.deck.find(id=>findAim(id));
 if(recommended!=null)return {step:'spell',spell:recommended,index:b.deck.indexOf(recommended)};
 return {step:'approach'};
}
function giftaleFirstAdventure(progress){
 return progress?.giftaleIntro==='done'&&!Object.values(progress.records||{}).some(Boolean);
}

// First-cave workshop is character-scoped. Existing cleared saves are not migrated.
function giftaleSpellWorkshopCreate(progress){
 if(progress.spellWorkshopV1||progress.records?.['grass-cave']||progress.giftaleIntro!=='done')return null;
 const spellIds=(progress.learning?.spells||[]).filter(s=>s.level>1).map(s=>s.id);
 return spellIds.length?{spellIds,viewed:false,equipped:false,tuned:false,dismissed:false}:null;
}
function giftaleSpellWorkshopState(progress){
 const w=progress?.spellWorkshopV1;
 if(!w||w.dismissed||!Array.isArray(w.spellIds)||!w.spellIds.some(id=>progress.learning?.spells?.some(s=>s.id===id)))return null;
 return w;
}
// Read the real deck and current spell performance; never mutate state to advance the guide.
function giftaleWorkshopDeckPlan(progress,w,performance){
 if(!w?.viewed)return {step:'view',ids:[]};
 if(w.equipped&&w.tuned)return {step:'complete',ids:[]};
 const deck=progress.learningDeck||[],spells=progress.learning?.spells||[],owned=new Set(spells.map(s=>s.id));
 const learned=w.spellIds.filter(id=>owned.has(id)),equippedNew=learned.filter(id=>deck.includes(id));
 const chosen=w.equipped?(equippedNew.includes(w.equippedId)?w.equippedId:equippedNew[0]):null;
 if(chosen)return {step:'tune',ids:[chosen]};
 const available=learned.filter(id=>!deck.includes(id));
 if(!available.length&&equippedNew.length)return {step:'tune',ids:[equippedNew[0]]};
 if(deck.length<6)return {step:'equip',ids:available};
 const basics=['fire','water','wind','earth','thunder'].map(core=>spells.find(s=>s.core===core&&s.level===1&&s.form==='basic')).filter(s=>s&&deck.includes(s.id));
 const scored=basics.map(s=>{const c=performance(s);return {id:s.id,ratio:c.damage/Math.max(0.000001,c.mp)}}).filter(x=>!Number.isNaN(x.ratio)).sort((a,b)=>a.ratio-b.ratio);
 return scored.length?{step:'remove',ids:[scored[0].id],basic:true}:{step:'remove',ids:deck.filter(id=>owned.has(id)),basic:false};
}
// An optional, validated draft example. Never automatically save a tune.
function giftaleWorkshopTuneExample(spell,patch){
 const fields=learningTuneFields(spell);
 if(!fields.includes('efficiency'))return null;
 for(const from of ['strength','range','area','duration']){
  if(!fields.includes(from))continue;
  const next=JSON.parse(JSON.stringify(patch||{}));next.delta??={};
  next.delta[from]=(next.delta[from]||0)-1;
  next.delta.efficiency=(next.delta.efficiency||0)+1;
  try{learningTunePreview(spell,next);return {patch:next,from}}catch{}
 }
 return null;
}
