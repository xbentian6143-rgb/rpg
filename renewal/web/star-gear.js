// The town postman's satchel is sewn into the shirt sprite. The scarf and
// letter are separate pieces so the bag stays wearable with any held item.
function drawStarGear(b,kind,id){
 if(kind==='footwear'?id!=='#325d83':+id!==9201||!['hat','outfit','cape','held'].includes(kind))return false;
 const sun={
  '#':b.ink,
  // Olive twill, unbleached cotton, chestnut leather, iron and brick dye.
  '1':'#24292b','2':'#373e39','3':'#4b5345','4':'#656d55','5':'#7d866a','6':'#9ea183','7':'#b8b999',
  a:'#544345',b:'#877466',c:'#b79f85',d:'#d2bfa0',e:'#dfd2b7',f:'#f1e7ce',g:'#fff6df',
  h:'#251b24',i:'#422928',j:'#623831',k:'#805037',l:'#9b613d',m:'#b77a4f',n:'#d59766',
  p:'#4b4851',q:'#79767a',r:'#b2aba2',s:'#d7cdb8',
  t:'#46212b',u:'#6d2e2a',v:'#913e32',w:'#ae5139',x:'#c76949',y:'#de8560'
 };
 const shade={...sun,'6':'#868968','5':'#6a7157','4':'#535b46','3':'#444939',
   d:'#bdab91',e:'#ccb89d',f:'#dbcbac',g:'#ebdec0',k:'#6c4033',l:'#864d34',m:'#9c603d',n:'#b2774c'};
 const draw=(x,y,rows)=>b.stamp(x,y,rows,sun);
 function pair(x,y,rows){
  draw(x,y,rows);
  rows.forEach((row,i)=>b.stamp(48-x-row.length,y+i,[...row].reverse().join(''),shade));
 }
 if(kind==='hat'){
  // Low, slightly slouched crown. The cotton mail patch is stitched to
  // the band, just off centre above a short weathered leather visor.
  draw(5,-2,[
   '..............###########',
   '..........####56555555554####',
   '.......###5676655555444434454###',
   '.....##5666655555444344455544432##',
   '...##56665555444444344555444433332#',
   '..#56655554444444434444443333333221#',
   '.#55544444444443333444433333332221#',
   '.#54444444333332223333333222222111#',
   '.#4333333322222111222222111111111#',
   '..#322222211111111111111123333332#',
   '...#11111123333333444444443332221#',
   '...#34444444555555444333322211111#',
   '...#433333333322211111111hhhhiiiih#',
   '...#2222111111hhhhijjkkkllllkkjjjih#',
   '....#11hhijjkllmmmllkkkjjjjiiiiihhh#',
   '.....##hijkkkkjjjjiiiiihhhhhhhhh###',
   '.......#hhhhhhhhhhh######',
   '........###########'
  ]);
  draw(21,5,[
   '.iiiiiii.',
   'ibfffffbi',
   'ifbegebfi',
   'ieebbbeei',
   'iddcccbdi',
   '.iiiiiii.'
  ]);
 }else if(kind==='outfit'){
  // Soft collar, rolled cuffs, a tucked hem and a narrow belt.
  pair(7,30,[
   '......###########',
   '....##bcceefffdbi',
   '...#efdcdfggffedb',
   '..#efgfbefggffedc',
   '..#fggedbfggfedcb',
   '.#fgfeddceffedbfe',
   '#ffeedcbefedcbffd',
   '#eeedc#dfedcbfeed',
   '#edccd#eefedeeedc',
   '.#deed#defefeeedc',
   '.#edcb#cdeffeedcb',
   '#cbbba#bcdeeedcde',
   '#gfffd#cdddddccdb',
   '#eedec#bcbcccbccb',
   '#cddcb#hhhhhhhhhh',
   '######hikllkkkipr',
   '......hijjjjjjiqp',
   '......hhhhhhhhhhh'
  ]);
  draw(23,35,'bf/ce/bp/ce/cd/bp/cd/bc');
  // A shoulder strap cut on the diagonal, with a worn iron adjuster.
  draw(14,30,[
   '...............hh',
   '..............hmkh',
   '.............hmllih',
   '............hmlkih',
   '...........hmlkih',
   '..........hmlkih',
   '.........hqqkih',
   '........hrkqph',
   '.......hmpqph',
   '......hmlpih',
   '.....hmlkih',
   '....hmlkih',
   '...hmlkih',
   '..hmlkih'
  ]);
  draw(11,41,[
   '..hhhhhhhhhhh',
   '.hmnnmmmmlllkh',
   'hmmlmlllllkkjjh',
   'hmlklllllkkkjih',
   'hlkkkkjijjjjijh',
   'hikjjhqriiiijjh',
   'hjihihpqhhiijkh',
   'hkihkhkihkkijkh',
   'hklhkhjihkkijkh',
   'hklhkhhhkkjijjh',
   '.hklkkkkkjjijh',
   '..hjjjjjjjjih',
   '...hhhhhhhhh'
  ]);
 }else if(kind==='footwear'){
  // Work trousers tucked into lace-up boots, scuffed on the toes.
  pair(9,46,[
   '.....##########',
   '.....#34443321#',
   '.....#45443321#',
   '.....#44333221#',
   '.....#33443321#',
   '....#34333321#',
   '....#22222221#',
   '....#hhhhhihi#',
   '....#kcnnkiih#',
   '....#kiijkjih#',
   '...#jmdcjjjih#',
   '..#kliijkjjih#',
   '.#kmlcbkjjiii#',
   '#kmnmlkjjjjih#',
   '#lkjjjjiiiihh#',
   '#iiihhhhhhhih#',
   '##############'
  ]);
 }else if(kind==='cape'){
  // Two short ends, just visible past the left shoulder.
  draw(0,28,[
   '............#######.........#######',
   '..........##xwwwvvu#########vvvwwvu#',
   '........##xywxwvvuuuuuuuuuuuuuvvvvu#',
   '.......#yxwxxwvutttttttttttttuuuuu#',
   '.....##xwwwvvutt#############tttt#',
   '..###yxxwvvuut##',
   '.#xywwwvuuuvut#',
   '#xywvvuutvvwt#',
   '.#vuuuttvwwvt#',
   '.#utt#tvwwvut#',
   '..##.#vxwvut#',
   '....#wxwwvu#',
   '...#wxwwvuu#',
   '..#yxwwvuuu#',
   '...#wvuu##',
   '....####'
  ]);
  draw(9,30,'.ctxv/btvwu/twxvu/uvvut');
  draw(2,35,'n/m');
 }else if(kind==='held'){
  // Plain folded paper, held at the lower right beside the hand.
  draw(35,47,[
   '.#############',
   '#dffffffffffec#',
   '#ebeggggggfbcf#',
   '#efbcffffbcdef#',
   '#effdbvvbdeefe#',
   '#eeddwxxwdeeec#',
   '#edcbduuddbcdb#',
   '#dcdeeeeeedccb#',
   '#ccdddddddddcb#',
   '.#############'
  ]);
 }
 return true;
}
