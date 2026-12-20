// Equipment shares the avatar's upper-left key light. Work in source pixels, after
// the shop's dye substitutions, so a recolor has the same facets as the original.
const giftaleGearLight=(()=>{
 const cache=new Map(),outline='#292631';
 function tint(hex,light){
  const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  // Warm lit edges, cooler folds. Keep enough contrast on white and dark fabrics.
  return '#'+rgb.map((n,i)=>{
   const v=light?n+Math.max(0,[255,250,237][i]-n)*.24+6:n*.735+[2,3,7][i];
   return Math.min(255,Math.round(v)).toString(16).padStart(2,'0');
  }).join('');
 }
 // Intersect each row through the pixel centre. No SVG filter/clip IDs to collide
 // when an inventory grid, a portrait and battle pieces share the same document.
 function rows(poly,visit){
  const ys=poly.map(p=>p[1]),top=Math.min(...ys),bottom=Math.max(...ys);
  for(let y=top;y<bottom;y++){
   const cut=y+.5,xs=[];
   let a=poly[poly.length-1];
   for(const b of poly){
    if((a[1]>cut)!==(b[1]>cut))xs.push(Math.ceil(a[0]+(b[0]-a[0])*(cut-a[1])/(b[1]-a[1])-.5));
    a=b;
   }
   xs.sort((a,b)=>a-b);
   for(let i=1;i<xs.length;i+=2)if(xs[i]>xs[i-1])visit(y,xs[i-1],xs[i],y-top,bottom-top);
  }
 }
 function shade(kind,face,color,soft){
  if(!/^#[a-f\d]{6}$/i.test(color)||color===outline||color==='#322c29'||color==='#302a2a')return '';
  const key=[kind,face,color,soft].join('/');
  if(cache.has(key))return cache.get(key);
  const parts=face.split(' ').map(p=>p.split(',').map(Number)), beams=[],folds=[];
  const xs=parts.map(p=>p[0]),width=Math.max(...xs)-Math.min(...xs);
  function stripe(bands,x,y,w){
   if(w<=0)return;
   const prev=bands[bands.length-1];
   if(prev&&prev.x===x&&prev.w===w&&prev.y+prev.h===y)prev.h++;
   else bands.push({x,y,w,h:1});
  }
  rows(parts,(y,left,right,dy,h)=>{
   const w=right-left;
   if(h===1&&w<4||w===1&&h<3)return;
   let hi=0,lo=0;
   if(kind==='cape'&&width>=22){
    // Vertical pleats fan out towards the hem, leaving the centre in shadow.
    const k=dy/h;
    hi=Math.max(1,Math.round(w*(.10+.045*k)));
    lo=Math.round(w*(.18+.065*k));
    if(dy>=h-2){lo=w;hi=0}
    else if(w>20&&k>.15)stripe(folds,left+Math.floor(w*.24),y,Math.round(k*3));
   }else if(kind==='hat'&&width>=14&&h>=5){
    const k=dy/h;
    if(k>.79){lo=Math.ceil(w*.65);hi=0}
    else{
     lo=Math.round(w*(.2+.15*k));
     if(k<.57&&k>.04&&w>=5)stripe(beams,left+Math.floor(w*.11),y,Math.max(2,Math.floor(w*.23)));
    }
   }else if(kind==='held'&&h>width*2){
    // Staff shaft, blade bevel or long hilt.
    if(w<2){if(dy>=h*.7)lo=1;else if(dy<h*.19)hi=1}
    else{lo=Math.ceil(w*.34);if(w>=3&&dy<h*.70)hi=1}
   }else if(h<=2||w===1){
    if(h===2&&dy===1)lo=Math.ceil(w*.67);
    else if(w>=3){hi=Math.ceil(w*.29);lo=Math.floor(w*.29)}
    else if(!dy)hi=1;else if(dy===h-1)lo=1;
   }else{
    // Cut stones, metallic trim and raised patches.
    if(dy===h-1){lo=w}
    else{
     lo=Math.min(w-1,Math.round(w*(dy/h>.55?.38:.24)));
     if(dy<=Math.floor(h*.31))hi=Math.max(1,Math.floor(w*(dy===0?.72:.37)));
    }
   }
   lo=Math.min(w,lo);hi=Math.min(w-lo,hi);
   stripe(beams,left,y,hi);stripe(folds,right-lo,y,lo);
  });
  const paint=(runs,l)=>runs.length?'<path fill="'+tint(color,l)+'" d="'+runs.map(({x,y,w,h})=>'M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'Z').join('')+'"/>':'';
  let result=paint(folds,false)+paint(beams,true);
  if(result&&soft)result='<g opacity=".56">'+result+'</g>';
  if(cache.size>=2048)cache.clear();
  cache.set(key,result);return result;
 }
 function layer(kind,rawR,rawP,v,soft,skin){
  const R=(x,y,w,h,color)=>{
   rawR(x,y,w,h,color);
   if(color!==skin)v.push(shade(kind,x+','+y+' '+(x+w)+','+y+' '+(x+w)+','+(y+h)+' '+x+','+(y+h),color,soft));
  };
  const P=(pts,color)=>{
   rawP(pts,color);
   if(color!==skin)v.push(shade(kind,pts,color,soft));
  };
  return {R,P};
 }
 function aura(content){
  // The shadow travels with each animated spark and ring, including paths drawn
  // directly rather than through R/P. Preserve the original luminous centres.
  return '<g transform="translate(1 1)" opacity=".57">'+content.replace(/(fill|stroke)="#[0-9a-f]{3,8}"/gi,'$1="#242040"')+'</g>'+content;
 }
 return {layer,aura};
})();
