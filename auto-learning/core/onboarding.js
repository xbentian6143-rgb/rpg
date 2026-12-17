// The introductory spotlight teaches controls, not a prescribed combat tactic.
// The current turn's pick/aim flags live in the existing resumable battle.
function giftaleTutorialGuideStep(progress,b,canCast){
 if(!b?.tutorial||b.done||b.busy||progress?.introGuideV1?.dismissed||progress?.introGuideV1?.cast||!['move','magic'].includes(b.phase))return null;
 if(b.phase==='move')return 'move';
 const flags=b.tutorialGuide||{};
 if(!flags.picked)return 'spell';
 return flags.aimed&&canCast?'cast':'aim';
}
// Point to a sensible example while keeping every legal choice available.
function giftaleTutorialNearestCell(b,cells){
 const enemies=b.enemies.filter(e=>e.hp>0);
 if(!enemies.length||!cells.length)return null;
 const d=v=>Math.min(...enemies.map(e=>Math.abs(v.x-e.x)+Math.abs(v.y-e.y)));
 return cells.reduce((a,z)=>d(z)<d(a)?z:a);
}
function giftaleIntroEntryStep(progress,screen){
 if(progress?.introGuideV1?.dismissed||!giftaleFirstAdventure(progress)||(progress.achievementStats?.dungeons?.['grass-cave']?.attempts||0)>0)return null;
 return screen==='home'?'explore':screen==='dungeon'?'cave':null;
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

// Convert a control into scroll-content coordinates, clamping only at the overlay
// boundary (never the viewport). Scrolling shifts both rect and origin by the same amount.
function giftaleSpotlightLocalRect(rect,origin,width,height,pad=0){
 return {l:Math.max(0,rect.left-origin.left-pad),t:Math.max(0,rect.top-origin.top-pad),r:Math.min(width,rect.right-origin.left+pad),b:Math.min(height,rect.bottom-origin.top+pad)};
}

// First real dungeon, not the standalone slime tutorial. Optional tips never gate combat.
function giftaleFirstCaveGuideEligible(progress,b){
 return !!(progress?.giftaleIntro==='done'&&b&&b.id===0&&!b.tutorial&&!b.done&&!progress.records?.['grass-cave']);
}
function giftaleFirstCaveGuideStep(progress,b,attackTarget,flowActive){
 if(!giftaleFirstCaveGuideEligible(progress,b)||b.busy||flowActive)return null;
 const guide=progress.firstCaveGuideV1||{};
 if(guide.hit){if(guide.utilitiesDismissed)return null;if(!guide.dexSeen)return 'dex';if(!guide.logSeen)return 'log';return null;}
 return attackTarget&&!guide.resistanceDismissed?'resistance':null;
}
function giftaleFirstCaveGuideHit(progress,b){
 if(giftaleFirstCaveGuideEligible(progress,b))(progress.firstCaveGuideV1??={}).hit=true;
}

function giftaleFirstCaveGuideCompleteUtility(progress,b,stage){
 if(!['dex','log'].includes(stage)||giftaleFirstCaveGuideStep(progress,b,false,false)!==stage)return false;
 (progress.firstCaveGuideV1??={})[stage+'Seen']=true;return true;
}
