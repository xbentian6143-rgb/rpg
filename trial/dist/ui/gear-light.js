function pixelBrush(){
 const cells=new Map(),ink='#0c101f'
 const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round((1-t)*parseInt(a.slice(i,i+2),16)+t*parseInt(b.slice(i,i+2),16)).toString(16).padStart(2,'0')).join('')
 function ramp(c){return [mix(c,'#130f27',.66),mix(c,'#1e1630',.34),c,mix(c,'#fff3d4',.30),mix(c,'#fff9e1',.67)]}
 function p(x,y,c){x=Math.round(x);y=Math.round(y);if(c)cells.set((y+16)*128+x+32,c)}
 function r(x,y,w,h,c){for(let j=0;j<h;j++)for(let i=0;i<w;i++)p(x+i,y+j,c)}
 function line(x,y,u,v,c){let n=Math.max(Math.abs(u-x),Math.abs(v-y));if(!n)p(x,y,c);for(let i=0;i<=n&&n>0;i++)p(x+(u-x)*i/n,y+(v-y)*i/n,c)}
 function poly(c,...q){
  let ends=q.filter((_,i)=>i%2===1)
  for(let y=Math.min(...ends);y<=Math.max(...ends);y++){
   let hit=[]
   for(let i=0;i<q.length;i+=2){const x=q[i],a=q[i+1],u=q[(i+2)%q.length],b=q[(i+3)%q.length]
    if((a>y)!==(b>y))hit.push(x+(u-x)*(y-a)/(b-a))}
   hit.sort((a,b)=>a-b)
   for(let i=1;i<hit.length;i+=2)for(let x=Math.ceil(hit[i-1]);x<=hit[i];x++)p(x,y,c)
  }
  for(let i=0;i<q.length;i+=2)line(q[i],q[i+1],q[(i+2)%q.length],q[(i+3)%q.length],c)
 }
 function stamp(x,y,rows,map){for(let row of typeof rows==='string'?rows.split('/'):rows){for(let i=0;i<row.length;i++)if(row[i]!=='.')p(x+i,y,map[row[i]]);y++}}
 return {cells,ink,mix,ramp,p,r,line,poly,stamp}
}


// Chapter IV — keep the story slot and all other equipment interchangeable.
function drawRoyalRegalia(b){
 const colors={
   '#':b.ink,
   a:'#27112a',b:'#51132e',c:'#7a1b36',d:'#a2233b',e:'#c93644',f:'#f75a57',
   k:'#1c1a2c',l:'#2d283e',m:'#423950',n:'#5e5162',
   A:'#643337',B:'#a25c32',C:'#d88b36',D:'#f6ba51',E:'#ffe58a',F:'#fffbd6',
   s:'#86655e',t:'#cab3a8',u:'#f2ddc8',v:'#fffaeb',
   x:'#76182c',y:'#ce1732',z:'#ff6171'
 };
 const patch=(x,y,rows)=>b.stamp(x,y,rows,colors);
 const pair=(x,y,rows)=>{
   patch(x,y,rows);
   const lines=rows.split('/'),w=Math.max(...lines.map(r=>r.length));
   b.stamp(48-x-w,y,lines.map(r=>[...r.padEnd(w,'.')].reverse().join('')).join('/'),colors);
 };
 // Gold-edged skirt and a row of buttons underneath the jabot.
 pair(12,30,
  '....########/...#kllmmmlk/..#kllmmmlkk/..#lllmmllkk/..#lllmmllkk/..#lllmmllkk/..#llmmllkkk/..#llmmllkkk/..#llmmllkEk/..#llmmllkDl/..#llmmllkDC/..#llmmllkDl/..#llmmllkDl/..#klmmlkkCk/..#aaaaaaaaa/..#ababbbbbk/..#aaaaaaaaa/..#klmmllkDl/.#llmmllkkDl/.#lmmlmlkDDl/#klmmlmlkDkl/#CkllkllkDkk/#BDDEkkkED##/.##ABDEEE#../...######...');
 patch(14,44,'.#EDB..........EDB#./.#DBA..........DBA#.');
 patch(21,43,'EDDDDC/DklmkC/EDklkD/DCCCDB');
 // Velvet fold behind the hand and the exposed sleeve.
 patch(32,33,'..####......./.#decd#....../#dcbccc#...../#dbccdcb#..../#dbcdedcb#.../#dbcefedcb#../#dbcefedcb#../#dbcedddccb#./#dbcedddcca#./#dbcddccbba#./#dbcdccba##../#dbcdcbcbba#./#dbcdcbcdba#./#######edb#../......#edb#../......#dc#.../.....#dcb#.../....#dec#..../...#cDCa#..../..#cDcb#...../.#dDCA#....../.####........');
 pair(7,31,
  '......####/.....#mml#/....#mmll#/...#nmmll#/...#mmlkk#/..#mmmlkk#/..#lmmlkk#/.#lmmlmkk#/.#mmlmlkk#/#lmmlmlkk#/#EDDCBAA#./#klmmlkk#./.#lmmlkk#./.#EEDCBA#./.########.');
 // A fold over the right arm with an embroidered gold flourish.
 patch(26,27,
  '...######.........../..#aacddc###......../.#abbddcccde##....../#bcdeecbcdeeed#...../#dedccbcdeedccb#..../#cbbcdeeedccbbab#.../#bddddcccbbaabcc#.../#abcccbbbaabccccb#../.#baabbabbcccbbaa#../..#dcbbbcdeeeedcab#./...#Eddcbbbbcdedcb#./....#EDcbbccbbbbcbc#/.....#DDcbdDDdbdDcb#/......#DDecDbCbcEcc#/.......#CDdcCcbCDDc#/.........#CDDDccbdC#/...........##CDDDCC#/.............######.');
 // Standing collar and small shoulder drape.
 patch(14,28,'######........######/#eddcD########EDbba#/#bdedcEDkkklkDCbab#./#cbcddcEDlkkDCacb#../#abbcdebaDDCabcc#/..#abbbbkklabbb#../...##########...');
 // Two chains joining the left shoulder to the cravat.
 patch(10,35,'#B........B#/AD.......CD#/.CB.....CD#./.BEC...CEB../.BADEFEDA.../.CB.AAA.DB../.DE....CD#../.ABEC.DEB.../...DEEDB..../....AAA.....');
 // Gilt epaulette with twisted bullion fringe.
 patch(5,29,
  '.......#####../....###DEFEDB#/..##EFEDDCCB#./.#DECCCCDDEB#./.#CDEFEEDCB#../#BACBCBCBCAB#./#DCDCDCDCDCD#./#DBEFDEBDBD#../#DBEBDDABC#.../#C#D##A###..../.###.##.......');
 // Ruby clasp and pleated ivory jabot.
 patch(18,31,
  '...#EDDC#.../..#EzyxxD#../..#DyyxxC#../..#ACDDCA#../..#vututv#../.#vvutuvuu#./#vvtuvvutuu#/.#ttuvvuts#./..#ssstss#../.#uvuttvuu#./.##tuvvut##./...######...');
}

// One garment in the 48 x 64 avatar grid. The sleeves and bodice share a light
// source. Left and right panels use the same cut but different colour ramps.
function drawPixelTops(b,id,set) {
 if(id===35)return drawRoyalRegalia(b);
 const {stamp,ramp,ink}=b;
 const legacy={
  2:['',1,'#35313f','#79628e'],3:['',2,'#45634c','#b6b28a'],
  4:['',3,'#783c50','#d4b36c'],5:['',0,'#b58b53','#e7d5b3']
 };
 const top=set?.top || legacy[id];
 if (!top) return;
 const [,style,primary,trim]=top;
 // A recolour keeps the original sewing pattern. Atelier contrast cloth
 // (lining, scarves and sashes) is independent of the piping.
 const form=id>=60&&id<=77 ? [9,10,11,6,7,8][Math.floor((id-60)/3)] : id;
 const lining=[
  '#405d93','#71313f','#52405d','#365d4a',
  '#716184','#5575b9','#aa535d','#71927a',
  '#4e3c65','#354f43','#5f374b',
  '#a44d57','#4667a4','#8a714a','#293955','#2b5145',
  '#9a444c','#426b9d','#b9a787'
 ];
 const accents={1:'#88735e',2:'#674992',3:'#92603a',4:'#572739',5:'#86452f',
  6:'#3d77b1',7:'#db5676',8:'#354462',9:'#718abb',10:'#bd4945',11:'#45733d',
  30:'#a9d5f1',32:'#b3c1ce',38:'#78a65e',9001:'#957865'};
 const C=ramp(primary),T=ramp(trim);
 const D=ramp(set?.d || lining[id-40] || (set?.key && set.color) ||
   (form!==id ? C[1] : accents[form]) || C[1]);
 const cloth=(shade=0)=>{
  const out={'#':ink,w:'#fff7df',k:'#241d2a',l:'#4e3440',m:'#81503d',n:'#b67d52',
    v:'#486443',u:'#82a852',z:'#96d8ef'};
  for(const [letters,colors] of [['abcde',C],['FGHIJ',T],['01234',D]]){
   for(let i=0;i<5;i++)out[letters[i]]=colors[Math.max(0,i-shade)];
  }
  return out;
 };
 const sun=cloth(),shade=cloth(1);
 const patch=(x,y,s)=>stamp(x,y,s,sun);
 function pair(x,y,s){
  stamp(x,y,s,sun);
  const rows=s.split('/'),width=Math.max(...rows.map(r=>r.length));
  stamp(48-x-width,y,rows.map(r=>r.padEnd(width,'.').split('').reverse().join('')).join('/'),shade);
 }
 const robe=style===1||style===3;
 const rig=(form===10||form===32||id>=40&&id<=43||id>=12&&id<=18);
 const wide=robe&&id!==30;
 // Underarm seam, a gathered elbow and a one-pixel cuff shadow.
 pair(7,30,
  '.......#####/.....##bbcc#/....#cdcccb#/...#deedccb#/..#ddccdcba#/..#dcccbba##/.#ecccbba#../#dcccbba##../#ccbbbbba#../.#baaaab#.../.#bccbba#.../#cddccba#.../#edcccba#.../#dccbbba#.../#bbbbaaa#.../#########...');
 if(wide)pair(6,38,'..#aaabbba#/..#cddccba#/.#cdddccba#/.#ddccdcba#/#dcccbbcca#/#bbccbbbaa#/#JIIHHHGGF#/.#########.');
 else if(rig)pair(7,39,'.#aaaaa#./.##cccbb#/#IHHHHGF#/#beddcba#/#dcccbba#/#bbbaaaa#/#########');
 else if(id!==9001)pair(8,43,'#IHHGGF#/#bbbaaa#/########');

 // Chest occupies x=14..33. The two halves meet at the centre seam.
 pair(14,29,
  '..########/.#aabbbbbb/#bcccbbaaa/#cddcccbba/#ddcccccbb/#cdcccccbb/#ccccccccc/#bcccddccc/#bcccccbbc/#accccbbbc/#abcccbbcc/#bbccbbccc/#abcbbbccc/#abbcbbbbb/#abbbbaabb');
 if(robe){
  pair(12,43,'..#bbccbaabc/..#bcccbabbc/.#bcdccbabcc/.#ccddcbabcc/.#cdcccbabcc/#bcccbbaabcc/#bccbbbaabbb/#bbbabbbaabb/#HHGFFGGFHHH/.#FGFFGFFGGG/..##########');
 }else{
  pair(14,43,'#abbbccccc/#aaaaaaaaa/#klllllllk/#kkklllkkk/#bcccbbbbb/##########');
  patch(21,44,'######/#JIHHG/#H##kG/#GGFFF');
 }
 // The small neck band sits just under the chin.
 patch(18,30,'#aabbbbbbaa#/.#baaaaaab#./..#IHHHHG#../...#GFFF#...');
 function pauldrons(){
  pair(5,29,'......#####../....##JIHHG#./...#IedeccHG#/..#IedddccbG#/.#JdcccccbbG#/#JIHbbbbbbaF#/#FGIHHHHGGF#./.#baFFFFF##../..##abba#..../....####.....');
 }
 function lapels(){
  pair(14,31,'.#G#....../.#IH#...../..#IH#..../...#IH#.../....#IH#../.....#IH#./......#IH#/.......#IH');
 }
 function clasp(y){
  patch(20,y,'..####../.#JIIH#./#IH44HG#/#H32z1F#/.#H11G#./..#GF#../...##...');
 }
 function placket(y,end){
  for(let j=y;j<=end;j++)patch(21,j,'aIHHGa');
 }
 function mantle(){
  pair(8,30,'......##......../.....#dd##....../....#dcccb###.../...#dcccccbba###/..#dccbbbccbbbba/.#bcccbbbaabbbbc/#baaaabcbbaaaabb/#IHGF#abccbbbaaa/.###..#FGIHHGGFF/.......#########');
 }
 function sash(y){
  pair(14,y,'##########/#344333222/#222222211/#111111000/##########');
 }
 function scarf(){
  pair(13,30,'.####....../#3433####../#23333322##/#1122222222/.#001112223/..#####0011/.......####');
  patch(27,34,'.#221#./.#332#./.#232#./#33211#/#3211#./#21##../###....');
 }
 function headOfStar(x,y){
  patch(x,y,'..I../.IHG./JHwHG/.IHG./..G..');
 }
 // Distinct pattern pieces for the basic shop and their 18 dye variants.
 switch(form){
 case 6: // Astrologer
  pair(14,32,'#IHF/#IHG/#FGF');
  patch(16,33,'.......##......./......#IH#....../......#IH#....../.....#IHHG#...../..###JIHHHG###../.#JIIHHwwHHHHG#./..#FGHHwwHHGG#../...###IHHG###.../.....#IHGG#...../......#HG#....../......#HG#....../.......##.......');
  pair(13,46,'.I../IHG./.F..');
  break;
 case 7: // Rose, with a separate leaf and silk petal palette.
  lapels();pair(15,40,'.G#/.IH/.IH/.HG/.HG/.HG/.GF');
  patch(18,34,'....####..../..##3343#.../.#34w2213#../.#3123313#../..#223112#../...#1121#.../....#10#..../#uu#vv..#vu#/..vvvu#uvv../.....v......');
  break;
 case 8:
  mantle();patch(19,33,'...###..../..#JI#..../.#JI#...../#JI#....../#IH#....../#IH#....../#IHH#...../.#IHH###../..#HHHHIG#/...#GGGF#./....####..');
  break;
 case 9:
  pair(14,31,'..#HH#..../..#IIH#.../..#GIH#.../..#GIH#.../..#GHH#.../..#GHH#.../..#FGH#.../..#FH#..../..#GF#..../..#GF#..../..#GF#..../..#GF#..../..#GF#..../..#GF#..../..#GF#..../..#GF#..../..#GF#..../.#GHG#..../.#HHG#..../.#GGF#....');
  clasp(33);headOfStar(21,43);
  break;
 case 10:
  pauldrons();
  pair(14,32,'.#G#.....#/.#HH#..#JI/#dcbI##IHH/#ccbGIIH##/#bbcaGG#cc/#abcc##ddd/.#abcddccd/..#abcbbcc/...#IHGabc/....#IHGGG/.....##FFF');
  patch(21,34,'..##../.#32#./#3411#/#32H1#/.#HG#./..##..');
  break;
 case 11:
 case 3:
  mantle();
  pair(14,33,'.......#../..###..#../.#JIH##.../.#IHHHG#../..#GHHHG#./...#GFHHG#/....##FGH#/......##GG');
  if(form===11)clasp(37);
  else patch(16,34,'#nm#./.#nm#/..#nm#./...#nm#./....#nm#./.....#nm#./......#nm#./.......#nm#./........#nm#');
  break;
 case 1:
  lapels();placket(40,50);headOfStar(21,34);
  pair(13,40,'.IH./.IH./.GF.');
  break;
 case 2:
  mantle(); patch(20,34,'...##.../..#32#../.#4321#./#432211#/#332111#/.#2100#./..#10#../...##...');
  pair(15,43,'..IH./.IH../IH.../HG.../GF...');
  break;
 case 4:
  lapels();sash(41);clasp(40);
  pair(14,32,'.I#/.I#/.I#/.I#/.I#/.H#/.H#/.H#/.G#');
  break;
 case 5:
  scarf();patch(16,36,'#nml#/.#nm#./..#nml#/...#nml#/....#nml#/.....#nml#/......#nml#/.......#nml#');
  pair(15,40,'#IHG#/#GFF#');
  break;
 case 30:
  pair(14,31,'..#JI#/.#JIH#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#IHG#/.#GGF#');
  sash(40);clasp(39);
  break;
 case 32:
  pair(7,30,'.....#####./...##34432#/..#3444321#/.#4333221#./#33222110#./#IHHHHGG#../.#######...');
  pair(14,37,'..#JIHHHHG/..#IHHHHGG/...#GFFFGG/....####FF');
  headOfStar(16,33);headOfStar(26,33);break;
 case 38:
  pair(14,32,'.....#I#../..###HI#../.#442#H#../.#3422#I#./..#312#IH#/...##1#IHG/.....##IHG/..##...##I/.#334####I/.#211#JIHG/..####GFFG');
  placket(42,46);break;
 case 9001:
  scarf();
  for(let i=0;i<14;i++)patch(14+i,31+i,'#nmml#');
  patch(19,35,'#nnn#/#nkml/#mmml/..###');
  patch(12,42,'.######./#nnnnmm#/#nmmmml#/#llnnll#/#mmnmml#/#lmlllk#/.######.');
  pair(9,40,'#bcba/#ccba/#bbaa');
  break;
 }

 // Atelier. Six tailor's patterns, each cut for its own shoulder and waist.
 if(id>=40&&id<=43){
  pauldrons();
  pair(14,32,'...##IHHHH/..#ed#GGGG/.#eddc####/#eddccbbcc/#ddcbbccdd/#ccbbcddcc/.#bbccccbb/..#bbbbbaa/...#IHGGGF/....##HHGG/......##FF');
  patch(17,44,'##############/#433333333322#/.#3222HH2221#./.#3222HH2221#./.#32IIHHHH21#./..#222HH211#../...#11HH11#.../....##HG##..../......##......');
 }else if(id>=44&&id<=47){
  for(let i=0;i<10;i++)patch(29-i,32+i,'#dcca');
  for(let i=0;i<11;i++)patch(15+i,32+i,'#bIGa');
  scarf();sash(41);
  patch(23,44,'#2222#./.#3222#/.#32221#/.#32111#../..#20111#../..#0#01#.../...#..##....');
  clasp(40);
  pair(8,37,'.#HHGGF./..#FFF#./..#221#./.##3432#/.#22210#/.#11221#/.#22110#');
 }else if(id>=48&&id<=50){
  pair(17,36,'..#3322/..#3321/..#3221/..#3221/.#32221/.#32211/.#32211/.#32111/#322211/#322211/#322211/#322211/#322211/#111111/#000000');
  placket(37,50);
  pair(8,30,'......###......./.....#IHH#....../....#JIHHH##..../...#IHHHGHHG##../..#IHHHGFGGHHG##/.#IHGGF#aaaFGHHH/#HGFF###bbbaFGGH/###......#baaaFF');
  clasp(33);pair(15,43,'#IHG#/#GGF#/#ddc#/#ccba/#cbb#/#aaa#');
 }else if(id===51||id===52){
  pair(12,34,'..GIIH..../...HHG..../...#GF..../....#G..../....#F....');
  lapels();sash(39);
  pair(13,44,'.#JH#...G./.#IG#...G./.#IH#...G./.#IH#...G./.#HH#...G./.#HG#...G./.#GF#...G.');
  patch(20,39,'#JIIHHG#/#IHwwHG#/#HHIHHG#/#GGHHGF#/..#GG#../...32.../..3321../.332211./.322211./..2111../...11...');
  pair(7,42,'#33222211#/#22211110#/#11000000#');
 }else if(id>=53&&id<=55){
  mantle();
  pair(17,35,'.#HHHHH/.#HIwww/.#Hwwee/.#Hweee/.#Hweee/.#Hweee/#IHeeee/#IHeeee/#HHdddd/#HHdddd/.#HHddd/..#HHdd/...#HHd/....#HH/.....##');
  patch(20,39,'...32.../...32.../...32.../33333222/22222221/...21.../...21.../...21...');
  clasp(31);
 }else if(id>=56&&id<=58){
  for(let i=0;i<10;i++)patch(29-i,31+i,'#eddb');
  for(let i=0;i<12;i++)patch(15+i,31+i,'a3321#');
  sash(41);
  patch(16,43,'.....#4321#...../....#344322#..../...#33211221#.../..#3321##3221#../.#3321#..#3221#./#3321#....#3221#/#211#......#211#/.###........###.');
 }

 // Endgame. Stone battlements for the towers. Each beast grants a
 // different armour material, with its own layered edge and reflected light.
 if(id===12||id===13){
  pair(6,30,'....########/..##4333322#/.#433222221#/#HIIHHHGGF1#/#223221121#./#11210010#../.##0###0#.../..##...#....');
  pair(15,33,'..#H#.#H#/.#I3###3#/.#3433333/.#3321122/..#21#112/..#22#222/..#22#222/.#3333333/#43333332/#22111111/#########');
  if(id===13) pair(17,35,'.I.../.H.../.HH../.HH../..GG.');
  else patch(22,36,'#II#/#HH#/#HG#/#GG#');
  pair(14,45,'#3332211##/#3222210#./.#22110#../..#####...');
 }else if(id>=14&&id<=18){
  const shoulders={
   14:'.##......###./.#H##..##43#./.#IH3##4332#./..#33333221#./..#33222110#./..#2221110#../.#GHHHGGF#.../#332200##..../#210###....../.###.........',
   15:'.......##..../...##.#IH#.../..#IH##H32#../..#H32#3321#./..#H3322210#./.#43322110#../.#3221110#.../#IHGGGFF#..../.#22110#...../..#####......',
   16:'..........##./...######332#/.##IH4333321#/#IHH4333221#./.##3333221#../..#IH33221#../...#I33321#../..#H33321#.../.#H3211##..../.######......',
   17:'.....######../...##IH3332#./..#IHH33221#./.#43332221#../.#3222211#.../.#2221111#.../.#111000#..../.###221#...../....###......',
   18:'..##.....##../..#I#####43#./...#I333321#./...#HI33221#./..#HIIH321#../.#HG33221#.../#HG33210#..../###3221#...../...#11#....../....##.......'
  };
  pair(5,29,shoulders[id]);
  if(id===14||id===15){
   for(let i=0;i<3;i++){
    const scale=id===14?'#433322#/.#3322#./..#221#./...#1#..':'..#HI#../.#H332#./#433321#/.#3221#./..#21#..';
    for(const x of i===1?[17,23]:[14,20,26])patch(x,33+i*3,scale);
   }
  }else if(id===16){
   for(let i=0;i<3;i++)pair(14,32+i*3,'#333##..../.#4333##../..#32233##/...##22233/.....##112/.......##0');
  }else if(id===17){
   for(let i=0;i<3;i++)pair(14,33+i*4,'.#H4333333/#433333322/#222222211/.#11111110');
  }else{
   pair(15,33,'#IH#...../.#IHH#.../..#IHG#../...#GG#../..#IH#.../.#IIHGG#./.#GGHHHH#/....#GHHH/.....##GG/.......##');
  }
  pair(14,44,'#3322211##/#222110#../.#2210#.../..#10#..../...##.....');
 }
}


// Paired 48 × 64 wardrobe layers. The shoes and trousers remain independent
// even when the wearer chooses them from different costume sets.
function drawPixelFeet(b, kind, id, set) {
  if (kind !== 'legColor' && kind !== 'shoeColor') return false;
  const boots = kind === 'shoeColor';
  const outfit = set?.parts?.find(part => part[0] === 'outfit')?.[1];
  const story = {1:'pilgrim',30:'apprentice',32:'twin',35:'royal',38:'tree',9001:'pioneer'};
  const key = set?.key || set?.id || '';
  const family = story[outfit] || key.replace(/^(atelier|recolor)-([a-z]+)-.+$/, '$2');
  const tower = key === 'tower-solo' || key === 'tower-party';
  // Old tower IDs store the former blue/purple swatches. Only the rendering changes.
  const surface = tower ? (boots ? set.dark : set.color) : id;
  const base = b.ramp(/^#[\da-f]{6}$/i.test(surface) ? surface : '#454550');
  const trim = b.ramp(set?.light || set?.top?.[3] || '#d3b788');
  const accent = b.ramp(set?.color || set?.top?.[2] || '#746556');

  // Marks are authored once on the left leg. Each row is a run of actual
  // pixels, read from the outer edge towards the centre of the body.
  // a-e cloth/leather, A-E trim, f-j matching coat or elemental material.
  let rows;
  if (!boots) {
    switch (family) {
      case 'armor':  // Fluted steel plate and raised brass knee.
        rows = '.*abbccbaa*/*BCCCCCCBA*/*djiiihhga*/*cihBCghga*/*bgBCCAgba*/.*baBBaaa*./.*********.';
        break;
      case 'knight': // Overlapping scales under a chevron.
        rows = '.*bbcccbaa*/*deeeddcba*/*ACddccBAa*/.*bBCBBaa*./.*dccbaab*./.*BCCCBAa*./.*********.';
        break;
      case 'ninja': // Gathered trousers narrowing into crossed bindings.
        rows = '.*cccbbbba*/*cdddcbbba*/*bdcccbaaa*/.*bcabbaaa*/..*DBaaBB*./..*abCCaa*./..********.';
        break;
      case 'martial': // Pleated, flared hakama.
        rows = '..*bcccbaa*/.*bcdccbaa*/.*cdbccbaa*/*bccadcbba*/*cdbadcaba*/*cdbaecaCa*/***********';
        break;
      case 'cleric': // Sash with a gold cross.
        rows = '..*bcccbba*/.*bcdccbaa*/.*cdccbbba*/.*cdCCbbaa*/.*BCCDCBAa*/.*baCCbaa*./.*********.';
        break;
      case 'ritual': // Two-colour layered pleats with a pale border.
        rows = '..*bcccbba*/.*bcccbbba*/.*dcbccbaa*/*bccadccba*/*cdbaecbba*/*ihCChhgga*/***********';
        break;
      case 'librarian': // Tapered cuffs and button.
        rows = '..*bcccbaa*/.*cccddcba*/.*deddccba*/.*dcbbccba*/..*Cbbbaa*./..*dccbba*./..********.';
        break;
      case 'sage':
        rows = '..*bccccba*/.*bccdcbaa*/.*cdedccba*/.*ccdccbaa*/.*bBBdcaa*./.*cddBBBA*./.*********.';
        break;
      case 'forest': // Leaf crossing a traveller’s wrap.
        rows = '..*bbccbba*/.*ccddccba*/*cddedcbba*/*bcddcbCAa*/.*cbCCCba*./.*DCBcbba*./.*********.';
        break;
      case 'star':
        rows = '..*bcccbaa*/.*cccddcba*/.*deddccba*/.*cdcCbbaa*/.*bbCECba*./.*cbbCbaa*./.*********.';
        break;
      case 'rose':
        rows = '..*bcccbaa*/.*cddcccba*/.*dddccbaa*/.*dbccccba*/.*bEhgBba*./.*cBChgaa*./.*********.';
        break;
      case 'moon': // Slim silver crescents at the side seam.
        rows = '.*bbcccbaa*/.*deddccba*/*cdCcccbba*/*bDdbbcbba*/.*Ccccbba*./.*bBCbbaa*./.*********.';
        break;
      case 'twin':
        rows = '.*bccccbaa*/*eddhhiiba*/*bcBCCgbaA*/*bghaahgCa*/.*CCCBBAa*./.*cdccbaa*./.*********.';
        break;
      case 'royal':
        rows = '.*bbcccbaa*/.*deddccba*/.*ccDccbaa*/.*bBACBbaa*/.*cBBCCba*./.*BCCAABA*./.*********.';
        break;
      case 'pilgrim':
        rows = '..*bcccbaa*/.*cccddcba*/.*dedcccba*/.*cdbbcbba*/.*bbcBBaa*./.*BCBccba*./.*********.';
        break;
      case 'tree':
        rows = '.*bccccbaa*/*cdedcccba*/*diiCCCcba*/*bhiCbbcba*/.*BChhgba*./.*cggCBAa*./.*********.';
        break;
      case 'apprentice':
        rows = '.*bbcccbaa*/.*cddcccba*/*cdeedccba*/*ccddbcbaa*/.*cbccbaa*./.*CCBBBAa*./.*********.';
        break;
      case 'tower-solo':
        rows = '.*bccccbaa*/*bccddccba*/*cdCddcBba*/*bdCDbCBaa*/.*cBCCBba*./.*cbCCbaa*./.*********.';
        break;
      case 'tower-party':
        rows = '.*bcccbbba*/*dbCCbccba*/*cdBECdcba*/*cdaBcdCba*/.*cbbCECba*/.*bbcbBba*./.*********.';
        break;
      case 'pioneer':
        rows = '.*bbccccba*/.*cddcccba*/*cdedccbaa*/*cddccbbba*/.*cbabaac*./.*bbccbaa*./.*********.';
        break;
      default:
        rows = '.*abbccbaa*/.*bcccccba*/*cddeeccba*/*bcdddbbaa*/.*bbaccba*./.*bccbbaa*./.*********.';
    }
    // Narrow common waist, hidden by the belt or coat when equipped.
    b.r(14,46,20,5,b.ink);
    b.r(15,47,18,3,base[0]);
    b.r(15,47,7,3,base[1]);
    b.r(26,47,7,3,base[1]);
    b.r(15,49,5,1,base[2]);
    b.r(29,49,3,1,base[2]);
    b.r(22,49,4,1,base[0]);
    b.r(21,51,6,1,b.ink);
    b.r(22,50,4,1,base[0]);
    if (rows[1] === '*') {
      b.p(13,49,b.ink);
      b.p(34,49,b.ink);
    }
  } else {
    switch (family) {
      case 'armor':  // Angular sabaton, brass welt and dark raised heel.
        rows = '...**********/..*BCCCCBBBb*/.**hiihhggba*/*eeebddccbaa*/*cccbaaccbba*/*bbAAAAAaaaa*/*************';
        break;
      case 'knight':
        rows = '...**********/..*dCeedccba*/.*edBCccbbba*/*edccBCCBbaa*/*ccbbbaabbaa*/*aaaaaaaaaaa*/*************';
        break;
      case 'ninja': // Split-toe tabi with banded ankles.
        rows = '....*********/....*BCCBba*/...*bccBBba*/.**ddccbbba*/.*dcadccbaa*/.*bbabbbaaa*/.***********';
        break;
      case 'martial':
        rows = '...**********/...*iiihhgba*/..*hgggiihga*/.*ccdBBccbaa*/*dcaBcccbaaa*/*bbaaabbaaaa*/*************';
        break;
      case 'ritual':
        rows = '...**********/...*dcccbba*/..*iiihhgga*/.*eeedBCcba*/*cccbbaCBba*/*BBBAAAAAaa*/************';
        break;
      case 'cleric':
        rows = '...**********/...*dcdCccba*/..*ddCDCCbba*/.*eedccCcbba*/*ddccccbbbaa*/*BCCCCBBBAaa*/*************';
        break;
      case 'librarian':
        rows = '....*********/....*ccccba*/...**BCCBba*/..*edCaaCba*/.*cdccBBcba*/.*bbbaaaaaa*/.***********';
        break;
      case 'sage':
        rows = '...**********/...*eeddccba*/..*DccddBCba*/.*ddDCBBcbba*/*eeddccbbbaa*/*ccbbbaaaaaa*/*************';
        break;
      case 'forest':
        rows = '...**********/...*Ciiihhba*/..*dBCihgba*/.*edccCgbba*/*ddccbAbbaa*/*bbbbaaaaaa*/************';
        break;
      case 'star':
        rows = '...**********/...*ddcDcba*/**.*ccCDCba*/*e*ddccCbaa*/*ddcccbbaaa*/.*bbbaaaaaa*/.***********';
        break;
      case 'rose':
        rows = '...**********/...*AdhDgCba*/..*dDiihAcba*/.*eddChgbbba*/*ddccbbbaaaa*/*cbbbaaa*aaa*/********.****';
        break;
      case 'moon':
        rows = '...**********/...*dcdCBba*/..*dccDccba*/.*dddcDCbba*/*eddccbBCaa*/*bbbaaaaaaa*/************';
        break;
      case 'apprentice':
        rows = '...**********/...*eeedccba*/..*ccbbCbbba*/.*eddccABbba*/*ddccbbcbbaa*/*bbaaaaaaaaa*/*************';
        break;
      case 'pilgrim':
        rows = '...**********/...*dccccba*/..*eeddCCba*/.*eddCCcbba*/*cdCCccbbaa*/*abbaaaaaaa*/************';
        break;
      case 'twin':
        rows = '...**********/..*dhhCgggba*/.*biCCghhCba*/*dbcggghiCCa*/*cdabccccbaa*/*bbaaaaaaaaa*/*************';
        break;
      case 'royal':
        rows = '...**********/...*BCDDCBba*/..*cACbaCBba*/.*eedBCCAbba*/*ddccbbcbbaa*/*CBBBBBAAaaa*/*************';
        break;
      case 'tree':
        rows = '...**********/...*Ciihhgba*/..*bCihhCgba*/.*edbChCCbba*/*edccBBccbba*/*baabbbaaaaa*/*************';
        break;
      case 'pioneer':
        rows = '...**********/...*dccbbbaa*/..*cbAABBbaa*/.*ddcecbbbaa*/*dcccbbbbaaa*/*baabbbaaaaa*/*************';
        break;
      case 'tower-solo':
        rows = '...**********/..*iiCDDChga*/.*hCBhhhgCba*/*edccCBBCbba*/*ccbbbbbbbbA*/*bbaaaaaaaaa*/*************';
        break;
      case 'tower-party':
        rows = '...**********/..*iCCihhgba*/.*dCDDChCCga*/*ddccCghDDCa*/*ccbbbahCCga*/*bbaaaaaaaaa*/*************';
        break;
      case 'raid-fire': // Hooked, incandescent claws over a blackened sole.
        rows = '...**********/.**iijghihga*/.*Chijihiiga*/*DEhggghCBga*/*CDagECahcaa*/*B*a*DC*abaa*/**.**********';
        break;
      case 'raid-water':
        rows = '...**********/..*iCjhCiihA*/.*iCiCCihgca*/*EDbhigaigba*/*DBaEChaCgba*/*C*aDC*aBbaa*/**.***.******';
        break;
      case 'raid-wind':
        rows = '...**********/..*CjiiChhga*/.*EChhigCiga*/*DCgiihhgCha*/*CaiEDhgbbaa*/.*hDbbbaaaaa*/..***********';
        break;
      case 'raid-earth':
        rows = '...**********/..*ihhChhhba*/.*jiiBDiigba*/*ihehgCggbba*/*EDagEDagDCa*/*CBa*CBa*CBa*/****.***.****';
        break;
      case 'raid-thunder':
        rows = '...**********/..*hhjEDhiga*/.*higEDggiba*/*giggEEEihba*/*EDaDDgECbaa*/*C*bBbaagbaa*/**.**********';
        break;
      default:
        rows = '...**********/...*ddcccbaa*/..*edddccbaa*/.*deddcccbba*/*dddcccbbbaa*/*bbbaaaaaaaa*/*************';
    }
  }

  const raster = rows.split('/');
  for (const right of [false,true]) {
    const shades = [b.ink];
    // Upper-left key light, with a gentler highlight on the far side.
    for (const ramp of [base,trim,accent]) {
      shades.push(ramp[0],ramp[1],ramp[2],ramp[right ? 2 : 3],ramp[right ? 3 : 4]);
    }
    const inks = Object.fromEntries([...'*abcdeABCDEfghij'].map((c,i)=>[c,shades[i]]));
    const x=boots ? 9 : 11, y=boots ? 56 : 50;
    for (let j=0;j<raster.length;j++) {
      for (let i=0;i<raster[j].length;i++) {
        const k = raster[j][i];
        if (k!=='.') b.p(right ? 47-x-i : x+i,y+j,inks[k]);
      }
    }
  }
  if (family === 'pioneer') {
    if (boots) {
      b.r(12,59,3,1,'#b19776'); b.p(12,60,'#847058'); b.r(32,60,2,1,'#847058');
    } else {
      b.r(14,51,4,3,'#75634f'); b.r(14,51,3,1,'#a69271'); b.p(15,52,base[1]);
      b.r(29,54,2,1,'#77634a');
    }
  }
  return true;
}


// Gear silhouettes use the same shoulder, palm and sole anchors as the 48 x 64 body.
// The interior lining stays visible between the legs. Both panels are lit from the left.
function drawPixelHand(b,kind,id,set){
  if(!id||(kind!=='held'&&kind!=='cape'))return;
  // Seal exposed edges without widening any existing ink lines.
  paint();
  const cells=b.cells;
  if(cells){
    for(const [pos,color] of cells)if(color!==b.ink){
      for(const delta of [-128,-1,1,128]){
        const at=pos+delta;
        if(cells.has(at))continue;
        const x=at%128-32,y=Math.floor(at/128)-16;
        if(x>=-8&&x<=55&&y>=-8&&y<=65)cells.set(at,b.ink);
      }
    }
  }
  return !!cells?.size;

  function paint(){
    const {p,r,line:L,poly:P,stamp:S,ramp,ink:O}=b,
      c=set?.color||set?.top?.[2]||'#577394', t=set?.light||set?.top?.[3]||'#e8b862',
      d=set?.dark||set?.d||['#405d93','#71313f','#52405d','#365d4a','#716184','#5575b9','#aa535d','#71927a','#4e3c65','#354f43','#5f374b','#a44d57','#4667a4','#8a714a','#293955','#2b5145','#9a444c','#426b9d','#b9a787'][id-200]||c;
    const C=ramp(c), T=ramp(t), D=ramp(d), metal=['#3b415f','#7884a2','#b3c2da','#e1ecfa','#ffffff'],
      gold=['#6f3d2d','#ad6636','#e7a94d','#ffdb79','#fff5c7'], wood=['#341e25','#5b302a','#965637','#c8854b','#f6c176'], ivory='#fff6dc';
    function pair(draw){
      for(let j=0;j<2;j++){
        const x=z=>j?47-z:z;
        draw((f,...v)=>P(f,...v.map((n,i)=>i%2?n:x(n))),(a,y,u,v,f)=>L(x(a),y,x(u),v,f),j);
      }
    }
    if(kind==='cape'){
      if(id>=204&&id<=207){
        // Two scarf tails streaming past the left shoulder.
        P(O,22,31,14,26,7,27,1,31,-5,30,-1,35,-4,37,4,37,13,32,20,35);
        P(D[2],18,31,13,27,8,28,1,32,-3,31,1,34,-1,36,4,36,11,31);
        P(D[3],2,32,8,28,13,27,8,30,5,33);
        P(D[1],4,33,0,35,-1,36,4,36,10,32,12,30);
        L(0,32,1,35,T[2]);L(5,31,9,28,D[4]);
        P(O,15,32,13,30,8,32,3,39,-3,42,0,43,-1,47,6,44,10,37);
        P(C[2],12,32,9,33,3,40,-1,42,2,42,1,45,5,43,9,36);
        L(3,40,7,36,C[4]);L(2,41,4,43,T[2]);return;
      }
      if(id>=211&&id<=212){
        // A short ceremonial shawl with a colored band and hanging cords.
        P(O,9,31,17,28,31,28,38,31,46,42,42,48,5,48,1,42);
        P(C[1],9,32,38,32,44,41,41,46,6,46,3,41);
        pair((Q,l,j)=>{
          Q(C[4-j],13,30,9,32,2,41,6,44,14,37);
          Q(d,3,39,5,37,10,40,8,44);l(4,39,8,42,T[3]);
          Q(O,3,42,6,43,5,51,2,51);
          Q(d,4,43,5,44,4,50,3,50);l(3,46,5,46,t);
        });return;
      }
      if(id>=102&&id<=106){
        P(O,12,29,35,29,41,50,32,57,27,54,24,58,20,54,15,57,6,50);
        P(D[1],12,31,34,31,40,49,32,55,27,52,24,56,20,52,15,55,7,49);
        pair((Q,l,j)=>{
          if(id===102){
            // The wing bones radiate from a horn, ending in a scalloped membrane.
            Q(O,14,32,5,26,1,20,-2,31,0,41,-4,52,3,49,8,51,11,57,15,38);
            Q(d,13,32,4,27,1,24,-1,31,1,41,-2,49,3,47,9,50,11,54);
            Q(c,3,28,1,30,3,40,6,32);
            Q(C[1],6,34,1,44,0,47,4,46,7,48);
            Q(C[3-j],1,24,4,28,13,32,11,34,4,31);
            l(3,29,2,38,t);l(6,32,-1,47,C[3-j]);l(1,23,2,27,T[3]);
            l(6,36,6,46,D[3]);
          }else if(id===103){
            // Fanned, translucent-looking spines.
            Q(O,11,32,3,26,2,37,-3,40,0,47,-1,54,5,52,9,57,15,51);
            Q(d,12,34,4,29,3,38,-2,41,1,46,0,52,5,50,9,55,14,50);
            Q(c,5,32,9,37,6,45,2,49,5,42);
            Q(C[3-j],-1,41,3,39,1,45);
            Q(C[2],6,48,9,42,11,52,9,54);
            l(4,30,6,40,T[3]);l(6,40,1,50,t);l(7,46,9,53,t);
            l(0,42,3,40,T[3]);
          }else if(id===104){
            // Overlapping wing feathers, separated by a dark edge.
            Q(O,16,31,4,26,-4,18,-5,29,-2,41,9,55,16,45);
            Q(d,14,32,4,28,-3,22,-4,29,0,41,9,53,13,40);
            for(let i=3;i>=0;i--){
              const x=i-5,y=i*7+19;
              Q(O,x,y,x+7,y+6,x+13,y+8,x+12,y+14,x+7,y+13,x+2,y+8);
              Q(C[2],x+1,y+3,x+7,y+7,x+12,y+9,x+11,y+12,x+7,y+11,x+3,y+8);
              Q(C[3-j],x+1,y+3,x+8,y+8,x+10,y+10,x+5,y+8);
              l(x+1,y+2,x+6,y+7,t);
            }
          }else if(id===105){
            // Interlocking, beveled stone scales.
            Q(O,13,31,6,33,0,52,10,57,15,49);
            for(let i=2;i>=0;i--){
              const x=5-i*3,y=30+i*7;
              Q(O,x,y+3,x+6,y,x+12,y+3,x+10,y+10,x+5,y+12,x,y+8);
              Q(C[1],x+1,y+4,x+6,y+1,x+11,y+4,x+9,y+9,x+5,y+11,x+1,y+7);
              Q(C[3-j],x+1,y+4,x+6,y+1,x+10,y+4,x+5,y+6);
              Q(c,x+1,y+5,x+5,y+7,x+5,y+10,x+1,y+7);l(x+2,y+4,x+5,y+3,t);
            }
          }else{
            Q(O,14,31,1,23,4,36,-3,31,0,45,-2,44,2,57,14,51);
            Q(d,13,32,3,26,6,39,-1,34,2,47,0,46,3,55,12,50);
            Q(c,10,32,3,27,7,39,1,36,4,47,8,51,5,41,9,43);
            Q(t,4,28,6,36,3,34,6,45,2,42,5,53,1,40,5,42,2,33,5,35);
            l(4,28,9,32,T[3]);l(2,40,4,45,T[4]);
          }
        });return;
      }
      const tower=id===100||id===101, cleric=id>=213&&id<=215, armor=id>=200&&id<=203, worn=id===9001,
        fabric=ramp(({1:'#ac3343',2:'#4167ae',3:'#c23b40',10:'#3f5e4c',9001:'#614c58'})[id]||(cleric||armor||tower?d:c)),
        hem=worn?ramp('#947159'):tower?C:T;
      P(O,11,29,36,29,41,36,48,53,39,58,31,55,24,57,16,55,8,58,-1,53,6,36);
      P(fabric[0],12,30,35,30,40,36,46,52,39,56,31,53,24,55,16,53,8,56,1,52,7,36);
      pair((Q,l,j)=>{
        Q(fabric[2],11,30,6,36,0,53,8,57,14,54,11,48,13,40);
        Q(fabric[1],8,36,4,51,7,55,10,53,12,44);
        Q(fabric[3-j],11,31,8,34,4,44,2,51,5,48,7,39);
        Q(fabric[3-j],8,46,7,54,12,52);
        l(1,52,8,56,hem[2]);l(8,56,13,53,hem[1]);
        if(armor||cleric||tower){
          l(2,51,8,54,hem[3]);l(8,54,11,52,hem[2]);
          l(9,33,2,51,hem[2]);l(7,37,4,44,hem[3]);
        }
        if(tower){
          Q(hem[3],5,46,7,49,5,52,3,49);l(5,48,5,50,d);
          if(id===101)l(1,49,4,43,hem[3]);
        }else if(cleric){
          l(5,45,5,52,t);l(3,48,7,48,T[3]);l(4,49,6,49,t);
        }else if(id===10){
          Q('#79a35b',3,50,3,45,6,43,6,48);
          Q('#9dc060',4,52,8,48,8,51,5,53);l(2,53,5,46,'#f5d68d');
        }else if(id===1){
          Q(hem[3],5,44,6,47,8,48,6,49,5,52,4,49,2,48,4,47);
        }else if(worn){
          Q(fabric[0],5,53,8,49,9,56);l(4,48,6,45,hem[3]);l(5,49,7,46,hem[3]);
          Q(O,3,55,5,52,5,55);l(3,56,6,57,O);
        }
      });
      return;
    }
    // A tilted shaft crosses the outer edge of the right palm. All designs
    // share the contact point so that a weapon can be exchanged independently.
    const X=y=>38+Math.round((48-y)*.205);
    function band(y,m=gold){
      const x=X(y);
      r(x-2,y-1,5,4,O);r(x-1,y,3,2,m[1]);r(x-1,y,2,1,m[3]);p(x-1,y,m[4]);
    }
    function rod(y0,m=wood,collar=gold,y1=58){
      for(let y=y0;y<=y1;y++){
        const x=X(y);
        r(x-1,y,4,1,O);r(x,y,2,1,m[1]);p(x,y,m[y%14<4?3:2]);
      }
      band(y0+1,collar);band(y1-1,collar);
      for(let y=44;y<=51;y++){
        p(X(y),y,wood[y%3===0?1:2]);p(X(y)+1,y,wood[y%3===1?2:0]);
      }
      L(39,44,40,44,collar[3]);L(37,51,38,51,collar[2]);
      r(X(y1)-1,y1+2,3,1,O);
    }
    function jewel(x,y,w,h,m){
      P(O,x,y-h,x+w,y,x,y+h,x-w,y);
      P(m[1],x,y-h+2,x+w-1,y,x,y+h-2,x-w+1,y);
      P(m[3],x,y-h+2,x,y,x-w+1,y);
      P(m[2],x,y-h+2,x+w-2,y,x,y+1);
      P(m[0],x,y+1,x+w-2,y,x,y+h-2);
      L(x-1,y-h+4,x-2,y,m[4]);p(x-1,y-1,'#ffffff');
    }
    function star(x,y,m){
      P(O,x,y-8,x+2,y-2,x+8,y,x+2,y+2,x,y+8,x-2,y+2,x-8,y,x-2,y-2);
      P(m[2],x,y-5,x+1,y-1,x+5,y,x+1,y+1,x,y+5,x-1,y+1,x-5,y,x-1,y-1);
      L(x,y-5,x,y,m[4]);L(x-5,y,x-1,y,m[3]);L(x,y+1,x,y+4,m[1]);
      r(x-1,y-1,2,2,ivory);
    }
    // Small items
    if(id===9001){
      const brass=ramp('#ad7436');
      S(36,43,[
        '...oooooo....','..oHHHGGGo...','.oHoooooGo...','ooHoooooGo...','oGGGGGGGGo...',
        '.ooHIIHooo...','..oHIJIHGo...','.oHIIHGGGGo..','oKKJIIIIIHGo.','oGooGooGooGo.',
        '.oJwkkwJIGO..','.oJKwwKJIGo..','.oJKwwKJIGo..','.oJKKKJJIGo..','.oIJJJJIIHo..',
        'oHIIIIIHHGGo.','oGGGGGGGGGGo.','.oooooooooo..'
      ],{o:O,O:O,G:brass[0],H:brass[2],I:'#e1993c',J:'#ffc950',K:'#fff288',w:'#ffffd3',k:'#ffffff'});
      r(37,51,1,7,brass[1]);r(45,51,1,7,brass[0]);
      r(42,52,1,6,'#c28139');r(38,58,6,1,brass[3]);return;
    }
    if(id===6){
      const parts=[[37,46],[40,44],[43,44],[46,46],[47,49],[46,52],[44,55],[41,55],[38,53],[37,50]];
      parts.forEach(([x,y],i)=>{const m=i%3?wood:gold;
        S(x-2,y-2,'.ooo./ohbbo/obbao/.oao./..o..',{o:O,h:m[4],b:m[2],a:m[0]});
      });
      r(41,56,2,5,O);r(42,57,1,3,gold[3]);
      P(O,42,58,45,63,39,63);P('#b44343',42,59,44,62,40,62);return;
    }
    if(id===3){
      L(36,54,43,16,metal[0]);L(37,54,44,16,metal[3]);
      P(O,42,14,51,23,50,38,42,51,34,57,35,52,39,46,45,36,47,24,41,17);
      P(wood[2],43,16,50,24,49,37,41,50,36,54,40,47,46,36,48,24);
      L(44,18,49,24,wood[4]);L(49,24,47,36,wood[3]);L(47,37,40,49,wood[3]);
      L(47,29,50,29,gold[2]);L(46,34,49,34,gold[2]);r(37,47,5,2,wood[1]);L(38,47,41,47,wood[4]);return;
    }
    if(id===5){
      P(O,-1,33,8,31,17,33,16,47,8,56,0,47);
      P(gold[2],0,34,8,32,16,34,15,47,8,54,1,46);
      P('#2d486b',2,35,8,34,14,35,13,46,8,51,3,46);
      P('#527aa4',2,35,8,34,8,50,3,46);
      r(7,35,3,13,gold[2]);r(4,39,9,3,gold[2]);L(7,35,7,47,gold[4]);r(4,39,9,1,gold[4]);
      jewel(8,40,3,3,ramp('#e95158'));return;
    }
    if(id===7||(id>=208&&id<=210)){
      const m=id===7?ramp(set?.cover||'#644797'):C,trim=id===7?gold:T;
      P(O,34,38,47,34,51,49,37,53);P(m[0],35,39,46,35,50,48,38,52);
      L(38,51,49,48,ivory);L(38,50,49,47,'#d1ac76');
      P(O,34,37,47,33,50,46,37,50);P(m[2],35,38,46,34,49,45,38,49);
      L(36,38,39,48,m[4]);L(38,37,41,47,m[0]);L(39,37,46,35,trim[3]);
      L(40,46,48,44,trim[2]);L(46,35,48,44,trim[2]);
      if(id===7){const foil=set?.foil||trim[3];L(42,38,44,44,foil);L(41,41,46,40,foil);}
      else{jewel(43,41,3,4,trim);L(46,49,47,53,m[2]);L(45,49,46,54,m[0]);p(46,53,trim[3]);}
      return;
    }
    // Knives, twin-star sword, red lotus and engraved armor blades.
    if((id>=204&&id<=207)||id===2||id===9||id===102||(id>=200&&id<=203)||(id>=243&&id<=245)){
      const knife=id>=204&&id<=207,flame=id===102,armor=id>=200&&id<=203,lotus=id===9||id>=243,
        blade=lotus?(id===9?ramp('#eb6644'):C):metal,
        trim=id===2||id===9?gold:T;
      rod(41,wood,trim,53);
      if(knife){
        P(O,50,27,47,40,41,45,37,40,43,32);P(blade[2],49,29,46,39,41,43,39,40);
        P(blade[4],49,29,43,39,40,42,39,40);P(blade[1],48,32,45,39,42,41);
        L(36,40,43,45,O);L(36,41,43,46,t);L(36,42,43,47,O);
        r(38,46,2,3,d);p(39,46,T[3]);r(40,42,2,2,c);p(40,42,t);return;
      }
      if(flame){
        P(O,49,4,52,16,48,30,49,34,43,43,36,41,38,30,36,24,39,25,40,18,43,21);
        P(c,49,8,51,16,46,29,48,33,42,41,37,40,39,30,38,26,40,27,41,22,43,24);
        P(C[1],49,11,50,17,44,30,46,32,41,39,42,28);
        P(t,48,12,45,28,39,40,41,28,42,31);L(39,37,42,28,ivory);
      }else{
        const tip=armor?4:lotus?8:11, x=armor?49:48;
        P(O,x,tip,51,tip+7,43,42,36,41,43,tip+6);
        P(blade[1],x,tip+2,50,tip+7,42,40,37,40,44,tip+7);
        P(blade[3],x,tip+2,40,40,37,40,44,tip+7);
        P(blade[2],x,tip+3,49,tip+8,42,39,41,39);
        L(44,tip+7,38,38,blade[4]);L(48,tip+5,41,39,blade[0]);
        if(armor){
          L(47,tip+10,42,34,d);L(46,tip+10,41,34,c);
          jewel(41,35,3,4,C);p(40,34,trim[3]);
        }else if(id===2){
          for(const [u,v] of [[42,30],[41,35]])S(u-1,v-1,'.a./aba/.a.',{a:gold[1],b:gold[4]});
        }else{L(46,17,41,36,trim[4]);L(46,19,44,26,blade[4]);}
      }
      P(O,32,38,39,40,42,40,48,41,48,46,43,44,41,46,37,45,36,43,32,42);
      P(trim[2],33,39,39,41,46,42,47,44,42,43,40,45,37,43,33,41);
      L(33,39,39,41,trim[4]);L(41,41,46,42,trim[3]);
      jewel(40,42,3,4,armor?D:flame?C:lotus?blade:ramp('#298aca'));
      return;
    }
    if(id>=216&&id<=218){
      rod(9,wood,D,60);
      for(const y of [13,15,17,54,56]){
        r(X(y)-1,y,4,2,O);r(X(y),y,2,1,t);
      }
      return;
    }
    // The staff tip is aligned at 46,11. Variants share their family crest.
    if(id===1){
      rod(17,wood,gold);
      jewel(46,12,6,8,ramp('#40b4da'));
      S(41,14,'h.......h/.hg...gh./.ohhghho./..ogbgo../...ooo...',{o:O,h:gold[3],g:gold[2],b:gold[0]});
    }else if(id===4||id===104||id===106){
      rod(20,id===4?wood:D,id===4?gold:C);
      if(id===4){
        P(O,48,1,51,14,44,22,40,13);P(metal[1],48,5,50,14,44,20,41,13);
        P(metal[3],48,5,44,19,41,13);L(42,13,47,6,metal[4]);
      }else if(id===104){
        P(O,50,0,52,9,49,18,44,23,39,19,37,11,41,13,42,8);
        P(c,50,2,51,9,48,17,44,21,40,18,38,13,42,16,43,9);
        P(t,50,2,46,13,44,20,42,15,43,9);
        L(45,14,50,9,T[3]);L(44,18,49,13,T[3]);L(44,20,40,16,ivory);
        L(44,17,49,5,C[1]);
      }else{
        P(O,52,0,47,11,54,9,42,25,44,15,37,17,45,4);
        P(c,50,3,45,13,52,11,43,22,45,14,39,15,46,5);
        P(t,49,4,43,13,49,12,40,14);
        L(45,18,50,12,T[4]);
      }
    }else if(id===8||(id>=240&&id<=242)){
      const gem=id===8?ramp('#70c7f4'):C, shell=id===8?metal:T;
      rod(17,shell,shell);
      P(O,46,1,54,10,50,17,45,21,38,13,39,8);
      P(shell[2],46,3,53,10,49,16,45,19,39,13,40,8);
      jewel(46,10,6,8,gem);
      P(shell[4],38,9,43,14,46,18,42,17,39,14);
      P(shell[1],54,9,49,14,46,18,50,17,53,14);
      L(45,5,42,10,ivory);p(47,11,gem[4]);
      L(43,13,46,18,shell[2]);L(47,17,50,13,shell[0]);
      p(43,11,gem[3]);p(45,12,gem[2]);
    }else if(id===10){
      rod(17,wood,gold);
      P(O,44,21,38,18,36,9,41,13,44,5,47,2,47,9,54,6,51,14,47,20);
      P(wood[2],44,20,39,17,37,11,43,16,49,12,53,9,50,15);
      P('#5c9448',43,14,43,8,47,3,46,11);
      P('#add35e',43,12,43,8,46,4);L(43,12,46,6,'#ffdf98');
      P('#7bb151',46,13,49,8,53,7,51,11);
      L(48,11,52,8,'#cdea88');P('#9dc965',38,12,38,8,42,10,42,14);
      L(39,10,42,13,'#d1e573');L(38,14,42,17,wood[4]);
      jewel(45,15,4,5,ramp('#69bd6c'));L(44,18,42,22,wood[3]);
    }else if(id===11||(id>=249&&id<=251)){
      rod(17,C,T);
      for(let i=0;i<2;i++){
        const f=x=>i?92-x:x;
        P(O,f(44),3,f(39),7,f(39),14,f(44),18,46,18,46,2);
        P(c,f(44),5,f(40),8,f(40),13,f(44),16,46,16,46,4);
        L(f(43),6,f(41),8,t);L(f(41),8,f(41),13,t);L(f(41),13,f(44),16,t);
      }
      star(46,10,T);p(46,10,T[4]);
    }else if(id===12||(id>=252&&id<=254)){
      const petals=id===12?ramp('#d43f60'):C;
      rod(16,id===12?wood:D,T);
      S(39,4,[
        '.....ooooo.....','..oooeddcboo...','.oeedcbbbcdbo..','oedbcdeedccboo.',
        'odbdebccbdbddbo','ocdebdedbcbedco','obccdbcbbcdecbo','obbcdccccedcbao',
        '.odcbeeeddcbbo.','.obdcbbbbccbo..','..obeddcccbo...','...oobbbboo....',
        '.....oooo......'
      ],{o:O,a:petals[0],b:petals[1],c:petals[2],d:petals[3],e:petals[4]});
      P(O,44,21,39,21,36,16,42,17);P('#5e9245',43,20,39,20,38,17,42,18);
      P(O,45,18,50,14,54,14,51,19,46,21);P('#85af57',46,19,51,15,53,15,50,18);
      L(38,17,42,19,'#cce987');L(47,18,52,15,'#cce987');
    }else if(id===13||(id>=255&&id<=257)){
      rod(17,C,T);
      // Open crescent, with the background visible between the two points.
      S(39,3,[
        '.....ooooooo..','...ooedddcbo..','..oeedboooo...','.oedcbo.......',
        '.odcbo........','oedcbo........','odcbbo........','odcbbo........',
        'odccbo........','obdccbo.......','.obdcdbo......','.obdcddoooo..o',
        '..obbcdeeeddedo','...oabbcccbbbo.','....ooaabbboo..','......ooooo....'
      ],{o:O,a:T[0],b:T[1],c:T[2],d:T[3],e:T[4]});
      jewel(49,9,3,4,C);p(49,8,T[4]);
    }else if(id===100||id===101){
      rod(17,D,C);
      // The solo tower has a single spire. The paired tower has a double turret.
      const spire=(x,base,height)=>{
        r(x-3,base-height,7,height+1,O);r(x-2,base-height+1,5,height-1,c);
        r(x+1,base-height+1,2,height-1,C[1]);r(x-2,base-height+1,1,height-1,T[3]);
        P(O,x-4,base-height+2,x,base-height-4,x+4,base-height+2);
        P(d,x-2,base-height+1,x,base-height-2,x+2,base-height+1);
        L(x-2,base-height+1,x,base-height-2,t);r(x,base-height+3,1,3,O);
      };
      if(id===100)spire(46,15,10);
      else{spire(43,15,8);spire(50,15,9)}
      P(O,38,11,46,16,54,11,51,18,45,21,41,18);
      P(t,40,14,46,17,52,14,50,17,45,19,42,17);
      jewel(46,16,3,4,ramp(id===100?'#67bee8':'#c47be5'));
    }else if(id===103){
      rod(19,D,C);
      P(O,36,9,42,14,47,21,41,19,37,16);
      P(t,38,12,41,15,44,19,39,16);
      P(O,53,5,53,15,46,22,46,15);P(t,52,9,52,14,48,18);
      jewel(46,10,6,10,C);
      L(46,2,43,9,T[4]);L(43,9,46,14,t);p(48,10,t);
      P(C[3],42,16,46,19,50,15,48,19,45,21);
    }else if(id===105){
      rod(18,D,C);
      P(O,35,10,38,6,51,4,55,8,55,17,51,20,38,21,35,18);
      P(c,36,10,39,7,51,5,54,8,54,16,51,19,39,20,36,17);
      P(d,37,17,54,14,54,17,51,19,39,20);
      P(C[3],36,10,39,7,51,5,54,8);
      P(t,36,10,39,8,41,8,41,18,39,19,36,17);
      P(C[1],51,9,53,8,54,10,54,16,51,18);
      L(36,11,40,9,T[4]);L(42,10,50,9,T[3]);
      r(43,6,6,13,D[0]);r(44,6,4,12,d);r(44,6,1,12,C[3]);
      jewel(46,12,4,5,ramp('#f6a82f'));
    }else if(id===211||id===212){
      rod(6,wood,D);
      // Pair of folded paper streamers wound onto a lacquered baton.
      for(const offset of [0,9]){
        const x=37+offset;
        P(O,x,8,x+7,9,x+4,14,x+7,17,x+3,21,x+5,24,x+2,29,x,23,x+2,18,x,15,x+2,12);
        P(ivory,x+1,9,x+5,10,x+3,14,x+6,17,x+2,21,x+4,24,x+2,27,x+1,23,x+3,18,x+1,15,x+3,12);
        L(x+2,12,x+4,12,C[1]);L(x+2,17,x+5,17,C[1]);L(x+1,23,x+3,23,C[1]);
      }
      r(38,6,14,4,O);r(39,7,12,2,d);r(40,7,8,1,D[3]);jewel(46,8,3,4,T);
    }else if(id>=213&&id<=215){
      rod(18,D,T);
      P(O,46,0,54,7,53,14,46,21,39,15,38,7);
      P(t,46,2,53,8,52,13,46,19,40,14,39,8);
      P(c,46,4,51,8,50,13,46,17,41,13,41,8);
      L(40,8,46,3,T[4]);L(46,18,52,13,T[1]);
      r(44,5,4,11,D[0]);r(41,8,10,4,D[0]);
      r(45,5,2,11,t);r(41,9,10,2,t);L(45,5,45,15,T[4]);L(41,9,50,9,T[4]);
    }
  }
}


// Hats that sit on the hair, as opposed to those enclosing the crown of the head.
function pixelHatMode(id) {
  id = Number(id);
  return !id || id === 3 || id === 10 || (id >= 102 && id <= 106) ||
    (id >= 204 && id <= 207) || (id >= 216 && id <= 218) ? 'open' : 'closed';
}

function drawPixelHats(b, kind, id, set) {
  id = Number(id);
  if (!id || (kind !== 'hat' && kind !== 'accessory')) return;
  set = set || {};
  const {p,r,poly:P,line:L,ramp,ink:o} = b;
  const between=(a,z)=>id>=a && id<=z;
  const [, ,cloth='#526a9a',trim='#d8c9a1'] = set.top || [];
  const accent = (between(200,218) ? [
    '#405d93','#71313f','#52405d','#365d4a','#716184','#5575b9','#aa535d','#71927a',
    '#4e3c65','#354f43','#5f374b','#a44d57','#4667a4','#8a714a','#293955','#2b5145',
    '#9a444c','#426b9d','#b9a787'
  ][id-200] : set.dark) || trim;
  const C=ramp(set.color||cloth),T=ramp(set.light||trim),D=ramp(accent);
  const G=['#623836','#a16032','#df9c42','#f6cf74','#fff1ae'];
  const M=['#302d49','#58607f','#96a0bf','#cfdbef','#fffaf4'];
  const W='#fff9eb';
  // Reflect geometry, but keep the key light on the upper left.
  function pair(fn){
    for (const side of [0,1]){
      const X=x=>side ? 47-x : x;
      const shape=(c,...coords)=>P(c,...coords.map((n,i)=>i%2?n:X(n)));
      const rect=(x,y,w,h,c)=>r(side?48-x-w:x,y,w,h,c);
      const line=(x,y,u,v,c)=>L(X(x),y,X(u),v,c);
      fn(side,shape,rect,line);
    }
  }
  function jewel(x,y,q,pal,edge=o){
    P(edge,x,y-q,x+q,y,x,y+q,x-q,y);
    const n=q-1;
    P(pal[1],x,y-n,x+n,y,x,y+n,x-n,y);
    P(pal[2],x,y-n,x+n,y,x,y+1,x-n,y);
    L(x-n,y,x,y-n,pal[4]);p(x,y+1,pal[3]);
    if(q>2){p(x-1,y-1,W);p(x+1,y,pal[3])}
  }
  function star(x,y,n,A) {
    P(A[0],x,y-n-1,x+2,y-2,x+n+1,y,x+2,y+2,x,y+n+1,x-2,y+2,x-n-1,y,x-2,y-2);
    P(A[2],x,y-n,x+1,y-1,x+n,y,x+1,y+1,x,y+n,x-1,y+1,x-n,y,x-1,y-1);
    L(x,y-n+1,x,y+1,A[4]);L(x-n+1,y,x,y,A[3]);p(x,y,W);
  }
  function feather(x,y,A) {
    P(o,x,y+4,x+1,y-1,x+7,y-7,x+12,y-8,x+11,y-2,x+8,y,x+9,y+1,x+4,y+3);
    P(A[1],x+1,y+3,x+2,y-1,x+7,y-6,x+11,y-7,x+10,y-3,x+6,y,x+7,y+1);
    P(A[3],x+2,y+1,x+2,y-1,x+7,y-6,x+10,y-6);
    L(x+3,y-1,x+7,y-5,A[4]);L(x-1,y+5,x+8,y-4,A[0]);
    L(x+1,y+4,x+7,y-2,A[2]);
  }
  function leaf(x,y,u,v,A) {
    const sx=u>x?1:-1,sy=v>y?1:-1;
    P(o,x,y,x,y+3*sy,u-3*sx,v,u,v,u,v-3*sy,x+3*sx,y);
    P(A[1],x+sx,y+sy,x+sx,y+3*sy,u-3*sx,v+(-sy),u-sx,v-sy,u-sx,v-3*sy,x+3*sx,y+sy);
    L(x+sx,y+2*sy,u-2*sx,v-sy,A[3]);L(x+sx,y+sy,u-sx,v-sy,A[2]);
    p(u-2*sx,v-sy,A[4]);
  }
  if(kind==='accessory'){
    if(id===1||between(208,210)){
      // Antique frames with transparent lenses. Stop short of the pupils.
      const round=id!==1, frame=round ? D[0] : '#74482f';
      pair((s,h,f,l)=>{
        if(round){
          // Librarian: put the extra weight on the top and outside of each rim.
          f(15,17,4,1,frame);f(14,18,6,1,frame);
          f(13,19,2,1,frame);f(19,19,2,1,frame);f(20,20,1,1,frame);
          f(12,20,2,4,frame);f(21,20,1,4,frame);
          f(13,24,1,1,frame);f(20,24,1,1,frame);
          f(13,25,2,1,frame);f(19,25,2,1,frame);f(15,26,4,1,frame);
          f(10,20,2,1,frame);f(11,20,1,1,T[2]);
          f(15,17,2,1,T[3]);l(13,19,14,18,T[2]);f(12,21,1,2,T[1]);
          f(14,25,1,1,T[2]);
        }else{
          // Transparent, single-pixel oval rims with the temples above the earrings.
          const gold='#c4934e',glint='#f2d99a';
          f(16,18,5,1,frame);f(15,19,1,1,gold);f(21,19,1,1,frame);
          f(14,20,1,4,frame);f(22,20,1,4,frame);
          f(15,24,1,1,gold);f(21,24,1,1,gold);f(16,25,5,1,frame);
          f(11,20,3,1,gold);f(12,20,1,1,glint);
          f(16,18,2,1,glint);f(18,18,1,1,gold);f(14,21,1,2,gold);
          f(17,25,2,1,gold);f(19,25,1,1,glint);f(22,20,1,1,gold);
        }
      });
      if(round) r(22,21,4,1,frame);
      else r(23,21,2,1,'#ba8542');
    }else if(id===2||id===3||between(246,248)||id===104){
      const A=id===2?G:id===3?ramp('#66c78b'):id===104?C:T;
      pair((s,h,f,l)=>{
        f(9,24,3,3,o);f(10,24,1,2,G[3]);f(10,26,1,2,G[2]);
        if(id===104){
          h(o,10,26,12,29,9,34,6,36,6,31);
          h(A[2],10,27,11,29,8,33,7,34,7,31);
          l(10,28,7,33,T[3]);f(8,30,1,1,W);
        }else{
          const y=id===2?28:29;
          h(o,10,26,12,y,12,y+2,10,y+4,8,y+2,8,y);
          h(A[2],10,27,11,y,11,y+2,10,y+3,9,y+2,9,y);
          f(9,y,1,2,A[4]);f(11,y+1,1,1,A[1]);f(10,y+2,1,1,A[3]);f(10,y,1,1,W);
        }
      });
    }else if(between(216,218)){
      pair((s,h,f,l)=>{
        h(o,7,43,9,41,14,42,15,47,12,50,8,48);
        h(D[1],8,44,9,42,13,43,14,46,12,48,9,47);
        h(D[3-s],8,44,9,42,12,43,11,46,9,46);
        l(9,43,13,44,T[3]);l(9,46,12,47,D[0]);f(10,44,2,1,T[4]);
      })
    }else if(between(100,106)){
      const A=id<=101?G:C;
      if(id<=101){
        r(14,34,8,4,o);r(15,35,6,2,C[1]);r(17,35,2,2,T[3]);r(15,34,6,1,G[3]);
        jewel(18,39,4,A, D[0]);if(id===101){p(17,39,W);p(19,39,W)}
      }else{
        pair((s,h,f,l)=>{
          l(16,31,22,37,o);l(16,30,22,36,A[1]);l(17,30,22,35,T[3]);
          f(19,33,1,1,W)
        });
        jewel(24,37,4,A,G[0]);
        if(id===103){r(23,36,2,2,T[4]);p(23,36,W)}
        if(id===106)star(24,37,2,T);
        if(id===105||id===102){r(23,40,2,1,T[1]);p(24,41,A[3])}
      }
    }
    return;
  }
  const sage=id===4||between(240,242),stars=id===13||between(249,251),rose=id===14||between(252,254);
  if(id===1||id===11||sage||stars||rose){
    const simple=id===1||id===11;
    const B=sage?(id===4?ramp('#849bc2'):ramp(['#71618f','#445676','#604d72'][id-240])):T;
    const rim=simple?3:0;
    const crown=stars?[11,11,15,4,18,0,29,-6,36,-7,34,-2,30,-1,34,2,37,11]:
      rose?[11,11,13,4,19,-3,25,-5,31,-3,36,5,37,11]:
      id===11?[12,11,17,4,18,-1,21,-3,27,-3,30,-1,32,5,36,11]:
      [11,11,15,3,21,-5,29,-7,34,-4,28,-2,34,4,37,11];
    P(o,...crown);
    if(stars){
      P(C[1],12,10,18,1,29,-5,35,-6,33,-3,28,-2,33,3,36,10);
      P(C[2],13,10,19,1,29,-5,33,-5,26,-2,30,5,28,10);
      P(C[3],15,8,19,2,26,-3,24,0,21,5);
      L(20,1,26,-3,C[4]);p(32,-5,T[4]);r(30,3,1,2,T[3]);
    }else if(rose||id===11){
      P(C[1],13,11,18,4,20,0,23,-2,27,-2,30,1,35,10);
      if(rose)P(C[1],12,10,14,4,19,-2,25,-4,30,-2,35,6,36,10);
      P(C[2],14,10,19,4,21,-1,26,-2,29,3,29,10);
      P(C[3],16,8,20,2,22,-1,25,-1,22,4,21,8);
      L(19,4,22,0,C[4]);
    }else{
      P(C[1],13,10,16,3,22,-4,29,-6,32,-4,26,-2,34,5,35,10);
      P(C[2],13,10,17,3,22,-4,30,-5,25,-2,29,6,28,10);
      P(C[3],16,7,18,2,22,-3,26,-4,22,2,21,5);
      L(19,2,23,-3,C[4]);L(27,1,32,7,C[0]);L(22,5,26,4,C[3]);
    }
    // Curved felt brim and stitched band.
    P(o,rim,12,11,8,19,7,29,7,37,8,47-rim,12,45-rim,15,35,17,27,15,19,15,12,17,3+rim,15);
    P(C[0],rim+2,13,13,9,34,9,45-rim,13,43-rim,14,35,16,28,14,19,14,12,16,5+rim,14);
    P(C[2],rim+2,12,13,8,34,8,45-rim,12,37,14,28,12,17,12,9,14);
    P(C[3],rim+3,12,13,9,25,9,14,11,8,13);
    L(rim+4,12,14,9,C[4]);
    // Keep the light brim legible over the pale inventory backgrounds.
    L(rim,12,11,8,o);L(37,8,47-rim,12,o);
    L(rim,12,rim+3,15,o);L(47-rim,12,45-rim,15,o);
    P(B[0],12,10,14,6,23,5,33,6,36,10,28,9,19,9);
    P(B[2],13,9,15,6,23,6,32,7,34,9,27,8,18,8);
    L(15,7,22,6,B[4]);r(27,7,5,1,B[3]);
    if(sage)jewel(24,8,4,id===4?G:T);
    if(stars){star(24,5,5,T);star(37,11,2,T);p(14,11,T[4]);p(19,3,T[4])}
    if(id===1){r(19,6,9,1,T[3]);r(15,8,2,1,T[4]);r(21,6,5,4,B[0]);r(22,6,3,3,B[3]);p(23,7,C[1])}
    if(id===11){jewel(24,8,3,G);r(23,1,2,5,T[2]);r(21,3,6,1,T[3])}
    if(rose){
      const V=ramp('#60884e'),A=ramp(({14:'#d65c7d',252:'#5b85d0',253:'#e5d7be',254:'#59324d'})[id]);
      leaf(34,7,42,1,V);leaf(34,7,41,12,V);
      P(o,27,6,29,2,35,1,38,4,37,9,33,12,29,10);
      P(A[1],28,6,30,3,34,2,37,4,36,9,33,11,29,9);
      P(A[3],28,6,30,3,34,2,36,4,32,4,29,7);
      L(29,7,33,10,A[3]);L(34,9,36,7,A[2]);r(31,5,4,3,A[0]);r(32,5,3,1,A[4]);r(31,6,1,2,A[3]);r(33,7,2,1,A[2]);p(31,3,W)
    }
    return;
  }
  if(id===2||id===9001||id===5||between(246,248)||between(208,210)){
    const pioneer=id===9001,lib=between(208,210),forest=id===5||between(246,248);
    const A=pioneer?ramp('#59524b'):C;
    const B=pioneer?ramp('#82624a'):lib?D:T;
    if(id===2){
      P(o,9,12,10,0,15,-2,32,-2,37,0,38,12);
      P(A[1],10,11,11,1,15,-1,32,-1,36,1,37,11);
      P(A[2],11,10,12,1,30,0,31,10);r(14,1,3,7,A[3]);r(14,2,1,4,A[4]);
    }else if(lib){
      // Soft tilted beret, gathered seam, gilt pin and hanging tassel.
      P(o,4,8,7,3,17,-2,28,-3,34,-2,41,2,44,7,42,11,34,15,10,14,5,12);
      P(A[1],5,8,8,3,18,-1,30,-2,38,2,43,7,41,11,34,14,11,13,6,11);
      P(A[2],6,8,9,4,18,-1,29,-1,36,3,37,7,24,10,12,11,7,10);
      P(A[3],8,7,12,3,21,0,26,0,16,4,12,8);
      L(11,5,17,2,A[4]);L(20,0,24,0,A[4]);
      P(A[0],35,9,40,6,39,9,36,11);
      r(23,-4,5,2,o);r(24,-4,3,1,T[2]);
      L(18,5,13,11,T[1]);L(20,4,15,10,T[2]);L(20,5,17,9,T[4]);
    }else{
      P(o,6,13,8,7,14,2,21,-1,28,-1,34,2,39,6,42,13,36,16,11,16);
      P(A[1],7,13,9,8,15,3,21,0,28,0,34,3,38,7,41,13,36,15,12,15);
      P(A[2],8,12,10,7,16,3,23,0,29,1,33,5,34,11);
      P(A[3],10,9,14,5,22,1,26,1,18,5,15,8);L(15,5,20,2,A[4]);
      L(25,1,28,6,A[1]);L(30,3,32,7,A[3]);
    }
    P(o,7,11,16,9,28,9,40,11,41,15,35,16,24,14,12,16,6,15);
    P(B[1],8,12,16,10,28,10,39,12,40,14,35,15,24,13,12,15,7,14);
    P(B[2],9,12,18,10,26,10,33,11,30,12,17,12,8,14);
    L(9,12,18,10,B[4]);r(17,10,9,1,B[3]);
    if(lib){
      L(37,8,40,18,o);L(36,8,39,18,T[2]);r(37,17,5,5,o);
      r(38,17,3,4,D[2]);r(38,18,1,3,T[3]);jewel(36,9,3,T);
    }else if(pioneer){
      r(13,10,6,4,o);r(14,10,4,3,G[2]);r(15,11,2,1,B[0]);p(14,10,G[4]);
      L(28,4,31,6,A[0]);p(30,4,A[4]);
    }else if(forest){
      feather(29,6,id===5?ramp('#b1cf72'):T);
      jewel(30,10,3,id===247?ramp('#688dbc'):id===248?ramp('#df739a'):ramp('#4a9d65'));
    }
    return;
  }
  if(between(204,207)||between(216,218)){
    if(id>=216){
      P(o,35,12,42,11,49,14,46,15,50,19,43,18,38,15);
      P(D[2],36,13,43,12,47,14,44,15,47,17,43,17,39,14);
      L(37,13,43,12,D[4]);L(41,15,45,17,D[1]);
      P(o,36,12,42,17,43,24,40,22,38,25,38,18,35,15);
      P(D[1],37,14,41,17,42,22,40,20,39,22,39,18);
      L(39,16,40,20,D[3]);
    }
    P(o,7,11,16,9,29,9,40,11,39,16,28,15,18,15,8,16);
    P(D[1],8,12,16,10,29,10,39,12,38,15,28,14,18,14,9,15);
    P(D[2],9,12,16,10,29,10,37,12,29,13,17,13,9,14);
    L(10,12,17,10,D[4]);r(18,10,9,1,D[3]);L(29,11,34,12,D[3]);
    if(id<=207){
      P(o,15,10,18,8,29,8,32,10,32,14,30,15,17,15,15,14);
      r(16,10,16,4,M[1]);r(17,9,13,5,M[2]);r(19,9,8,1,M[4]);
      L(19,13,22,10,M[3]);p(17,12,M[0]);p(30,12,M[0]);jewel(24,12,4,T);r(23,11,2,2,C[0]);p(24,12,D[3]);
    }else{
      r(16,11,15,2,D[3]);r(18,11,10,1,T[3]);r(19,12,4,1,D[2]);
      jewel(38,13,3,D);
    }
    return;
  }
  if(id===15||between(255,257)||id===211||id===212){
    const ritual=between(211,212);
    P(o,6,24,6,12,10,6,17,1,24,-4,34,1,41,9,42,24,36,31,31,28,34,23,34,17,29,12,18,12,13,17,13,23,16,28,11,31);
    P(C[0],7,24,7,12,11,6,18,1,24,-3,34,2,40,9,41,23,36,30,33,28,36,23,36,16,30,10,17,10,11,16,11,23,14,28,11,29);
    P(C[2],8,23,7,12,12,5,24,-2,34,3,40,10,40,23,36,28,38,22,37,14,30,8,17,8,10,15,10,23,12,27);
    P(C[3],8,13,13,5,24,-2,29,1,24,1,16,6,10,15);
    L(11,9,16,4,C[4]);L(16,4,22,0,C[4]);
    P(C[1],33,4,39,10,40,21,38,19,37,12);
    P(C[1],10,16,13,9,23,3,31,7,37,13,31,10,28,11,18,11,14,14);
    pair((s,h,f,l)=>{
      const A=ritual?D:T;
      l(10,15,16,9,A[2]);l(16,9,23,6,A[2]);
      l(11,15,17,9,A[3-s]);l(17,9,23,7,A[3-s]);
      l(9,16,9,22,A[2]);l(9,22,12,26,A[2]);
      if(ritual){
        f(5,15,5,11,o);f(6,16,3,9,D[2]);f(6,17,1,7,D[3]);f(6,23,3,1,T[2]);
        jewel(s?39:8,14,3,T)
      }
    });
    L(10,6,17,1,o);L(17,1,24,-4,o);L(24,-4,34,1,o);
    if(ritual){jewel(24,6,5,D);jewel(24,6,2,T)}
    else{
      // Crescent pin
      P(C[0],25,0,21,2,19,6,21,10,25,11,30,8,26,8,23,6,23,4);
      P(T[2],24,1,21,3,20,6,22,9,25,10,28,9,24,8,22,6,22,4);
      L(22,3,21,6,T[4]);L(21,6,24,9,T[3]);p(26,6,T[3]);p(27,5,W);
    }
    return;
  }
  if(id===100||id===101){
    // Tower helms enclose the brow and jaw. Both guards follow the same face opening.
    const solo=id===100,gem=ramp(solo?'#57b5d6':'#b885dc');
    P(o,6,18,6,12,10,7,15,4,21,2,26,2,32,4,37,7,41,12,41,18,
      36,22,33,18,30,17,26,18,24,20,23,20,21,18,17,17,14,18,11,22);
    pair((s,h,f,l)=>{
      // A rounded plate underneath the raised, crenellated front.
      h(D[1],7,17,7,12,11,7,17,4,21,3,24,3,24,18,20,16,15,16,11,18);
      h(C[1],8,14,10,9,15,6,21,3,23,3,23,13);
      h(C[3-s],11,11,14,6,21,3,18,9);
      l(14,7,20,4,C[4-s]);
      if(solo){
        h(o,7,14,5,3,11,8,15,8,18,3,21,11,20,14);
        h(C[1],8,13,6,5,11,9,16,9,18,6,20,12,17,13);
        h(C[3-s],7,7,11,10,16,10,18,6,17,12,9,12);
        l(7,6,11,9,T[3-s]);l(11,9,15,9,T[3-s]);f(9,11,4,1,C[2-s]);
      }else{
        h(o,7,14,6,6,12,9,16,2,19,7,21,12);
        h(C[1],8,13,7,8,12,10,16,4,19,10,17,12);
        h(C[3-s],8,9,12,11,16,4,16,9,13,12,9,12);
        l(12,10,16,4,T[3-s]);l(8,8,11,10,C[4-s]);
        f(16,8,1,3,D[2]);
      }
      // The brim dips at the temples and leaves one clear row above each eye.
      h(o,6,14,11,12,19,12,24,15,23,19,19,17,15,17,11,19,7,19);
      h(C[1],7,14,12,13,19,13,22,15,22,17,18,16,14,16,10,18,7,17);
      h(C[3-s],8,14,13,13,18,13,21,15,14,15,9,17);
      l(8,15,13,13,T[3-s]);f(13,13,5,1,T[3-s]);f(10,15,2,1,C[4-s]);
      // Articulated ear and cheek plates taper towards the shoulders.
      h(o,6,17,10,15,14,17,13,23,16,27,14,30,9,28,6,24);
      h(D[2],7,18,10,16,13,17,12,23,15,27,14,29,10,27,7,23);
      h(C[1],7,18,10,16,13,17,11,22,14,27,10,26,7,23);
      h(C[3-s],7,19,10,17,10,22,13,26,10,25,7,22);
      l(7,19,10,17,T[3-s]);l(8,20,8,22,C[4-s]);l(9,23,12,26,C[2]);
      l(10,27,13,28,T[2-s]);f(10,19,2,2,D[0]);f(10,19,1,1,T[3-s]);
    });
    P(o,19,10,20,4,23,1,24,1,27,4,28,10,30,12,24,20,23,20,17,12);
    P(C[1],20,11,21,4,23,2,24,2,26,4,27,11,29,12,24,19,23,19,18,12);
    P(C[3],21,10,22,4,24,2,23,10,19,12,23,18,20,14,19,12);
    L(22,5,23,3,T[4]);L(22,6,22,9,C[4]);L(25,4,25,8,D[2]);
    P(T[2],19,12,24,8,28,12,24,17,23,17);
    P(C[1],24,9,28,12,24,17);
    jewel(24,12,4,gem,D[0]);
    if(!solo){p(21,12,T[4]);p(26,12,T[4]);p(24,10,W)}
    return;
  }
  if(id===12||between(200,203)){
    const A=id===12?ramp('#9aaab8'):C;
    if(between(200,203)){
      P(o,20,1,24,-5,31,-8,39,-7,45,-3,48,3,43,1,43,4,38,0,32,-1,27,4);
      P(D[1],22,1,25,-4,31,-7,38,-6,44,-3,46,1,40,-1,42,2,36,-1,31,-2,26,3);
      P(D[2],24,0,26,-4,32,-7,38,-6,43,-3,36,-4,29,-2,26,2);
      L(27,-4,32,-6,D[4]);L(32,-6,39,-5,D[3]);L(30,-2,36,-4,D[3]);
    }
    P(o,7,19,7,10,11,4,17,0,24,-2,32,0,37,4,40,10,40,19,38,24,34,27,34,16,29,14,18,14,13,16,13,27,9,24);
    P(A[1],8,19,8,10,12,4,18,1,24,-1,31,1,36,4,39,10,39,19,37,24,35,25,35,15,30,12,18,12,12,15,12,25,10,23);
    P(A[2],9,12,11,6,19,1,25,0,32,2,36,6,37,11,28,9,19,9);
    P(A[3],10,11,14,5,21,1,27,1,22,4,18,9);
    L(13,6,19,2,A[4]);L(15,6,20,3,A[4]);L(26,1,31,2,A[3]);
    pair((s,h,f,l)=>{
      h(A[0],8,11,13,9,20,9,23,12,14,15,10,19);
      h(T[1],8,12,14,10,20,10,24,13,14,14,9,17);
      l(9,13,16,11,T[4-s]);l(16,11,21,11,T[3]);
      h(o,8,16,13,14,13,24,10,28,7,23);
      h(A[1],8,17,12,16,12,24,10,26,8,22);
      h(A[3-s],9,17,11,16,10,24,8,22);f(9,18,2,1,T[3]);f(9,20,1,2,A[4-s]);
      if(id===12){
        star(s?34:13,9,3,T);
      }else{
        for(const x of [14,18]){f(x,6,2,4,A[0]);f(x,6,1,3,D[1]);f(x+1,5,1,1,A[4-s])}
      }
    });
    P(o,20,0,24,-3,27,0,26,8,29,11,24,17,18,11,21,8);
    P(T[1],21,0,24,-2,26,0,25,9,28,11,24,16,20,11,22,8);
    P(T[3],22,0,24,-2,24,14,21,11,23,8);
    L(23,1,23,8,T[4]);
    jewel(24,11,3,id===12?M:D);
    return;
  }
  if(id===3){
    // Chased gold wire follows the hairline and dips to a small amethyst.
    const gold=['#543540','#865331','#c09251','#e6bf73','#fff0b1'];
    pair((s,h,f,l)=>{
      l(9,12,14,11,gold[0]);l(14,11,22,14,gold[0]);
      l(9,11,14,10,gold[3-s]);l(14,10,22,13,gold[3-s]);
      l(10,10,13,9,gold[1]);l(14,9,17,10,gold[2]);
      f(11,10,2,1,gold[4-s]);f(14,10,1,1,gold[4]);f(17,11,1,1,gold[4-s]);
      f(10,12,1,2,gold[2]);f(10,13,1,1,gold[4]);
      f(19,11,1,1,gold[2]);f(20,10,1,1,gold[3]);
    });
    b.stamp(20,10,'...ss.../..sHHs../.sHvvhs./sHvlbvhS/.shbavS./..ShhS../...ss...', {
      s:gold[0],S:gold[1],h:gold[2],H:gold[4],
      v:'#563675',a:'#8054ab',b:'#b483e0',l:'#f5deff'
    });
    return;
  }
  if(id===10||between(102,106)||between(213,215)){
    const cleric=between(213,215),A=id===10?ramp('#78a65e'):C;
    const B=T;
    const V=id===10?ramp('#57c7a1'):cleric?D:C;
    if(cleric){
      P(o,7,15,8,7,14,2,24,-6,33,1,39,6,40,15,33,17,24,14,15,17);
      P(A[1],8,14,9,7,15,2,24,-5,33,3,38,7,39,14,33,16,24,13,15,16);
      P(A[2],9,13,10,7,24,-4,36,6,37,13,24,10);
      P(A[3],10,10,13,6,23,-3,19,5,12,12);
      L(14,6,22,-1,A[4]);
      pair((s,h,f,l)=>{
        h(o,12,14,5,8,4,1,8,-3,8,4,17,9);
        h(B[2],12,13,6,7,5,2,7,0,7,5,16,10);
        l(6,5,11,10,B[4]);l(10,9,14,10,B[1]);
        l(12,7,22,-2,B[2]);l(13,7,22,-1,B[4-s]);
      });
    }
    if(id===102){
      pair((s,h,f,l)=>{
        h(o,14,15,7,12,3,6,1,-5,8,2,11,2,11,6,18,9);
        h(C[1],14,14,8,11,4,6,2,-3,8,4,10,4,10,7,17,10);
        h(C[2],11,12,6,7,3,0,7,5,9,5,9,8,15,10);
        h(T[2],11,12,5,7,3,0,6,5,10,9,15,11);
        l(4,3,6,7,T[4]);l(7,8,11,11,T[3]);
        h(o,12,9,13,3,18,7,19,1,23,5,22,12);
        h(C[2],13,9,14,5,19,9,20,4,22,7,21,11);l(15,7,17,9,T[2]);
      });
    }
    if(id===103){
      pair((s,h,f,l)=>{
        h(o,12,13,10,7,5,5,4,1,7,-1,8,3,10,4,9,-2,12,-5,13,4,16,2,16,-1,19,0,19,4,14,8,16,11);
        h(C[2],12,12,11,6,6,4,5,2,6,1,7,4,11,5,10,-2,11,-3,12,5,17,3,17,1,18,1,18,4,13,7,15,11);
        l(11,-2,12,7,T[2]);l(6,2,8,4,T[3]);l(13,6,17,4,T[3]);
        f(12,7,1,3,C[3]);f(6,0,2,2,T[4]);f(10,-3,2,1,T[4]);f(17,0,1,2,T[4]);
        jewel(s?28:19,8,3,T);
      });
    }
    if(id===104){
      pair((s,h,f,l)=>{
        h(o,17,10,9,1,0,-3,3,4,1,4,6,9,4,10,12,14);
        h(C[2],17,11,8,2,2,-1,5,5,3,5,8,10,6,10,12,13);
        h(T[2],15,10,8,3,2,-1,6,5,11,9);
        l(3,0,9,6,T[4]);l(5,6,11,10,T[3]);l(9,11,13,12,T[2]);
        h(o,21,12,14,0,21,4,23,0,24,12);
        h(C[2],21,10,16,2,21,6,23,3,23,11);l(17,3,21,7,T[3]);
      });
    }
    if(id===105){
      pair((s,h,f,l)=>{
        h(o,8,15,4,8,6,2,12,-3,16,1,16,5,19,3,21,9,17,13);
        h(D[2],9,14,5,8,7,3,12,-2,15,1,15,6,18,5,20,9,17,12);
        h(C[2],5,8,7,3,12,-2,11,6,9,13);
        h(C[3],11,6,12,-1,15,2,14,7);
        h(T[2],7,4,11,0,10,5,7,6);l(7,4,11,0,T[4]);l(6,8,9,10,C[1]);
        l(12,8,14,8,T[2]);f(16,7,2,2,C[3]);
      });
    }
    if(id===106){
      pair((s,h,f,l)=>{
        h(o,13,14,7,5,11,5,5,-4,18,2,15,4,21,11);
        h(C[2],14,13,9,6,14,6,8,-1,16,2,13,4,20,11);
        h(T[2],14,12,10,6,14,6,9,-1,15,2,12,4,17,10);
        l(10,1,14,3,T[4]);l(11,7,15,11,T[4]);f(19,6,2,1,C[2]);
      });
      P(o,20,9,23,-6,27,4,26,10);P(T[2],21,9,23,-3,26,4,25,10);L(23,-2,23,7,T[4]);
    }
    // Faceted circlet follows the brow, leaving the short bangs and eyes visible.
    P(o,8,11,14,9,18,10,23,12,29,10,34,9,39,11,38,15,33,14,23,17,14,14,9,15);
    P(A[1],9,11,14,10,24,13,33,10,38,11,37,14,33,13,24,16,14,13,10,14);
    pair((s,h,f,l)=>{
      h(A[2],9,12,14,10,23,13,22,15,15,12,10,13);
      l(9,11,14,10,B[3]);l(14,10,22,13,B[4-s]);
      l(14,13,22,16,B[2]);f(13,11,2,2,B[2]);f(13,11,1,1,W);
    });
    if(id===10){
      const V=ramp('#4c9359');
      pair((s,h,f,l)=>{
        leaf(s?35:12,12,s?42:5,5,A);leaf(s?30:17,11,s?34:13,2,V);
        leaf(s?28:19,13,s?35:12,7,A);leaf(s?33:14,14,s?41:6,10,V);
        f(16,10,2,2,T[2]);f(17,10,1,1,W)
      });
      leaf(23,12,29,2,A);leaf(24,13,18,5,V);
    }
    if(cleric){star(24,7,8,B);jewel(24,8,4,D,T[0])}
    else{jewel(24,11,5,V,B[0]);jewel(24,11,3,B,V[0]);if(id===106)star(24,11,3,T)}
    return;
  }
}
