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
function giftaleSpellWorkshopStep(w){
 return !w?.viewed?'view':!w.equipped?'equip':!w.tuned?'tune':'complete';
}
// Atomic swap: no transient empty slot, duplicate spell, or unknown spell.
function giftaleBookSwappedDeck(deck,ownedIds,incoming,outgoing){
 if(!Array.isArray(deck)||deck.length!==6||new Set(deck).size!==6||!deck.every(id=>ownedIds.includes(id))||!ownedIds.includes(incoming)||deck.includes(incoming)||!deck.includes(outgoing))return null;
 return deck.map(id=>id===outgoing?incoming:id);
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
