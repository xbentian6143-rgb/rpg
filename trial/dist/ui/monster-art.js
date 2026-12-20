// The 52 transparent PNGs and their catalog are shared with the magic-circle game.
// Resolve stored names before drawing. Never recolor an enemy by its order in a wave.
const giftaleCreatures=(()=>{
 const cache=new Map();
 const byId=new Map(giftaleMonsterAssets.map(m=>[m.id,m]));
 function resolve(key){
  if(key==='ドラゴン')return byId.get('flame_dragon');
  return giftaleMonsterAssetByName.get(key)||byId.get(key)||
   giftaleMonsterAssetByName.get(endgameMonster(key)?.boss||monsterName(key));
 }
 // Max side, shadow half-width, ground offset and horizontal centre of the feet.
 // Chapter bosses keep their breadth. Keep little bodies small beside the adventurer.
 const sizes={
  slime:[78,31], goblin:[87,27,0,54], wolf:[93,36,-1,46], spider:[94,38],
  golem:[98,41], forest_lord:[96,42], fire_lizard:[94,36,-1,45],
  flame_soldier:[88,29], water_spirit:[82,21,7], sea_serpent:[88,32],
  sea_guardian:[99,39], thunder_bird:[96,25,5], storm_knight:[92,30,0,45],
  sky_dragon:[96,31,5], demon_knight:[88,29], phantom_warden:[86,24,6],
  skeleton_soldier:[86,28], arcane_soldier:[87,28], stone_sentinel:[88,31],
  ice_wolf:[94,37,-1,46], shadow_spider:[94,38], moon_bird:[93,24,6],
  black_knight:[91,30,0,46], forgotten_king:[90,29,5], star_wolf:[94,36,-1,46],
  astral_soldier:[87,28], tower_50:[98,36,0,45]
 };
 const dim=new Set(['spider','shadow_spider','black_knight','void_dragon','demon_knight','star_wolf','tower_70','phantom_warden','astral_colossus','astral_soldier']);
 function draw(m){
  if(cache.has(m.id))return cache.get(m.id);
  const [size,rx,lift=0,cx=50]=sizes[m.id]||[96,37];
  const w=Math.round(size*m.width/Math.max(m.width,m.height)),h=Math.round(size*m.height/Math.max(m.width,m.height));
  const x=(100-w)/2,y=Math.max(0,93-lift-h);
  const svg='<svg viewBox="0 0 100 100" aria-hidden="true" class="gt-beast'+(dim.has(m.id)?' gt-beast-dark':'')+'" data-monster="'+m.id+'" style="width:100%;max-height:130px">'+
   '<ellipse cx="'+cx+'" cy="91" rx="'+rx+'" ry="'+(lift>0?4:5.5)+'" fill="#070e1d" opacity="'+(lift>0 ? .48 : .72)+'"/>'+
   '<image href="media/monsters/'+m.file+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="xMidYMid meet" style="image-rendering:pixelated"/></svg>';
  cache.set(m.id,svg);return svg;
 }
 return {resolve,draw};
})();
