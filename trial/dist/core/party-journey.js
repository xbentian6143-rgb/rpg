// A saved recruit, including an unversioned one, owns their original roll.
// Only fresh previews and isolated simulations inherit the current generation.
function giftaleCompanionBook(seed,member){
 const rules=member?(member.talentRules??1):(p.learning?.talentRules>=3?p.learning.talentRules:1);
 const opening=member&&member.renewalCandidateVersion!==3?2:3;
 const state=learningCreate(seed,!!member?.renewalLegacyOpening,opening,rules,
  member?!!member.fixedArtForms:!!p.learning?.fixedArtForms,member?member.attackFormsVersion===2:rules>=3);
 if(member?.legacyPlacementThrough!=null)state.legacyPlacementThrough=member.legacyPlacementThrough;
 return state;
}

// Only new companions opt in. An older save keeps its original spell and deck IDs.
function giftaleCompanionProgress(member,state,level){
 if(member?.journeyRole!=='apprentice'){
  learningAdvance(state,level);
  return;
 }
 // Reserve the seeded second spell and its ID. Before the moon corridor, all ordinary
 // level rolls are drawn from the basic element and arts alone. Replaying those
 // same rolls after the event preserves tuning, proficiency and deck references.
 learningAdvance(state,Math.min(level,2));
 const second=state.renewalSecondary;
 const special=state.spells.find(s=>s.core===second);
 state.spells=state.spells.filter(s=>s.core!==second);
 state.active=[state.renewalPrimary];
 const at=member.secondAwakened?member.secondLevel:Infinity;
 learningAdvance(state,Math.min(at,level));
 if(level>=at&&(member.palaceSpell||special)){
  state.active.push(second);
  // Old temple saves already own the Lv.2 roll. For the palace and the
  // star field, replay the grants after the ordinary rolls of that level.
  if(member.palaceSpell)renewalAddSpell(state,{...member.palaceSpell},at,[]);
  else state.spells.push(special);
  const extra=member.starSpell;
  if(extra&&extra.level<=level){
   learningAdvance(state,extra.level);
   renewalAddSpell(state,{...extra},extra.level,[]);
  }
  learningAdvance(state,level);
 }else delete state.renewalSecondary;
}

// Deck access and tuning unlock separately. Use the account passed in when
// reconstructing a read-only report; never consult the active save there.
function giftaleCanEquip(member,hero=p){
 if(!member)return false;
 const first=hero.companion===member;
 if(!first&&!hero.extraCompanions?.includes(member))return false;
 const cleared=hero.records||{};
 return !!(cleared['world-tree']||cleared['union-sanctuary']||cleared['twin-fort']||
  (first&&cleared['deep-sea-temple']));
}
function giftaleManualDeck(member,state,hero=p){
 if(!giftaleCanEquip(member,hero)||member.magicAuto||!Array.isArray(member.manualDeck))return [];
 const known=new Set(state.spells.map(s=>s.id));
 return [...new Set(member.manualDeck)].filter(id=>known.has(id)).slice(0,6);
}
// Prefer a talent only for near ties in the same role. Its effect on damage,
// cost and range is already included in the performance score.
function giftaleAutoPick(options,score,affinities){
 options.sort((a,b)=>score(b)-score(a)||a.s.id.localeCompare(b.s.id));
 const best=options[0];
 if(!best||!affinities.size||affinities.has(best.s.id))return best;
 const top=score(best),floor=top-Math.abs(top)*.05;
 return options.find(x=>x.role===best.role&&score(x)>=floor&&affinities.has(x.s.id))||best;
}

// Automatic equipment considers current performance, never rarity or acquisition
// level alone. Reserve complementary roles rather than choosing six similar spells.
function giftaleCompanionAuto(member,n){
 const state=n.learning,deck=[],chosen=[];
 const affinities=new Set(typeof giftaleTalentHighlights==='function'?
  giftaleTalentHighlights(state).flatMap(row=>row.spellIds||[]):[]);
 const pool=state.spells.flatMap(s=>{
  const a=learnDef(s);if(!a||a.retired||a.effect==='space')return [];
  const v=learningEffectiveSpell(state,s.id),c=learningPerformance(state,v,n);
  if(c.mp>n.mp||c.hpCost>=n.hp)return [];
  const broad=c.attack&&c.tiles>1;
  const expected=broad?1+Math.min(2,(c.tiles-1)*.24):1;
  const reach=c.range+(broad?Math.min(2,c.tiles*.18):0);
  const cost=Math.max(1,c.mp);
  const attackScore=c.damage*expected/(cost+Math.max(4,n.mp*.06))*.6+
   c.damage*expected/Math.max(20,n.power)*2+reach*.7+
   (c.effect?1:0)-Math.max(0,c.mp/n.mp-.28)*8;
  const supportScore=(c.strength||1)*Math.sqrt(Math.min(5,c.tiles))*
   Math.max(1,Math.sqrt(c.duration||1))*8/(1+cost/Math.max(12,n.mp*.15))+
   c.range*.5+(c.effect==='clean'||c.effect==='root'||c.effect==='seal'?2:0);
  const role=c.attack?(broad?'multi':c.range>=2?'distance':'close'):v.core;
  return [{s:v,c,broad,role,score:c.attack?attackScore:supportScore}];
 });
 const add=(test,score=x=>x.score)=>{
  if(chosen.length>=6)return;
  const pick=giftaleAutoPick(pool.filter(x=>!deck.includes(x.s.id)&&test(x)),score,affinities);
  if(pick){chosen.push(pick);deck.push(pick.s.id)}
 };
 // At least one viable attack from each awake element, with strong basic
 // ranged and multi-target coverage where the repertoire permits it.
 for(const core of state.active)add(x=>x.c.attack&&x.s.core===core);
 if(!chosen.some(x=>x.c.attack&&x.c.range>=2))add(x=>x.c.attack&&x.c.range>=2);
 if(!chosen.some(x=>x.broad))add(x=>x.broad);
 // Keep a recovery option for each resource, without making expensive
 // support spells count as attacks.
 add(x=>x.s.core==='@heal',x=>x.c.strength/Math.max(1,x.c.mp));
 add(x=>x.s.core==='@mana',x=>x.c.strength/Math.max(1,x.c.hpCost));
 if(!chosen.some(x=>!x.c.attack&&!['@heal','@mana'].includes(x.s.core)))
  add(x=>!x.c.attack&&!['@heal','@mana'].includes(x.s.core));
 while(deck.length<6){
  const before=deck.length;
  add(()=>true,x=>x.score-chosen.filter(y=>y.s.core===x.s.core&&y.s.form===x.s.form&&y.s.reach===x.s.reach&&y.s.artForm===x.s.artForm).length*5);
  if(deck.length===before)break;
 }
 return deck.length?deck:learningAutoDeck(n);
}

function giftaleAllyAwakePending(){
 const member=p.companion;
 if(!member?.awakeningPending||!member.secondAwakened)return null;
 const build=companionBuild(member.seed,p.level);
 const spell=build.learning.spells.find(s=>s.core===build.learning.renewalSecondary);
 if(!spell)return null;
 build.appearance=member.appearance;
 return {member,build,spell};
}
// This event is outside the cave tutorial. Let the apprentice show their
// strongest form, including close-range, self-centered and directed attacks.
// The element itself is fixed at recruitment and cannot be changed by a guess.
function giftaleAllyAwakeningSpell(state,core,level,random){
 const talents=state.formTalents?.[core.id];
 if(!talents)return renewalAwakeningSpell(state,core,level,random);
 const affinity=key=>Math.max(talents[key].power,talents[key].effect??0);
 const key=Object.keys(talents).filter(k=>k!=='placement')
  .sort((a,b)=>affinity(b)-affinity(a)||talents[b].power-talents[a].power)[0];
 for(let i=0;i<128;i++){
  const s=learningCandidate(state,core,level,random);
  if(!s||learningFormKey(s)!==key)continue;
  const v=learningAcquisitionPerformance(state,s);
  if(v.damage>=25&&v.mp<=60)return s;
 }
 // If no affordable roll fits, use the same form with a compact footprint.
 // Cost is checked against the base 100 MP a recruit always starts with.
 const point=key==='melee'||key==='ranged',form=point?'basic':key;
 const stats={strength:2,efficiency:6,range:key==='ranged'||key==='area'?2:0,area:0,duration:0};
 const budget=(core.tier==='rare'?7:5)+learningFormCost(core,form)+stats.strength+stats.efficiency+stats.range;
 return {core:core.id,level,form,shape:point?'point':form==='emission'?'line':'cross',target:'enemy',
  ...(point?{reach:key}:{}),budget,stats};
}
function giftaleAllyAwaken(){
 const member=p.companion;
 if(member?.journeyRole!=='apprentice'||member.secondAwakened||p.level<2||!(p.records?.['moon-corridor']||p.records?.['forgotten-palace']))return null;
 const state=giftaleCompanionBook(member.seed,member);
 const core=learningAttributes.find(a=>a.id===state.renewalSecondary);
 const spell=giftaleAllyAwakeningSpell(state,core,p.level,learningRandom(member.seed^renewalHash('forgotten-palace')));
 if(!spell)return null;
 member.palaceSpell=spell;
 member.secondAwakened=true;
 member.secondLevel=p.level;
 member.awakeningPending=true;
 const event=giftaleAllyAwakePending();
 if(!event){
  delete member.secondAwakened;delete member.secondLevel;delete member.awakeningPending;delete member.palaceSpell;
  return null;
 }
 return giftaleAllyEquipEvent(event);
}
function giftaleAllyEquipEvent(event){
 const {member}=event;
 // An explicitly filled deck belongs to its player. Do not displace a chosen
 // spell. A free slot can safely take the newly discovered spell.
 const manual=giftaleManualDeck(member,event.build.learning);
 if(manual.length&&manual.length<6&&!manual.includes(event.spell.id)){
  member.manualDeck=[...manual,event.spell.id];
  event.build.learningDeck=[...member.manualDeck];
 }
 if(typeof giftaleMarkNewSpells==='function')giftaleMarkNewSpells(member,[event.spell]);
 return event;
}

// The first star-field clear always teaches a different use of the same
// affinity, even if the battle gave no level or the book is already full.
function giftaleAllyVariation(){
 const member=p.companion;
 if(member?.journeyRole!=='apprentice'||!member.secondAwakened||member.starSpell||!p.records?.['star-waste'])return null;
 const before=companionBuild(member.seed,p.level),state=before.learning;
 const core=learningAttributes.find(a=>a.id===state.renewalSecondary);
 const known=state.spells.filter(s=>s.core===core?.id);
 if(!known.length)return null;
 const r=learningRandom(member.seed^renewalHash('star-waste'));
 let best=null,score=-1;
 for(let i=0;i<96;i++){
  const s=learningCandidate(state,core,p.level,r);
  if(!s||s.form==='placement'||s.form===known[0].form||known.some(old=>learningDominated(s,old)))continue;
  const v=learningPerformance(state,s,before);
  if(v.damage<15||v.mp>Math.min(before.mp,70)||(!v.range&&v.tiles<2))continue;
  const rank=known.some(o=>s.form===o.form)?(known.some(o=>s.form===o.form&&s.shape===o.shape)?0:1):2;
  if(rank>score){best=s;score=rank}
  if(rank===2)break;
 }
 // High-level rolls can be prohibitively expensive. Guarantee a usable
 // alternative with the same budget rules even for low MP aptitude.
 if(!best){
  const form=known[0].form==='basic'?'aura':'basic';
  best={core:core.id,level:p.level,form,shape:form==='basic'?'point':'cross',target:'enemy',...(state.talentRules>=2&&form==='basic'?{reach:'ranged'}:{}),
   budget:(core.tier==='rare'?7:5)+10,
   stats:{strength:2,efficiency:6,range:form==='basic'?2:0,area:0,duration:0}};
 }
 member.starSpell=best;
 const build=companionBuild(member.seed,p.level);
 return giftaleAllyEquipEvent({member,build,spell:build.learning.spells.at(-1)});
}

function giftaleTeamCores(){
 const used=new Set(p.learning.active);
 for(const c of roster()){
  // Use the seed, not the visible book. It reserves the apprentice's latent
  // affinity too, without revealing it to the player.
  const state=giftaleCompanionBook(c.seed,c);
  for(const core of state.active)used.add(core);
 }
 return used;
}

// The first companion needs an immediate contribution, even before awakening.
// Compare innate opening spells at equal power and without any modifications.
function giftaleOpeningEdge(state,hero=p.learning){
 const pair=s=>s.spells.filter(x=>x.level===1&&x.core===s.renewalPrimary).slice(0,2).map(x=>learningPerformance(s,x));
 const [mine,area]=pair(state),[theirs,other]=pair(hero);
 if(!mine||!area||!theirs||!other)return '';
 if(mine.range>theirs.range)return 'range';
 if(area.tiles>other.tiles)return 'area';
 if(mine.mp<theirs.mp)return 'mp';
 if(mine.damage>theirs.damage)return 'power';
 if(area.mp<other.mp)return 'efficient';
 if(area.damage>other.damage)return 'wide';
 return '';
}
function giftaleAllyGreeting(c,state){
 const core=giftaleIcons.name(state.renewalPrimary);
 return '私は'+c.name+'。'+core+'属性の魔法が使えるよ。これからよろしくね！';
}

// Display the short profile even when the candidate was rolled in the old story.
// Keep the saved roster, profile and seed intact.
function giftaleCandidateBlurb(c){
 const text=c.personality&&c.hobby?c.personality+'。'+c.hobby+'。':c.description||c.personality||'';
 return text.replace('地図を描くことが得意','木彫りが得意');
}
function giftaleRecruitmentPage(){
 const ch=pendingRecruit(),selecting=ch&&recruitChapter===ch;
 let html='<h2>仲間</h2>';
 if(selecting){
  const heading=ch===1?'最初の仲間を選ぶ':'聖域までの案内人を選ぶ';
  const scene=ch===1?'炎の遺跡の調査に、誰を誘おう？':'聖域への道を知る三人が名乗り出た。どの人も、二つの属性を使えるそうだ。';
  html+='<section class="recruit-section"><div class="companion-heading"><h3>'+heading+'</h3><p>'+scene+'</p><p>魔法は選んだ後に分かります。選び直しはできません。</p></div>'+
   companionCandidates().map((c,i)=>companionCard({...c,description:giftaleCandidateBlurb(c)},i)).join('')+
   '</section>';
 }else if(ch){
  html+=ch===1?panel('<p>冒険者ギルドで、炎の遺跡へ向かう仲間が待っています。</p>'+btn('ギルドに立ち寄る','renewalRecruitOpen()')):
   panel('<p>第三章で、聖域までの案内人を選べます。</p>'+btn('ストーリーを読む','openStory(3)'));
 }else if(!roster().length)html+=panel('<p>1-2「群れの森」をクリアすると、最初の仲間に出会えます。</p>');
 if(roster().length){
  const guiding=roster().some(c=>c.journeyRole==='veteran')&&!p.records?.['union-sanctuary'];
  html+='<section class="joined-section"><div class="companion-heading"><h3>'+(guiding?'仲間と案内人':'旅の仲間')+'（'+roster().length+'人）</h3><p>ダンジョン開始時にあなたと同じレベルで参加します。'+(roster().length>2?'一度に出発できるのは主人公を含めて三人までです。':'')+'</p></div>'+joinedCompanionView()+'</section>';
 }
 return html;
}
