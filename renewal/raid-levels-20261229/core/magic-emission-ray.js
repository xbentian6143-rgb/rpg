/* Shared line-of-sight for emitted magic in exploration and sparring.
   A ray grazing the boundary of two tiles is blocked only if both tiles
   are blocked. This avoids choosing a different side after a rotation. */
(function(root){
'use strict';
function nearestTiles(numerator,denominator){
 const lower=Math.floor(numerator/denominator),remainder=numerator-lower*denominator;
 if(remainder*2===denominator)return [lower,lower+1];
 return [remainder*2<denominator?lower:lower+1];
}
function emissionClearRay(from,to,blocked,includeTarget=true){
 const dx=to.x-from.x,dy=to.y-from.y,n=Math.max(Math.abs(dx),Math.abs(dy));
 for(let i=1;i<=(includeTarget?n:n-1);i++){
  const xs=nearestTiles(from.x*n+dx*i,n),ys=nearestTiles(from.y*n+dy*i,n);
  if(xs.every(x=>ys.every(y=>blocked(x,y))))return false;
 }
 return true;
}
if(typeof module==='object'&&module.exports)module.exports=emissionClearRay;
else root.giftaleEmissionClearRay=emissionClearRay;
})(globalThis);
