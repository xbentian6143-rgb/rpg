// Ordinary collectible series. Each chapter's first final clear guarantees one random piece.
// Normal clears: 15%, repeats allowed, one random piece, pity at 10. Inventory is shared by the party.
const storyWardrobeDropRate=.15,storyWardrobePity=10;
const storyWardrobeSeries=[
 {name:'見習い魔道士',color:'#526a9a',parts:[['outfit',30,'見習い魔道士の衣',1,'#526a9a','#d8c9a1'],['hat',1,'見習い魔道士の帽子'],['legColor','#435574','見習い魔道士の脚衣'],['shoeColor','#b58b53','見習い魔道士の革靴'],['cape',2,'見習い魔道士の外套'],['held',1,'見習い魔道士の杖']]},
 {name:'白の巡礼者',color:'#ded9cb',parts:[['outfit',1,'白魔道士のローブ'],['hat',11,'白の巡礼帽'],['legColor','#ded9cb','白の巡礼脚衣'],['shoeColor','#ded9cb','白の巡礼靴'],['accessory',2,'白の巡礼耳飾り'],['held',6,'祈りの数珠']]},
 {name:'双星の騎士',color:'#697e91',parts:[['outfit',32,'双星の軽鎧',0,'#697e91','#d3c39a'],['hat',12,'双星の兜'],['legColor','#35313f','双星の脚衣'],['shoeColor','#35313f','双星の靴'],['cape',1,'双星の赤外套'],['held',2,'双星の剣']]},
 {name:'古王国の賢者',color:'#8c7650',parts:[['outfit',35,'古王国の礼装',2,'#8c7650','#e6d7a7'],['hat',3,'古王国の額飾り'],['legColor','#b58b53','古王国の脚衣'],['shoeColor','#8c7650','古王国の靴'],['accessory',1,'古王国の眼鏡'],['held',7,'古い魔導書']]},
 {name:'世界樹の旅人',color:'#40654e',parts:[['outfit',38,'世界樹の旅人服',2,'#40654e','#e8d7a0'],['hat',10,'世界樹の葉冠'],['legColor','#45634c','世界樹の脚衣'],['shoeColor','#45634c','世界樹の靴'],['cape',10,'世界樹の外套'],['held',10,'世界樹の枝杖']]}
];
for(const set of storyWardrobeSeries)set.parts=wardrobeSlots.parts(set.name,set.parts);
const storyWardrobeStarter=[
 {kind:'outfit',v:0,name:'冒険者服',stage:-1},
 {kind:'footwear',v:wardrobeSlots.starter,name:'旅立ちの足元',stage:-1},
 ...['hat','cape','earring','accessory','held'].map(kind=>({kind,v:0,name:'なし',stage:-1}))
];
const storyWardrobeCatalog=[...storyWardrobeStarter,...storyWardrobeSeries.flatMap((set,chapter)=>set.parts.map(([kind,v,name,style,color,trim],j)=>({id:'story-'+chapter+'-'+kind,kind,v,name,stage:chapter*3+2,chapter,guaranteed:false,style,color,trim,series:set.name})))];
function storyWardrobeItem(kind,v){return storyWardrobeCatalog.find(a=>a.kind===kind&&a.v===v)}
function storyWardrobeCount(a,owner=p){return a.stage<0?Infinity:(owner.storyWardrobeLoot||[]).filter(id=>id===a.id).length}
function storyWardrobeOwned(a,owner=p){return storyWardrobeCount(a,owner)>0}
function storyWardrobeUsers(k,v,target=null){return [p,...roster()].filter(c=>c!==target&&(c===p?playerAvatar():c.appearance)?.[k]===v)}
function storyWardrobeStockLabel(k,v){let a=storyWardrobeItem(k,v);if(!a||a.stage<0)return '';let count=storyWardrobeCount(a),used=storyWardrobeUsers(k,v).length;return '<small style="display:block;opacity:.8">所持 '+count+' / 装備中 '+used+'</small>'}
function storyWardrobeItems(kind){return storyWardrobeCatalog.filter(a=>a.kind===kind)}
function storyWardrobeOutfits(items){for(let a of storyWardrobeItems('outfit'))if(a.v>=30)items[a.v]=[a.name,a.style,a.color,a.trim];return items}
function storyWardrobeDefault(a){
 const next={...a,topColor:undefined};
 delete next.legColor;delete next.shoeColor;
 for(const {kind,v} of storyWardrobeStarter)next[kind]=v;
 return next;
}
function storyWardrobeNormalize(a,owner=p){
 if(!a)return a;
 const next=wardrobeSlots.upgrade(a);
 delete next.topColor;
 for(const {kind:k,v:fallback} of storyWardrobeStarter){
  let v=next[k]??fallback,item=storyWardrobeItem(k,v);
  if(pioneerPart(k,v)){next[k]=pioneerOwned(k,v)?v:fallback;continue}
  if(item&&!storyWardrobeOwned(item,owner))v=fallback;
  else if(!item&&!endgamePart(k,v)&&!cosmeticParts(k).some(x=>x.v===v)&&!(k==='outfit'&&[6,7,8].includes(v)))v=fallback;
  next[k]=v;
 }
 return next;
}
// Migration uses the original slot ID, not colour alone. Keep every unmatched
// copy. Matched pieces from one series make one wearable pair per copy.
function storyWardrobeMergeLoot(loot){
 const counts=new Map();
 for(const id of loot)counts.set(id,(counts.get(id)||0)+1);
 const merged=[];
 for(const {chapter,kind,id} of storyWardrobeCatalog){
  if(!id)continue;
  let count=counts.get(id)||0;
  if(kind==='footwear'){
   const prefix='story-'+chapter+'-';
   count+=Math.max(counts.get(prefix+'legColor')||0,counts.get(prefix+'shoeColor')||0);
  }
  if(kind==='earring')count+=counts.get('story-'+chapter+'-accessory')||0;
  for(let i=0;i<count;i++)merged.push(id);
 }
 return merged;
}
function storyWardrobeMigrate(persist=true){
 const old=p.storyWardrobeVersion||0;
 if(old>=4)return;
 const loot=p.storyWardrobeLoot=storyWardrobeMergeLoot(Array.isArray(p.storyWardrobeLoot)?p.storyWardrobeLoot:[]);
 if(old<3)for(let chapter=0;chapter<storyWardrobeSeries.length;chapter++){
  if(!p.records?.[dungeonIds[chapter*3+2]])continue;
  const pool=storyWardrobeCatalog.filter(a=>a.chapter===chapter);
  const r=learningRandom((p.learning?.seed||1)^((chapter+1)*0x3d73));
  const item=old===2?pool.find(a=>a.kind==='outfit'):pool[Math.floor(r()*pool.length)];
  loot.push(item.id);
 }
 const occupied=new Set();
 for(const c of [p,...roster()]){
  const a=c===p?playerAvatar():c.appearance||avatarData(c.seed);
  // Prefer the equipped boots, then the trousers. Keep each exclusive pair
  // on one character, even if its old halves were on two different people.
  const next=storyWardrobeNormalize(a);
  next.footwear=wardrobeSlots.choices(a).find(v=>{
   const item=storyWardrobeItem('footwear',v);
   if(item)return storyWardrobeOwned(item);
   if(pioneerPart('footwear',v)&&!pioneerOwned('footwear',v))return false;
   return !occupied.has(v);
  })||wardrobeSlots.starter;
  occupied.add(next.footwear);
  if(c===p)p.avatarAppearance=next;
  else c.appearance=next;
 }
 // An old leg and shoe could be worn by different party members. Keep both
 // equipped copies in that case, without granting missing series.
 for(const item of storyWardrobeCatalog){
  if(item.stage<0||(old!==2&&item.kind!=='footwear')||!storyWardrobeOwned(item))continue;
  const used=storyWardrobeUsers(item.kind,item.v).length;
  while(storyWardrobeCount(item)<used)loot.push(item.id);
 }
 for(const k of Object.keys(p).filter(k=>/^companionCandidates\d*$/.test(k))){
  if(Array.isArray(p[k]))for(const member of p[k])if(member?.appearance)member.appearance=wardrobeSlots.upgrade(member.appearance);
 }
 if(p.lendCompanionBuild?.avatarAppearance)p.lendCompanionBuild.avatarAppearance=wardrobeSlots.upgrade(p.lendCompanionBuild.avatarAppearance);
 p.storyWardrobeVersion=4;
 if(persist)save();
}
function storyWardrobeGrant(owner,id,first,random=Math.random){if(!Number.isInteger(id)||id<0||id>=15)return [];let chapter=Math.floor(id/3),pool=storyWardrobeCatalog.filter(a=>a.chapter===chapter),guaranteed=first&&id===chapter*3+2,pity=owner.storyWardrobePity??={},n=(pity[chapter]||0)+1;if(!guaranteed&&n<storyWardrobePity&&random()>=storyWardrobeDropRate){pity[chapter]=n;return []}let item=pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];(owner.storyWardrobeLoot??=[]).push(item.id);if(!guaranteed)pity[chapter]=0;return [{...item,chapterReward:guaranteed}]}
function storyWardrobeReward(items,id){if(!items.length)return;let cards=items.map(a=>({kind:'loot',name:a.name,rare:false,color:storyWardrobeSeries[a.chapter].color,sub:a.series+'シリーズ / 所持 '+storyWardrobeCount(a)+'個',description:a.chapterReward?'章の試練を乗り越えた冒険者に贈られる一品。':'探索の中で見つかった一品。仲間と分け合って着飾ろう。',origin:D[id][0],part:a}));giftaleCelebration('衣装獲得！',cards)}
function storyWardrobePreview(id){if(id<0||id>=15)return '';if(!p.records?.[dungeonIds[id]])return '<small class="story-wardrobe-reward muted">ドロップ報酬：？？？</small>';let chapter=Math.floor(id/3),items=storyWardrobeCatalog.filter(a=>a.chapter===chapter),n=items.filter(a=>storyWardrobeOwned(a)).length;return '<details class="story-wardrobe-reward"><summary>ドロップ報酬：'+esc(storyWardrobeSeries[chapter].name)+'装備 '+n+'/'+items.length+'</summary>'+items.map(a=>'<p style="font-size:12px;margin:4px 0">'+(storyWardrobeOwned(a)?'✓ ':'□ ')+esc(a.name)+'</p>').join('')+'</details>'}
function storyWardrobeLocked(kind){let items=storyWardrobeItems(kind).filter(a=>!storyWardrobeOwned(a));return items.length?'<details class="story-wardrobe-locked"><summary>未入手 '+items.length+'種</summary>'+items.map(a=>'<p><strong>'+esc(a.name)+'</strong><small>'+esc(D[a.stage]?.[0]||'ストーリー')+' の章でドロップ</small></p>').join('')+'</details>':''}
function storyWardrobeRow(label,kind){let items=storyWardrobeItems(kind).filter(a=>storyWardrobeOwned(a));return cosmeticWardrobeRow(label,kind,items.map(a=>a.v),items.map(a=>a.name))}
function storyWardrobeFixedIdentity(a,base){return {...a,hair:base.hair,gender:base.gender,skin:base.skin,hairColor:base.hairColor,eyes:base.eyes,face:base.face,eyeShape:base.eyeShape,brow:base.brow,mouth:base.mouth,freckles:base.freckles}}
function storyWardrobeArt(a,R,P){let o='#292631';if(a.outfit===30){R(16,30,3,14,'#d8c9a1');R(29,30,3,14,'#d8c9a1');R(21,38,6,3,'#b9d1e5')}if(a.outfit===31){P('12,29 24,34 36,29 33,36 24,40 15,36','#d9e9e9')}if(a.outfit===32){R(13,30,6,5,'#b3c1ce');R(29,30,6,5,'#b3c1ce');R(19,35,10,4,'#d3c39a')}if(a.outfit===33){P('19,30 29,30 29,37 24,42 19,37','#d6b77c');R(23,32,2,6,'#536c66')}if(a.outfit===34){P('24,31 30,36 24,42 18,36','#c7c8e9');R(23,35,2,3,'#685678')}if(a.outfit===35){R(15,33,5,2,'#e6d7a1');R(28,33,5,2,'#e6d7a1');R(21,35,6,9,'#e6d7a1')}if(a.outfit===36){P('24,30 26,36 32,38 26,40 24,46 22,40 16,38 22,36','#b9c9f2')}if(a.outfit===37){P('14,28 24,34 34,28 33,38 24,43 15,38','#c3a9d6')}if(a.outfit===38){P('24,28 17,32 20,38 24,35 28,38 31,32','#e8d7a0');R(23,35,2,11,'#e8d7a0')}if(a.hat===11){P('8,12 17,8 21,0 27,0 32,8 40,12 36,15 12,15',o);P('11,12 19,9 23,2 26,2 30,9 37,12 34,13 14,13','#ded9cb');R(19,9,10,2,'#b7a17b')}if(a.hat===12){P('10,15 10,9 17,3 31,3 38,9 38,15 32,13 16,13',o);P('12,14 12,10 18,5 30,5 36,10 36,14','#9aaab8');R(23,5,2,8,'#d3c39a')}if(a.hat===10){P('10,13 15,6 24,10 32,3 39,11 35,15 13,16',o);P('13,12 16,8 24,12 32,5 36,11 33,13 15,14','#78a65e');R(22,10,4,4,'#e6d69b')}if(a.held===10){R(41,12,3,42,o);R(42,14,1,39,'#997246');P('42,2 49,9 42,18 35,10',o);P('42,4 47,9 42,15 37,10','#86bd6c');R(41,7,2,4,'#f2dfa4')} }

function storyWardrobeSetRows(a){return storyWardrobeSeries.map((set,i)=>{let parts=storyWardrobeCatalog.filter(x=>x.chapter===i),n=parts.filter(x=>storyWardrobeOwned(x)).length,preview={...storyWardrobeDefault(a),...Object.fromEntries(parts.map(x=>[x.kind,x.v]))};return panel('<div class="store-preview">'+avatarSVG(preview,true)+'</div><strong>'+esc(set.name)+'</strong><p class="muted">'+n+' / '+parts.length+' 入手済み</p>'+btn('一括装着','storyWardrobeEquipSet('+i+')',n!==parts.length))}).join('')}
function storyWardrobeEquipSet(i){let parts=storyWardrobeCatalog.filter(x=>x.chapter===i);if(!parts.length||!parts.every(x=>storyWardrobeOwned(x)))return;let target=screen==='friendWardrobe'?friendLendDraft?.appearance:screen==='companionAppearance'?companionAppearanceDraft?.next:screen==='appearance'?playerAvatar():null;if(!target)return;let a={...storyWardrobeDefault(target),aura:target.aura,...Object.fromEntries(parts.map(x=>[x.kind,x.v]))};if(screen==='friendWardrobe')friendLendDraft.appearance=a;else if(screen==='companionAppearance')companionAppearanceDraft.next=a;else{if(!wardrobeTransfer(a,p))return;p.avatarAppearance=a;save()}render()}
