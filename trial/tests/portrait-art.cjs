// Read back the final ordered pixel runs, including any gear covering the face.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '../dist', file), 'utf8');
const runtime = vm.createContext({window:{addEventListener(){}}});
for (const [,file] of read('equipment.html').matchAll(/<script src="([\w/-]+\.js)/g)) {
  if (file==='ui/equipment.js') break;
  vm.runInContext(read(file),runtime,{filename:file});
}
const {hero,sets,render,academy,part,story}=vm.runInContext(`({
  hero:storyWardrobeDefault(avatarData(527)), render:avatarSVG,
  academy:giftaleAcademy,part:giftaleCostume.part,story:storyWardrobeSeries[3],
  sets:[...cosmeticSets,...storyWardrobeSeries,...endgameLootSets.map(s=>({
    name:s.name,parts:s.parts.map(p=>[p.kind,p.v])})),{name:'原初の旅人',parts:pioneerParts}]
})`,runtime);

function pixels(a,label) {
  const svg=render(Object.freeze(a));
  assert.match(svg,/viewBox="-9 -9 66 78"/,label);
  assert.doesNotMatch(svg,/NaN|Infinity|undefined|null/,label);
  const rows=Array.from({length:78},()=>Array(66).fill('.'));
  // The ground shadow is the boundary between animated auras and pixel layers.
  for (const [,color,d] of svg.slice(svg.lastIndexOf('<ellipse')).matchAll(/<path fill="(#[\da-f]{6})" d="([^"]+)"/gi)) {
    for (const [,left,top,len] of d.matchAll(/M(-?\d+) (-?\d+)h(\d+)v1h-\3z/g)) {
      const x=+left+9,y=+top+9,w=+len;
      assert.ok(x>=0 && x+w<=66 && y>=0 && y<78,label+' cropped at '+left+','+top);
      rows[y].fill(color,x,x+w);
    }
  }
  return (x,y,w,h)=>rows.slice(y+9,y+9+h).flatMap(row=>row.slice(x+9,x+9+w));
}
// The librarian rims leave four columns open except for one straight nose bridge.
for (const accessory of [208,209,210]) {
  const bare=pixels({...hero,accessory:0},'bare');
  const glasses=pixels({...hero,accessory},'librarian '+accessory);
  for (const [y,h] of [[17,4],[22,5]]) {
    assert.deepEqual(glasses(22,y,4,h),bare(22,y,4,h),'merged rims '+accessory);
  }
  const bridge=glasses(21,21,6,1);
  assert.equal(new Set(bridge).size,1,'bridge must join both rims '+accessory);
  assert.notDeepEqual(bridge,bare(21,21,6,1),'missing bridge '+accessory);
}
const hairIds=Array.from({length:12},(_,i)=>i);
const base={...hero,hair:6,freckles:false};
for (const [field,values] of Object.entries({
  hair:hairIds, hairColor:['#382b28','#765039','#bd9250','#c4c5ce','#8d4938','#343747'],
  skin:['#f2c9a5','#e0ac82','#bc855e','#895b43'], eyes:['#393239','#425c66','#67513d'],
  face:[0,1,2,3],eyeShape:[0,1,2,3],brow:[0,1,2],mouth:[0,1,2,3],freckles:[false,true]
})) {
  const portraits=values.map(v=>pixels({...base,[field]:v},field)(0,0,48,31).join(''));
  assert.equal(new Set(portraits).size,values.length,field+' variants must be visibly distinct');
}

assert.ok(sets.length>=59);
for(const page of ['index.html','equipment.html']){
  const html=read(page);
  assert(html.includes('ui/academy.js') && html.indexOf('ui/academy.js')<html.indexOf('ui/avatars.js'));
}
assert.equal(academy.length,3);
const royal=Object.fromEntries(story.parts);
assert.equal(royal.outfit,35);
assert.match(part(hero,'outfit',35).svg,/#a2233b/);
// All five pieces are distinct, including the boots and the accessory slot.
for(const kind of ['hat','held','outfit','footwear','accessory']){
  const seen=new Set();
  for(const set of [story,...academy]){
    assert(sets.includes(set));
    const item=set.parts.find(([k])=>k===kind||kind==='accessory'&&k==='earring');
    const art=part(hero,item[0],item[1]).svg;
    assert.ok(art,set.name+' '+kind);
    seen.add(art.replace(/data-gear="[^"]+"/g,''));
  }
  assert.equal(seen.size,4,'distinct chapter and academy '+kind);
}
for (const hair of hairIds) {
  const look={...base,hair,gender:[0,1,2,6,7,8].includes(hair)?'男':'女',eyeShape:hair%4,eyes:'#425c66'};
  const original=pixels(look,'hair '+hair);
  for (const set of sets) {
    const label=hair+' / '+set.name;
    const dressed=pixels({...look,...Object.fromEntries(set.parts)},label);
    for (const x of [16,27]) {
      const eye=original(x,21,5,3);
      assert.ok(eye.includes('#ffffff') && (eye.includes('#35a6b9') || eye.includes('#94e1ee')),label+' missing catchlight or iris');
      assert.deepEqual(dressed(x,21,5,3),eye,label+' eye covered');
    }
  }
}
console.log('PASS:',hairIds.length,'hair styles ×',sets.length,'sets, identity variants, both eyes and bounds');
