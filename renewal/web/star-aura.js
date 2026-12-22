// 星の渡り鳥 — the compact icon and the larger flock share a wing pattern.
const starBirdInk={d:'#183864',s:'#13889d',t:'#20c7c1',a:'#85fcec',i:'#d9fffa',w:'#fffef1',g:'#ffe27e',h:'#ea9b43',x:'#fff5bf'};
function leadingBird(stamp,x,y){
 stamp(x,y,[
  '..........w.',
  '.....a..awi.',
  '....ia.awi..',
  '....itawit..',
  '....atwis...',
  '.gwwswis....',
  'ggdiwwt.....',
  '...gwwiad...',
  '....xwwiia..',
  '....tsgiwwia',
  '.....stawtta',
  '......stiw..',
  '.......stai.',
  '..........ta'
 ],starBirdInk);
}
function starBirdIcon(){
 const b=pixelBrush();
 leadingBird(b.stamp,0,0);
 b.stamp(0,0,'.g./gwg/.h.',starBirdInk);
 b.stamp(11,4,'.g./gwg/.h.',starBirdInk);
 b.stamp(-1,10,'..g../.gxg./gxwxg/.gxg./..h..',starBirdInk);
 return b;
}
function drawStarBirdAura(b){
 const {layer,stamp,p,line}=b,ink=starBirdInk;
 function thread(c,points){
  for(let i=1;i<points.length;i++)line(...points[i-1],...points[i],ink[c]);
 }
 layer('base');
 thread('t',[[50,7],[53,15],[53,22],[51,29],[47,36],[42,42]]);
 thread('a',[[49,7],[52,15],[52,20]]);
 thread('s',[[53,26],[51,32],[47,39],[42,44]]);
 thread('t',[[-5,26],[-6,32],[-4,40],[0,47],[5,52],[10,55]]);
 thread('a',[[-4,26],[-5,32],[-4,36]]);
 thread('s',[[-5,40],[-4,44],[1,51],[7,56]]);
 layer('flicker');
 thread('g',[[47,11],[49,16],[49,21],[48,24]]);
 thread('h',[[47,27],[45,31]]);
 thread('g',[[-2,30],[-2,34],[0,41]]);
 thread('h',[[2,44],[5,47]]);
 stamp(43,46,'..h../..g../.gxg./gxwxg/.gxg./..g../..h..',ink);
 stamp(-6,1,'..h../..g../.gxg./gxwxg/.gxg./..g../..h..',ink);
 layer('spark');
 for(const [x,y] of [[38,-6],[11,0],[-3,11],[44,22],[52,40],[42,56],[4,37],[-4,51],[6,61]])stamp(x-1,y-1,'.g./gwg/.h.',ink);
 for(const [x,y] of [[32,-6],[7,7],[0,1],[-7,16],[54,10],[44,15],[54,31],[42,35],[49,45],[40,46],[46,54],[39,60],[5,32],[-7,44],[-1,55],[8,58],[13,65]])p(x,y,ink.a);
 layer('float');
 leadingBird(stamp,43,-6);
 stamp(-7,14,[
  '.w..........',
  '.iwa........',
  '.siwia......',
  '..tiwwa.....',
  '..stiwi.....',
  'a..stiwa....',
  'iia.dtiw....',
  '.aiwastiwwg.',
  '..siwatwidgg',
  '...taiwwx...',
  '..aiwwgs....',
  '.awwiatd....',
  'aiwitsd.....',
  'att.s.......',
  '..a.........'
 ],ink);
}
