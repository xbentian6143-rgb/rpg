// Names share the NPC catalogue but not the random stream that draws magic.
export function heroName(put,get,replace){
 let game=get('game.js');
 for(const [a,b] of [
  ['function playerNameEdit(){',`function giftaleAssignHeroName(){
 if(giftaleReading||!p.avatarAppearance&&!p.avatarGender&&p.giftaleIntro!=='done')return;
 const current=String(p.avatarName??'').trim();
 if(current&&(current!=='あなた'||p.nameChangedOnce))return;
 const used=new Set(roster().map(c=>c.name));
 for(const key of Object.keys(p))if(key.startsWith('companionCandidates')&&Array.isArray(p[key]))
  for(const c of p[key])used.add(c?.name);
 const pool=giftaleCompanionNames(p.avatarGender||playerAvatar().gender).filter(n=>!used.has(n)&&Array.from(n).length<=6);
 if(pool.length)p.avatarName=pool[Math.floor(learningRandom(p.learning.seed^0x19873)()*pool.length)];
}
function playerNameEdit(){`],
  ["p.avatarAppearance=rollAppearanceForGender(g);","p.avatarAppearance=rollAppearanceForGender(g);giftaleAssignHeroName();"],
  ['function v2StartGame(newAdventure=false){','function v2StartGame(newAdventure=false){\n if(!giftaleDrawPending())giftaleAssignHeroName();'],
  ['used={name:roster().map(c=>c.name)}','used={name:[p.avatarName,...roster().map(c=>c.name)]}'],
  ['n=n.trim();if(Array.from(n).length>6)',"n=n.trim();if(!n){alert('名前を入力してください。');return}if(Array.from(n).length>6)"]
 ])game=replace(game,a,b);
 put('game.js',game);
 put('ui/first-light.js',replace(get('ui/first-light.js'),`  '<div class="fl-chapter">`,`  (giftaleReading?'':'<div class="fl-hero-name"><strong>名前：'+esc(giftalePlayerName(p.avatarName))+'</strong>'+
   (p.nameChangedOnce?'':'<small>名前はあとでホームから1回だけ変更できます。</small>')+'</div>')+
  '<div class="fl-chapter">`));
 put('ui/first-light.css',get('ui/first-light.css')+`
#first-light:not([data-step=story]) .fl-hero-name{display:none}
#first-light .fl-hero-name{display:grid;gap:3px;justify-items:center}
#first-light .fl-hero-name strong{font-size:20px;color:var(--fl-gold)}
#first-light .fl-hero-name small{font-size:clamp(12px,3.45vw,14px);line-height:1.6;text-wrap:balance}
`);
}
