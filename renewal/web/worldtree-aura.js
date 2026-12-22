// 世界樹の木漏れ日. Broken sunbeams pour through the canopy from the upper
// right. Keep the veins and tips opaque, even when the pollen fades.
function drawWorldTreeAura(b){
 const {layer,stamp,p,line}=b;
 const leaves={d:'#37604f',s:'#548561',m:'#80b776',a:'#b5d98c',h:'#e4eda7',
   v:'#fff1ae',t:'#98834c',g:'#d6c571',w:'#fff7c4'};
 layer('base');
 // Offset the short shafts instead of framing the character symmetrically.
 for(const [x,y,n] of [[12,-5,9],[14,-1,4],[53,12,10],[51,22,4],[1,32,7]]){
  line(x-1,y+1,x-n,y+n,'#85925c');
  if(n>4)line(x-2,y+1,x-n+2,y+n-3,leaves.g);
  p(x,y,leaves.m);
 }
 for(const [x,y] of [[4,57],[39,59],[46,49]]){
  stamp(x,y,'....ahg/..aamm./.msmd../d......',leaves);
 }
 layer('float');
 // Independent hand-drawn silhouettes, lit along their sunward edges.
 stamp(41,-4,[
   '.....ahh','...ahhva','..ahavms','.amavmms',
   '.mavmms.','.svmms..','.gssd...','t.......'
 ],leaves);
 stamp(-6,12,[
   'haaa....','.hvhha..','.mavama.','..mmvms.',
   '...ssvg.','.....ddt'
 ],leaves);
 stamp(45,32,[
   '......ahh','..ahhhvms','.amavvms.','..gvssd..','.t.......'
 ],leaves);
 stamp(-3,46,[
   '..a....','.hva...','.mhhm..','..mvms.','...svg.','.....t.'
 ],leaves);
 layer('flicker');
 for(const [x,y] of [[7,-1],[47,17],[-3,35],[41,55]])stamp(x,y,'.w/wg',leaves);
 layer('spark');
 for(const [x,y] of [[1,7],[44,29],[7,49]])stamp(x-1,y-1,'.g./gwg/.g.',leaves);
 for(const [x,y] of [[18,-5],[36,-1],[-4,4],[54,10],[-3,23],[1,26],[53,43],[46,57],[5,42],[3,60],[32,65],[15,63]])p(x,y,leaves.w);
}
