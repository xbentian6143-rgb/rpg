// 風の便り. Two leaves and a tiny folded letter with no glow or flashes.
const postInk={i:'#573e36',d:'#966952',s:'#c4ad87',p:'#dfcfad',f:'#f3e6ca',
 r:'#a54d38',l:'#747a52',m:'#949963',h:'#b1b084',t:'#a17a4b',a:'#c79c5c'};
function letterIcon(){
 const b=pixelBrush();
 b.stamp(0,3,[
  'iiiiiiiiiiiii','iffffffffffsi','isffpppppfsdi','ipsffpppfsdpi',
  'ippdsfffsdppi','ipppdrrrdpppi','ippsdrrrdsppi','ipsdpppppdsdi',
  'isddddddddddi','iiiiiiiiiiiii'
 ],postInk);
 b.stamp(10,0,['....hh','.hmmml','hmmll.','lll...'],postInk);
 return b;
}
function drawLetterAura(b){
 b.layer('float');
 b.stamp(45,9,['.iiiiii','ifffpsi','ipsdspi','idsrrsi','iiiddi.'],postInk);
 b.stamp(-5,24,['hh...','.hmm.','.mml.','..lll','....l'],postInk);
 b.stamp(48,43,['...a','..aa','.aat','ttt.'],postInk);
}
