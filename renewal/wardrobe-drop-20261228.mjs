import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Wardrobe drops baseline mismatch: '+a.slice(0,110));return s.replace(a,()=>b)};

export function patchRaidDrops(js){
 js=replace(js,'endgameDropRate=.15;','endgameDropRate=.15,endgameRaidDropPity=5,endgameRaidTargetCopies=3;');
 js=replace(js,'function endgamePart(kind,v)',`// Raid quantities reuse the existing inventory array: preserve canonical and legacy IDs.
function endgameLootQuantity(owner,part){
 if(!part?.set?.startsWith('raid-'))return part?Number(endgameLootOwned(owner,part)):0;
 return (owner.endgameLoot||[]).filter(id=>id===part.id||(part.legacyId&&id===part.legacyId)).length;
}
function endgameRaidStockLabel(k,v){
 const part=endgamePart(k,v);
 if(!part?.set?.startsWith('raid-'))return '';
 const count=endgameLootQuantity(p,part),used=(screen==='appearance'?partyWardrobeUsers(k,v):storyWardrobeUsers(k,v)).length;
 return '<small>所持 '+count+' / 装備中 '+used+'</small>';
}
function endgamePart(kind,v)`);
 js=replace(js,` let set=endgameLootSets.find(s=>s.key===m.key),pool=set.parts.filter(a=>!endgameLootOwned(owner,a));
 if(!pool.length)return ['限定装備は全種類入手済みです。'];
 if(record.count!==1&&random()>=endgameDropRate)return ['今回は限定装備のドロップなし。'];
 let item=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];(owner.endgameLoot??=[]).push(item.id);
 return [item.name+' を獲得！'+(pool.length===1?'　シリーズコンプリート！':'')];`,` const set=endgameLootSets.find(s=>s.key===m.key);
 if(!set?.parts.length)return [];
 // Count only successful clears of this raid. Old records start at zero misses.
 const previous=Number.isSafeInteger(record.raidDropMissesV1)&&record.raidDropMissesV1>=0?record.raidDropMissesV1:0;
 const attempts=previous+1;
 if(record.count!==1&&attempts<endgameRaidDropPity&&random()>=endgameDropRate){
  record.raidDropMissesV1=attempts;
  return ['今回は限定装備のドロップなし。'];
 }
 // Until every part reaches three, exclude parts already at three; then all parts are eligible.
 const needed=set.parts.filter(part=>endgameLootQuantity(owner,part)<endgameRaidTargetCopies);
 const pool=needed.length?needed:set.parts,item=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];
 const firstComplete=!endgameLootOwned(owner,item)&&set.parts.every(part=>part===item||endgameLootOwned(owner,part));
 (owner.endgameLoot??=[]).push(item.id);
 record.raidDropMissesV1=0;
 return [item.name+' を獲得！'+(firstComplete?'　シリーズコンプリート！':'')];`);
 js=replace(js,`(endgameLootOwned(p,part)?'✓ ':'□ ')+esc(part.name)+'</p>'`,`(endgameLootOwned(p,part)?'✓ ':'□ ')+esc(part.name)+'（所持 '+endgameLootQuantity(p,part)+'個）</p>'`);
 return js;
}
export function patchStoryDrops(js){
 js=replace(js,'// Normal clears: 15%, repeats allowed, one random piece, pity at 10. Inventory is shared by the party.','// Normal clears: 15%, pity at five, prefer parts with fewer than three copies. Inventory is shared by the party.');
 js=replace(js,'storyWardrobePity=10;','storyWardrobePity=5,storyWardrobeTargetCopies=3;');
 js=replace(js,`function storyWardrobeGrant(owner,id,first,random=Math.random){if(!Number.isInteger(id)||id<0||id>=15)return [];let chapter=Math.floor(id/3),pool=storyWardrobeDropPool(chapter),guaranteed=first&&id===chapter*3+2,pity=owner.storyWardrobePity??={},n=(pity[chapter]||0)+1;if(!guaranteed&&n<storyWardrobePity&&random()>=storyWardrobeDropRate){pity[chapter]=n;return []}let item=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];(owner.storyWardrobeLoot??=[]).push(item.id);if(!guaranteed)pity[chapter]=0;return [{...item,chapterReward:guaranteed}]}`,`function storyWardrobeGrant(owner,id,first,random=Math.random){
 if(!Number.isInteger(id)||id<0||id>=15)return [];
 const chapter=Math.floor(id/3),items=storyWardrobeDropPool(chapter);
 if(!items.length)return [];
 const guaranteed=first&&id===chapter*3+2,pity=owner.storyWardrobePity??={};
 const previous=Number.isSafeInteger(pity[chapter])&&pity[chapter]>=0?pity[chapter]:0,n=previous+1;
 if(!guaranteed&&n<storyWardrobePity&&random()>=storyWardrobeDropRate){pity[chapter]=n;return []}
 // Count all known owned copies, including legitimately purchased or gifted ones.
 // This does not modify purchase/gift data or expand the existing two-part drop pool.
 const needed=items.filter(a=>storyWardrobeCount(a,owner)<storyWardrobeTargetCopies);
 const pool=needed.length?needed:items,item=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];
 (owner.storyWardrobeLoot??=[]).push(item.id);pity[chapter]=0;
 return [{...item,chapterReward:guaranteed}];
}`);
 return js;
}
export function patchCollection(js){
 return replace(js,'count:endgameLootOwned(p,a)?1:0','count:endgameLootQuantity(p,a)');
}
export function patchWardrobeGame(js){
 // Endgame raid copies are usable simultaneously. Leave tower and paid gear rules intact.
 js=replace(js,"let tower=endgamePart(k,v);if(tower?.set?.startsWith('tower-')&&!endgameLootOwned(p,tower))return 0;","let tower=endgamePart(k,v);if(tower?.set?.startsWith('tower-')&&!endgameLootOwned(p,tower))return 0;if(tower?.set?.startsWith('raid-'))return endgameLootQuantity(p,tower);");
 js=replace(js,'storyWardrobeStockLabel(k,v)||storeGearStockLabel(k,v)','storyWardrobeStockLabel(k,v)||endgameRaidStockLabel(k,v)||storeGearStockLabel(k,v)');
 js=replace(js,"function wardrobeOtherOwner(k,v,target=wardrobeTarget()){if(!wardrobeExclusive(k,v))return null;return partyWardrobeUsers(k,v,target)[0]||null}","function wardrobeOtherOwner(k,v,target=wardrobeTarget()){if(!wardrobeExclusive(k,v))return null;const users=partyWardrobeUsers(k,v,target),part=endgamePart(k,v);if(part?.set?.startsWith('raid-')&&users.length<endgameLootQuantity(p,part))return null;return users[0]||null}");
 js=replace(js,'if(!wardrobeExclusive(k,v))continue;let shopCount=storeGearCount(k,v);',`const raid=endgamePart(k,v);if(raid?.set?.startsWith('raid-')){const count=endgameLootQuantity(p,raid);if(count<1)return false;const users=storyWardrobeUsers(k,v,target);for(const c of users.slice(0,Math.max(0,users.length+1-count)))moves.push({c,k});continue}if(!wardrobeExclusive(k,v))continue;let shopCount=storeGearCount(k,v);`);
 // Preserve valid multi-owner raid wear on a legacy player's one-time post-clear migration.
 js=replace(js,'let owners=[p,...roster()],seen=new Set(),keys=wardrobeGearKinds;','let owners=[p,...roster()],seen=new Set(),raidUsed=new Map(),keys=wardrobeGearKinds;');
 js=replace(js,`let key=JSON.stringify([k,v]);if(seen.has(key))a[k]=k==='footwear'?wardrobeSlots.starter:0;else seen.add(key)`,`let key=JSON.stringify([k,v]);const raid=endgamePart(k,v);if(raid?.set?.startsWith('raid-')){const n=(raidUsed.get(key)||0)+1;raidUsed.set(key,n);if(n>Math.max(1,endgameLootQuantity(p,raid)))a[k]=k==='footwear'?wardrobeSlots.starter:0;continue}if(seen.has(key))a[k]=k==='footwear'?wardrobeSlots.starter:0;else seen.add(key)`);
 return js;
}
const mappings=[
 ['core/endgame-tower-drop-20261227-v1.js','core/endgame-wardrobe-drop-20261228-v1.js','3f67d3cf4b532cf095d2200ebed890263e961bc514ce2ca426b58fad5cc3906a',patchRaidDrops],
 ['core/story-wardrobe-revival-20261227-v1.js','core/story-wardrobe-drop-20261228-v1.js','ad383e40357ac2738ab6cee851657055133b990500867114586885f51d2b9a56',patchStoryDrops],
 ['core/wardrobe-collection-revival-20261227-v1.js','core/wardrobe-collection-drop-20261228-v1.js','78039357a9bd66bb1bdc25780a1fa1dc376faa717a856f8dc8ab6b3311f6bb99',patchCollection],
 ['game-home-20261228-v1.js','game-wardrobe-drop-20261228-v1.js','3471cbac6501df332c5d52c535c750ca2fd3a48fc93585907ac92885cf21d712',patchWardrobeGame],
];
export function applyWardrobeDrops(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const changes=mappings.map(([src,dest,before,fn])=>{
  const original=read(src);
  if(hash(original)!==before)throw Error('Unexpected Wardrobe drop baseline '+src);
  const code=fn(original);return {src,dest,before,code,after:hash(code)};
 });
 const pages=['index.html','notice-check-20261225-v3.html'].map(file=>{
  let html=read(file);
  for(const a of changes)html=replace(html,'src="'+a.src+'?v='+a.before.slice(0,12)+'"','src="'+a.dest+'?v='+a.after.slice(0,12)+'"');
  return {file,html};
 });
 const version=hash(pages[0].html).slice(0,16);
 for(const a of pages)a.html=replace(a.html,a.html.match(/<meta name="giftale-release-version" content="[a-f0-9]+">/g)?.[0]||'INVALID VERSION','<meta name="giftale-release-version" content="'+version+'">');
 for(const a of changes)put(a.dest,a.code);
 for(const a of pages)put(a.file,a.html);
 put('release-version.json',JSON.stringify({version})+'\n');
}
