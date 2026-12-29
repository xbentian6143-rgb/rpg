// Use the existing first-clear result checkpoint. The dungeon availability
// checks, reward grants and guide queue all stay with the base game.
export function towerUnlock(put,get,replace,web){
 const patch=(path,steps)=>{
  let code=get(path);
  for(const [from,to] of steps)code=replace(code,from,to);
  put(path,code);
 };
 patch('game.js',[
  ["const notice=member&&!showEquip?'':giftaleStoryMilestoneMarkup(stage,p.learning);",
   "const tower=giftaleTowerUnlockMode(stage);\n const notice=tower||(member&&!showEquip)?'':giftaleStoryMilestoneMarkup(stage,p.learning);"],
  ["const primary=member&&!showEquip?'次へ':r.forward", "const primary=tower||(member&&!showEquip)?'次へ':r.forward"],
  ["  if(!member||showEquip)return proceed(r.recruit||r.guide?giftaleRoadBook.guild:null);",
   `  if(tower){
   if(r.towerNotice===tower)return;
   r.towerNotice=tower;
   save();
   showTower();
   return;
  }
  if(!member||showEquip)return proceed(r.recruit||r.guide?giftaleRoadBook.guild:null);`],
  [" if(r.story||r.workshop||primary)d.addEventListener('cancel',e=>e.preventDefault());",
   ` function showTower(){
  giftaleTowerUnlockDialog(d,tower,()=>proceed(()=>{
   if(screen!=='dungeon'||endgameTab!=='story'){
    screen='dungeon';endgameTab='story';render();
   }
  }));
 }
 if(tower&&r.towerNotice===tower)showTower();
 if(r.story||r.workshop||primary)d.addEventListener('cancel',e=>e.preventDefault());`]
 ]);
 patch('ui/journey-polish.js',[
  [/ if\(id===2\)return '<section class="spell-workshop-callout"><h3>無限の塔・ソロ[\s\S]*?(?= const member=giftaleEquipmentMember\(id\);)/,
   " const tower=giftaleTowerUnlockMode(id);\n if(tower)return giftaleTowerUnlockMarkup(tower,true);\n"]
 ]);
 put('ui/journey-polish.js',get('ui/journey-polish.js')+'\n'+web('tower-unlock.js')+'\n'+web('tower-unlock-art.js'));
 if(get('index.html').includes('ui/reader.js'))patch('ui/reader.js',[
  ["{readerGuide:true,html:giftaleStoryMilestoneMarkup(milestone[0],p.learning)}",
   "{readerGuide:true,tower:giftaleTowerUnlockMode(milestone[0]),html:giftaleStoryMilestoneMarkup(milestone[0],p.learning)}"],
  [" d.className='guide-dialog journey-info-dialog';d.setAttribute('aria-label',title);",
   " if(body.tower)giftaleTowerUnlockDialog(d,body.tower,()=>d.close(),body.html);\n else{\n d.className='guide-dialog journey-info-dialog';d.setAttribute('aria-label',title);"],
  [" d.querySelector('[data-reader-continue]').onclick=()=>d.close();",
   " d.querySelector('[data-reader-continue]').onclick=()=>d.close();\n }"]
 ]);
 put('ui/tower-unlock.css',web('tower-unlock.css'));
 patch('index.html',[['</head>','<link rel="stylesheet" href="ui/tower-unlock.css"></head>']]);
}
