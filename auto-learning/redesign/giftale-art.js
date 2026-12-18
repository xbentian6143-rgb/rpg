// Giftale existing assets, extracted from auto-learning/game.js, core/presentation.js and core/boss-art.js.
// Source branch redesign at a17cf0cfd3861ceeabbe430306401e911e2c2f93. Only base wardrobe is enabled here.
const avatarPalettes=[['#344c78','#e1d4b5','#454550','#79543b'],['#45634c','#b6b28a','#594a39','#362d25'],['#783c50','#d4b36c','#35323c','#493237'],['#ded9cb','#7896b3','#a8a5a1','#655749'],['#35313f','#79628e','#24252c','#49434e'],['#b58b53','#e7d5b3','#71624b','#644533'],['#476e77','#d9b47a','#394953','#473b34'],['#755b89','#e4c6a0','#464052','#594438']];
const magicFxColors={fire:'#ff693b',water:'#45bfff',wind:'#9bf6c1',earth:'#d4a15d',thunder:'#ffe45c',blast:'#ff963c',ice:'#a4eaff',lava:'#ff472a',plant:'#79d453',light:'#fff5ad',dark:'#b483ff',poison:'#b6df45',crystal:'#9feaff',magnet:'#f58bbd',sound:'#a9baff',gravity:'#a879f5',time:'#e5cbff',space:'#b5a1ff',life:'#8bffba',void:'#c9a1ff'};
function avatarData(seed){let r=learningRandom(seed^0x5ab1c9),pick=a=>a[Math.floor(r()*a.length)];let gender=pick(['男','女']);return {gender,hair:pick(gender==='男'?[0,1,2,6,7,8]:[3,4,5,9,10,11]),hairColor:pick(['#382b28','#765039','#bd9250','#c4c5ce','#8d4938','#343747']),skin:pick(['#f2c9a5','#e0ac82','#bc855e','#895b43']),palette:Math.floor(r()*avatarPalettes.length),style:Math.floor(r()*4),eyes:pick(['#393239','#425c66','#67513d']),face:Math.floor(r()*4),eyeShape:Math.floor(r()*4),brow:Math.floor(r()*3),mouth:Math.floor(r()*4),freckles:r()<.18,outfit:0,legColor:'#344c78',shoeColor:'#344c78',hat:0,cape:0,accessory:0,held:0}}
function avatarShade(c,f){return '#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(c.slice(i,i+2),16)*f))).toString(16).padStart(2,'0')).join('')}
function avatarHeld(i,R,P,skin){let o='#292631',m='#dce4ee',g='#d7ad58';if(i===8){R(41,13,3,42,o);R(42,13,1,40,'#d4dff0');P('42,3 49,10 42,18 35,10',o);P('42,5 46,10 42,15 38,10','#a9d9f4');R(41,8,2,4,'#f0fdff')}if(i===9){P('42,6 48,12 43,39 37,39 37,13',o);P('42,9 45,13 41,36 39,36 39,14','#e67e65');R(40,14,2,20,'#f6d39b');R(34,37,13,4,'#d7ad58');R(39,41,3,9,o)}if(i===1){R(41,13,3,42,o);R(42,14,1,40,g);P('42,5 48,10 42,17 36,10',o);P('42,7 46,10 42,14 38,10','#80cde9')}if(i===2){P('42,8 46,15 42,40 38,40 38,15',o);P('42,11 44,16 41,37 39,37 40,16',m);R(35,38,11,3,g);R(39,41,3,8,o)}if(i===3){P('39,12 46,20 48,33 46,46 39,53 37,50 43,44 45,33 43,22 37,15','#825238');R(39,15,1,35,m)}if(i===4){R(42,13,2,44,'#805a39');P('43,0 48,12 43,18 38,12',o);P('43,3 46,12 43,15 40,12',m)}if(i===5){P('0,31 14,31 14,44 7,52 0,44',o);P('2,33 12,33 12,43 7,49 2,43','#577a9e');R(6,34,2,12,g);R(3,38,8,2,g)}if(i===6){for(let j=0;j<8;j++){let q=j*Math.PI/4;R(Math.round(42+5*Math.cos(q)),Math.round(44+7*Math.sin(q)),3,3,j%2?g:'#8c5540')}}if(i===7){P('35,34 48,31 49,45 36,48',o);P('37,35 46,33 47,43 38,46','#694d91');R(41,36,2,7,g);R(39,38,6,2,g)}}
function avatarSVG(a,small=false){let [c,t,p,s]=avatarPalettes[a.palette]||avatarPalettes[0];if(a.topColor)c=a.topColor;if(a.outfit===0){a={...a,style:0}}else if(a.outfit!=null){let item=wardrobeOutfitItems()[a.outfit];if(item){a={...a,style:item[1]};c=item[2];t=item[3]}}if(a.legColor&&a.legColor!=='#344c78')p=endgameEquipmentColor('legColor',a.legColor);if(a.shoeColor&&a.shoeColor!=='#344c78')s=endgameEquipmentColor('shoeColor',a.shoeColor);let h=a.hairColor,k=a.skin,o='#292631',v=[];let R=(x,y,w,z,f)=>v.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+z+'" fill="'+f+'"/>');let P=(pts,f)=>v.push('<polygon points="'+pts+'" fill="'+f+'"/>');if(a.aura)avatarAura(a.aura,R,P,v);R(10,53,28,3,'#29263144');if(a.cape&&!pioneerCape(a,R,P)&&!giftaleAtelierCape(a,R,P)&&!giftaleRecolorCape(a,R,P)&&!endgameCape(a,R,P)){P('13,25 35,25 42,51 6,51',o);P('14,26 34,26 40,49 8,49',a.cape===10?'#4b405d':a.cape===3?'#c14336':a.cape===1?'#943f50':'#395b91')}if((!a.hat||giftaleAtelierOpenHair(a.hat))&&[3,5,8,9,11].includes(a.hair)){R(9,8,30,a.hair===5?31:25,o);R(10,9,28,a.hair===5?29:23,h)}P('14,25 34,25 40,33 37,48 11,48 8,33',o);P('15,26 33,26 38,33 35,46 13,46 10,33',c);R(12,44,10,9,o);R(26,44,10,9,o);R(14,44,7,8,p);R(27,44,7,8,p);R(10,51,13,4,o);R(25,51,13,4,o);R(11,51,11,3,s);R(26,51,11,3,s);R(8,34,6,10,o);R(34,34,6,10,o);R(9,34,4,7,c);R(35,34,4,7,c);R(9,41,4,3,k);R(35,41,4,3,k);if(a.style===1||a.style===3){P('14,29 34,29 38,49 10,49',o);P('15,30 33,30 36,48 12,48',c);R(15,46,18,2,t)}else{R(14,40,20,3,o);R(22,40,4,3,t)}if(a.style===2){P('12,28 36,28 34,34 24,31 14,34',t)}else{R(22,29,4,12,t);R(15,29,3,3,t);R(30,29,3,3,t)}if(!small){R(11,34,2,6,avatarShade(c,.75));R(35,34,2,6,avatarShade(c,.75));R(15,35,2,5,avatarShade(c,1.25));R(32,35,2,5,avatarShade(c,.72));R(17,49,3,2,avatarShade(p,.8));R(29,49,3,2,avatarShade(p,.8));R(12,51,8,1,avatarShade(s,1.3));R(27,51,8,1,avatarShade(s,1.3));if(a.style===0){R(16,36,4,3,t);R(28,36,4,3,t)}if(a.style===1){R(16,43,2,4,t);R(30,43,2,4,t)}if(a.style===2){R(31,34,3,8,t)}if(a.style===3){R(17,35,2,10,t);R(29,35,2,10,t)}}R(21,23,6,5,k);let face=a.face??0,eye=a.eyeShape??0,brow=a.brow??0,mouth=a.mouth??0;let outlines=['15,7 33,7 38,13 38,22 32,27 16,27 10,22 10,13','14,8 34,8 38,14 37,23 30,27 18,27 11,23 10,14','16,7 32,7 36,13 36,22 28,28 20,28 12,22 12,13','13,8 35,8 38,13 38,23 34,27 14,27 10,23 10,13'];let skins=['16,9 32,9 36,14 36,21 31,25 17,25 12,21 12,14','15,10 33,10 36,15 35,22 29,25 19,25 13,22 12,15','17,9 31,9 34,14 34,21 27,26 21,26 14,21 14,14','14,10 34,10 36,14 36,22 33,25 15,25 12,22 12,14'];P(outlines[face],o);P(skins[face],k);let hairShapes=['11,14 12,7 19,4 32,5 37,10 36,15 28,11 20,15 16,11','11,15 11,8 17,4 31,4 37,9 37,16 30,12 25,16 19,11 15,16','11,15 14,7 20,3 25,7 31,3 37,9 37,14 29,11 21,13 15,11','10,18 10,8 17,4 32,4 38,9 38,19 32,12 22,11 15,16','11,15 11,8 18,3 31,3 37,8 37,15 28,9 20,13 15,16','10,17 10,8 17,4 33,4 38,9 38,17 30,13 24,16 18,13 14,17','12,14 12,8 17,5 32,5 36,9 36,13 29,10 20,10 15,13','10,16 10,9 16,5 24,3 34,6 38,12 34,15 26,9 20,13 14,18','10,17 10,9 15,4 23,4 24,9 25,4 33,4 38,9 38,17 31,13 25,10 18,13 14,17','10,16 11,7 18,4 33,5 38,10 37,17 30,12 23,10 15,16','11,16 11,8 18,4 31,4 37,8 37,16 30,11 24,14 18,11 14,16','10,17 10,9 17,5 31,5 38,9 38,17 32,12 24,13 16,12'];if(!a.hat||giftaleAtelierOpenHair(a.hat)){P(hairShapes[a.hair]||hairShapes[0],h);if([3,5,8,9,11].includes(a.hair)){R(10,15,4,a.hair===5?20:12,h);R(34,15,4,a.hair===5?20:12,h)}if(a.hair===4||a.hair===10){R(34,18,5,13,h);R(34,22,5,2,t)}if(a.hair===9){R(5,13,6,15,h);R(37,13,6,15,h);R(7,12,4,2,t);R(37,12,4,2,t)}if(a.hair===11){R(19,1,10,5,h);R(20,5,8,2,t)}if(a.hair===7){R(11,13,3,8,h);R(34,13,3,5,h)}}else if(a.hat!==15&&!giftaleRecolorHood(a.hat)){R(11,13,3,6,h);R(34,13,3,6,h)}let ew=[4,4,4,4][eye],eh=[4,3,4,3][eye];for(let x of [16,28]){R(x-1,17,6,eh,'#fff0dc');R(x,16,4,eh+1,o);R(x,17,4,eh,a.eyes);R(x+1,18,2,Math.max(1,eh-1),avatarShade(a.eyes,.65));R(x,17,1,1,'#fff9ed');if(a.gender==='女')R(x-1,16,5,1,o);if(brow===1){R(x,14,3,1,avatarShade(h,.65));R(x===17?x:x+2,15,1,1,avatarShade(h,.65))}else if(brow===2){R(x,15,4,1,avatarShade(h,.65))}else if(!small)R(x+1,14,2,1,avatarShade(h,.8))}let lip=avatarShade(k,.62);R(23,23,2,1,lip);if(mouth===1||mouth===3){R(22,22,1,1,lip);R(25,22,1,1,lip)}if(!small){if(!a.hat||giftaleAtelierOpenHair(a.hat)){R(16,9,5,2,avatarShade(h,1.3));R(26,7,5,2,avatarShade(h,1.2));}if(a.gender==='女'){R(15,22,2,1,avatarShade(k,.78));R(31,22,2,1,avatarShade(k,.78))}if(a.freckles){for(let x of [15,17,30,32])R(x,21,1,1,avatarShade(k,.65))}}if(a.held)avatarHeld(a.held,R,P,a.skin);if(a.accessory===1){for(let x of [14,26]){R(x,16,8,1,o);R(x,21,8,1,o);R(x,17,1,4,o);R(x+7,17,1,4,o)}R(22,18,4,1,o)}if(a.accessory===2){R(11,23,2,3,'#e5bd59');R(35,23,2,3,'#e5bd59')}if(a.hat===1){P('8,12 16,9 19,1 27,-1 32,9 40,12 36,15 12,15',o);P('11,12 18,10 21,2 27,1 30,10 37,12 34,13 14,13','#526a9a');R(18,9,13,2,'#d8c9a1')}if(a.hat===2){R(13,5,22,7,o);R(15,6,18,5,c);R(10,11,28,3,o);R(12,11,24,1,t)}if(a.accessory===3){R(10,22,3,5,'#b8e5a1');R(35,22,3,5,'#b8e5a1');R(11,24,1,2,'#3c9768');R(36,24,1,2,'#3c9768')}if(a.hat===4){P('5,12 14,8 18,-1 27,-3 35,8 43,12 37,15 11,15',o);P('8,12 16,8 20,0 27,-1 33,9 40,12 36,13 12,13','#e7e8ed');R(16,8,17,3,'#849bc2');R(23,7,4,4,'#f6dd9b')}if(a.hat===5){P('7,12 16,3 30,1 40,11 36,15 12,15',o);P('10,11 17,5 29,3 37,11 34,13 14,13','#476c47');P('27,9 36,0 39,3 32,12','#c7d991');R(14,10,20,2,'#b7d39b')}if(a.hat===3){P('10,13 10,3 18,7 24,1 30,7 38,3 38,13',o);P('12,11 12,6 18,9 24,4 30,9 36,6 36,11','#e5bd59');R(12,11,24,2,'#e5bd59')}return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 58 66" shape-rendering="crispEdges" style="width:'+(small?'100%':'180px')+';max-width:100%;height:auto;display:block;margin:auto">'+v.join('')+'</svg>'}
function endgameMonster(name){return name==='洞窟の守護者'?{art:'tower-40',hue:35,color:'#a37d52',dark:'#594537',light:'#f6d39b'}:null}
// Original, resolution-independent pixel-style boss sprites. No remote assets.
// Every art key has its own silhouette, material details and elemental markings.
const endgameBossArtCache=new Map();
function endgameBossArt(name){
 const m=endgameMonster(name);if(!m?.art)return '';
 if(endgameBossArtCache.has(m.art))return endgameBossArtCache.get(m.art);
 const c=m.color,d=m.dark,l=m.light,o='#201d31',v=[],gold='#e8bd76',white='#fff6d7',shade='#332a46';
 const P=(pts,f,line=o,w=2)=>v.push('<polygon points="'+pts+'" fill="'+f+'"'+(line?' stroke="'+line+'" stroke-width="'+w+'" stroke-linejoin="miter"':'')+'/>');
 const R=(x,y,w,h,f)=>v.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+f+'"/>');
 const L=(pts,f,w=2)=>v.push('<polyline points="'+pts+'" fill="none" stroke="'+f+'" stroke-width="'+w+'" stroke-linejoin="miter"/>');
 const E=(x,y,rx,ry,f,line='none',w=1)=>v.push('<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+f+'" stroke="'+line+'" stroke-width="'+w+'"/>');
 const gem=(x,y,r,f=l)=>{P(x+','+(y-r)+' '+(x+r)+','+y+' '+x+','+(y+r)+' '+(x-r)+','+y,f,o,1);P(x+','+(y-r+1)+' '+(x+r-1)+','+y+' '+x+','+y,white,null)};
 const spark=(x,y,f=l,r=3)=>{R(x-1,y-r,2,r*2,f);R(x-r,y-1,r*2,2,f);R(x,y,1,1,white)};
 const mirror=(pts)=>pts.split(' ').map(q=>{let [x,y]=q.split(',');return (96-Number(x))+','+y}).join(' ');
 const pair=(pts,f,line=o,w=2)=>{P(pts,f,line,w);P(mirror(pts),f,line,w)};
 const slit=(x,y,flip=false,f=l)=>{let q=(u,v)=>(x+(flip?8-u:u))+','+(y+v);P([q(-2,-3),q(10,2),q(8,7),q(1,5)].join(' '),o,null);P([q(0,0),q(8,3),q(6,5),q(2,4)].join(' '),f,null);R(x+(flip?2:5),y+2,2,3,o);P([q(-3,-5),q(10,0),q(10,2),q(-1,-2)].join(' '),d,null)};
 const eyes=(x,y,sep=13,f=l)=>{slit(x,y,false,f);slit(x+sep,y,true,f);if(['tower-80','tower-90','tower-100'].includes(m.art)){let mid=x+(sep+8)/2;P((mid-3)+','+(y-5)+' '+mid+','+(y+1)+' '+(mid+3)+','+(y-5)+' '+mid+','+(y+7),l,null)}};

 const scales=(x,y,n,cols=3)=>{for(let i=0;i<n;i++){let xx=x+(i%cols)*7,yy=y+Math.floor(i/cols)*6;P(xx+','+yy+' '+(xx+6)+','+yy+' '+(xx+3)+','+(yy+5),i%2?c:l,null)}};
 const claw=(x,y,flip=false)=>{P(x+','+y+' '+(x+9)+','+y+' '+(x+10)+','+(y+5)+' '+(x+3)+','+(y+5)+' '+(x-2)+','+(y+3),d);for(let i=0;i<3;i++)P((x+i*3)+','+(y+3)+' '+(x+i*3+3)+','+(y+3)+' '+(x+i*3+1)+','+(y+7),l,null)};
 const ring=(y,f=l)=>{E(48,y,39,12,'none',f,2);for(let x of [12,48,84])gem(x,y+(x===48?12:0),3,f)};
 const tail=()=>{P('61,66 77,61 84,49 78,41 84,43 92,53 89,66 75,77 61,79',d);P('76,62 85,54 86,63 75,70',c,null)};
 // Four-legged silhouettes share anatomy, not the defining head, wing or armor.
 const legs=(wide=false)=>{pair(wide?'19,57 37,57 38,76 33,87 15,87 10,80 18,74':'23,56 37,58 37,74 32,85 16,85 14,79 22,72',d);pair('24,62 32,62 32,74 26,79 19,79',c,null);claw(18,81);claw(69,81);pair('36,63 46,66 44,82 39,87 29,87 29,79',c);claw(31,82);claw(56,82)};
 const chest=(y=49)=>{P('29,'+y+' 40,'+(y-8)+' 56,'+(y-8)+' 67,'+y+' 65,65 57,78 39,78 31,65',d);P('36,'+y+' 44,'+(y-5)+' 52,'+(y-5)+' 60,'+y+' 57,66 48,74 39,66',c);for(let yy=y+5;yy<67;yy+=5)L('41,'+yy+' 48,'+(yy+3)+' 55,'+yy,l,1.5)};
 const muzzle=(y=43)=>{P('34,'+(y-12)+' 44,'+(y-17)+' 52,'+(y-17)+' 62,'+(y-12)+' 64,'+(y+1)+' 56,'+(y+11)+' 40,'+(y+11)+' 32,'+(y+1),c);P('40,'+(y-5)+' 56,'+(y-5)+' 58,'+(y+3)+' 52,'+(y+8)+' 44,'+(y+8)+' 38,'+(y+3),d);eyes(35,y-9,18);P('44,'+(y+1)+' 52,'+(y+1)+' 48,'+(y+4),o,null);L('40,'+(y+6)+' 48,'+(y+5)+' 56,'+(y+6),o,2);pair('36,'+(y+2)+' 40,'+(y+3)+' 39,'+(y+9),white,null)};
 const wing=(type)=>{if(type==='bat'){pair('40,42 27,20 8,10 12,27 3,41 15,36 11,59 24,49 31,61 43,53',d);pair('35,43 25,25 13,17 17,29 8,37 21,32 16,50 27,43 33,54',c,null);for(let pts of ['13,17 25,36 35,43','8,37 25,36 16,50','25,36 27,43 33,54']){L(pts,l,1.5);L(mirror(pts),l,1.5)}}else if(type==='feather'){pair('41,48 28,26 9,10 4,18 13,36 3,33 8,48 22,55 15,59 32,62 44,54',d);for(let i=0;i<5;i++){let x=7+i*5,y=17+i*6;pair(x+','+y+' '+(x+8)+','+(y+2)+' '+(x+17)+','+(y+14)+' '+(x+7)+','+(y+10),i%2?c:l,null)}}else if(type==='crystal'){pair('40,48 28,12 17,6 13,29 5,21 9,51 22,60 34,57',d);pair('32,43 26,15 19,12 19,30 10,27 14,47 24,54',c);pair('26,15 22,37 32,43',l,null);pair('10,27 16,41 14,47',l,null)}};
 E(48,89,36,5,'#15152070');
 switch(m.art){
 case 'raid-fire':
  // Horned volcanic dragon, torn molten wings and glowing fissures.
  wing('bat');tail();legs(true);chest();pair('32,34 23,24 20,9 29,15 38,29',d);pair('25,25 23,13 31,20 34,29',l,null);
  P('35,28 38,19 45,23 48,14 51,23 58,19 61,28 57,38 39,38',d);muzzle(42);
  L('28,63 24,69 29,72 24,78',l,2);L('68,63 72,69 67,72 72,78',l,2);L('43,54 47,58 44,62 51,66',l,2);gem(48,28,4,'#ff963d');
  for(let [x,y] of [[7,55],[88,32],[19,9],[78,13],[12,72]]){P(x+','+(y+8)+' '+(x-3)+','+(y+3)+' '+(x+2)+','+(y-5)+' '+(x+4)+','+(y+3),'#e76e35',null);R(x,y+2,2,4,l)}
  break;
 case 'raid-water':
  // Long aquatic dragon with sweeping fin-tail and coral crown.
  P('47,78 25,83 12,76 8,63 15,53 24,58 17,64 21,72 37,71 57,59 73,57 84,44 88,52 83,67 68,79',d);
  L('15,63 18,75 33,79 51,70 72,66 84,53',c,6);L('19,73 36,75 57,65 72,62',l,2);
  P('83,47 78,32 87,38 93,26 94,42 88,55',c);P('14,56 3,43 16,46 23,35 25,53',c);
  pair('36,47 19,36 4,40 18,51 13,62 35,59 42,53',c);pair('20,41 10,41 25,49 20,56 35,52',l,null);
  P('37,66 32,52 34,38 28,25 37,16 55,17 65,26 61,43 65,58 55,71',c);P('40,44 46,41 54,43 57,57 50,66 43,60',l,null);
  P('31,24 25,13 30,6 33,16 38,10 41,21',d);P('56,22 58,9 64,4 65,16 73,12 67,27',d);
  L('30,7 31,17 38,21',l,3);L('64,6 61,17 68,16',l,3);
  muzzle(35);gem(48,20,5,'#7ce3f0');scales(37,49,8,3);
  for(let [x,y,r] of [[8,23,3],[18,17,2],[78,10,4],[85,73,3],[9,84,2]])E(x,y,r,r,'none',l,1.5);
  break;
 case 'raid-wind':
  // Regal winged griffin: broad feather wings, hooked beak and talons.
  wing('feather');tail();legs();P('32,43 42,35 56,35 64,43 62,66 48,75 34,66',d);pair('35,46 26,56 35,60 29,65 44,72 48,59',c);
  for(let y of [49,55,61])P('41,'+y+' 48,'+(y+5)+' 55,'+y+' 48,'+(y+9),l,null);
  P('32,31 26,17 40,21 47,8 53,19 68,15 63,32 66,43 56,52 40,52 30,42',c);pair('36,29 30,20 41,26',l,null);P('41,29 48,24 55,29 53,41 48,48 43,41',d);
  eyes(34,31,20);P('42,39 54,39 51,47 48,51 44,45',gold);R(47,40,3,2,white);
  for(let pts of ['2,68 11,65 21,66','3,72 16,69 23,70','73,66 85,64 94,58','75,73 87,70 95,67'])L(pts,l,2);
  break;
 case 'raid-earth':
  // Low, massive crystal-armored earth dragon; no humanoid silhouette.
  P('66,64 80,57 91,42 94,50 87,65 75,77 59,78',d);P('82,56 88,47 91,52 85,61',c);
  legs(true);P('17,57 19,37 32,28 57,28 74,38 79,56 67,73 32,73',d);
  for(let [x,y,w] of [[18,36,17],[34,25,18],[53,26,18],[66,37,15],[22,51,17],[57,51,17]]){P(x+','+y+' '+(x+w/2)+','+(y-7)+' '+(x+w)+','+y+' '+(x+w-2)+','+(y+13)+' '+(x+2)+','+(y+13),c);L((x+3)+','+y+' '+(x+w/2)+','+(y-4)+' '+(x+w-3)+','+y,l,2)}
  pair('31,33 20,18 24,5 32,16 39,29',d);pair('24,8 27,20 33,25 28,12',l,null);
  P('33,32 43,25 53,25 63,32 69,47 58,60 38,60 27,47',c);
  P('37,36 43,30 53,30 59,36 56,42 40,42',d);eyes(32,40,24);P('39,47 57,47 61,53 55,60 41,60 35,53',d);P('42,50 54,50 48,54',o,null);gem(48,34,5,l);
  for(let [x,y,r] of [[37,11,9],[50,8,11],[61,15,7]]){P(x+','+(y-r)+' '+(x+r/2)+','+y+' '+x+','+(y+r)+' '+(x-r/2)+','+y,l);L(x+','+(y-r+2)+' '+x+','+(y+r-2),c,2)}
  break;
 case 'raid-thunder':
  // Saber-fanged thunder beast, jagged mane and forked horns.
  tail();legs();P('27,54 36,39 60,39 69,54 62,73 48,78 34,73',d);pair('36,50 18,36 24,48 13,54 29,58 19,66 39,64',c);
  P('48,13 54,23 68,17 64,30 80,30 70,40 77,52 60,51 60,63 48,57 36,63 36,51 19,52 26,40 16,30 32,30 28,17 42,23',l);
  pair('33,29 18,9 25,11 32,2 29,16 40,26',c);pair('26,12 29,17 34,23 29,11',white,null);muzzle(42);
  pair('35,49 37,62 43,50',white);gem(48,28,4,white);
  for(let [x,y] of [[4,25],[77,5],[82,63],[10,72]])P(x+','+y+' '+(x+8)+','+(y-6)+' '+(x+5)+','+(y+1)+' '+(x+10)+','+y+' '+(x+1)+','+(y+10)+' '+(x+4)+','+(y+3),l,null);
  break;
 case 'tower-10':
  // Flame-maned lion sentinel, bronze tower crest.
  tail();legs();chest();P('48,12 56,20 67,18 65,30 77,37 69,46 72,57 60,55 48,67 36,55 24,57 27,46 19,37 31,30 29,18 40,20',d);
  pair('32,32 24,17 37,22 41,33',c);P('36,27 44,22 52,22 60,27 65,43 55,53 41,53 31,43',c);eyes(35,35,18);P('39,43 57,43 52,51 44,51',d);P('43,44 53,44 48,48',o,null);gem(48,20,4,gold);L('33,57 48,64 63,57',l,2);break;
 case 'tower-20':
  // Tidal guardian: broad armored sea-drake with four legs, a fin crest and a sweeping tail.
  P('61,69 76,65 84,55 84,45 77,39 84,37 92,46 93,58 86,71 74,80 60,80',d);
  P('76,64 85,55 85,47 89,50 89,58 82,69 72,74',c,null);
  P('85,45 79,28 89,33 94,27 94,42 90,49',l);
  legs(true);
  P('18,55 23,39 36,30 60,30 73,40 78,57 67,72 29,72',d);
  pair('26,45 9,30 6,43 12,57 26,62 36,53',d);
  pair('25,46 11,35 10,43 16,54 27,57',c);
  pair('13,37 20,49 28,54',l,null);
  P('31,48 42,40 54,40 65,48 62,65 55,73 41,73 34,65',c);
  for(let y of [53,59,65])L('37,'+y+' 48,'+(y+4)+' 59,'+y,l,2);
  pair('34,29 22,13 16,12 20,24 29,38 39,37',d);
  pair('29,25 22,16 25,25 33,32',l,null);
  P('34,27 39,17 44,21 48,7 53,21 59,17 63,27 60,36 36,36',c);
  P('45,20 48,10 51,20 48,27',l,null);
  P('29,35 37,25 59,25 67,35 66,48 56,58 40,58 30,48',c);
  P('35,43 43,40 53,40 61,43 58,51 52,55 44,55 38,51',d);
  eyes(34,35,20);P('43,46 53,46 48,50',o,null);
  L('40,52 48,54 56,52',o,2);pair('35,47 40,49 39,54',white,null);gem(48,28,4,gold);
  for(let [x,y,r] of [[7,67,3],[87,17,3],[12,17,2]])E(x,y,r,r,'none',l,1.5);
  break;
 case 'tower-30':
  // Tower falcon, swept wings and a three-plume crest.
  wing('feather');P('33,41 45,30 55,30 65,41 61,62 48,76 35,62',d);P('38,47 48,39 58,47 54,64 48,69 42,64',c);
  pair('37,63 22,76 35,75 41,86 48,70',c);claw(33,79);claw(55,79);
  P('35,29 39,16 48,13 57,16 61,29 55,42 41,42',c);P('39,18 40,5 48,12 56,5 57,18',l);eyes(38,25,12);P('42,32 54,32 48,43',gold);gem(48,18,3);
  L('3,68 17,64 27,65',l,2);L('69,65 82,64 93,57',l,2);break;
 case 'tower-40':
  // Armored tortoise sentinel, concentric stone plates.
  P('16,68 20,40 32,23 48,17 64,23 76,40 82,68 67,81 29,81',d);
  for(let [x,y,w] of [[29,30,17],[46,24,17],[19,45,19],[39,43,18],[58,45,19],[32,62,18],[50,62,18]]){P(x+','+y+' '+(x+w/2)+','+(y-6)+' '+(x+w)+','+y+' '+(x+w-2)+','+(y+13)+' '+(x+2)+','+(y+13),c);L((x+3)+','+y+' '+(x+w/2)+','+(y-3)+' '+(x+w-3)+','+y,l,2)}
  pair('19,66 30,67 28,83 12,85 9,78',d);claw(13,81);claw(72,81);
  P('34,55 41,45 55,45 62,55 65,68 56,78 40,78 31,68',c);eyes(35,59,18);P('39,69 57,69 54,75 42,75',d);gem(48,29,6,l);break;
 case 'tower-50':
  // Lean thunder wolf, electrified crest.
  P('63,63 74,42 87,34 83,48 93,51 77,67 62,73',d);L('75,51 83,43 80,52 86,52 76,62',l,3);legs();chest();pair('31,34 24,10 38,20 41,34',d);pair('27,16 36,24 34,30',l,null);
  P('33,29 41,23 55,23 63,29 65,44 55,57 41,57 31,44',c);eyes(35,35,18);P('38,43 58,43 54,53 42,53',d);P('43,45 53,45 48,49',o,null);P('49,20 41,32 48,29 44,42 55,28 48,30',l,null);for(let [x,y] of [[9,34],[79,17],[5,65]])spark(x,y,l,4);break;
 case 'tower-60':
  // Two-headed chimera: fire and frost-colored twin heads.
  wing('bat');legs(true);chest();P('27,51 20,34 25,19 40,15 46,26 44,41 39,58',c);P('57,58 52,41 50,26 56,15 71,19 76,34 69,51','#528db9');
  P('21,22 15,8 27,14 34,8 39,19',d);P('57,19 62,8 69,14 81,8 75,22',d);
  P('24,22 38,19 45,29 40,39 25,39 18,31',c);P('58,19 72,22 78,31 71,39 56,39 51,29','#528db9');
  slit(25,25,true,l);slit(65,25,false,'#b5eaff');P('18,32 35,31 37,38 25,42',d);P('78,32 61,31 59,38 71,42',d);
  gem(48,57,7,l);for(let x of [12,84])spark(x,56,x===12?'#ff9c61':'#b5eaff',4);break;
 case 'tower-70':
  // Star-eating wyvern with indigo wings and a suspended star.
  wing('bat');P('61,66 81,58 88,40 92,49 88,67 73,80 60,79',d);legs();chest();pair('31,31 18,14 25,15 33,8 39,30',c);
  P('32,29 43,22 53,22 64,29 64,43 55,54 41,54 32,43',d);eyes(35,34,18,l);P('39,42 57,42 53,49 43,49',c);gem(48,27,5);E(48,58,8,8,'#1b203d',l,2);spark(48,58,white,4);
  for(let [x,y] of [[8,22],[21,14],[75,10],[87,23],[14,51],[80,47],[28,35],[68,35]])spark(x,y,l,2);break;
 case 'tower-80':
  // Void judge, crystalline wings, skull mask and a broken halo.
  ring(16,'#76578c');wing('crystal');legs(true);chest();pair('32,30 20,10 26,4 33,19 40,28',d);
  P('32,26 43,19 53,19 64,26 67,41 57,58 39,58 29,41',d);P('35,28 43,23 53,23 61,28 60,43 54,52 42,52 36,43',c);eyes(35,33,18);R(45,42,6,5,o);P('40,48 48,54 56,48 53,55 43,55',l,null);gem(48,25,4);
  pair('29,50 17,44 20,63 36,67',d);L('41,60 48,65 55,60',l,2);break;
 case 'tower-90':
  // Celestial sphinx, gilded wings and sun-disc.
  E(48,16,14,14,'#d0b979',o,2);E(48,16,10,10,'#f5e6af',gold,2);for(let [x,y] of [[48,2],[31,16],[65,16],[48,30]])spark(x,y,white,3);
  wing('feather');legs(true);chest();pair('33,30 22,19 32,16 40,28',gold);P('32,27 43,20 53,20 64,27 65,43 56,55 40,55 31,43',c);eyes(35,34,18);P('40,43 56,43 53,51 43,51',d);gem(48,26,5,white);
  pair('32,50 24,56 31,61 39,58',gold);ring(72,l);break;
 case 'tower-100':
  // Astral sovereign: crowned dragon, four crystalline wings, orbital rings.
  E(48,44,43,36,'none','#69659f',2);E(48,44,37,31,'none','#7fd7ee',1.5);
  pair('43,50 28,8 13,2 18,19 3,10 8,37 24,54 39,58',d);pair('33,42 26,12 16,7 22,24 9,16 13,34 26,47',c);pair('26,12 24,31 33,42',l,null);
  pair('40,52 21,39 4,48 10,67 24,71 31,58 43,62',d);pair('34,53 21,45 10,50 15,62 24,65',c);pair('16,53 24,48 25,60',l,null);
  tail();legs(true);chest();pair('31,31 20,15 23,5 31,12 39,27',c);pair('23,8 28,17 34,23',l,null);
  P('35,27 35,16 42,20 48,9 54,20 61,16 61,27',gold);gem(48,19,5,white);muzzle(41);
  P('37,54 48,61 59,54 56,68 48,76 40,68',d);gem(48,63,7,'#8ce9ff');ring(76,gold);
  for(let [x,y] of [[5,16],[90,19],[16,4],[79,3],[7,75],[89,75],[48,3]])spark(x,y,l,3);
  break;
 default:return '';
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" shape-rendering="crispEdges" aria-hidden="true" style="width:100%;max-height:160px;display:block">'+v.join('')+'</svg>';
 endgameBossArtCache.set(m.art,svg);return svg;
}

function monsterArt(n,variant=0){let special=endgameBossArt(n);if(special)return special;let kind=/スライム/.test(n)?0:/狼/.test(n)?1:/蜘蛛/.test(n)?2:/ゴーレム|騎士|兵|巨人/.test(n)?3:/竜|蜥蜴|蛇/.test(n)?4:/鳥/.test(n)?5:6;
let hash=Array.from(n).reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,0),hue=endgameMonster(n)?.hue??(hash%360+variant*37)%360,c='hsl('+hue+',42%,48%)',light='hsl('+hue+',55%,70%)',dark='hsl('+hue+',40%,27%)',o='#252331',v=[],R=(x,y,w,h,f)=>v.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+f+'"/>'),P=(pts,f)=>v.push('<polygon points="'+pts+'" fill="'+f+'"/>');
R(7,43,34,3,'#15152066');
if(kind===0){P('5,39 5,28 10,28 10,21 17,21 17,14 29,14 29,21 37,21 37,28 43,28 43,39 37,44 11,44',o);P('8,38 8,29 13,29 13,23 20,23 20,17 27,17 27,24 35,24 35,30 40,30 40,38 35,41 13,41',c);R(14,25,7,3,light);R(12,29,3,5,light);R(14,34,5,4,o);R(29,34,5,4,o);R(21,39,6,2,dark)}
else if(kind===1){P('3,29 12,24 14,9 22,15 32,10 34,21 43,27 45,35 36,39 34,44 28,44 28,36 17,36 17,44 10,44 10,34 3,34',o);P('6,29 15,26 17,14 23,19 30,14 31,24 41,29 42,34 32,36 30,41 29,33 15,33 14,41 12,31 6,32',c);R(18,21,12,5,light);R(30,27,4,3,'#ffe5a1');R(40,31,3,3,o);R(25,34,8,2,dark)}
else if(kind===2){for(let i=0;i<4;i++){let y=15+i*6;P('17,'+y+' 8,'+(y-5)+' 2,'+(y+2)+' 4,'+(y+5)+' 9,'+(y-1)+' 17,'+(y+4),o);P('31,'+y+' 40,'+(y-5)+' 46,'+(y+2)+' 44,'+(y+5)+' 39,'+(y-1)+' 31,'+(y+4),o)}R(13,15,22,24,o);R(16,17,16,19,c);R(18,19,12,5,light);R(17,32,14,10,o);R(19,33,10,6,dark);R(19,34,3,3,'#ffce78');R(26,34,3,3,'#ffce78')}
else if(kind===3){P('14,5 34,5 38,13 38,24 44,27 44,40 35,40 35,45 26,45 24,37 22,45 13,45 13,40 4,40 4,27 10,24 10,13',o);R(13,9,22,15,c);R(16,12,16,5,light);R(15,18,18,4,o);R(18,19,4,2,'#ffd77c');R(26,19,4,2,'#ffd77c');R(12,26,24,12,c);R(21,26,6,11,light);R(7,28,6,9,dark);R(35,28,6,9,dark);R(15,39,6,4,c);R(27,39,6,4,c);R(39,12,3,24,light)}
else if(kind===4||kind===5){P('2,8 19,19 24,12 29,19 46,8 43,30 34,34 34,42 27,45 24,38 21,45 14,42 14,34 5,30',o);P('5,13 19,23 24,16 29,23 43,13 40,28 31,32 31,40 27,41 24,34 21,41 17,40 17,32 8,28',c);P('7,17 18,25 10,27',light);P('41,17 30,25 38,27',light);R(19,23,10,10,dark);R(19,24,3,3,'#ffe49b');R(26,24,3,3,'#ffe49b');if(kind===4){R(21,8,6,5,light);R(32,35,9,4,c);R(40,30,4,8,c)}else P('21,29 27,29 24,35','#e9b65d')}
else{P('15,6 33,6 39,15 39,27 45,40 34,40 31,45 24,40 17,45 14,40 3,40 9,27 9,15',o);P('17,9 31,9 36,17 36,29 40,37 31,37 29,41 24,36 19,41 17,37 8,37 12,29 12,17',c);R(15,17,18,13,dark);R(18,21,4,4,'#ffe2a0');R(26,21,4,4,'#ffe2a0');R(22,30,4,8,light);R(15,10,12,3,light)}
return '<svg viewBox="0 0 48 48" shape-rendering="crispEdges" aria-hidden="true" style="width:100%;max-height:130px">'+v.join('')+'</svg>'}

const terrainColors=['#363c38','#343a35','#393b3e','#403a37','#343d42','#39383e','#41464b','#383640'];
const terrainInk=['#778575','#70806b','#828487','#96786a','#718b96','#888391','#a1afb9','#8c82a8'];
const terrainPaths=['M5 20l-2 -4m2 4l1 -6m-1 6l4 -3M19 9l-2 -4m2 4l2 -5','M4 8q8 -7 9 1q-7 6 -9 -1M17 20q-4 -8 5 -8q4 7 -5 8M4 8l8 1M17 20l5 -8','M0 10l8 2 3 7 9 1 8 5M11 19l-4 9M20 20l3 -7 5 -3','M0 5l9 4 5 -3 4 11 10 3M18 17l-7 5 -1 6M9 9l-4 9','M2 9q6 -5 12 0t12 0M2 20q6 -5 12 0t12 0','M0 14h28M9 0v14M19 14v14','M3 7h5m-2 -2v5M17 21h7m-4 -3v6M15 5l4 4m-4 0l4 -4','M6 4v6M3 7h6M20 17v6M17 20h6'];

function terrainGround(x,y,t=0){let ignored=0,c=terrainColors[t];if(t===0&&(x*7+y*3)%3===0)return c;let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><path d="'+terrainPaths[t]+'" fill="none" stroke="'+terrainInk[t]+'" stroke-width="1" opacity=".65"/></svg>';return c+" url('data:image/svg+xml,"+encodeURIComponent(svg)+"') center / 100% 100% no-repeat"}
function terrainObstacle(type=0){let shapes=['<path d="M2 13L6 5H17L22 12V20L15 23H5L2 19Z" fill="#626b66"/><path d="M6 5H17L20 10L12 13L3 12Z" fill="#a3aaa0"/>','<path d="M10 12H14V23H10Z" fill="#79583d"/><path d="M8 1H16V4H20V8H23V15H18V18H5V15H1V9H5V5H8Z" fill="#426849"/><path d="M8 3H15V6H18V10H7V13H4V9H8Z" fill="#77915c"/>','<path d="M4 4H20V21H4Z" fill="#656576"/><path d="M2 2H22V6H2ZM2 18H22V22H2Z" fill="#9293a0"/><path d="M7 6V18M12 6V18" stroke="#ffffff35" stroke-width="2"/>','<path d="M3 19L6 7L12 2L17 8L21 19L13 23Z" fill="#66618c"/><path d="M6 7L12 2L12 19L3 19Z" fill="#a49acb"/>'];return '<svg aria-label="障害物" viewBox="0 0 24 24" style="width:90%;height:90%;display:block;margin:auto" shape-rendering="crispEdges">'+shapes[type]+'</svg>'}
const giftaleFxArt={
 fire:'<path d="M50 86Q18 71 33 44L42 57Q35 29 58 12Q54 36 71 45Q92 72 50 86Z"/><path d="M50 77Q36 65 51 48Q67 63 50 77Z"/>',
 water:'<path d="M50 12Q22 49 29 65Q34 81 50 81Q74 81 74 60Q74 45 50 12Z"/><ellipse cx="50" cy="81" rx="36" ry="9"/>',
 wind:'<path d="M17 27C43 3 91 16 84 40C80 58 43 59 40 43C38 32 60 27 65 39M12 61Q50 83 83 60M29 80Q54 96 75 80"/>',
 earth:'<path d="M9 77L30 50L45 59L61 28L91 77Z M45 59L54 75L45 90M61 28L74 52"/>',
 thunder:'<path d="M59 8L23 53H49L37 92L79 41H53Z"/><path d="M12 30L24 39M83 64L93 74"/>',
 blast:'<path d="M35 11L41 27L58 22L49 37L63 47L46 48L40 65L32 49L15 53L24 38L10 28L29 27ZM74 52L79 66L94 63L86 75L96 86L81 84L74 97L69 84L54 87L62 75L52 64L68 67Z"/>',
 ice:'<path d="M50 7V93M13 28L87 72M13 72L87 28M35 17L50 31L65 17M35 83L50 69L65 83M13 45L31 39L30 21M70 79L69 61L87 55M13 55L31 61L30 79M70 21L69 39L87 45"/>',
 lava:'<path d="M6 73C18 57 26 80 37 70C49 58 29 49 35 35C42 18 59 28 58 45C57 60 64 71 73 62C81 54 72 43 83 40C95 38 97 55 88 63Q81 75 94 73M6 89Q20 80 35 89T65 89T94 89"/><circle cx="17" cy="43" r="6"/><circle cx="24" cy="16" r="10"/><circle cx="72" cy="19" r="9"/>',
 plant:'<path d="M50 88Q65 48 42 13M51 63Q18 67 18 37Q45 35 51 63ZM53 48Q82 49 83 20Q54 24 53 48Z"/>',
 light:'<circle cx="50" cy="50" r="33"/><path d="M50 4V96M4 50H96M24 24L76 76M24 76L76 24"/><circle cx="50" cy="50" r="11"/>',
 dark:'<path d="M71 10A40 40 0 1 0 89 73A35 35 0 0 1 71 10Z"/><path d="M18 22L25 32M81 30L89 42"/>',
 poison:'<circle cx="30" cy="64" r="19"/><circle cx="65" cy="40" r="24"/><circle cx="28" cy="22" r="8"/><circle cx="76" cy="78" r="9"/>',
 crystal:'<path d="M50 8L71 34L64 76L50 94L36 76L29 34Z M50 8V94M29 34L71 34M7 63L22 48L29 73L15 88Z M76 50L93 63L85 88L71 75Z"/>',
 magnet:'<path d="M24 27H39V56A11 11 0 0 0 61 56V27H76V56A26 26 0 0 1 24 56ZM24 43H39M61 43H76M30 18Q50 -3 70 18M41 21Q50 11 59 21"/>',
 sound:'<path d="M5 50H16L23 33L33 69L44 15L55 85L66 30L77 66L85 50H95"/>',
 gravity:'<ellipse cx="50" cy="50" rx="44" ry="20" transform="rotate(40 50 50)"/><ellipse cx="50" cy="50" rx="44" ry="20" transform="rotate(-40 50 50)"/><circle cx="50" cy="50" r="15" fill="#211839"/>',
 time:'<circle cx="50" cy="50" r="39"/><path d="M50 11V20M50 80V89M11 50H20M80 50H89M50 26V50L72 63"/>',
 space:'<ellipse cx="50" cy="50" rx="42" ry="30" transform="rotate(-35 50 50)"/><path d="M50 10L61 39L90 50L61 61L50 90L39 61L10 50L39 39Z"/>',
 life:'<path d="M50 86L16 51Q3 29 22 20Q40 11 50 33Q61 11 79 20Q98 29 84 51Z M22 53H41L48 38L56 67L64 53H78"/>',
 void:'<circle cx="50" cy="50" r="39" stroke-dasharray="20 9"/><circle cx="50" cy="50" r="22" fill="#141025"/><path d="M12 13L28 28M72 72L88 88M87 13L72 28M28 72L12 88"/>',
 heal:'<path d="M50 15V85M15 50H85"/><circle cx="50" cy="50" r="42" stroke-dasharray="9 6"/>',
 buff:'<path d="M22 54L50 25L78 54M22 76L50 47L78 76"/><ellipse cx="50" cy="82" rx="38" ry="9"/>',
 debuff:'<path d="M22 25L50 54L78 25M22 47L50 76L78 47"/><circle cx="50" cy="50" r="43" stroke-dasharray="9 6"/>'
};
function giftaleFxType(core){if(!String(core).startsWith('@'))return giftaleFxArt[core]?core:'buff';let a=learningArts.find(a=>a.id===core);return ['heal','mana','cure','supply','regen','manaregen','clean'].includes(a?.effect)?'heal':a?.target==='enemy'?'debuff':'buff'}
function giftaleFxSvg(core){let k=giftaleFxType(core),color=({heal:'#7dffad',buff:'#a3dfff',debuff:'#dba1ff'})[k]||magicFxColors[k]||'#e4d7ff';return '<svg class="giftale-fx-art fx-'+k+'" viewBox="0 0 100 100" aria-hidden="true" style="--art-color:'+color+'" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'+giftaleFxArt[k]+'</svg>'}

function giftaleBattleTrajectory(f){
 if(f?.kind!=='magic'||f.phase!=='release'||!f.source||!f.aim||!['basic','emission','area','aura','placement'].includes(f.form))return '';
 let x=f.source.x*100+50,y=f.source.y*100+50,tx=f.aim.x*100+50,ty=f.aim.y*100+50,c=magicFxColors[f.core]||'#a4ffcf',shape='';
 if(f.form==='basic'){shape='<path d="M'+x+' '+y+' L'+tx+' '+ty+'" class="release-ray"/><circle cx="'+tx+'" cy="'+ty+'" r="23" class="release-orb"/>'}
 else if(f.form==='emission'){for(let v of f.pathCells||[]){let ex=v.x*100+50,ey=v.y*100+50;shape+='<path d="M'+x+' '+y+' L'+ex+' '+ey+'" class="release-beam"/>'}}
 else if(f.form==='aura')shape='<circle cx="'+x+'" cy="'+y+'" r="96" class="release-ring"/>';
 else if(f.form==='area')shape='<circle cx="'+tx+'" cy="'+ty+'" r="62" class="release-ring"/><path d="M'+tx+' '+(ty-100)+' V'+ty+'" class="release-beam"/>';
 else shape='<circle cx="'+tx+'" cy="'+ty+'" r="49" stroke-dasharray="14 9" class="release-ring"/>';
 return '<svg aria-hidden="true" class="giftale-trajectory" viewBox="0 0 700 700" style="--trajectory:'+c+'" fill="none" stroke="currentColor">'+shape+'</svg>'
}

function rdCharacterArt(seed,gender,weapon,small=true){
 const a=avatarData(seed);if(a.gender!==gender){a.gender=gender;a.hair=(gender==='男'?[0,1,2,6,7,8]:[3,4,5,9,10,11])[seed%6]}
 a.held=({sword:2,bow:3,spear:4,shield:5,greatsword:9})[weapon]||1;
 return avatarSVG(a,small);
}
function rdUnitArt(r,u,small=true){if(u.id==='hero')return rdCharacterArt((r.seed^0x7d9a)>>>0,u.gender,u.weapon,small);return rdCharacterArt((r.seed^0x19873)>>>0,u.gender,u.job,small)}
function rdMonsterArt(e){const alias=({'突進する魔物':'狼','小型魔物':'スライム','洞窟ゴブリン':'洞窟ゴブリン','魔物の斥候':'影鳥','石の魔物':'ゴーレム','魔物の弓手':'黒兵'})[e.name]||e.name;return monsterArt(alias,e.kind==='ranged'?2:0)}
