function drawArcaneAura(b){
 const {layer,p,line,stamp}=b,deep='#806338',gold='#dcad58',light='#ffe5a0',white='#fff8e4',blue='#83cbe4';
 // An engraved magic circle underfoot, intentionally elliptical in perspective.
 const ell=(rx,ry,cy,color)=>{let last=null;for(let i=0;i<=48;i++){const a=i*Math.PI/24,x=Math.round(24+rx*Math.cos(a)),y=Math.round(cy+ry*Math.sin(a));if(last)line(last[0],last[1],x,y,color);last=[x,y]}};
 layer('base');ell(25,7,58,deep);ell(24,7,57,gold);ell(19,5,57,light);
 for(let i=0;i<6;i++){let a=(i*2+1)*Math.PI/6,x=Math.round(24+22*Math.cos(a)),y=Math.round(57+6*Math.sin(a));p(x,y,white)}
 for(const [x,y] of [[-3,47],[51,47],[0,25],[48,25]]){line(x-2,y,x,y-3,gold);line(x,y-3,x+2,y,gold);line(x+2,y,x,y+3,light);line(x,y+3,x-2,y,light);p(x,y,blue)}
 layer('float');for(const [x,y] of [[-4,32],[52,33],[7,12],[41,7]])stamp(x-1,y-1,'.a./aba/.a.',{a:gold,b:white});
 layer('spark');for(const [x,y] of [[0,17],[48,13],[2,41],[47,41],[10,64],[36,64]])p(x,y,light);
}
