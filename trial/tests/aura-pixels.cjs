// All artwork comes from the real wardrobe. No player data or DOM is needed.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const read=file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8');
const context=vm.createContext({window:{addEventListener(){}}});
for(const file of ['equipment.html','index.html']){
 const page=read(file);
 assert.ok(page.includes('ui/aura-art.js')&&page.indexOf('ui/aura-art.js')<page.indexOf('ui/avatars.js'));
 assert.ok(page.includes('ui/aura.css'));
}
for(const [,file] of read('equipment.html').matchAll(/<script src="([\w/-]+\.js)/g)){
 if(file==='ui/equipment.js')break;
 vm.runInContext(read(file),context,{filename:file});
}
const {hero,ids,render,part,draw,series,sets}=vm.runInContext(`({
 hero:storyWardrobeDefault(avatarData(8573)),ids:giftaleAuraCatalog().map(([id])=>id).slice(1),
 render:avatarSVG,part:giftaleCostume.part,draw:giftalePixelAura.draw,
 series:giftaleAuraElements,sets:storyWardrobeSeries
})`,context);
assert.equal(ids.length,69);
assert.equal(new Set(ids).size,69);
const seen=new Set(),sizes=new Map();
const base=render({...hero,aura:0});
for(const id of ids){
 const layers=draw(id),ink=new Set(),pixels=new Set();
 for(const [key,{cells}] of Object.entries(layers)){
  for(const [address,color] of cells){
   // Leave room for one pixel of light and two pixels of vertical travel.
   const x=address%128-32,y=Math.floor(address/128)-16;
   assert.ok(Number.isInteger(address)&&x>=-7&&x<=54&&y>=(key==='float'?-6:-7)&&y<=66,
     'cropped aura '+id+' at '+x+','+y);
   assert.match(color,/^#[0-9a-f]{6}$/i);
   ink.add(color);pixels.add(address);
  }
 }
 assert.ok(ink.size>=5,'missing shading '+id);
 sizes.set(id,pixels.size);
 const effect=part(hero,'aura',id).svg;
 assert.match(effect,/^<g data-gear="aura">/);
 assert.doesNotMatch(effect,/NaN|undefined|scale\(|<ellipse|<polygon/);
 assert.equal(render({...hero,aura:id}),base.replace('<ellipse',effect+'<ellipse'),'aura must be behind the character');
 assert.equal(render({...hero,aura:String(id)}),render({...hero,aura:id}));
 seen.add(effect);
}
assert.equal(seen.size,69,'artwork reused');
for(const [key,,tiers] of series){
 const [first,second,third]=tiers.map(id=>sizes.get(id));
 assert.ok(first<second&&second<third,key+' tiers should grow');
}
const sage=sets.find(s=>s.name==='古王国の賢者');
assert.ok(sage.parts.some(([kind,id,name])=>kind==='hat'&&id===3&&name==='古王国の額飾り'));
assert.ok(sage.parts.some(([kind,id])=>kind==='accessory'&&id===1));
for(const hat of [100,101]){
 const [x,y,w,h]=part(hero,'hat',hat).box.split(' ').map(Number);
 assert.ok(y>=-2 && y+h>=32 && x<=5 && x+w>=42,'helm must cover both cheeks');
}

// The charge is yellow and fully visible even at the dimmest frame.
// Branches can pulse, but no star glints belong to these three auras.
for(const id of [5,18,23]){
 const {base,flicker,spark}=draw(id);
 assert.ok(flicker.cells.size&&spark.cells.size,'missing secondary discharge '+id);
 for(const layer of [base,flicker,spark]){
  for(const color of layer.cells.values()){
   const [r,g,b]=color.slice(1).match(/../g).map(c=>parseInt(c,16));
   assert.ok(Math.min(r,g,b)<180,'white lightning '+id);
  }
 }
 for(const side of [-1,1]){
  const points=[...base.cells].filter(([pos])=>Math.sign((pos%128)-55.5)===side);
  const rows=new Set(points.filter(([,c])=>/^#ff[a-f][0-9a-f][0-7]/i.test(c)).map(([k])=>Math.floor(k/128)));
  assert.ok(rows.size>=30,'a main bolt should stay visible on each side');
 }
 assert.match(part(hero,'aura',id).svg,/class="thunder-aura"/);
}
assert.doesNotMatch(part(hero,'aura',24).svg,/thunder-aura/);
console.log('PASS: 69 unique shaded auras, 20 tier sequences, motion bounds, layering, sage, both helms and three gold lightning silhouettes');
