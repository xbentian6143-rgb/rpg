// Optional tutorial coaching: reads the actual battle rules, never changes them.
function giftaleTutorialCoach(ch,b){
 if(!b?.tutorial||b.done||b.busy||!['move','magic'].includes(b.phase))return null;
 const enemies=b.enemies.filter(e=>e.hp>0);
 if(!enemies.length)return null;
 const distance=v=>Math.min(...enemies.map(e=>Math.abs(e.x-v.x)+Math.abs(e.y-v.y)));
 if(b.phase==='move'){
  const reach=playerReach(b).sort((a,z)=>distance(a)-distance(z));
  return {step:'move',cell:reach[0]||null};
 }
 const hits=(id,aim)=>{
  const {c,cells}=learningBattlePreview(ch,b,id,aim);
  return c.attack&&c.mp<=b.mp&&canPayHP(ch,b,c)&&enemies.some(e=>cells.some(v=>v.x===e.x&&v.y===e.y));
 };
 // Aim can be the enemy itself or an adjacent/area targeting square.
 const aims=[...enemies.map(e=>({x:e.x,y:e.y})),...Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)}))];
 const findAim=id=>aims.find(a=>hits(id,a));
 const selected=b.deck.includes(b.selected)?b.selected:null;
 const currentAim=selected!=null?findAim(selected):null;
 const flags=b.tutorialGuide||{};
 if(flags.aimed&&selected!=null&&hits(selected,b.aim))return {step:'cast'};
 if(flags.picked&&currentAim)return {step:'aim',cell:currentAim};
 const recommended=currentAim?selected:b.deck.find(id=>findAim(id));
 if(recommended!=null)return {step:'spell',spell:recommended,index:b.deck.indexOf(recommended)};
 return {step:'approach'};
}
function giftaleFirstAdventure(progress){
 return progress?.giftaleIntro==='done'&&!Object.values(progress.records||{}).some(Boolean);
}
