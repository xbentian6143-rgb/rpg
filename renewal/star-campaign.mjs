// The beta importer remains read-only. Release rewards use their own RPC.
export function starCampaign(put,get,replace,web){
 const patch=(file,changes)=>{
  let source=get(file);
  for(const [from,to] of changes)source=replace(source,from,to);
  put(file,source);
 };
 put('ui/gear-light.js',get('ui/gear-light.js')+'\n'+web('star-gear.js'));
 patch('ui/avatars.js',[
  ["{name:'原初の旅人',parts:pioneerParts}","{name:'原初の旅人',parts:pioneerParts},...(typeof starParts==='undefined'?[]:[{name:'町の配達員',parts:starParts}])"],
  ['const set=getSet(kind,id);','if(drawStarGear(b,kind,id))return pack(b,kind);\n    const set=getSet(kind,id);'],
  ['208,209,210,9001].includes(hat)','208,209,210,9001,9201].includes(hat)'],
  ['function giftaleAuraMeta(id){',"function giftaleAuraMeta(id){if(id===9201)return {key:'postletter',name:'風の便り',tier:1,color:'#ae9072'};"],
  ["[pioneerID,'原初の灯火']]","[pioneerID,'原初の灯火'],[9201,'風の便り']]"],
  ['return {box,body,part};',"function letterIcon(){return cached(parts,'postletter',()=>pack(giftalePixelAura.letterIcon(),'aura'))}\n return {box,body,part,letterIcon};"],
  ['const {svg,box}=giftaleCostume.part(base,kind,value);',"const {svg,box}=kind==='aura'&&+value===9201?giftaleCostume.letterIcon():giftaleCostume.part(base,kind,value);"]
 ]);
 patch('ui/aura-art.js',[
  ["if(name!=='spark')for(const k","if(meta?.key!=='postletter'&&name!=='spark')for(const k"],
  ["if(key==='thunder')drawThunderAura(b,tier);","if(key==='postletter')drawLetterAura(b);\n  else if(key==='thunder')drawThunderAura(b,tier);"],
  ['return {render,draw};',web('star-aura.js')+'\n return {render,draw,letterIcon};']
 ]);
 patch('core/pioneer.js',[
  ["function pioneerMugenHome() { return '' }",web('star.js')],
  ['return pioneerParts.find(x=>x[0]===k&&x[1]===v)','return pioneerParts.find(x=>x[0]===k&&x[1]===v)||starPart(k,v)'],
  ['function pioneerOwned(k,v){','function pioneerOwned(k,v){if(starPart(k,v))return starOwned(k,v);'],
  ['return pioneerParts.filter(x=>x[0]===k','return [...pioneerParts,...starParts].filter(x=>x[0]===k'],
  ['function pioneerOutfits(items){',"function pioneerOutfits(items){items[starID]=['配達服と革の鞄',0,'#dfd2b7','#805037'];"],
  ['if(!pioneerPart("cape",a.cape))','if(a.cape!==pioneerID)'],
  ["if(pioneerPart('footwear',a.footwear))","if(a.footwear==='#524136')"],
  ['β版と同じGoogleアカウントで獲得した称号・衣装・オーラを使えます。','β版で獲得済みの特典を同じGoogleアカウントで引き継げます。新版では新たに入手できません。']
 ]);
 patch('core/story-wardrobe.js',[
  ['next[k]=!pioneerVerified()||pioneerOwned(k,v)','next[k]=!(starPart(k,v)?starVerified():pioneerVerified())||pioneerOwned(k,v)'],
  ["pioneerVerified()&&!pioneerOwned('footwear',v)","(starPart('footwear',v)?starVerified():pioneerVerified())&&!pioneerOwned('footwear',v)"]
 ]);
 patch('core/wardrobe-collection.js',[
  ["if(pioneerEnabled()||pioneerCount()>0)out.push",`out.push({key:'release',name:'町の配達員',source:'リリースキャンペーン',parts:starParts.map(([kind,v,name])=>({kind,v,name,count:starOwned(kind,v)?1:0})),equip:screen==='friendWardrobe'?null:'starEquipSet()'});
  if(pioneerEnabled()||pioneerCount()>0)out.push`],
  ["source:'βテスター特典'","source:'βテスター限定・引き継ぎのみ'"],
  ["out.filter(s=>s.key==='pioneer'||","out.filter(s=>s.key==='release'||s.key==='pioneer'||"],
  ["let jump=equip?(s.key==='pioneer'?","let jump=equip?(s.key==='release'?btn('特典を確認','if(wardrobeMayLeave())starOpen()'):s.key==='pioneer'?"]
 ]);
 patch('core/titles.js',[
  ["return out.concat({id:'tutorial-original-traveler'","return out.concat({id:'release-star',name:'配達人',min:0,limited:true},{id:'tutorial-original-traveler'"],
  ["const special={'tutorial-original-traveler':","const special={'release-star':'町の配達員の道具をそろえ、最初の便りを届けた証。','tutorial-original-traveler':"]
 ]);
 patch('core/release.js',[
  ['onclick="giftaleOfficialXTrack(','onclick="if(typeof starVisit===&quot;function&quot;)starVisit(&quot;x&quot;);giftaleOfficialXTrack(']
 ]);
 patch('game.js',[
  ['return giftaleGrantBetaTraveler(p);','return null;'], // Tutorial completion is not a title milestone.

  ["if(screen==='home')h=pioneerHomeCard()+","if(screen==='starCampaign')h=starPage();if(screen==='home')h=starHomeCard()+"],
  ['pioneerMugenHome()+giftaleBetaInfoLink()','pioneerMugenHome()+starBetaLink()+giftaleBetaInfoLink()'],
  ['await pioneerOnCloudReady();','void starRefresh();await pioneerOnCloudReady();'],
  ['giftaleCloudLastOK=JSON.stringify(payload)===localStorage.getItem(ACCOUNT_SAVE_KEY);friendDrain();','giftaleCloudLastOK=JSON.stringify(payload)===localStorage.getItem(ACCOUNT_SAVE_KEY);starOnSave(payload);friendDrain();'],
  ['visit();save();pioneerReviewPromptCheck()','visit();save();pioneerReviewPromptCheck();if(!starState()||starResult.day!==starDay())void starRefresh()'],
  ['function giftaleAuraPersonalAllowed(c,id){',"function giftaleAuraPersonalAllowed(c,id){if(id===starID)return starOwned('aura',id);"],
  ["if(pioneerOwned('aura',pioneerID))ids.add(pioneerID);","if(starOwned('aura',starID))ids.add(starID);if(pioneerOwned('aura',pioneerID))ids.add(pioneerID);"],
  ['for(const id of [pioneerID,100])if(old.includes(id)','if(old.includes(starID)&&!ids.includes(starID)&&!starVerified())ids.push(starID);for(const id of [pioneerID,100])if(old.includes(id)'],
  ['if([pioneerID,100].some(id=>a?.aura===id','if((a?.aura===starID||c.auraUnlocked?.includes(starID))&&!starVerified())continue;if([pioneerID,100].some(id=>a?.aura===id']
 ]);
 put('ui/star.css',web('star.css'));
 patch('index.html',[['</head>','<link rel="stylesheet" href="ui/star.css"></head>']]);
}
