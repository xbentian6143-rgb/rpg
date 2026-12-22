// The shoe swatch identifies a whole pair. Keys for the two old slots must
// stay separate: #b58b53 is a mage's shoe and a different set's trousers.
const wardrobeSlots=(()=>{
 const starter='#344c78';
 const pairs=new Map(),legs=new Map();
 const isEarring=id=>[2,3,104,246,247,248,9101,9102].includes(Number(id));
 function register(legColor,shoeColor){
  if(!legColor||!shoeColor)throw Error('Incomplete footwear');
  if(pairs.has(shoeColor)&&pairs.get(shoeColor).legColor!==legColor)throw Error('Duplicate footwear '+shoeColor);
  pairs.set(shoeColor,{legColor,shoeColor});
  legs.set(legColor,shoeColor);
 }
 register(starter,starter);
 // The tower retained its original saved swatches. Raid gear used to
 // have boots alone, so use the matching armour colour for the trousers.
 for(const set of endgameLootSets)register(set.legacyColor||set.color,set.legacyDark||set.dark);
 function parts(name,items){
  const leg=items.find(p=>p[0]==='legColor'),shoe=items.find(p=>p[0]==='shoeColor');
  // A new one-piece boot has its own swatch and no legacy halves.
  const pair=items.find(p=>p[0]==='footwear');
  if(pair)register(pair[1],pair[1]);
  if(leg||shoe)register(leg?.[1],shoe?.[1]);
  return items.filter(p=>p[0]!=='legColor').map(p=>{
   if(p[0]==='shoeColor')return ['footwear',p[1],name+'の足元',...p.slice(3)];
   if(p[0]==='accessory'&&isEarring(p[1]))return ['earring',...p.slice(1)];
   return p;
  });
 }
 function choices(a){
  const oldShoe=pairs.has(a.shoeColor)?a.shoeColor:null;
  return [...new Set([a.footwear,oldShoe,legs.get(a.legColor)].filter(id=>id!==starter&&pairs.has(id)))];
 }
 function upgrade(a){
  const next={...a};
  next.footwear=choices(next)[0]||starter;
  delete next.legColor;
  delete next.shoeColor;
  if(isEarring(next.accessory)){
   next.earring=next.earring||Number(next.accessory);
   next.accessory=0;
  }
  next.earring??=0;
  return next;
 }
 return {starter,parts,colors:id=>pairs.get(id),isEarring,upgrade,choices};
})();
