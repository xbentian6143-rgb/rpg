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
