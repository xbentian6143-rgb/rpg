// These studies live only in the read-only fitting room. No products, save
// values, or drops are created. IDs are local to this page.
const wardrobeFittings=(()=>{
 const art=new Map();
 const chapter=storyWardrobeSeries.find(s=>s.parts.some(([kind,id])=>kind==='outfit'&&id===35));
 function look(id,name,top,head,book,outfit,hat,cover,foil){
  art.set(id,{outfit,hat,held:b=>drawPixelHand(b,'held',7,{cover,foil})});
  const names={outfit:top,hat:head,held:book};
  return {name,source:'王立魔導院　試着限定',
   parts:chapter.parts.map(([kind,v,label])=>names[kind]?[kind,id,names[kind]]:[kind,v,label])};
 }
 const sets=[
  look(9101,'星詠みの大賢者','星詠みの法衣','月星の髪飾り','夜空の魔導書',drawAstralRobe,drawMoonPin,'#30429b'),
  look(9102,'白金の宮廷賢者','白金の礼装','白羽のティアラ','白金の魔導書',drawCourtRobe,drawCourtDiadem,'#f6e9d9','#7933ad'),
  look(9103,'禁書の守護者','守護者の長衣','封印の額当て','深碧の魔導書',drawWardenRobe,drawSealCirclet,'#10756f')
 ];
 return {art,sets};

function drawAstralRobe(b){
 const sun={
  '#':'#0c101f',a:'#19132f',b:'#2c1846',c:'#452365',d:'#592b84',
  e:'#7b3da5',f:'#b068d3',g:'#e296ed',
  n:'#211435',o:'#391952',p:'#552578',q:'#713492',r:'#9850b8',
  A:'#583347',B:'#946044',C:'#cb8848',D:'#e5b85c',E:'#ffdf83',F:'#fff3b6',
  W:'#fffde9',J:'#412164',K:'#8151ce',L:'#cd8afd',M:'#ffe2ff'
 };
 const shade={...sun,b:'#241438',c:'#381852',d:'#4b216e',e:'#602983',f:'#9748b7',g:'#d382e2',
  o:'#301640',p:'#481e64',q:'#692c88',r:'#9044ad',B:'#784a3f',C:'#ae6c42',D:'#d7984d',E:'#efc769',F:'#ffe79d'};
 function halves(x,y,rows){
  b.stamp(x,y,rows,sun);
  for(const [i,row] of rows.entries())b.stamp(48-x-row.length,y+i,[...row].reverse().join(''),shade);
 }
 // The midnight overgown opens to reveal a pleated violet lining.
 halves(7,36,[
  '.......#bbbbbbbbn',
  '.......#abccbdcbo',
  '.......#accdeecbo',
  '.......#acdeedboq',
  '.......#abcdcbopq',
  '.......#bcbbcBDbo',
  '.......#BBBCCBAan',
  '.......#aaaAAAAaa',
  '.......#adcBDBDaD',
  '.......#bdcCaCDab',
  '.......#cdeCaEDad',
  '.......#dedDaECad',
  '.......#eEcDaDbce',
  '.......#dcdDbDaeg',
  '......#dfEDbdDace',
  '....##deFEFDbDaad',
  '..##defdcEDcDCaa#',
  '.#DEEEEDDCbED#',
  '..#######FEEB#',
  '.........#####'
 ]);
 // Wide flared sleeves and embroidered cuffs end above the hands.
 halves(4,33,[
  '........#######',
  '......##opppoo#',
  '....##oppqoona#',
  '...#opqppoonna#',
  '...#pqqponnna#',
  '..#pqqpoonan#',
  '..#proonoop#',
  '.#oqpopppon#',
  '.#pqqqpooon#',
  '#pqrrqponnn#',
  '#qpponBABAA#',
  '#BDEEFFDDCB#',
  '.##########'
 ]);
 // Raised collar and the two lobes of the star mantle.
 halves(3,27,[
  '............######',
  '...........#FEEDCCB##',
  '......###..#CcabaaAAA',
  '.....#gfg###bDdoaaaca',
  '....#ffefgffeeBDnnnaa',
  '....#ddfffgffeeBCnnaa',
  '...#ececcddeffebEDnaa',
  '..#dedceeedccccbaDBna',
  '.#edddeeeeeeddcbaBDna',
  '#fdedecdefeeedcbBaDaa',
  '#EDedccdeeedcbBED#aCD',
  '#ACEDcbbbdcbBEDBa#Eoa',
  '.##BDEEEDDEDDCna#BDaa',
  '...##ABBBBBaa###',
  '.....########'
 ]);
 // Stitched stars over two scooped shoulder panels.
 halves(6,33,['.......E','...F...F','......FWF..E','..E....F','.....g.D..F']);
 // Four-pointed astral clasp with a cut amethyst.
 b.stamp(17,31,[
  '......##......',
  '.....#FE#.....',
  '.....#ED#.....',
  '....#EEFDb....',
  '...#EFMLKDB...',
  '.#FEFMMLLJDC#.',
  '#EFEMWLLKJDDC#',
  '.#BDDLKKJDCB#.',
  '...#CDJJDB#...',
  '....#FEDB#....',
  '.....#ED#.....',
  '.....#DC#.....',
  '......##......',
  '......DD......',
  '......EB......'
 ],sun);
}

function drawMoonPin(b){
 const gold={
  '#':b.ink,a:'#5a3042',b:'#975237',c:'#d0843c',d:'#f6b94a',
  e:'#ffe482',f:'#fff6bf',w:'#fffdea',
  i:'#1c1438',j:'#502378',k:'#8f40c4',l:'#d489ff',m:'#fff1ff'
 };
 // A fine chain over the fringe. A small spinel balances the off-centre moon.
 b.stamp(13,7,[
  '....................aa...',
  '................aabceeca.',
  '............aabcddebaadb.',
  '....aaaabbcdeebbaaa...ba.',
  'abccddedeebbaa....a...ca.',
  'dddebaaaaa....a...ce..da.',
  'aaa...........dc..a...ba.',
  '..............a.......ka.'
 ],gold);
 b.stamp(32,8,['..a..','.ada.','aemcb','.bka.','..d..'],gold);
 // Waxing moon with a violet lining and a bright four-pointed star.
 b.stamp(5,2,[
  '.......aaaa....',
  '.....acdeea....',
  '....aefda......',
  '...afeda..a....',
  '..afedb..aea...',
  '..aweca..afa...',
  '..afecaaeefeea.',
  '..aefdb..ada...',
  '..adeecb.aca...',
  '...cdefebb..aa.',
  '...abdeffeedca.',
  '....abcdddda...',
  '...aekaabaa....',
  '....ca.........',
  '....e..........',
  '....b..........'
 ],gold);
 b.stamp(15,10,['..a..','.ade.','aemkd','.dlj.','..c..','..e..'],gold);
}

function drawCourtRobe(b) {
  const {ink,stamp}=b;
  const light={
    '#':ink, a:'#373045',b:'#655974',c:'#9584a2',d:'#c6b4c9',
    e:'#ebdce1',f:'#fff5ea',g:'#fffdf3',
    k:'#492b35',l:'#81503a',m:'#b38146',n:'#dda951',o:'#ffce62',q:'#fff1aa',
    V:'#a241ce',A:'#211635',B:'#3c1d59',C:'#58337e',D:'#8953ac',E:'#c08ce0',F:'#f6dbff'
  };
  const shadow={...light,b:'#534961',c:'#817687',d:'#ac96b1',e:'#d8c3d4',f:'#f5e3e5',g:'#fff5df',
    m:'#976440',n:'#c08a45',o:'#edbd60',q:'#ffe396',C:'#4d296e',D:'#70378c',E:'#9364bf'};
  function pair(x,y,rows){
    const w=Math.max(...rows.map(a=>a.length));
    stamp(x,y,rows,light);
    stamp(48-x-w,y,rows.map(s=>[...s.padEnd(w,'.')].reverse().join('')),shadow);
  }
  // Violet doublet underneath two ivory panels with gilt piping and scrollwork.
  pair(10,29,[
    '......########',
    '.....#adcblnAA',
    '....#adeeflmAB',
    '....#cdfgfloAB',
    '....#cefgflnAB',
    '....#cefgflnAB',
    '....#cefgflnAB',
    '....#cefeflnBC',
    '....#cefgflnBC',
    '....#cnmflnABC',
    '....#dglfloBCD',
    '....#dfffloBCD',
    '....#monnloBCD',
    '....#ceefmnBCD',
    '....#dfefmqABC',
    '....#dfefmqBCD',
    '....#defnmqBCD',
    '....#dgmfmqABC',
    '...#defgeloBCD',
    '..#efgmnfloBCD',
    '.#dfgfgnfloBCA',
    '#dfnffmnfloBDA',
    '#elmonmgfmoBCA',
    '#noqoonmmol###',
    '.####onqqol#..',
    '.....######...'
  ]);
  // Satin sleeves, jewelled cuffs and gilt-fringed epaulettes.
  pair(5,34,[
    '..#########',
    '..#eccdeemm#',
    '..#efedmno#',
    '..#mloqola#',
    '..#mbbbbm#',
    '..#mmnnqn#',
    '..#llmlka#',
    '.#efgdfec#',
    '.#ffdffdb#',
    '.#dccdcbk#',
    '#loqfqonm#',
    '#ooqmqqom#',
    '.#########'
  ]);
  // Layers of overlapping white feathers.
  pair(3,27,[
    '.......##.#####',
    '......#ff#ggeed##',
    '...###gffcddgeeb##',
    '..#efffgfeccdefedl#',
    '...#cdgggggfgfecln#',
    '.##efgggfedcfggenmk',
    '#fgffedcdgfffcdfalk',
    '##cggdcffgfecggcdff#',
    '.#ggdcfgfecdfggbcff#',
    '#gfecffdccfgfdb#bdb#',
    '#ecbfedbcfecbb###',
    '#cbbedcbccblmk',
    '.#b#bbabkmno#',
    '..##moqqomk##'
  ]);
  // High collar, brooch and diamond clasps.
  stamp(17,30,[
    'knmlkAAAAlmnmk',
    'klonmAAABmolmk',
    'nmkkmnqqomklmn',
    'oqokqAFDBmnqon',
    'mllmoFEDBanlml',
    '...moCCVAmk...',
    '...klnBVmlk...',
    '....lnqonl....',
    '.....kmmk.....'
  ],light);
  for (const y of [39,44]) stamp(22,y,['.qo.','qDCn','nCAm','.ml.'],light);
}

function drawCourtDiadem(b){
 const light={
  '#':b.ink,k:'#473044',l:'#8a5035',m:'#bd803d',n:'#e5ac4d',o:'#ffd873',q:'#fff4b7',
  b:'#8b789c',c:'#bdaecb',d:'#e0d4e2',e:'#f7e9e5',f:'#fffdf3',
  B:'#4d236e',C:'#7933ad',D:'#af59de',E:'#d79bff',F:'#fff2ff'
 };
 const shade={...light,b:'#786882',c:'#ad99b9',d:'#cdbfd6',e:'#e9dae2',f:'#fff4e9',
   m:'#a96939',n:'#cf8d44',o:'#f4bd5a',q:'#ffec99'};
 function pair(x,y,rows){
   const w=Math.max(...rows.map(s=>s.length));
   b.stamp(x,y,rows,light);
   b.stamp(48-x-w,y,rows.map(s=>[...s.padEnd(w,'.')].reverse().join('')),shade);
 }
 // Two low arcs of polished gold.
 pair(9,8,[
  '....kkkkkk',
  '..kmoqfoonk',
  '.knomllmmqonoqn',
  '.mlk....llmoomm',
  '.k........kllkk'
 ]);
 // Three overlapping plumes on each temple.
 pair(2,4,[
  '..##',
  '..#f###',
  '..#defe##',
  '###cdefef#',
  '#ffbbceeff#',
  '.#efffbdef#',
  '.##ceffdb#',
  '..#fbbddb#',
  '...#ffec#',
  '....#bc#',
  '.....##'
 ]);
 pair(8,10,[
  '...m',
  '..momk',
  '.mqfok',
  '..nmkk',
  '..m',
  '..o'
 ]);
 // Faceted amethyst in a narrow bezel.
 b.stamp(20,8,[
  '...kk...',
  '..koqk..',
  '.kqEDok.',
  'kqFEBCnk',
  'lnDCBBml',
  '.moBCnk.',
  '..knok..',
  '...ml...'
 ],light);
}

// The keeper's robe. A wing collar, bell sleeves and an eye of malachite.
function drawWardenRobe(b){
 const sun={
 '#':'#0c0e1f', k:'#11142b',a:'#1c223b',b:'#2d3757',c:'#3f5073',d:'#677da2',e:'#a8bbdb',
 K:'#091929',s:'#0d3347',t:'#0f5062',u:'#177386',v:'#169a9d',w:'#4bdbce',x:'#a0fff1',z:'#f7fff0',
 Z:'#4e2c34',F:'#94522d',G:'#c78038',H:'#f4b951',I:'#ffe08b',J:'#fff8d2'};
 const shade={...sun,b:'#252940',c:'#374365',d:'#475f85',e:'#7d94ba',s:'#0a2838',t:'#113e53',u:'#12596a',v:'#0f7c82',w:'#26c3b2',x:'#97ebdb',G:'#b06e35',H:'#df9236',I:'#f7c366',J:'#ffe59d'};
 function pair(x,y,rows) {
  b.stamp(x,y,rows,sun);
  rows.forEach((row,i)=>b.stamp(48-x-row.length,y+i,[Array.from(row).reverse().join('')],shade));
 }
 // Main body and side pleats
 pair(10,29,[
 '....##########',
 '...#baaaaaaaak',
 '...#dcbaabbbbk',
 '...#ccbaakkkkk',
 '...#bbbaakksst',
 '...#aaakkaasst',
 '...#aaakbbakst',
 '...#aaakkbaass',
 '...#abaakbaaks',
 '...#abbakbaaks',
 '...#abcbkbaaks',
 '...#abbbaakksu',
 '...#kabbaakHst',
 '...#aabcbaGHst',
 '...#aabbcaHGst',
 '...#kabcbkIFst',
 '...#kacbbkIFst',
 '...#abdba#HGst',
 '..#kabdba#HGu',
 '..#kaccbaFHGt',
 '.#kaGcbbaHGFt',
 '.#aGHGbakHGZt',
 '#GHFFGHHHHF#t',
 '###aba#ZFF##t',
 '...######...t'
 ]);
 // A pointed front panel
 pair(19,39,[
 'Ftssu','GHttu','GHIut','HGHIu','HFuIH',
 'HGuuv','HFuvI','HFuvH','HFtuv','HGtuH','HGtIH',
 'HGIuu','HIFtv','HGFuH','ZHHtI','#ZFHI','..#ZF']);
 // Long sleeves with illuminated lining
 pair(2,32,[
 '........#####',
 '.......#ccbbba',
 '......#baaabba',
 '.....#baaa#kaa',
 '.....#cabba#kk',
 '.....#cbaba#k',
 '....#dcbaab#k',
 '....#dcbbIG#k',
 '...#bdcIHZak#',
 '...#cIHFcba#k',
 '..#dIbcbbba#k',
 '..#dcbdcbaGH#',
 '.#dcbaGIHIFF#',
 '.#cbIIHF###kk',
 '#GIIF#Kssst##',
 '#FF#Kst##....',
 '#Kksuvw#.....',
 '.#tuvw#......',
 '..#uvx#......',
 '...#u#.......',
 '....#........'
 ]);
 // Rounded dark folds just under the collar
 pair(4,30,[
 '.......######',
 '.....##cbbbbb#',
 '....#bdecdcbba#',
 '...#cdedcbbbaa#',
 '..#ccdcbbbaaak#',
 '.#bccbccbaakkH#',
 '#IHccbaaakFGHI#',
 '#FGHIIHHGHHFF#',
 '.##FFFZZZ###..'
 ]);
 // Gold edged flaring collar, under the hair
 pair(2,26,[
 '..........############',
 '.......###HHIIIIHGGGGF',
 '....###IIHwvvuutttsKKs',
 '.###IHtwvuwvuutttsKKks',
 '#IHGttuvwxwvuutssKKkas',
 '#ZGHIIHtuwxwvtssKkkabs',
 '..##FFIHHGtuxvtsKaabbc',
 '.....###GIHHvwuKabbcdk',
 '........##FHItwKackkaa',
 '..........#ZIHskkkkaaa',
 '...........#GIHkkaaabb',
 '............#GIHkkkaaa'
 ]);
 // A turquoise cabochon in a golden setting
 b.stamp(15,30,[
 '........II........',
 '...G...#JHG...H...',
 '....I.ZGHHGZ.I....',
 '.....GHIIIHHG.....',
 '..ZGIJFstvsFGHGZ..',
 '.IJHGKuwxxvuKFGHH.',
 'HHFskKwxzuvtKksFHJ',
 '.FGGHKvuuvutKGIHF.',
 '...FGIHtvutGIHF...',
 '..G..ZFHHIHGZ..G..',
 '......#GHIG#......',
 '.......#IH#.......',
 '........HF........'
 ],sun);
}

function drawSealCirclet(b){
 const sun={
  '#':b.ink,a:'#1c223b',b:'#2d3757',c:'#3f5073',d:'#677da2',
  Z:'#4e2c34',F:'#94522d',G:'#c78038',H:'#f4b951',I:'#ffe08b',J:'#fff8d2',
  s:'#0d3347',t:'#0f5062',u:'#177386',v:'#169a9d',w:'#4bdbce',x:'#a0fff1',z:'#f7fff0'
 };
 const shade={...sun,b:'#252940',c:'#374365',d:'#475f85',G:'#b06e35',H:'#df9236',I:'#f7c366',J:'#ffe59d'};
 // The swept temples repeat the robe's gilt-edged collar.
 const band=[
   '..###',
   '..#IH####',
   '..#FJIHHI###',
   '.##bccddcIHH#',
   '.#bGwGbaabdG',
   '#IHFGHGbaaab',
   '#F#ZZ#FIHHIG',
   '.#....##ZZFF'
 ];
 b.stamp(8,7,band,sun);
 band.forEach((r,i)=>b.stamp(40-r.length,7+i,[[...r].reverse().join('')],shade));
 // A malachite eye set into a lozenge of blue steel.
 b.stamp(18,7,[
  '.....##.....',
  '....#IH#....',
  '...#IJHG#...',
  '..#GHsvGH#..',
  '.#HFuwxvFG#.',
  'GIHuwzvutFHG',
  '.#FItuvuGF#.',
  '..#FGIHGF#..',
  '...##HG##...',
  '.....ZZ.....'
 ],sun);
}
})();
