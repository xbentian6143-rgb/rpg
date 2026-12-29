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
 if(screen==='home')return 'explore';
 if(screen==='dungeon')return progress.storyRead?.[1]?'cave':'chapter';
 return null;
}
function giftaleFirstAdventure(progress){
 return progress?.giftaleIntro==='done'&&!Object.values(progress.records||{}).some(Boolean);
}

// There is one tutorial: combat -> first cave -> ordinary spell book -> save a tune.
function renewalWorkshopRequired(progress){
 if(progress?.giftaleIntro!=='done'||!progress.records?.['grass-cave']||progress.tutorialCompleteV2||progress.spellWorkshopV1?.tuned||Object.keys(progress.records).some(id=>id!=='grass-cave'&&progress.records[id]))return false;
 const w=progress.spellWorkshopV1;
 // An old save with no legal trade-off must never strand the player in the book.
 if(w?.renewalVersion===3&&w.spellIds?.length===1&&progress.learning?.spells?.some(s=>s.id===w.spellIds[0]))return true;
 return !!giftaleSpellWorkshopCreate(progress);
}
function giftaleSpellWorkshopCreate(progress,startLevel=2){
 if(progress.spellWorkshopV1?.tuned||progress.tutorialCompleteV2||progress.giftaleIntro!=='done')return null;
 const spells=progress.learning?.spells||[];
 const awakened=typeof giftaleSecondSpell==='function'?giftaleSecondSpell(progress):null;
 const eligible=s=>!!s&&renewalOptions(progress.learning,s).length>1;
 // The boss spell and Mana Charge can share a level. Their order can vary.
 // Fall back to the actual known spells of legacy heroes without that spell.
 const target=eligible(awakened)?awakened:
  spells.find(s=>s.core===progress.learning.renewalSecondary&&eligible(s))||
  spells.find(s=>s.level>startLevel&&!s.core.startsWith('@')&&eligible(s))||
  spells.find(s=>!s.core.startsWith('@')&&eligible(s))||spells.find(eligible);
 return target?{spellIds:[target.id],viewed:false,equipped:false,tuned:false,dismissed:false,renewalVersion:3}:null;
}
function giftaleSpellWorkshopState(progress){
 const w=progress?.spellWorkshopV1;
 if(!renewalWorkshopRequired(progress)||!w||w.dismissed||!Array.isArray(w.spellIds)||!w.spellIds.some(id=>progress.learning?.spells?.some(s=>s.id===id)))return null;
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
 return !!(progress?.giftaleIntro==='done'&&b&&b.id===0&&b.floor<2&&!b.tutorial&&!b.done&&!progress.records?.['grass-cave']);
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

// The initial example is a reversible draft, derived from the saved spell. Each
// intermediate and final state must pass the same validator as ordinary tuning.
function giftaleWorkshopGuidedPlan(spell,basePatch={},currentPatch={}){
 const fields=learningTuneFields(spell),order=['efficiency','strength','range','area','duration'];
 const adjust=(patch,key,delta)=>{const next=JSON.parse(JSON.stringify(patch));next.delta??={};next.delta[key]=(next.delta[key]||0)+delta;return next};
 const signature=patch=>{const s=learningTunePreview(spell,patch);return JSON.stringify([s.shape,s.stats])};
 try{
  const base=signature(basePatch),current=signature(currentPatch);
  for(const from of order.filter(k=>fields.includes(k)))for(const to of ['strength','efficiency','range','area','duration'].filter(k=>k!==from&&fields.includes(k))){
   const down=adjust(basePatch,from,-1),up=adjust(down,to,1);let d,u;
   try{d=signature(down);u=signature(up)}catch{continue}
   if(u===base||d===base||u===d)continue;
   const step=current===base?'lower':current===d?'raise':current===u?'review':null;
   // Always choose the same deterministic pair, including after reloading a draft.
   return step?{step,from,to,down,up}:null;
  }
 }catch{}
 return null;
}
const giftaleWorkshopStages=['open','lower','raise','review','example_unavailable','adjust_error','save_attempt','save_error','saved'];
function giftaleWorkshopRecord(analytics,stage,at,repeat=false){
 if(!giftaleWorkshopStages.includes(stage))return false;
 const w=analytics.workshopV1??={};
 if(w[stage]&&!repeat)return false;
 const prior=w[stage];w[stage]={firstAt:prior?.firstAt||at,lastAt:at,count:Math.min(10000,(prior?.count||0)+1)};return true;
}
