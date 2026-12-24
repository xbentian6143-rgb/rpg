// Tower rewards only. Apply after all existing formal release overlays and before asset hashing.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const changes = {
  "core/endgame.js": [
    [
      "function endgameSet(key,name,colors,names,floors=null){\n let index=endgameLootSets.length,c={key,name,...colors,parts:[]};\n const kinds=floors?['hat','outfit','footwear','cape','accessory','held']:endgamePartKinds;\n for(const [j,slot] of kinds.entries()){\n  const kind=slot==='accessory'&&key==='raid-wind'?'earring':slot;\n",
      "function endgameSet(key,name,colors,names,floors=null){\n let index=endgameLootSets.length,c={key,name,...colors,parts:[]};\n const kinds=floors?['hat','outfit','footwear','cape','accessory','earring','held']:endgamePartKinds;\n for(const [j,slot] of kinds.entries()){\n  const kind=slot==='accessory'&&key==='raid-wind'?'earring':slot;\n"
    ],
    [
      "  const part={id:key+'-'+kind,kind,v,name:name+'の'+names[j],set:key,floor:floors?.[j]||null};\n  if(kind==='footwear'&&!floors)part.legacyId=key+'-shoeColor';\n  if(kind==='earring')part.legacyId=key+'-accessory';\n  c.parts.push(part);\n }\n",
      "  const part={id:key+'-'+kind,kind,v,name:name+'の'+names[j],set:key,floor:floors?.[j]||null};\n  if(kind==='footwear'&&!floors)part.legacyId=key+'-shoeColor';\n  if(kind==='earring'&&!floors)part.legacyId=key+'-accessory';\n  c.parts.push(part);\n }\n"
    ],
    [
      " if(D.length!==endgameStoryCount||dungeonIds.length!==endgameStoryCount||rewards.length!==16)throw Error('invalid story base');\n for(let mode of endgameTowerModes){\n  endgameSet('tower-'+mode.id,mode.name+'の塔守',{color:mode.color,dark:mode.dark,light:mode.light,legacyColor:mode.legacyColor,legacyDark:mode.legacyDark},['兜','戦衣','足元','外套','勲章','塔杖'],[10,30,40,60,70,90]);\n  for(let [j,floor] of [20,50,100].entries())endgameAuraData.push({id:67+endgameAuraData.length,mode:mode.id,floor,tier:j+1,name:mode.name+'の塔・'+['踏破者','征服者','頂天'][j],color:mode.color,light:mode.light});\n  let prev=null;\n  for(let block=0;block<endgameTowerCap/10;block++){\n",
      " if(D.length!==endgameStoryCount||dungeonIds.length!==endgameStoryCount||rewards.length!==16)throw Error('invalid story base');\n for(let mode of endgameTowerModes){\n  endgameSet('tower-'+mode.id,mode.name+'の塔守',{color:mode.color,dark:mode.dark,light:mode.light,legacyColor:mode.legacyColor,legacyDark:mode.legacyDark},['兜','戦衣','足元','外套','勲章','耳飾り','塔杖'],[10,20,30,40,60,70,90]);\n  for(let [j,floor] of [50,80,100].entries())endgameAuraData.push({id:67+endgameAuraData.length,mode:mode.id,floor,tier:j+1,name:mode.name+'の塔・'+['挑戦者','探求者','踏破者'][j],color:mode.color,light:mode.light});\n  let prev=null;\n  for(let block=0;block<endgameTowerCap/10;block++){\n"
    ],
    [
      "function endgameLootOwned(owner,part){\n if(part.floor){\n  // Old saves may only have the 80F leggings record. It unlocks the same 40F pair.\n  return !!(owner.records?.[part.set+'-'+String(part.floor).padStart(3,'0')]||\n    (part.kind==='footwear'&&owner.records?.[part.set+'-080']));\n }\n const loot=owner.endgameLoot;\n",
      "function endgameLootOwned(owner,part){\n if(part.floor){\n  // Tower rewards are defined by the current cleared floor, not old equipment ownership.\n  return !!owner.records?.[part.set+'-'+String(part.floor).padStart(3,'0')];\n }\n const loot=owner.endgameLoot;\n"
    ],
    [
      "}\nfunction endgamePart(kind,v){return endgameLootSets.flatMap(s=>s.parts).find(p=>p.kind===kind&&p.v===v)}\nfunction endgameOwnedParts(kind,owner=p){return endgameLootSets.flatMap(s=>s.parts).filter(a=>a.kind===kind&&endgameLootOwned(owner,a))}\nfunction endgameEquipmentColor(kind,v){\n",
      "}\nfunction endgamePart(kind,v){return endgameLootSets.flatMap(s=>s.parts).find(p=>p.kind===kind&&p.v===v)}\nfunction endgameTowerAppearance(owner,look){\n if(!look)return false;\n let changed=false;\n for(const kind of ['hat','outfit','footwear','cape','accessory','earring','held']){\n  const item=endgamePart(kind,look[kind]);\n  if(item?.set.startsWith('tower-')&&!endgameLootOwned(owner,item)){\n   look[kind]=kind==='footwear'?'#344c78':0;changed=true;\n  }\n }\n return changed;\n}\nfunction endgameOwnedParts(kind,owner=p){return endgameLootSets.flatMap(s=>s.parts).filter(a=>a.kind===kind&&endgameLootOwned(owner,a))}\nfunction endgameEquipmentColor(kind,v){\n"
    ],
    [
      "  if(record.count!==1||!m.boss)return [];\n  let a=endgameAuraData.find(a=>a.mode===m.mode&&a.floor===m.last),item=endgameTowerReward(m.mode,m.last);\n  if(item?.kind==='footwear'&&owner.records?.[item.set+'-080'])return [];\n  return a?[a.name+'（オーラ）を獲得！']:item?[item.name+' を獲得！']:[];\n }\n",
      "  if(record.count!==1||!m.boss)return [];\n  let a=endgameAuraData.find(a=>a.mode===m.mode&&a.floor===m.last),item=endgameTowerReward(m.mode,m.last);\n  return a?[a.name+'（オーラ）を獲得！']:item?[item.name+' を獲得！']:[];\n }\n"
    ]
  ],
  "ui/avatars.js": [
    [
      "      break;\n     }\n     case 'earring':drawPixelHats(b,'accessory',+id,set);break;\n     case 'hat':case 'accessory':drawPixelHats(b,kind,+id,set);break;\n     case 'cape':case 'held':drawPixelHand(b,kind,+id,set);break;\n",
      "      break;\n     }\n     case 'earring':drawPixelHats(b,set.key?.startsWith('tower-')?'earring':'accessory',+id,set);break;\n     case 'hat':case 'accessory':drawPixelHats(b,kind,+id,set);break;\n     case 'cape':case 'held':drawPixelHand(b,kind,+id,set);break;\n"
    ]
  ],
  "ui/gear-light.js": [
    [
      "function drawPixelHats(b, kind, id, set) {\n  id = Number(id);\n  if (!id || (kind !== 'hat' && kind !== 'accessory')) return;\n  set = set || {};\n  const {p,r,poly:P,line:L,ramp,ink:o} = b;\n",
      "function drawPixelHats(b, kind, id, set) {\n  id = Number(id);\n  if (!id || !['hat','accessory','earring'].includes(kind)) return;\n  set = set || {};\n  const {p,r,poly:P,line:L,ramp,ink:o} = b;\n"
    ],
    [
      "    L(x+sx,y+2*sy,u-2*sx,v-sy,A[3]);L(x+sx,y+sy,u-sx,v-sy,A[2]);\n    p(u-2*sx,v-sy,A[4]);\n  }\n  if(kind==='accessory'){\n",
      "    L(x+sx,y+2*sy,u-2*sx,v-sy,A[3]);L(x+sx,y+sy,u-sx,v-sy,A[2]);\n    p(u-2*sx,v-sy,A[4]);\n  }\n  if(kind==='earring'){\n    // Tower regalia: a square-cut pendant suspended from a tiny metal hoop,\n    // placed at the same ear anchors as the existing earrings.\n    const solo=set.key==='tower-solo',metal=solo?G:M;\n    pair((side,shape,rect,line)=>{\n      rect(9,24,3,3,o);rect(10,24,1,2,metal[3]);rect(10,26,1,2,metal[2]);\n      shape(o,10,27,13,30,10,34,7,30);\n      shape(C[1],10,28,12,30,10,33,8,30);\n      shape(C[3],10,28,11,30,10,32,8,30);\n      rect(9,29,1,1,W);rect(10,31,1,1,T[4]);\n      line(9,33,10,34,metal[3]);\n    });\n    return;\n  }\n  if(kind==='accessory'){\n"
    ]
  ],
  "game.js": [
    [
      "giftaleMigrateAuraOwnership();if(screen!=='battle')storyWardrobeMigrate();",
      "if(screen!=='battle')storyWardrobeMigrate();if(giftaleTowerRewardReconcile())save();giftaleMigrateAuraOwnership();"
    ],
    [
      "function partyWardrobeLimit(k,v,d){",
      "function partyWardrobeLimit(k,v,d){let tower=endgamePart(k,v);if(tower?.set?.startsWith('tower-')&&!endgameLootOwned(p,tower))return 0;"
    ],
    [
      "return !a||giftaleSoloAuraEligible(c,a);",
      "return !a||(a.mode==='solo'?giftaleSoloAuraEligible(c,a):!!p.records?.['tower-'+a.mode+'-'+String(a.floor).padStart(3,'0')]);"
    ],
    [
      "function giftaleMigrateAuraOwnership(){",
      "function giftaleTowerRewardReconcile(){\n let changed=false;\n const clean=(c,a)=>{\n  let fixed=endgameTowerAppearance(p,a);\n  if(a&&endgameAuraData.some(v=>v.id===a.aura)&&!giftaleAuraPersonalAllowed(c,a.aura)){a.aura=0;fixed=true}\n  return fixed;\n };\n const members=[p,...roster()];\n for(const c of members){\n  const a=c===p?p.avatarAppearance:c.appearance;\n  if(clean(c,a))changed=true;\n  const old=c.auraUnlocked;\n  if(Array.isArray(old)){\n   const next=old.filter(id=>!endgameAuraData.some(a=>a.id===id)||giftaleAuraPersonalAllowed(c,id));\n   if(next.length!==old.length){c.auraUnlocked=next;changed=true}\n  }\n }\n // Stale drafts must not restore a revoked reward on save.\n if(typeof partyWardrobeDraft!=='undefined'&&partyWardrobeDraft?.entries)for(const [i,e] of partyWardrobeDraft.entries.entries()){\n  const c=members.find(v=>partyWardrobeIdentity(v)===e.memberId)||members[i];\n  if(c){clean(c,e.original);clean(c,e.next)}\n }\n if(typeof friendLendDraft!=='undefined'&&friendLendDraft?.appearance){\n  const c=members.find(v=>v.memberId===p.lendMemberId)||p;\n  clean(c,friendLendDraft.appearance);\n }\n if(p.lendCompanionBuild?.avatarAppearance){\n  const c=members.find(v=>v.memberId===p.lendCompanionBuild.memberId)||p;\n  if(clean(c,p.lendCompanionBuild.avatarAppearance))changed=true;\n }\n return changed;\n}\nfunction giftaleMigrateAuraOwnership(){"
    ]
  ]
};
export function applyTowerRewards(out){
 for(const [f,edits] of Object.entries(changes)){
  const file=join(out,f);let s=readFileSync(file,'utf8');
  for(const [before,after] of edits){
   if(s.split(before).length!==2)throw Error('Tower reward patch mismatch: '+f+' '+before.slice(0,100));
   s=s.replace(before,after);
  }
  writeFileSync(file,s);
 }
}
