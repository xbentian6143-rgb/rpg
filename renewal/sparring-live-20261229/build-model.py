"""Create a server module from the identical, audited game performance code.
Usage: python build-model.py <dist dir> <output mjs>.
No save/QA fixture data or browser UI is included."""
import sys
from pathlib import Path
src=Path(sys.argv[1]); out=Path(sys.argv[2])
parts=[]
def add(name,start=None,end=None):
 t=(src/name).read_text()
 if start:t=t[t.index(start):]
 if end:t=t[:t.index(end)]
 parts.append('// Source: '+name+'\n'+t)
for f in ('core/growth.js','data/learning-catalog.js','core/learning.js','core/learning-performance.js','core/learning-tuning.js'):add(f)
add('core/renewal-raid-levels-20261229-v1.js',end='// Development rehearsal:')
add('core/renewal-raid-levels-20261229-v1.js',start='function renewalPatchKey(',end='function renewalStoryPartySize(')
add('core/party-journey.js',end='function giftaleAllyAwakePending(')
add('ui/talent-discovery.js',end='function giftaleTalentMatch(')
game=(src/'game-raid-levels-20261229-v1.js').read_text()
for prefix in ('const singleNames=','const areaNames=','function learnDef(','const learnSpecialPrefixes=','function learnBaseName(','function learnName(','function learningAutoDeck(','function giftalePlayerName('):
 line=next(l for l in game.splitlines() if l.startswith(prefix)); parts.append(line)
# No module-wide mutable player context: the exact companion helpers use
# explicit owners everywhere on the server.
parts.append('''
function makeCompanion(hero, owner) {
 const level=hero.level, seed=owner.seed;
 if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error('invalid companion seed');
 const n={level,achievementStats:{},uses:structuredClone(owner.uses||{}),spellUses:structuredClone(owner.spellUses||{}),learning:giftaleCompanionBook(seed,owner)};
 rebuildBaseStats(n,learningRandom(seed^0x63c52b8e));
 giftaleCompanionProgress(owner,n.learning,level);
 retireEffectBuff(n);
 const canTune=!!(hero.records?.['union-sanctuary']||hero.records?.['world-tree'])&&!['invite','joined','leader'].includes(hero.returnMap?.pending);
 if(canTune&&owner.magicTuning){n.learning.tuning={};for(const [id,patch] of Object.entries(owner.magicTuning)){const s=n.learning.spells.find(x=>x.id===id);if(s&&learningStoredPatch(s,patch))n.learning.tuning[id]=structuredClone(patch)}}
 learningEnableBalance(n.learning);
 const manual=giftaleManualDeck(owner,n.learning,hero);
 n.learningDeck=manual.length?manual:giftaleCompanionAuto(owner,n);
 return n;
}
const rec=r=>r===true||typeof r?.count==='number'&&r.count>=1;
const rosterOf=p=>[p.companion,...(Array.isArray(p.extraCompanions)?p.extraCompanions:[])].filter(c=>c&&typeof c==='object').slice(0,2);
const num=(x,lo,hi)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<lo||x>hi)throw Error('invalid saved numeric field');return x};
const txt=(x,n)=>Array.from(String(x??'').replace(/[\\x00-\\x1f\\x7f<>]/g,'')).slice(0,n).join('');
const lookKeys=new Set('hairColor skin eyes topColor footwear legColor shoeColor hair palette style face eyeShape brow mouth hat outfit cape accessory held aura earring gender freckles'.split(' '));
function avatar(a){return Object.fromEntries(Object.entries(a||{}).filter(([k,v])=>lookKeys.has(k)&&['string','number','boolean'].includes(typeof v)&&String(v).length<=24));}
const themeKeys=new Set('classic abyss stars parchment sakura holy forest ocean flame frost clockwork dream aurora'.split(' '));
const story=['grass-cave','pack-forest','flame-ruins','deep-sea-temple','sky-tower','demon-castle','twin-fort','phantom-maze','union-sanctuary','silver-city','moon-corridor','forgotten-palace','star-waste','void-gate','world-tree'];
const rewards=[100,150,220,320,450,650,900,1300,1800,2500,3300,4300,5500,7000,8800];
export function progress(payload){
 if(payload?.edition!=='giftale-v2'||typeof payload.activeCharacterId!=='string')throw Error('invalid account');
 const p=payload.characters?.[payload.activeCharacterId]?.progress;
 if(!p||typeof p!=='object')throw Error('missing active character');return p;
}
export function isUnlocked(payload){try{const p=progress(payload);return rec(p.records?.['demon-castle'])&&rosterOf(p).length===2}catch{return false}}
export function snapshot(payload,{theme='classic'}={}){
 if(!isUnlocked(payload))throw Error('sparring locked');
 const hero=structuredClone(progress(payload)), members=[hero,...rosterOf(hero)];
 num(hero.level,1,300);if(!Number.isInteger(hero.level))throw Error('invalid level');
 if(!hero.learning||!Array.isArray(hero.learning.spells)||hero.learning.spells.length>1500)throw Error('invalid spellbook');
 const hname=giftalePlayerName(txt(hero.avatarName,6));
 const chars=members.map((owner,j)=>{
  const ch=j?makeCompanion(hero,owner):hero, st=ch.learning;
  const spells=[...new Set(ch.learningDeck||[])].slice(0,6).map(id=>{
   const s=learningEffectiveSpell(st,id), v=learningPerformance(st,s,ch);
   const result={id:txt(id,100),name:txt(learnName(s,st),80),...v,shape:s.shape,reach:s.reach||null,target:s.target,uses:num(ch.uses?.[s.core]||0,0,1e9),spellUses:num(ch.spellUses?.[id]||0,0,1e9)};
   for(const k of ['damage','mp','hpCost','strength','duration','range','stage','tiles'])num(result[k],0,1000000);
   if(!Object.values(result.special||{}).every(v=>typeof v==='boolean'||typeof v==='string'||typeof v==='number'&&Number.isFinite(v)))throw Error('invalid saved spell');
   return result;
  });
  if(!spells.length)throw Error('empty deck');
  return {name:j?txt(owner.name||'仲間',20):hname,level:num(ch.level,1,300),hp:num(ch.hp,1,30000),mp:num(ch.mp,1,30000),power:num(ch.power,1,30000),defense:num(ch.defense,0,30000),attributes:st.active.slice(0,3).map(v=>txt(v,24)),title:txt(owner.titleEquipped,100),appearance:avatar(j?owner.appearance:hero.avatarAppearance),spells};
 });
 return {name:hname,guild:txt(hero.guildName||hname+'の旅団',16),level:hero.level,theme:themeKeys.has(theme)?theme:'classic',chars};
}
export function baseExperience(payload){const p=progress(payload);return Math.max(0,...story.map((id,i)=>rec(p.records?.[id])?rewards[i]:0));}
export function memberKeys(payload){const p=progress(payload);return [p.learning?.seed,...rosterOf(p).map(c=>c.seed)].map((n)=>String(num(n,0,4294967295)));}
export function syntheticAccount(level=14,seed=103913){
 const p={level,xp:0,uses:{},spellUses:{},achievementStats:{},avatarName:'検証',avatarAppearance:{hair:1},records:{'demon-castle':{count:1},'deep-sea-temple':true},learning:learningCreate(seed,false,3,4,true,true)};
 rebuildBaseStats(p,learningRandom(seed^123));learningAdvance(p.learning,level);learningEnableBalance(p.learning);p.learningDeck=learningAutoDeck(p);
 p.companion={name:'QA A',seed:seed+1,uses:{},spellUses:{},talentRules:4,fixedArtForms:true,attackFormsVersion:2,renewalCandidateVersion:3,learningScheduleVersion:3};
 p.extraCompanions=[{name:'QA B',seed:seed+2,uses:{},spellUses:{},talentRules:4,fixedArtForms:true,attackFormsVersion:2,renewalCandidateVersion:3,learningScheduleVersion:3}];
 return {edition:'giftale-v2',schemaVersion:1,activeCharacterId:'char-synthetic-test',characters:{'char-synthetic-test':{id:'char-synthetic-test',progress:p}},settings:{world:'classic'}};
}
''')
out.write_text('\n'.join(parts)+'\n')
