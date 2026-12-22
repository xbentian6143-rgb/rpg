// 星渡りの使者. Both the inventory icons and the layered character use this brush.
function drawStarGear(b,kind,id){
 if(kind==='footwear'?id!=='#325d83':+id!==9201||!['hat','outfit','cape','held'].includes(kind))return false;
 const day={
  '#':b.ink, '1':'#151a37','2':'#1b2a54','3':'#234177','4':'#325d98','5':'#5283bd','6':'#82b9db',
  a:'#0c4058',b:'#116879',c:'#14a1a7',d:'#41d2c5',e:'#b3ffdf',
  f:'#352031',g:'#603338',h:'#954a32',i:'#bd6a3b',j:'#e99a55',
  k:'#794723',l:'#c58a38',m:'#f4c963',n:'#fff4ab',
  o:'#384973',p:'#738db6',q:'#adcee0',r:'#e0f2ef',s:'#fffef2',
  u:'#8a2341',v:'#dc4050',w:'#ff7a65'
 };
 const dusk={...day,2:'#192340',3:'#213361',4:'#2c4b7c',5:'#446ba6',6:'#739aca',
  c:'#118791',d:'#2db2ae',e:'#79e5dd',r:'#ccdfeb',s:'#effbf5',n:'#ffde85',m:'#dba447',l:'#a46737'};
 const patch=(x,y,rows)=>b.stamp(x,y,rows,day);
 function pair(x,y,lines){
  lines.forEach((row,i)=>{
   b.stamp(x,y+i,[row],day);
   b.stamp(48-x-row.length,y+i,[[...row].reverse().join('')],dusk);
  });
 }
 if(kind==='hat'){
  // Sloped cap, a gilt visor, and the seal at the base of the flight feather.
  pair(5,-3,[
   '...........########','........###56665555','......##55665555555',
   '....##5566555554444','...#455555554444444','..#4555554444444444',
   '..#4444444443333333','.#34444433333333333','.#33333333332222222',
   '.#22222222221111111','..#1111111111111111','..#kllmmmmmnnnnnnnn',
   '...#1kkllllmmmmmmmm','....#11111111111111','....#12344444444444',
   '...#344555555444444','..#4566665555444433','..#2223333333333333',
   '...#kllmmmmmmmmllll','....###############'
  ]);
  patch(3,-5,[
   '###.............','#ss##...........','.#sss##.........',
   '.#rssss##.......','..#rrssss##.....','##oqrrsssrr#....',
   '#srrqqrrsqr#....','.#rrsrqrrrqq#...','..#qqrrqqqpq#...',
   '...##pqqrrqp#...','....#srqqppp#...','.....#qqqppo#...',
   '......###oo#....'
  ]);
  patch(10,3,'...###.../..#mnm#../..#mnm#../##lnsnl##/#mnnssnm#/##lnsnl##/..#mlm#../..#mlm#../...###...');
  patch(34,7,'#lml#/#mnm#/#klk#/.###.');
 }else if(kind==='outfit'){
  pair(7,30,[
   '......###########','.....#44#3322#rqq','....#5664#443#rsr',
   '...#56554#654#rsr','..#lmnnml#654#nmm','..#344332#444#ljl',
   '.#455443#4544#qrr','.#554333#3444#orr','.#443322#3444#mnm',
   '.#333432#3443#llk','.#344432#3443#qrr','#3444432#3443#pqq',
   '#2333321#3443#llk','#lmmnmlk#2222#kkl','#1kkkk21#fffffklm',
   '#########ghhigkmm','........#fffffklm','........#3443#111',
   '.......#345543#22','.......#344433#11','.......#lmmmmkl##',
   '.......#122211#..','........######...'
  ]);
  // An oilskin satchel on the left hip. The dark edge sits under its strap.
  for(let i=0;i<17;i++){
   const x=30-i,y=30+i;
   patch(x-1,y,'#gjihf#');
  }
  patch(24,36,'kmmmmk/kmhigk/kngigk/kllmlk');
  patch(11,43,[
   '..##########.','.#gijjjjiihg#','#ijjjjiiiihhg','#jiiiiiihhhhg',
   '#hiihmnmlhhgf','#ghhgnmmkgggf','#fggglmklfff#','#hiiifmlfghg#',
   '#hhigfffghhg#','#ghhgggghggg#','.#ggggggggf#.','..#########..'
  ]);
  pair(12,29,[
   '.####.......','#deee#######','#cddddeeeecc','.#bccdddddcc',
   '..##abbccccb','....###aabbb','.......#####'
  ]);
  patch(21,32,'..ll../.lmml./lmnnml/klnmlk/.kllk./..kk..');
 }else if(kind==='footwear'){
  // A split gaiter with white feathers and an amber ankle buckle.
  pair(9,46,[
   '.....##########','.....#344443332','.....#234433222','.....#344332221',
   '.....#23332221#','....#344333211#','....#mnnmmllk#','...##12222221#',
   '..#rsq4455432#','..#prrq455432#','...#pqrlml332#','..#4455mnm432#',
   '.#566654l4332#','#455544443322#','#llmmmmllllkk#','#121222222111#',
   '##############'
  ]);
 }else if(kind==='cape'){
  // Two independently curving tails, drawn behind the wearer's arms.
  const {poly}=b;
  const shape=(c,...xy)=>poly(day[c],...xy);
  shape('#',26,32,15,26,9,27,5,33,0,35,-6,32,-3,40,-7,43,0,44,9,42,17,38,24,39);
  shape('b',21,32,15,27,10,28,6,34,0,36,-4,34,-1,40,-4,42,0,43,8,41,17,36,21,37);
  shape('d',16,29,10,28,6,34,0,36,-3,35,-1,38,5,38,10,34);
  shape('e',13,29,10,29,7,34,4,36,8,35);
  shape('c',2,40,8,39,14,33,17,33,9,40,0,42);
  shape('m',0,36,1,36,4,41,3,41);
  shape('#',14,33,8,38,6,45,1,49,-5,50,-1,54,-4,59,4,57,11,53,17,45,22,35);
  shape('a',14,35,9,39,7,46,1,50,-3,51,1,54,-1,57,4,56,10,52,16,44,20,36);
  shape('c',13,36,9,39,7,46,1,50,-2,51,1,53,6,51,10,46);
  shape('d',8,43,7,46,1,50,-2,51,2,51,8,47);
  shape('b',14,41,8,50,1,55,1,56,9,52);
  shape('m',1,50,2,50,5,55,4,55);
  patch(3,49,'.m./mnm/.l.');
 }else if(kind==='held'){
  // A folded letter. The right wing clears the hand and the front seal.
  patch(39,35,[
   '..........###','........##ss#','......##ssr#.',
   '....##sssrr#.', '...#ssssrq#..','..#rssrqpo##.',
   '.#rrrqqrrrs#.', '.#rqqqrrrq#..','.#qpqqqq##...',
   '.#oqrrr#.....','..#pqq#......'
  ]);
  patch(32,45,[
   '.###############.','#lnnnnnnnnnnnnml#','#rposssssssssopr#',
   '#qsrposssssoprsq#','#qsssrpoooprsssq#','#qssqrguvugrqssq#',
   '#qsqrgvwvvgrrqsq#','#qqrrguvvugrrrqq#','#qrrrsuggusrrrqq#',
   '#nnnnnnmmmmmmlll#','.###############.'
  ]);
 }
 return true;
}
