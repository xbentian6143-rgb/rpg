// Overlay the permanent ending reward onto the integrated client. The separate
// beta grants and release campaign are unchanged.
export function worldTreeRewards(put,get,replace,web){
 const patch=(path,steps)=>{
  let code=get(path);
  for(const [from,to] of steps)code=replace(code,from,to);
  put(path,code);
 };
 patch('ui/avatars.js',[
  ['function giftaleAuraMeta(id){',"function giftaleAuraMeta(id){if(id===9301)return {key:'worldtree',name:'世界樹の木漏れ日',tier:1,color:'#b1d98b'};"],
  ["[9201,'風の便り']]","[9201,'風の便り'],[9301,'世界樹の木漏れ日']]"]
 ]);
 patch('ui/aura-art.js',[
  ["if(key==='postletter')drawLetterAura(b);","if(key==='worldtree')drawWorldTreeAura(b);\n  else if(key==='postletter')drawLetterAura(b);"],
  ['return {render,draw,letterIcon};',web('worldtree-aura.js')+'\n return {render,draw,letterIcon};']
 ]);
 patch('core/titles.js',[
  ["return out.concat({id:'release-star'","return out.concat({id:'world-tree-arrival',name:'世界樹の到達者',min:0},{id:'release-star'"],
  ["const special={'release-star':","const special={'world-tree-arrival':'仲間とともに世界樹の頂にたどり着き、白銀の都に灯りを取り戻した証。','release-star':"]
 ]);
 patch('core/road-honors.js',[
  ["'beta-dawn-pioneer':'みんなが", "'world-tree-arrival':'白銀の都の灯りを取り戻したのは、あなたたちだったんだね。',\n   'beta-dawn-pioneer':'みんなが"]
 ]);
 if(get('index.html').includes('core/coop-online.js'))patch('core/coop-online.js',[
  ["if(typeof endgameAuraData!=='undefined'&&endgameAuraData.some(x=>x.id===a.aura))out.aura=a.aura;",
   "if(a.aura===9301||(typeof endgameAuraData!=='undefined'&&endgameAuraData.some(x=>x.id===a.aura)))out.aura=a.aura;"]
 ]);
 patch('game.js',[
  ['function giftaleAuraPersonalAllowed(c,id){',web('worldtree.js')+'\nfunction giftaleAuraPersonalAllowed(c,id){if(id===9301)return giftaleTreeCleared(c);'],
  ["if(starOwned('aura',starID))ids.add(starID);","if(giftaleTreeCleared(c))ids.add(9301);if(starOwned('aura',starID))ids.add(starID);"],
  // Before the generic discovery loops, so only the joint reward is announced.
  ['function giftaleDiscoverAuras(){let messages=[];', 'function giftaleDiscoverAuras(){giftaleTreeGrant();let messages=[];'],
  ['function giftaleMigrateAuraOwnership(){let changed=false;', 'function giftaleMigrateAuraOwnership(){let changed=giftaleTreeGrant();'],
  ['if(body?.dawnReward){giftaleDawnDialog(d,body);return}', 'if(body?.worldTreeReward){giftaleTreeDialog(d,body);return}if(body?.dawnReward){giftaleDawnDialog(d,body);return}'],
  ['giftalePersistResume();giftalePostClearGuide();','giftalePersistResume();giftaleTreeCheck();giftalePostClearGuide();']
 ]);
 put('ui/worldtree.css',web('worldtree.css'));
 patch('index.html',[['</head>','<link rel="stylesheet" href="ui/worldtree.css"></head>']]);
}
