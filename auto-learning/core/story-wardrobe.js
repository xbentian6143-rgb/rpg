// Permanent ordinary wardrobe unlocks, derived from story clear records (not random drops).
// Existing paid/endgame IDs are reserved. New outfit IDs start at 30.
const storyWardrobeStages=[
 [['hat',2,'旅人帽'],['held',1,'旅立ちの杖'],['shoeColor','#b58b53','革の旅靴']],
 [['outfit',3,'森の旅装'],['legColor','#45634c','森の脚衣'],['held',3,'狩人の弓']],
 [['outfit',30,'見習い魔道士の衣',1,'#526a9a','#d8c9a1'],['hat',1,'魔道士帽'],['cape',1,'赤のマント']],
 [['outfit',1,'白魔道士のローブ'],['legColor','#ded9cb','白の脚衣'],['shoeColor','#ded9cb','白の靴']],
 [['outfit',31,'空渡りの旅装',2,'#6c92b2','#d9e9e9'],['cape',2,'青のマント'],['held',4,'風切りの槍']],
 [['outfit',2,'黒魔道士のローブ'],['legColor','#35313f','黒の脚衣'],['shoeColor','#35313f','黒の靴']],
 [['outfit',32,'双星の軽鎧',0,'#697e91','#d3c39a'],['held',2,'鋼の剣'],['held',5,'旅の盾']],
 [['outfit',4,'赤の長衣'],['legColor','#783c50','赤紫の脚衣'],['accessory',1,'学者の眼鏡']],
 [['outfit',33,'絆の騎士服',2,'#536c66','#d6b77c'],['accessory',2,'金の耳飾り'],['shoeColor','#45634c','森のブーツ']],
 [['outfit',5,'砂漠の旅装'],['legColor','#b58b53','砂色の脚衣'],['held',6,'祈りの数珠']],
 [['outfit',34,'月明かりの礼服',3,'#685678','#c7c8e9'],['legColor','#755b89','紫の脚衣'],['shoeColor','#755b89','紫の靴']],
 [['outfit',35,'古王国の礼装',2,'#8c7650','#e6d7a7'],['hat',3,'王冠'],['held',7,'古い魔導書']],
 [['outfit',36,'星原の旅衣',1,'#465479','#b9c9f2'],['legColor','#476e77','青緑の脚衣'],['shoeColor','#476e77','青緑の靴']],
 [['outfit',37,'境界の外套衣',3,'#4b405d','#c3a9d6'],['shoeColor','#783c50','赤紫の靴'],['cape',10,'境界のマント']],
 [['outfit',38,'世界樹の旅人服',2,'#40654e','#e8d7a0'],['hat',10,'世界樹の葉冠'],['held',10,'世界樹の枝杖']]
];
const storyWardrobeStarter=[{kind:'outfit',v:0,name:'青の冒険者服',stage:-1},{kind:'legColor',v:'#344c78',name:'旅立ちの脚衣',stage:-1},{kind:'shoeColor',v:'#344c78',name:'旅立ちの靴',stage:-1},...['hat','cape','accessory','held'].map(kind=>({kind,v:0,name:'なし',stage:-1}))];
const storyWardrobeCatalog=[...storyWardrobeStarter,...storyWardrobeStages.flatMap((rows,stage)=>rows.map(([kind,v,name,style,color,trim])=>({kind,v,name,stage,style,color,trim})))];
function storyWardrobeItem(kind,v){return storyWardrobeCatalog.find(a=>a.kind===kind&&a.v===v)}
function storyWardrobeOwned(a,owner=p){return a.stage<0||!!owner.records?.[dungeonIds[a.stage]]}
function storyWardrobeItems(kind){return storyWardrobeCatalog.filter(a=>a.kind===kind)}
function storyWardrobeOutfits(items){for(let a of storyWardrobeItems('outfit'))if(a.v>=30)items[a.v]=[a.name,a.style,a.color,a.trim];return items}
function storyWardrobeDefault(a){return {...a,outfit:0,legColor:'#344c78',shoeColor:'#344c78',hat:0,cape:0,accessory:0,held:0,topColor:undefined}}
function storyWardrobeNormalize(a,owner=p){if(!a)return a;let next={...a};delete next.topColor;for(let k of ['outfit','legColor','shoeColor','hat','cape','accessory','held']){let fallback=storyWardrobeStarter.find(x=>x.kind===k).v,v=next[k]??fallback,item=storyWardrobeItem(k,v);if(item&&!storyWardrobeOwned(item,owner))v=fallback;else if(!item&&!endgamePart(k,v)&&!cosmeticParts(k).some(x=>x.v===v)&&!(k==='outfit'&&[6,7,8].includes(v)))v=fallback;next[k]=v}return next}
function storyWardrobeMigrate(){if(p.storyWardrobeVersion===1)return;for(let c of [p,...roster()]){let a=c===p?playerAvatar():c.appearance||avatarData(c.seed);let next=storyWardrobeNormalize(a);if(c===p)p.avatarAppearance=next;else c.appearance=next}p.storyWardrobeVersion=1;save()}
function storyWardrobeReward(id,first){if(!first||id<0||id>=storyWardrobeStages.length)return;let items=storyWardrobeCatalog.filter(a=>a.stage===id);if(items.length)queueGuide('衣装獲得！',[D[id][0]+'の初回攻略報酬',...items.map(a=>a.name),'着せ替えから使用できます。能力には影響しません。'])}
function storyWardrobePreview(id){let items=storyWardrobeCatalog.filter(a=>a.stage===id);return items.length?'<details class="story-wardrobe-reward"><summary>初回衣装報酬'+(p.records?.[dungeonIds[id]]?'（入手済み）':'')+'</summary><small>'+items.map(a=>esc(a.name)).join(' / ')+'</small></details>':''}
function storyWardrobeLocked(kind){let items=storyWardrobeItems(kind).filter(a=>!storyWardrobeOwned(a));return items.length?'<details class="story-wardrobe-locked"><summary>未入手 '+items.length+'種</summary>'+items.map(a=>'<p><strong>'+esc(a.name)+'</strong><small>'+esc(D[a.stage]?.[0]||'ストーリー')+' 初回攻略</small></p>').join('')+'</details>':''}
function storyWardrobeRow(label,kind){let items=storyWardrobeItems(kind).filter(a=>storyWardrobeOwned(a));return cosmeticWardrobeRow(label,kind,items.map(a=>a.v),items.map(a=>a.name))+storyWardrobeLocked(kind)}
function storyWardrobeFixedIdentity(a,base){return {...a,hair:base.hair,gender:base.gender,skin:base.skin,hairColor:base.hairColor,eyes:base.eyes,face:base.face,eyeShape:base.eyeShape,brow:base.brow,mouth:base.mouth,freckles:base.freckles}}
function storyWardrobeArt(a,R,P){let o='#292631';if(a.outfit===30){R(16,30,3,14,'#d8c9a1');R(29,30,3,14,'#d8c9a1');R(21,38,6,3,'#b9d1e5')}if(a.outfit===31){P('12,29 24,34 36,29 33,36 24,40 15,36','#d9e9e9')}if(a.outfit===32){R(13,30,6,5,'#b3c1ce');R(29,30,6,5,'#b3c1ce');R(19,35,10,4,'#d3c39a')}if(a.outfit===33){P('19,30 29,30 29,37 24,42 19,37','#d6b77c');R(23,32,2,6,'#536c66')}if(a.outfit===34){P('24,31 30,36 24,42 18,36','#c7c8e9');R(23,35,2,3,'#685678')}if(a.outfit===35){R(15,33,5,2,'#e6d7a1');R(28,33,5,2,'#e6d7a1');R(21,35,6,9,'#e6d7a1')}if(a.outfit===36){P('24,30 26,36 32,38 26,40 24,46 22,40 16,38 22,36','#b9c9f2')}if(a.outfit===37){P('14,28 24,34 34,28 33,38 24,43 15,38','#c3a9d6')}if(a.outfit===38){P('24,28 17,32 20,38 24,35 28,38 31,32','#e8d7a0');R(23,35,2,11,'#e8d7a0')}if(a.hat===10){P('10,13 15,6 24,10 32,3 39,11 35,15 13,16',o);P('13,12 16,8 24,12 32,5 36,11 33,13 15,14','#78a65e');R(22,10,4,4,'#e6d69b')}if(a.held===10){R(41,12,3,42,o);R(42,14,1,39,'#997246');P('42,2 49,9 42,18 35,10',o);P('42,4 47,9 42,15 37,10','#86bd6c');R(41,7,2,4,'#f2dfa4')} }
