// Stateless avatar art shared by the RPG and the equipment preview.
const avatarPalettes=[['#344c78','#e1d4b5','#454550','#79543b'],['#45634c','#b6b28a','#594a39','#362d25'],['#783c50','#d4b36c','#35323c','#493237'],['#ded9cb','#7896b3','#a8a5a1','#655749'],['#35313f','#79628e','#24252c','#49434e'],['#b58b53','#e7d5b3','#71624b','#644533'],['#476e77','#d9b47a','#394953','#473b34'],['#755b89','#e4c6a0','#464052','#594438']];
function avatarData(seed){let r=learningRandom(seed^0x5ab1c9),pick=a=>a[Math.floor(r()*a.length)];let gender=pick(['男','女']);return {gender,hair:pick(gender==='男'?[0,1,2,6,7,8]:[3,4,5,9,10,11]),hairColor:pick(['#382b28','#765039','#bd9250','#c4c5ce','#8d4938','#343747']),skin:pick(['#f2c9a5','#e0ac82','#bc855e','#895b43']),palette:Math.floor(r()*avatarPalettes.length),style:Math.floor(r()*4),eyes:pick(['#393239','#425c66','#67513d']),face:Math.floor(r()*4),eyeShape:Math.floor(r()*4),brow:Math.floor(r()*3),mouth:Math.floor(r()*4),freckles:r()<.18,outfit:0,legColor:'#344c78',shoeColor:'#344c78',hat:0,cape:0,accessory:0,held:0}}
function avatarShade(c,f){return '#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(c.slice(i,i+2),16)*f))).toString(16).padStart(2,'0')).join('')}
// A common upper-left light for the wardrobe portrait and the small battle sprite.
// Draw these before face details and equipment so hats, eyes and cosmetics stay intact.
function giftaleClothLight(a,c,t,R){
 const cloth=avatarShade(c,.74),trim=avatarShade(t,.79),sun=avatarShade(c,1.19);
 R(11,34,2,6,cloth);R(35,34,4,7,cloth);R(33,32,3,2,cloth);
 R(31,34,3,6,cloth);R(29,38,2,2,cloth);
 R(15,35,2,4,avatarShade(c,1.16));
 if(a.style===1||a.style===3){R(31,40,3,6,cloth);R(30,46,4,2,trim)}
 if(a.style!==2){R(25,29,1,11,trim);R(30,31,3,1,trim)}
 R(13,30,2,2,sun);R(12,32,3,2,sun);R(9,34,2,4,sun);
 if(a.style===1||a.style===3){R(14,41,2,5,sun);R(26,42,2,4,cloth);R(23,47,4,1,trim)}
}
function giftaleHairLight(style,h,R){
 const hi=avatarShade(h,1.24),lo=avatarShade(h,.74);
 R(17,6,5,1,hi);R(15,7,5,1,hi);R(14,8,3,1,hi);
 R(29,6,3,1,lo);R(28,7,5,1,lo);R(29,8,5,1,lo);
 R(30,9,5,2,lo);R(32,11,3,1,lo);
 if([3,5,8,9,11].includes(style)){
  R(35,15,3,style===5?20:12,lo);
  R(10,style===5?33:25,4,2,lo);
 }
 if(style===4||style===10){R(37,18,2,4,lo);R(37,24,2,7,lo)}
 if(style===7)R(35,13,2,5,lo);
 if(style===9)R(40,14,3,14,lo);
 if(style===11)R(26,1,3,4,lo);
}
// Compose one slot in the 48×56 character grid. The same layer and palette
// are used for an individual item, a dressed adventurer and their battle sprite.
function giftaleGearPart(base,kind,value,wear=false,small=false){
 const a={[kind]:value},o='#292631',v=[],bounds=[];
 let [c,t,p,s]=avatarPalettes[base.palette]||avatarPalettes[0];
 if(base.topColor)c=base.topColor;
 const rawR=(x,y,w,h,f)=>{
  if(!wear)bounds.push([x,y],[x+w,y+h]);
  v.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+f+'"/>');
 };
 const rawP=(pts,f)=>{
  if(!wear)bounds.push(...pts.split(' ').map(q=>q.split(',').map(Number)));
  v.push('<polygon points="'+pts+'" fill="'+f+'"/>');
 };
 const {R,P}=giftaleGearLight.layer(kind,rawR,rawP,v,!!pioneerPart(kind,value),base.skin);
 if(kind==='aura'){
  avatarAura(value,rawR,rawP,v);
  if(v.length)v.splice(0,v.length,giftaleGearLight.aura(v.join('')));
 }else if(kind==='outfit'){
  const item=value?wardrobeOutfitItems()[value]:null;
  a.style=item?item[1]:value===0?0:base.style??0;
  if(item){c=item[2];t=item[3]}
  rawP('14,25 34,25 40,33 37,48 11,48 8,33',o);
  rawP('15,26 33,26 38,33 35,46 13,46 10,33',c);
  if(wear){
   const look={...base,style:a.style};
   v.push(giftaleGearPart(look,'legColor',base.legColor||'#344c78',true,small).svg);
   v.push(giftaleGearPart(look,'shoeColor',base.shoeColor||'#344c78',true,small).svg);
  }
  rawR(8,34,6,10,o);rawR(34,34,6,10,o);rawR(9,34,4,7,c);rawR(35,34,4,7,c);
  if(wear){rawR(9,41,4,3,base.skin);rawR(35,41,4,3,base.skin)}
  if(a.style===1||a.style===3){
   rawP('14,29 34,29 38,49 10,49',o);
   rawP('15,30 33,30 36,48 12,48',c);rawR(15,46,18,2,t);
  }else{rawR(14,40,20,3,o);rawR(22,40,4,3,t)}
  if(a.style===2)P('12,28 36,28 34,34 24,31 14,34',t);
  else{rawR(22,29,4,12,t);rawR(15,29,3,3,t);rawR(30,29,3,3,t)}
  giftaleClothLight(a,c,t,rawR);
  if(!small){
   if(a.style===0){rawR(16,36,4,3,t);rawR(28,36,4,3,t)}
   if(a.style===1){rawR(16,43,2,4,t);rawR(30,43,2,4,t)}
   if(a.style===2)rawR(31,34,3,8,t);
   if(a.style===3){rawR(17,35,2,10,t);rawR(29,35,2,10,t)}
  }
 }else if(kind==='legColor'){
  if(value!=='#344c78')p=endgameEquipmentColor(kind,value);
  rawR(12,44,10,9,o);rawR(26,44,10,9,o);
  for(const x of [14,27]){
   rawR(x,44,7,8,p);
   rawR(x+4,44,3,8,avatarShade(p,.76));
   rawR(x,44,4,2,avatarShade(p,.76));
   rawR(x,47,2,3,avatarShade(p,1.19));
  }
  if(wear)a.style=base.style;
 }else if(kind==='shoeColor'){
  if(value!=='#344c78')s=endgameEquipmentColor(kind,value);
  for(const x of [10,25]){
   rawR(x,51,13,4,o);rawR(x+1,51,11,3,s);
   rawR(x+1,53,11,1,avatarShade(s,.75));
   rawR(x+9,51,3,2,avatarShade(s,.75));
   rawR(x+2,51,6,1,avatarShade(s,1.27));
  }
 }else if(kind==='cape'){
  if(a.cape&&!pioneerCape(a,R,P)&&!giftaleAtelierCape(a,R,P)&&!giftaleRecolorCape(a,R,P)&&!endgameCape(a,R,P)){P('13,25 35,25 42,51 6,51',o);P('14,26 34,26 40,49 8,49',a.cape===10?'#4b405d':a.cape===3?'#c14336':a.cape===1?'#943f50':'#395b91')}
 }else if(kind==='held'){
  avatarHeld(value,R,P,base.skin);
 }else if(kind==='hat'||kind==='accessory'){
  if(a.accessory===1){for(let x of [14,26]){R(x,16,8,1,o);R(x,21,8,1,o);R(x,17,1,4,o);R(x+7,17,1,4,o)}R(22,18,4,1,o)}
  if(a.accessory===2){R(11,23,2,3,'#e5bd59');R(35,23,2,3,'#e5bd59')}
  if(a.hat===1){P('8,12 16,9 19,1 27,-1 32,9 40,12 36,15 12,15',o);P('11,12 18,10 21,2 27,1 30,10 37,12 34,13 14,13','#526a9a');R(18,9,13,2,'#d8c9a1')}
  if(a.hat===2){R(13,5,22,7,o);R(15,6,18,5,c);R(10,11,28,3,o);R(12,11,24,1,t)}
  if(a.accessory===3){R(10,22,3,5,'#b8e5a1');R(35,22,3,5,'#b8e5a1');R(11,24,1,2,'#3c9768');R(36,24,1,2,'#3c9768')}
  if(a.hat===4){P('5,12 14,8 18,-1 27,-3 35,8 43,12 37,15 11,15',o);P('8,12 16,8 20,0 27,-1 33,9 40,12 36,13 12,13','#e7e8ed');R(16,8,17,3,'#849bc2');R(23,7,4,4,'#f6dd9b')}
  if(a.hat===5){P('7,12 16,3 30,1 40,11 36,15 12,15',o);P('10,11 17,5 29,3 37,11 34,13 14,13','#476c47');P('27,9 36,0 39,3 32,12','#c7d991');R(14,10,20,2,'#b7d39b')}
  if(a.hat===3){P('10,13 10,3 18,7 24,1 30,7 38,3 38,13',o);P('12,11 12,6 18,9 24,4 30,9 36,6 36,11','#e5bd59');R(12,11,24,2,'#e5bd59')}
  if(a.accessory===1){
   for(const x of [14,26]){rawR(x+1,16,3,1,'#948979');rawR(x,17,1,2,'#615563')}
  }
 }
 if(kind!=='aura'&&kind!=='cape'){
  // Dye swaps are resolved by the painters before the light reaches R and P.
  pioneerBody(a,R,P,c,t,p,s);
  storyWardrobeArt(a,R,P);giftaleShopGearArt(a,R,P);
  giftaleAtelierArt(a,R,P);giftaleRecolorArt(a,R,P);
  endgameAvatarGear(a,R,P);pioneerHat(a,R,P);
 }
 let box='-5 -5 58 66';
 if(kind!=='aura'&&bounds.length){
  const xs=bounds.map(q=>q[0]),ys=bounds.map(q=>q[1]),x=Math.min(...xs)-2,y=Math.min(...ys)-2;
  box=[x,y,Math.max(...xs)-x+2,Math.max(...ys)-y+2].join(' ');
 }
 return {box,svg:v.length?'<g data-gear="'+kind+'">'+v.join('')+'</g>':''};
}
function avatarSVG(a,small=false){
 const h=a.hairColor,k=a.skin,o='#292631',v=[];
 const t=(a.outfit&&wardrobeOutfitItems()[a.outfit]?.[3])||(avatarPalettes[a.palette]||avatarPalettes[0])[1];
 const R=(x,y,w,z,f)=>v.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+z+'" fill="'+f+'"/>');
 const P=(pts,f)=>v.push('<polygon points="'+pts+'" fill="'+f+'"/>');
 const gear=kind=>v.push(giftaleGearPart(a,kind,a[kind],true,small).svg);
 if(a.aura)gear('aura');
 R(10,53,28,3,'#29263144');
 if(a.cape)gear('cape');
 if((!a.hat||giftaleAtelierOpenHair(a.hat))&&[3,5,8,9,11].includes(a.hair)){R(9,8,30,a.hair===5?31:25,o);R(10,9,28,a.hair===5?29:23,h)}
 gear('outfit');
 R(21,23,6,5,k);let face=a.face??0,eye=a.eyeShape??0,brow=a.brow??0,mouth=a.mouth??0;let outlines=['15,7 33,7 38,13 38,22 32,27 16,27 10,22 10,13','14,8 34,8 38,14 37,23 30,27 18,27 11,23 10,14','16,7 32,7 36,13 36,22 28,28 20,28 12,22 12,13','13,8 35,8 38,13 38,23 34,27 14,27 10,23 10,13'];let skins=['16,9 32,9 36,14 36,21 31,25 17,25 12,21 12,14','15,10 33,10 36,15 35,22 29,25 19,25 13,22 12,15','17,9 31,9 34,14 34,21 27,26 21,26 14,21 14,14','14,10 34,10 36,14 36,22 33,25 15,25 12,22 12,14'];P(outlines[face],o);P(skins[face],k);let hairShapes=['11,14 12,7 19,4 32,5 37,10 36,15 28,11 20,15 16,11','11,15 11,8 17,4 31,4 37,9 37,16 30,12 25,16 19,11 15,16','11,15 14,7 20,3 25,7 31,3 37,9 37,14 29,11 21,13 15,11','10,18 10,8 17,4 32,4 38,9 38,19 32,12 22,11 15,16','11,15 11,8 18,3 31,3 37,8 37,15 28,9 20,13 15,16','10,17 10,8 17,4 33,4 38,9 38,17 30,13 24,16 18,13 14,17','12,14 12,8 17,5 32,5 36,9 36,13 29,10 20,10 15,13','10,16 10,9 16,5 24,3 34,6 38,12 34,15 26,9 20,13 14,18','10,17 10,9 15,4 23,4 24,9 25,4 33,4 38,9 38,17 31,13 25,10 18,13 14,17','10,16 11,7 18,4 33,5 38,10 37,17 30,12 23,10 15,16','11,16 11,8 18,4 31,4 37,8 37,16 30,11 24,14 18,11 14,16','10,17 10,9 17,5 31,5 38,9 38,17 32,12 24,13 16,12'];if(!a.hat||giftaleAtelierOpenHair(a.hat)){P(hairShapes[a.hair]||hairShapes[0],h);if([3,5,8,9,11].includes(a.hair)){R(10,15,4,a.hair===5?20:12,h);R(34,15,4,a.hair===5?20:12,h)}if(a.hair===4||a.hair===10){R(34,18,5,13,h);R(34,22,5,2,t)}if(a.hair===9){R(5,13,6,15,h);R(37,13,6,15,h);R(7,12,4,2,t);R(37,12,4,2,t)}if(a.hair===11){R(19,1,10,5,h);R(20,5,8,2,t)}if(a.hair===7){R(11,13,3,8,h);R(34,13,3,5,h)}giftaleHairLight(a.hair,h,R)}else if(a.hat!==15&&!giftaleRecolorHood(a.hat)){R(11,13,3,6,h);R(34,13,3,6,h)}let ew=[4,4,4,4][eye],eh=[4,3,4,3][eye];for(let x of [16,28]){R(x-1,17,6,eh,'#fff0dc');R(x,16,4,eh+1,o);R(x,17,4,eh,a.eyes);R(x+1,18,2,Math.max(1,eh-1),avatarShade(a.eyes,.65));R(x,17,1,1,'#fff9ed');if(a.gender==='女')R(x-1,16,5,1,o);if(brow===1){R(x,14,3,1,avatarShade(h,.65));R(x===17?x:x+2,15,1,1,avatarShade(h,.65))}else if(brow===2){R(x,15,4,1,avatarShade(h,.65))}else if(!small)R(x+1,14,2,1,avatarShade(h,.8))}let lip=avatarShade(k,.62);R(23,23,2,1,lip);if(mouth===1||mouth===3){R(22,22,1,1,lip);R(25,22,1,1,lip)}if(!small){if(a.gender==='女'){R(15,22,2,1,avatarShade(k,.78));R(31,22,2,1,avatarShade(k,.78))}if(a.freckles){for(let x of [15,17,30,32])R(x,21,1,1,avatarShade(k,.65))}}
 if(a.accessory)gear('accessory');
 if(a.hat)gear('hat');
 if(a.held)gear('held');
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 58 66" shape-rendering="crispEdges" style="width:'+(small?'100%':'180px')+';max-width:100%;height:auto;display:block;margin:auto">'+v.join('')+'</svg>'}


function wardrobePartSVG(base,kind,value){
 const none='<span class="wardrobe-none" aria-hidden="true">−</span>';
 if(value===0&&kind!=='outfit')return none;
 const {svg,box}=giftaleGearPart(base,kind,value);
 return svg?'<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'" shape-rendering="crispEdges" aria-hidden="true">'+svg+'</svg>':none;
}

function avatarHeld(i,R,P,skin){if(pioneerHeld(i,R,P,skin))return;let o='#292631',m='#dce4ee',g='#d7ad58';if(i===8){R(41,13,3,42,o);R(42,13,1,40,'#d4dff0');P('42,3 49,10 42,18 35,10',o);P('42,5 46,10 42,15 38,10','#a9d9f4');R(41,8,2,4,'#f0fdff')}if(i===9){P('42,6 48,12 43,39 37,39 37,13',o);P('42,9 45,13 41,36 39,36 39,14','#e67e65');R(40,14,2,20,'#f6d39b');R(34,37,13,4,'#d7ad58');R(39,41,3,9,o)}if(i===1){R(41,13,3,42,o);R(42,14,1,40,g);P('42,5 48,10 42,17 36,10',o);P('42,7 46,10 42,14 38,10','#80cde9')}if(i===2){P('42,8 46,15 42,40 38,40 38,15',o);P('42,11 44,16 41,37 39,37 40,16',m);R(35,38,11,3,g);R(39,41,3,8,o)}if(i===3){P('39,12 46,20 48,33 46,46 39,53 37,50 43,44 45,33 43,22 37,15','#825238');R(39,15,1,35,m)}if(i===4){R(42,13,2,44,'#805a39');P('43,0 48,12 43,18 38,12',o);P('43,3 46,12 43,15 40,12',m)}if(i===5){P('0,31 14,31 14,44 7,52 0,44',o);P('2,33 12,33 12,43 7,49 2,43','#577a9e');R(6,34,2,12,g);R(3,38,8,2,g)}if(i===6){for(let j=0;j<8;j++){let q=j*Math.PI/4;R(Math.round(42+5*Math.cos(q)),Math.round(44+7*Math.sin(q)),3,3,j%2?g:'#8c5540')}}if(i===7){P('35,34 48,31 49,45 36,48',o);P('37,35 46,33 47,43 38,46','#694d91');R(41,36,2,7,g);R(39,38,6,2,g)}}
const giftaleAuraElements=[["fire","火",[1,14,19],"#ff7041"],["water","水",[2,15,20],"#53c5ef"],["wind","風",[3,16,21],"#a0e8c5"],["earth","土",[4,17,22],"#ba9357"],["thunder","雷",[5,18,23],"#ffe45a"],["ice","氷",[6,25,26],"#a8e8ff"],["light","光",[7,27,28],"#ffe8a1"],["dark","闇",[8,29,30],"#a07be3"],["blast","爆発",[31,32,33],"#ff9c42"],["lava","溶岩",[34,35,36],"#f04b27"],["plant","植物",[37,38,39],"#71d35d"],["poison","毒",[40,41,42],"#a6d744"],["crystal","結晶",[43,44,45],"#e19cf9"],["magnet","磁力",[46,47,48],"#ec759a"],["sound","音",[49,50,51],"#64d9dd"],["gravity","重力",[52,53,54],"#8461c9"],["time","時間",[55,56,57],"#d9b96c"],["space","空間",[58,59,60],"#779bff"],["life","生命",[61,62,63],"#77f0b3"],["void","虚無",[64,65,66],"#bb80ef"]];
function giftaleAuraMeta(id){if(id===pioneerID)return {key:'pioneer',name:'原初の灯火',tier:1,color:'#e7cb8b'};if(id===100)return {key:'dawn',name:'始まりの星光',tier:4,color:'#ffe0a0'};for(let [key,name,ids,color] of giftaleAuraElements){let j=ids.indexOf(id);if(j>=0)return {key,name,tier:j+1,color}}return null}
function avatarExtendedAura(m,R,P,v){let {key,tier,color:c}=m,cls=tier===1?'':tier===2?'aura-float':'aura-grand';v.push('<g class="'+cls+'">');let pts=[[3,15],[43,18],[0,30],[46,34],[5,46],[41,49],[11,5],[35,7],[1,55],[47,9],[16,56],[30,54]];for(let [x,y] of pts.slice(0,tier*4)){let z=tier+2;switch(key){
case 'crystal':P(x+','+(y-z)+' '+(x+z)+','+y+' '+x+','+(y+z)+' '+(x-z)+','+y,c);R(x,y-z+1,1,z,'#fff');break;
case 'ice':{let arms=[];for(let j=0;j<6;j++){let a=j*Math.PI/3,dx=Math.cos(a),dy=Math.sin(a),ex=x+dx*z,ey=y+dy*z;arms.push('M'+x+' '+y+' L'+ex+' '+ey);for(let sign of [-1,1]){let q=a+Math.PI+sign*Math.PI/3;arms.push('M'+ex+' '+ey+' l'+Math.cos(q)*z*.48+' '+Math.sin(q)*z*.48)}}v.push('<path d="'+arms.join(' ')+'" stroke="#bdeeff" stroke-width="1" fill="none"/>');R(x,y,1,1,'#fff');break}
case 'light':P(x+','+(y-z-2)+' '+(x+1)+','+(y-1)+' '+(x+z+2)+','+y+' '+(x+1)+','+(y+1)+' '+x+','+(y+z+2)+' '+(x-1)+','+(y+1)+' '+(x-z-2)+','+y+' '+(x-1)+','+(y-1),'#ffe6a0');R(x-1,y-1,2,2,'#fffdf0');break;
case 'life':v.push('<circle cx="'+x+'" cy="'+y+'" r="'+(z*.55)+'" fill="#38a88a" stroke="#aaffd6" stroke-width="1"/>');R(x-1,y-1,2,2,'#eaffce');break;
case 'dark':P((x-z)+','+(y+z)+' '+(x-z-1)+','+y+' '+(x+1)+','+(y-z-3)+' '+x+','+(y-1)+' '+(x+z)+','+(y-3)+' '+(x+z-1)+','+(y+z),'#38234e');P((x-2)+','+(y+z)+' '+x+','+(y-z)+' '+(x+2)+','+(y+1)+' '+(x+3)+','+(y+z),c);break;
case 'void':R(x-z,y-2,z*2,4,'#090910');R(x-1,y-z,3,z*2,'#090910');R(x-z-1,y-3,z,1,'#e4d7ff');R(x+1,y+2,z,1,'#8d70c4');if(tier>=2){R(x+z+1,y-1,2,1,'#cbb9ff');R(x-z-2,y+3,2,2,'#080810')}break;
case 'blast':P(x+','+(y-z-2)+' '+(x+1)+','+(y-1)+' '+(x+z+2)+','+y+' '+(x+1)+','+(y+1)+' '+x+','+(y+z+2)+' '+(x-1)+','+(y+1)+' '+(x-z-2)+','+y+' '+(x-1)+','+(y-1),c);R(x-1,y-1,2,2,'#fff0b1');break;
case 'lava':P((x-z)+','+(y+z)+' '+(x-z)+','+y+' '+x+','+(y-z)+' '+(x+z)+','+y+' '+(x+z)+','+(y+z), '#59302b');R(x-1,y-1,3,z+1,c);break;
case 'plant':P(x+','+(y+z)+' '+(x-z)+','+y+' '+(x+z)+','+(y-z)+' '+(x+z)+','+y,c);R(x,y,1,z,'#d9f5a5');break;
case 'poison':v.push('<circle cx="'+x+'" cy="'+y+'" r="'+z/1.5+'" fill="'+c+'" opacity=".75" stroke="#657d34"/>');R(x-1,y-1,1,1,'#e8ffae');break;
case 'magnet':{
 for(const side of [-1,1]){
  const d='M'+x+' '+(y+side*z)+' Q'+(x+side*z*1.65)+' '+(y+side)+' '+(x+side*z*.6)+' '+(y-side*z);
  v.push('<path d="'+d+'" stroke="'+(side<0?'#ff5963':'#56ceff')+'" stroke-width="1.5" fill="none"/>');
 }
 P((x+1)+','+(y-z+1)+' '+(x+1)+','+y+' '+(x-1)+','+(y+z-1)+' '+(x-1)+','+y,'#c585ff');
 R(x-1,y-1,2,2,'#fffaff');break;
}
case 'sound':{let d='M'+(x-z)+' '+y+' l2 -2 l2 4 l2 -6 l2 6 l2 -2';v.push('<path d="'+d+'" stroke="#8df4ed" stroke-width="1.3" fill="none"/>');break}
case 'gravity':P((x-z)+','+(y-1)+' '+(x-1)+','+(y-z)+' '+(x+z)+','+(y-2)+' '+(x+z-1)+','+(y+z)+' '+(x-z+1)+','+(y+z-1),'#40374e');R(x-1,y-z+1,2,2,'#a49abb');if(tier>=2)v.push('<path d="M'+x+' '+y+' L'+(x+(24-x)*.22)+' '+(y+(31-y)*.22)+'" stroke="#b8a1ef" stroke-width="1" opacity=".8"/>');break;
case 'space':P(x+','+(y-z-2)+' '+(x+z)+','+y+' '+x+','+(y+z+2)+' '+(x-z)+','+y,'#8cbaff');P(x+','+(y-z)+' '+(x+z-1)+','+y+' '+x+','+(y+z)+' '+(x-z+1)+','+y,'#171d49');R(x,y-1,1,2,'#e9e5ff');break;
case 'time':P((x-z)+','+(y-z)+' '+(x+z)+','+(y-z)+' '+(x-z)+','+(y+z)+' '+(x+z)+','+(y+z),c);R(x-1,y-1,2,2,'#fff1b0');break;
}}
if(key==='sound'){if(tier>=2){for(let side of [-1,1]){let x=24+side*15;for(let j=0;j<tier;j++){let q=side*(5+j*4);v.push('<path d="M'+x+' '+(15-j*3)+' Q'+(x+q*2)+' 30 '+x+' '+(45+j*3)+'" stroke="'+(j%2?'#d6fff9':'#53c9dc')+'" stroke-width="'+(j===0?2:1)+'" fill="none" opacity="'+(1-j*.18)+'"/>')}}}if(tier===3){for(let [x,y] of [[4,7],[34,49]]){for(let j=0;j<7;j++){let h=[3,7,12,17,10,6,3][j];R(x+j*2,y+17-h,1.5,h,j%2?'#d6fff9':'#59cfe0')}}v.push('<g class="aura-ring"><ellipse cx="24" cy="52" rx="26" ry="7" stroke="#7de9e6" stroke-width="2" fill="none"/><ellipse cx="24" cy="52" rx="19" ry="4" stroke="#d6fff9" stroke-width="1" fill="none"/></g>')}v.push('</g>');return}
if(key==='light'){if(tier>=2){v.push('<ellipse cx="24" cy="4" rx="15" ry="4" fill="none" stroke="#ffe7a0" stroke-width="2"/><ellipse cx="24" cy="4" rx="12" ry="2" fill="none" stroke="#fffdf0" stroke-width="1"/>');}if(tier===3){for(let j=0;j<12;j++){let a=j*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a);v.push('<path d="M'+(24+dx*19)+' '+(25+dy*21)+' L'+(24+dx*28)+' '+(25+dy*29)+'" stroke="'+(j%2?'#fff8d4':'#efc15c')+'" stroke-width="'+(j%2?1:3)+'" opacity=".9"/>')}v.push('<ellipse cx="24" cy="26" rx="23" ry="25" stroke="#e9bd61" stroke-width="1.5" fill="none" opacity=".8"/>');P('0,50 4,30 8,46 12,54','#ffe5a1');P('48,50 44,30 40,46 36,54','#ffe5a1')}v.push('</g>');return}
if(key==='life'){if(tier>=2){for(let side of [-1,1]){let x=side===-1?5:43;v.push('<path d="M'+x+' 5 Q'+(x+side*9)+' 12 '+x+' 19 T'+x+' 33 T'+x+' 47 T'+x+' 57" stroke="#79f0b4" stroke-width="2" fill="none"/><path d="M'+x+' 5 Q'+(x-side*9)+' 12 '+x+' 19 T'+x+' 33 T'+x+' 47 T'+x+' 57" stroke="#37a992" stroke-width="2" fill="none"/>');for(let y of [12,26,40,52])R(x-3,y,6,1,'#b7ffcf')}}if(tier===3){for(let [x,y] of [[5,16],[43,39]]){v.push('<circle cx="'+x+'" cy="'+y+'" r="7" fill="#267f69" stroke="#9fffd0" stroke-width="2"/><path d="M'+(x-5)+' '+y+' h3 l2 -4 l2 8 l2 -4 h2" stroke="#eaffce" stroke-width="1.5" fill="none"/>')}v.push('<path d="M0 52 Q12 63 24 53 T48 52" stroke="#a5ffd2" stroke-width="2" fill="none"/>')}v.push('</g>');return}
if(key==='ice'){if(tier>=2){P('0,56 2,42 6,48 9,34 13,56 24,53 35,56 39,34 42,48 46,42 48,56','#65b8e1');P('2,56 9,36 10,54 15,56 33,56 38,54 39,36 46,56','#d6f7ff')}if(tier===3){for(let [x,y,h] of [[1,44,24],[7,55,20],[47,44,24],[41,55,20]]){P((x-4)+','+y+' '+(x-2)+','+(y-h+6)+' '+x+','+(y-h)+' '+(x+4)+','+(y-h+9)+' '+(x+5)+','+y,'#438bbf');P(x+','+(y-h)+' '+(x+3)+','+(y-h+9)+' '+(x+3)+','+y+' '+x+','+y,'#e1faff')}v.push('<ellipse cx="24" cy="56" rx="26" ry="3" fill="#bcefff" opacity=".75"/>')}v.push('</g>');return}
if(key==='dark'){if(tier>=2){P('0,55 1,37 6,43 5,26 12,37 10,49 17,56','#30203f');P('48,55 47,37 42,43 43,26 36,37 38,49 31,56','#30203f');}if(tier===3){P('0,48 -2,23 5,29 3,12 13,25 9,34 16,48 8,56','#62428a');P('48,48 50,23 43,29 45,12 35,25 39,34 32,48 40,56','#62428a');P('0,57 5,44 12,52 24,48 36,52 43,44 48,57','#20152f')}v.push('</g>');return}
if(key==='void'){if(tier>=2){for(let [x,y] of [[0,21],[39,37],[9,51]]){R(x,y,9,5,'#080810');R(x+3,y-3,7,4,'#080810');R(x-1,y-1,5,1,'#e1d4ff');R(x+6,y+5,5,1,'#8d70c4')}}if(tier===3){for(let [x,y] of [[-3,8],[37,44]]){R(x,y,12,14,'#080810');R(x+4,y-4,8,7,'#080810');R(x-1,y+4,5,1,'#e1d4ff');R(x+8,y+14,5,1,'#bba1f1');R(x+14,y+2,3,2,'#080810');R(x+2,y+17,4,2,'#080810')}v.push('<path d="M-3 35 H5 V32 H10 M38 17 H44 V20 H51 M8 57 H17 V54 H22" fill="none" stroke="#e4d7ff" stroke-width="1.5" stroke-dasharray="4 2"/>')}v.push('</g>');return}
if(key==='gravity'){if(tier>=2){v.push('<g transform="rotate(-18 24 32)"><ellipse cx="24" cy="32" rx="25" ry="12" fill="none" stroke="#7357ac" stroke-width="3" opacity=".65"/><ellipse cx="24" cy="32" rx="22" ry="8" fill="none" stroke="#c3a8ff" stroke-width="1" stroke-dasharray="9 5"/></g>');}if(tier===3){for(let [x,y] of [[5,10],[43,44]]){v.push('<circle cx="'+x+'" cy="'+y+'" r="6" fill="#171321" stroke="#9576d8" stroke-width="2"/><ellipse cx="'+x+'" cy="'+y+'" rx="10" ry="4" transform="rotate(-35 '+x+' '+y+')" fill="none" stroke="#c6a8ff" stroke-width="1.5"/>')}}v.push('</g>');return}
if(key==='space'){if(tier>=2){P('1,9 9,17 4,25 10,32 1,27 5,18','#a7d6ff');P('47,19 39,28 44,37 38,46 47,40 43,29','#a7d6ff');}if(tier===3){for(let [x,y] of [[5,38],[43,10]]){P(x+','+(y-11)+' '+(x+6)+','+(y-4)+' '+(x+4)+','+(y+5)+' '+x+','+(y+11)+' '+(x-6)+','+(y+3)+' '+(x-4)+','+(y-5),'#a5d7ff');P(x+','+(y-8)+' '+(x+4)+','+(y-3)+' '+(x+2)+','+(y+4)+' '+x+','+(y+8)+' '+(x-4)+','+(y+2)+' '+(x-2)+','+(y-4),'#171b4a');R(x-1,y-2,2,2,'#fff');R(x+1,y+3,1,1,'#9dc9ff')}}v.push('</g>');return}
if(tier>=2)v.push('<ellipse cx="24" cy="49" rx="'+(tier===3?26:22)+'" ry="7" stroke="'+c+'" stroke-width="'+(tier===3?2:1)+'" fill="none" opacity=".8" stroke-dasharray="'+(key==='time'?'2 4':key==='sound'?'8 3':'12 5')+'"/>');
if(tier===3){if(['gravity','space','time','sound','magnet','void'].includes(key))v.push('<ellipse cx="24" cy="29" rx="25" ry="22" stroke="'+c+'" stroke-width="1.5" fill="none" stroke-dasharray="5 4" opacity=".8"/>');else{P('0,53 3,37 8,48 11,57',c);P('48,53 45,37 40,48 37,57',c)}}v.push('</g>')}
function avatarAura(i,R,P,v){if(pioneerAura(i,R,P,v))return;if(i===100){giftaleDawnAuraArt(R,P,v);return}if(endgameAuraArt(i,R,P,v))return;let meta=giftaleAuraMeta(i);if(meta&&!['fire','water','wind','earth','thunder'].includes(meta.key)){avatarExtendedAura(meta,R,P,v);return}let tier=i>=19?3:i>=14?2:i>=6?2:1,element=i>=19?i-18:i>=14?i-13:i; if(i===24){v.push('<g class="aura-sparkle">');for(let [x,y] of [[2,14],[45,23],[4,43],[43,48],[24,0]]){R(x,y-3,2,8,'#fff1bd');R(x-3,y,8,2,'#e9c66b');R(x,y,2,2,'#ffffff')}v.push('</g>');return}let colors=['','#ff7041','#53c5ef','#a0e8c5','#ba9357','#ffe45a','#a8e8ff','#ffe8a1','#a07be3'],c=colors[element];if(!c)return;let cls=tier===1?'':tier===2?['','aura-rise','aura-orbit','aura-wind','aura-float','aura-flash'][element]||'avatar-aura':'aura-grand';v.push('<g class="'+cls+'">');let count=tier===1?4:tier===2?8:12;for(let j=0;j<count;j++){let x=[3,43,0,46,5,41,11,35,1,47,16,30][j],y=[15,18,30,34,46,49,5,7,55,9,56,54][j];if(element===1){let h=tier===3?11:5;P(x+','+(y+5)+' '+(x-2)+','+y+' '+(x+2)+','+(y-h)+' '+(x+4)+','+(y+4),c);if(tier===3)R(x,y,2,4,'#ffe071')}else if(element===5){P(x+','+y+' '+(x+5)+','+(y-5)+' '+(x+2)+','+y+' '+(x+6)+','+y+' '+x+','+(y+7),c)}else if(element===4){let z=tier===3?6:3;P(x+','+y+' '+(x+z)+','+(y-2)+' '+(x+z+1)+','+(y+z)+' '+x+','+(y+z),c);R(x+1,y,2,2,'#e5c18a')}else if(element===2){P(x+','+(y-3)+' '+(x+3)+','+(y+2)+' '+x+','+(y+5)+' '+(x-3)+','+(y+2),c)}else if(element===3){R(x-2,y,7,1,c);R(x,y-2,4,1,c);if(tier===3)P(x+','+(y+3)+' '+(x+4)+','+(y+1)+' '+(x+2)+','+(y+6),'#68b878')}else{R(x,y-2,2,6,c);R(x-2,y,6,2,c)}}if(tier===3){if(element===2||element===3)v.push('<ellipse class="aura-ring" cx="24" cy="39" rx="27" ry="12" fill="none" stroke="'+c+'" stroke-width="2" stroke-dasharray="15 7" opacity=".85"/>');if(element===5){P('0,10 8,23 2,32 10,47 3,58 6,45 -1,33 4,23',c);P('47,5 40,18 49,28 41,43 48,56 45,43 52,28 44,18',c)}if(element===1){P('0,56 0,36 5,44 8,29 12,55 24,51 36,55 40,29 44,44 48,36 48,56','#ff883d')}}v.push('</g>')}


function giftaleDawnAuraArt(R,P,v){
 v.push('<g class="dawn-aura"><ellipse cx="24" cy="53" rx="23" ry="6" fill="#f9bd5b" opacity=".27"/><ellipse cx="24" cy="53" rx="22" ry="5" fill="none" stroke="#fff1b8" stroke-width="1.5"/><path d="M2 51 Q-1 20 13 6 M46 51 Q49 20 35 6" fill="none" stroke="#ffca69" stroke-width="2" opacity=".8"/><path d="M8 48 L3 32 L6 15 M40 48 L45 32 L42 15" fill="none" stroke="#ffedb6" stroke-width="1" opacity=".68"/><g class="aura-sparkle">');
 for(let [x,y,z] of [[3,12,4],[44,17,3],[24,-1,4],[0,36,3],[47,40,4],[8,48,2],[39,6,2],[14,1,2]]){P(x+','+(y-z)+' '+(x+1)+','+(y-1)+' '+(x+z)+','+y+' '+(x+1)+','+(y+1)+' '+x+','+(y+z)+' '+(x-1)+','+(y+1)+' '+(x-z)+','+y+' '+(x-1)+','+(y-1),'#ffe6a3');R(x,y,1,1,'#fffdf4')}
 v.push('</g></g>');
}

// The item palette is fixed once the story, shop and endgame catalogues are loaded.
let outfitPaletteCache;
function wardrobeOutfitItems(){return outfitPaletteCache??=pioneerOutfits(giftaleRecolorOutfits(giftaleAtelierOutfits(storyWardrobeOutfits([['冒険者服',0,'#344c78','#e1d4b5'],['白魔道士のローブ',1,'#ded9cb','#d7ad58'],['黒魔道士のローブ',1,'#35313f','#79628e'],['森の旅装',2,'#45634c','#b6b28a'],['赤の長衣',3,'#783c50','#d4b36c'],['砂漠の旅装',0,'#b58b53','#e7d5b3'],['星詠みのローブ',1,'#273b79','#e7c477'],['薔薇の魔道士服',1,'#923449','#efd7a7'],['月影の旅装',2,'#566178','#dce6ee'],['白銀の法衣',1,'#e7e8ed','#a5b8d5'],['紅蓮の鎧',0,'#873e43','#e3b56f'],['精霊の旅装',2,'#527d53','#b8d79d'],...endgameOutfits()])))) }
function giftaleAuraCatalog(){let old={1:'火の加護',14:'紅蓮の加護',19:'炎帝の加護',2:'水の加護',15:'蒼流の加護',20:'海皇の加護',3:'風の加護',16:'疾風の加護',21:'嵐王の加護',4:'土の加護',17:'岩壁の加護',22:'大地の覇者',5:'雷の加護',18:'迅雷の加護',23:'雷帝の加護',6:'氷',7:'光',8:'闇'};return [[0,'なし'],...giftaleAuraElements.flatMap(([k,n,ids])=>ids.map((id,j)=>[id,old[id]||n+'のオーラ'+['Ⅰ','Ⅱ','Ⅲ'][j]])),[24,'冒険者の輝き'],...endgameAuraData.map(a=>[a.id,a.name]),[100,'始まりの星光'],[pioneerID,'原初の灯火']]}
