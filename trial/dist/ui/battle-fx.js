// Pure board renderers shared by combat and the spell viewer.
// Each palette runs from the outer trail to the bright centre. Neither the
// original card sprites nor the awakening illustrations are modified here.
const spellFlights={
 fire:    ['#e6381c','#ff693b','#ffb332','#fffee1','flame'],
 water:   ['#154eb6','#218ff7','#52ddff','#edffff','drop'],
 wind:    ['#117758','#24d196','#81ffd8','#f0fff2','arc'],
 earth:   ['#6a392c','#c67a41','#ffc77e','#fff0be','stone'],
 thunder: ['#cd740d','#ffb71e','#ffed4a','#fffef3','fork'],
 blast:   ['#cf223d','#ff5539','#ffbd2f','#ffffcc','spark'],
 ice:     ['#2e66c1','#41bfff','#a2efff','#f8ffff','shard'],
 lava:    ['#753037','#fd4822','#ff9520','#ffe46a','stone'],
 plant:   ['#155937','#43aa41','#abec64','#fbffb5','leaf'],
 light:   ['#ed912d','#ffe164','#fff69e','#ffffff','spark'],
 dark:    ['#322471','#6247cc','#b091ff','#e9ddff','arc'],
 poison:  ['#265f34','#75b825','#bbee36','#f3ffc7','drop'],
 crystal: ['#442895','#8750e4','#d0a2ff','#fff5ff','shard'],
 magnet:  ['#a62b64','#ff4a63','#31b2ff','#fff4ff','field'],
 sound:   ['#9a1c63','#ff549d','#ffa4d9','#fff4f6','pulse'],
 gravity: ['#4c2376','#b645d5','#fa8bff','#ffe1ff','lens'],
 time:    ['#b17934','#ffd151','#99defe','#fff8d3','arc'],
 life:    ['#2b9877','#87edae','#ffe278','#fffde6','drop'],
 void:    ['#18112b','#7c63ad','#d6cdff','#f7f4ff','rift']
};
const magicFxColors=Object.fromEntries(Object.entries(spellFlights).map(([id,p])=>[id,p[1]]));
function giftaleNumber(f,value,heal=false){
 if(!value)return '';
 if(!f.contactMs&&!f.followUp)return '<span class="damage-fx '+(heal?'giftale-heal-number':f.kind==='enemy'?'damage-enemy':'')+'">'+value+'</span>';
 // A short, tile-bounded label also fits two side-by-side boards on a phone.
 const size=value==='無効'?40:Math.min(46,Math.floor(137/value.length));
 return '<span class="damage-fx impact-number'+(heal?' giftale-heal-number':'')+'" style="--contact:'+(f.contactMs||0)+'ms"><span style="--number-size:'+size+'cqw">'+value+'</span></span>';
}
function giftaleCellEffect(f,x,y,variant=giftaleImpactDefaults[f?.core]){
 if(!f?.kind)return '';
 if(f.kind==='enemy-heal'){
  const hit=f.impacts.find(h=>h.x===x&&h.y===y);
  if(!hit)return '';
  return giftaleArtLayer(f.core,'gt-enemy-heal')+giftaleArtText('+'+hit.heal,'gt-hp');
 }
 if(f.kind==='magic'&&f.core?.startsWith('@')&&(f.phase||f.results))return giftaleArtCell(f,x,y);
 if(f.kind==='enemy'&&f.impacts?.some(h=>h.defense&&h.x===x&&h.y===y))return giftaleArtDefense(f,x,y);
 const area=f.cells?.some(v=>v.x===x&&v.y===y);
 const source=f.source?.x===x&&f.source?.y===y;
 const elemental=f.kind==='magic'&&spellFlights[f.core];
 const color=f.kind==='enemy'?'#ff5656':magicFxColors[f.core]||'#a4ffcf';
 const release=elemental&&f.phase==='release';
 const originalLance=f.core==='fire'&&f.form==='basic';
 if(release&&!originalLance&&['area','basic','placement'].includes(f.form))return '';
 const wave=release&&(f.form==='emission'||f.form==='aura');
 const hearth=f.auraOrigin||(wave&&f.form==='aura'?f.source:null);
 let art='';
 if(hearth&&area&&x===hearth.x&&y===hearth.y){
  art='<span class="spell-hearth" style="--rim:'+elemental[2]+';--glow:'+elemental[1]+'" aria-hidden="true"></span>';
 }else if(area&&f.kind!=='charge'&&!f.followUp){
  let effect=f.kind==='enemy'?'enemy-fx':'magic-fx giftale-cell-art',svg='',style='--fx-color:'+color;
  if(wave||f.contactMs){
   const mark=giftaleImpactMark(f.core,variant);
   svg=mark.svg;
   if(wave){
    effect+=' wave-spread motion-'+mark.motion;
    style+=';--spread-at:'+giftaleWaveDelay(f,x,y)+'ms';
   }else{
    effect+=' impact-held motion-'+mark.motion;
    style+=';--contact:'+f.contactMs+'ms';
   }
  }else if(f.kind==='magic')svg=giftaleFxSvg(f.core);
  art='<span aria-hidden="true" class="cell-fx '+effect+'" style="'+style+'">'+svg+'</span>';
 }
 if(source&&!wave)art+='<span aria-hidden="true" class="attack-source"></span>';
 if(!f.impacts?.length)return art;
 const hits=f.impacts.filter(v=>v.x===x&&v.y===y);
 const damage=hits.filter(h=>Number.isFinite(h.damage)).map(h=>h.damage===0?(f.ward?'0%':'無効'):h.damage).join(' / ');
 const heals=hits.filter(h=>h.heal>0||h.mana>0).map(h=>{
  if(f.contactMs&&h.heal&&!h.mana)return '+'+h.heal;
  return (h.heal?'HP +'+h.heal:'')+(h.mana?(h.heal?' / ':'')+'MP +'+h.mana:'');
 }).join(' / ');
 // A life or light spell can heal the caster at the centre of a wave.
 return art+giftaleNumber(f,damage)+giftaleNumber(f,heals,true);
}
const terrainTheme=[0,1,3,4,6,5,5,7,5,6,7,5,7,7,1];
const terrainColors=['#363c38','#343a35','#393b3e','#403a37','#343d42','#39383e','#41464b','#383640'];
const terrainInk=['#778575','#70806b','#828487','#96786a','#718b96','#888391','#a1afb9','#8c82a8'];
const terrainPaths=['M5 20l-2 -4m2 4l1 -6m-1 6l4 -3M19 9l-2 -4m2 4l2 -5','M4 8q8 -7 9 1q-7 6 -9 -1M17 20q-4 -8 5 -8q4 7 -5 8M4 8l8 1M17 20l5 -8','M0 10l8 2 3 7 9 1 8 5M11 19l-4 9M20 20l3 -7 5 -3','M0 5l9 4 5 -3 4 11 10 3M18 17l-7 5 -1 6M9 9l-4 9','M2 9q6 -5 12 0t12 0M2 20q6 -5 12 0t12 0','M0 14h28M9 0v14M19 14v14','M3 7h5m-2 -2v5M17 21h7m-4 -3v6M15 5l4 4m-4 0l4 -4','M6 4v6M3 7h6M20 17v6M17 20h6'];
function giftaleTerrainGround(id,x,y){let t=terrainTheme[id]??2,c=terrainColors[t];if(t===0&&(x*7+y*3)%3===0)return c;let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><path d="'+terrainPaths[t]+'" fill="none" stroke="'+terrainInk[t]+'" stroke-width="1" opacity=".65"/></svg>';return c+" url('data:image/svg+xml,"+encodeURIComponent(svg)+"') center / 100% 100% no-repeat"}
function giftaleBattleTrajectory(f,variant=giftaleImpactDefaults[f?.core]){
 if(f?.kind==='magic'&&f.core?.startsWith('@')||f?.kind==='enemy'&&f.impacts?.some(h=>h.defense))return giftaleArtPath(f);
 if(f?.kind!=='magic'||f.phase!=='release'||!f.source||!f.aim||!['basic','emission','area','aura','placement'].includes(f.form))return '';
 let x=f.source.x*100+50,y=f.source.y*100+50,tx=f.aim.x*100+50,ty=f.aim.y*100+50,c=magicFxColors[f.core]||'#a4ffcf',shape='';
 if(spellFlights[f.core]&&!(f.core==='fire'&&f.form==='basic'))return giftaleSpellFlight(f,x,y,tx,ty,variant);
 // Preserve the original fire lance and non-elemental arts.
 if(f.form==='basic'){shape='<path d="M'+x+' '+y+' L'+tx+' '+ty+'" class="release-ray"/><circle cx="'+tx+'" cy="'+ty+'" r="23" class="release-orb"/>'}
 else if(f.form==='emission'){for(let v of f.pathCells||[]){let ex=v.x*100+50,ey=v.y*100+50;shape+='<path d="M'+x+' '+y+' L'+ex+' '+ey+'" class="release-beam"/>'}}
 else if(f.form==='aura')shape='<circle cx="'+x+'" cy="'+y+'" r="96" class="release-ring"/>';
 else if(f.form==='area')shape='<circle cx="'+tx+'" cy="'+ty+'" r="62" class="release-ring"/><path d="M'+tx+' '+(ty-100)+' V'+ty+'" class="release-beam"/>';
 else shape='<circle cx="'+tx+'" cy="'+ty+'" r="49" stroke-dasharray="14 9" class="release-ring"/>';
 return '<svg aria-hidden="true" class="giftale-trajectory" viewBox="0 0 700 700" style="--trajectory:'+c+'" fill="none" stroke="currentColor">'+shape+'</svg>'
}

// During release a fan progresses by row, while an aura progresses by distance.
// Use the resolved cells so board edges, spell improvements and facing all agree.
function giftaleWaveDelay(f,x,y){
 const origin=f.source;
 const distance=(x,y)=>f.form==='emission'
  ?(x-origin.x)*(f.aim.x-origin.x)+(y-origin.y)*(f.aim.y-origin.y)
  :Math.hypot(x-origin.x,y-origin.y);
 const furthest=Math.max(1,...f.cells.map(v=>distance(v.x,v.y)));
 return Math.round(25+175*(distance(x,y)-1)/Math.max(1,furthest-1));
}

// Local +x is the direction of travel. The outer SVG group handles rotation;
// the animation uses board units so the game and seekable viewer stay in sync.
function giftaleSpellFlight(f,x,y,tx,ty,variant){
 const cells=f.pathCells||f.cells;
 const [edge,trail,rim,core,kind]=spellFlights[f.core];
 const colors='--edge:'+edge+';--trail:'+trail+';--rim:'+rim+';--core:'+core;

 const dark=f.core==='dark';
 const shade=dark?giftaleShadowFlight(variant):'';
 const rotate=(dx,dy)=>'rotate('+(Math.atan2(dy,dx)*180/Math.PI)+')';
 const ember=(dx,dy,i)=>{
  const length=Math.hypot(dx,dy);
  if(!length)return '';
  const stride=Math.min(1,length/160);
  const opening='<g transform="'+rotate(dx,dy)+'"><g class="flight-ember" style="--reach:'+length+'px;--ember-delay:'+(i%3)*17+'ms">';
  if(dark)return opening+'<g transform="scale(.58)">'+shade+'</g></g></g>';
  return opening+
   '<g transform="scale('+stride+' 1)"><path fill="var(--trail)" d="M-75 -3H-36V-7H-9V-11H6V-5H11V5H5V10H-18V6H-43V3H-75Z"/>'+
   '<path fill="var(--rim)" d="M-45 -2H-18V-6H6V5H-18V2H-45Z"/><path fill="var(--core)" d="M-11 -4H7V4H-11Z"/></g></g></g>';
 };
 const startY=f.form==='aura'?y+29:y;
 let art='';
 if(['area','basic','placement'].includes(f.form)){
  const dx=tx-x,dy=ty-y,reach=Math.hypot(dx,dy);
  const tail=Math.min(1,reach/180)*(kind==='field'||kind==='pulse' ? .38:1);
  art='<g transform="'+rotate(dx,dy)+'"><g class="flight-bolt" style="--reach:'+reach+'px">'+
   (dark?shade:'<g transform="scale('+tail+' 1)"><g class="flight-tail">'+
   '<path fill="var(--edge)" d="M-130 -5H-76V-12H-49V-18H-67V-25H-38V-21H-6V22H-29V27H-50V17H-81V10H-59V5H-130Z"/>'+
   '<path fill="var(--trail)" d="M-91 -3H-47V-11H-26V-16H0V15H-30V10H-61V4H-91Z"/>'+
   '<path fill="var(--rim)" d="M-58 -3H-25V-8H0V8H-23V3H-58Z"/>'+
   '<path fill="var(--rim)" d="M-82 -21h9v6h-9zM-108 9h11v6h-11zM-49 30h6v6h-6z"/></g></g>'+
   giftaleProjectile(kind))+'</g></g>';
  // A placement resolves at the marked origin. This seal is not a lasting field.
  if(f.form==='placement')art+='<g transform="translate('+dx+' '+dy+')"><circle r="43" stroke="var(--rim)" stroke-width="5" fill="none" stroke-dasharray="12 9" class="landing-seal"/></g>';
 }else if(f.form==='emission'){
  const dx=tx-x,dy=ty-y;
  const depth=v=>(v.x-f.source.x)*dx+(v.y-f.source.y)*dy;
  const outer=Math.max(...cells.map(depth));
  const row=cells.filter(v=>depth(v)===outer);
  // Three leading tongues in a broad fan; a single jet in a straight line.
  const tips=[...new Set([row[0],row[Math.floor(row.length/2)],row.at(-1)])].filter(Boolean);
  art=tips.map((v,i)=>ember(v.x*100+50-x,v.y*100+50-y,i)).join('');
  if(dark)art+='<g transform="'+rotate(dx,dy)+'"><path class="flight-nozzle" fill="#301e68" stroke="#b39aff" stroke-width="3" d="M12 0L63-17L45 0L63 17Z"/></g>';
  else art+='<g transform="'+rotate(dx,dy)+'"><path class="flight-nozzle" fill="var(--rim)" d="M14 -6H26V-13H54V-20H77V-8H62V8H77V20H54V13H26V6H14Z"/>'+
   '<path class="flight-nozzle" fill="var(--core)" d="M16 -3H35V-6H55V6H35V3H16Z"/></g>';
 }else{
  // Keep the caster visible. The first ripple starts at their feet and the
  // sparks follow the outermost affected tile in each of eight directions.
  const tips=new Map();
  for(const cell of cells){
   const dx=cell.x-f.source.x,dy=cell.y-f.source.y;
   if(!dx&&!dy)continue;
   const sector=Math.round(Math.atan2(dy,dx)*4/Math.PI);
   const distance=Math.hypot(dx,dy);
   if(!tips.has(sector)||tips.get(sector).distance<distance)tips.set(sector,{dx,dy,distance});
  }
  if(dark)art='<g class="flight-ripple"><path fill="#221547" stroke="#c9b0ff" stroke-width="4" d="M-100 0L-30-11L-58-69L-4-27L0-91L12-28L63-69L28-9L105 0L28 10L62 66L8 23L0 90L-8 23L-60 72L-28 10Z"/></g>';
  else art='<g class="flight-ripple" fill="none"><circle r="92" stroke="var(--trail)" stroke-width="9"/><circle r="86" stroke="var(--core)" stroke-width="4"/><circle r="68" stroke="var(--rim)" stroke-dasharray="13 16" stroke-width="5"/></g>';
  let n=0;
  for(const {dx,dy} of tips.values())art+=ember(dx*100,dy*100-29,n++);
 }
 return '<svg class="giftale-trajectory spell-flight" aria-hidden="true" style="'+colors+'" viewBox="0 0 700 700" shape-rendering="crispEdges"><g transform="translate('+x+' '+startY+')">'+art+'</g></svg>';
}

// Dark magic has no fireball body or generic flame tail, including waves.
function giftaleShadowFlight(variant){
 if(variant==='c')return '<g class="shade-run"><path fill="#0d0925" stroke="#9473e8" stroke-width="3" d="M-93-3L-54-11L-65-26L-22-13L-32-21L22-6L42 0L-19 19L-13 10L-72 24L-54 8Z"/><path fill="#7050c4" d="M-71-4L-4-6L32 0L-39 6L-23 0Z"/><path fill="#d7bdff" d="M-50-5L28 0L-4 1Z"/></g>';
 if(variant==='d'){
  const bird=giftaleImpactStudies.dark?.d?.[2];
  if(bird)return '<g transform="rotate(90) scale(4.2) translate(-12 -12)">'+bird+'</g>';
 }
 if(variant==='e')return '<g class="shade-claw">'+[-1,0,1].map(i=>'<g transform="translate('+(-Math.abs(i)*15)+' '+(i*22)+')"><path fill="#180e3d" stroke="#9270ed" stroke-width="3" d="M-76 2L-16-9L38-4L-16 8Z"/><path fill="#f1dfff" d="M-61 2L-4-5L33-4L-8 1Z"/></g>').join('')+'</g>';
 return '<g class="shade-moon"><path fill="#140f39" stroke="#8965ed" stroke-width="3" d="M-28-57Q74-5-28 57Q18 0-28-57Z"/>'+
  '<path fill="#9878ef" d="M-28-57Q74-5-28 57Q49 0-28-57Z"/><path fill="#f4eaff" d="M-26-55Q77 0-26 55Q63 0-26-55Z"/>'+
  '<path fill="#dfc6ff" d="M-45-35L-26-29L-36-25ZM-38 38L-28 26L-23 32Z"/><path fill="#ffe4a6" d="M-24-14L-20-4L-10 0L-20 4L-24 14L-28 4L-38 0L-28-4Z"/></g>';
}

// Heads point along the local x-axis. Separate outlines make the various
// projectiles distinguishable even before they reach the target.
function giftaleProjectile(kind){
 switch(kind){
  case 'drop':return '<path fill="var(--edge)" d="M-54 0L-14-26H13L29-10V10L13 26H-14Z"/><path fill="var(--rim)" d="M-42 0L-9-20H11L23-7V7L11 20H-9Z"/><path fill="var(--core)" d="M-28-2L0-16H11V-8H4L-9-2Z"/>';
  case 'stone':return '<path fill="var(--edge)" d="M-33-10L-11-28H14L31-9V9L15 29H-12L-32 13Z"/><path fill="var(--rim)" d="M-24-8L-11-21H10L24-7V6L6 18H-12Z"/><path fill="var(--trail)" d="M-24-8L-4 1L19-12V6L4 20H-12Z"/><path fill="var(--core)" d="M-17-10L-8-21H9L-2-10Z"/>';
  case 'shard':return '<path fill="var(--edge)" d="M-63 0L-13-22L43 0L-13 22Z"/><path fill="var(--rim)" d="M-51 0L-13-16L37 0L-13 16Z"/><path fill="var(--core)" d="M-51 0L-12-13L33 0Z"/><path fill="var(--trail)" d="M-50 0H-10L-14 15Z"/>';
  case 'leaf':return '<path fill="var(--edge)" d="M-48 0Q-13-52 35-4Q-4 44-48 0Z"/><path fill="var(--rim)" d="M-44 0Q-10-42 30-4Z"/><path stroke="var(--core)" stroke-width="6" d="M-45 2L25-5M-20 0L-7-15"/>';
  case 'fork':return '<path fill="var(--edge)" d="M-88 8L2-33L-4-11L49-18L-27 30L-19 8Z"/><path fill="var(--rim)" d="M-73 4L-4-24L-10-5L40-14L-22 21L-14 3Z"/><path fill="var(--core)" d="M-59 1L-7-17L-13-2L35-12L-17 13L-12 0Z"/>';
  case 'arc':return '<path fill="var(--edge)" d="M-32-54Q75-11-19 55Q18-5-32-54Z"/><path fill="var(--rim)" d="M-30-51Q63-8-17 51Q31-6-30-51Z"/><path fill="var(--core)" d="M-27-48Q54-10-14 48Q46-11-27-48Z"/>';
  case 'spark':return '<path fill="var(--rim)" d="M-44 0L-10-11L0-41L11-11L46 0L11 11L0 41L-10 11Z"/><path fill="var(--core)" d="M-36 0L-7-6L0-32L7-6L31 0L7 6L0 32L-7 6Z"/>';
  case 'pulse':return '<g fill="none" stroke-linecap="round"><path stroke="var(--trail)" stroke-width="10" d="M-20-32Q18 0-20 32M-1-43Q53 0-1 43"/><path stroke="var(--core)" stroke-width="5" d="M-20-32Q18 0-20 32M-1-43Q53 0-1 43M-56-7V7M-39-18V18"/></g>';
  case 'field':return '<g fill="none" stroke-width="8"><path stroke="var(--trail)" d="M-80-6Q-39-49 25 0"/><path stroke="var(--rim)" d="M-80 6Q-39 49 25 0"/><path stroke="var(--core)" stroke-width="4" d="M-47 0L-29-8L-12 6L24 0"/></g><circle r="8" cx="15" fill="var(--core)"/>';
  case 'lens':return '<circle r="21" fill="var(--trail)"/><ellipse rx="41" ry="11" stroke="var(--core)" stroke-width="6" fill="none" transform="rotate(-24)"/><ellipse rx="32" ry="9" stroke="var(--rim)" stroke-width="5" fill="none" transform="rotate(24)"/>';
  case 'rift':return '<circle r="25" fill="#070717" stroke="var(--rim)" stroke-width="4"/><path fill="none" stroke="var(--core)" stroke-width="6" d="M-40-8Q10-53 31-8M-18 26Q16 35 35-3"/>';
  default:return '<path fill="#e6381c" d="M-13 -28H11V-22H21V-12H28V12H21V22H11V28H-13V21H-23V12H-28V-12H-23V-21H-13Z"/>'+
   '<path fill="#ffb332" d="M-10 -22H10V-16H17V-9H23V9H17V16H10V22H-10V16H-17V9H-22V-9H-17V-16H-10Z"/>'+
   '<path fill="#fffee1" d="M-5 -14H8V-9H14V8H8V14H-5V9H-16V4H-27V-4H-16V-9H-5Z"/>';
 }
}
