// node tests/gear-light.cjs — exercise the real catalogues without booting or saving a game.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '../dist', name + '.js'), 'utf8');
// Execute the preview's actual script order so omitted dependencies are caught.
const runtime=vm.createContext({window:{addEventListener(){}}});
const page=fs.readFileSync(path.join(__dirname,'../dist/equipment.html'),'utf8');
const deps=Array.from(page.matchAll(/<script src="([\w/-]+)\.js/g), m=>m[1]);
assert.equal(deps.pop(),'ui/equipment');
for(const file of [...deps,'data/renewal-store-catalog'])vm.runInContext(read(file),runtime,{filename:file+'.js'});
vm.runInContext('const playerAvatar=()=>hero;',runtime);

const {hero, sets, starter, pieces, auras, shop, render, icon, tryOn} = vm.runInContext(`
  const hero = storyWardrobeDefault(avatarData(527));
  const sets = [
    ...cosmeticSets, ...storyWardrobeSeries,
    ...endgameLootSets.map(set => ({
      name: set.name, parts: set.parts.map(({kind,v,name}) => [kind,v,name])
    })),
    { name:'原初の旅人', parts:pioneerParts }
  ];
  ({
    hero, sets, starter:storyWardrobeStarter, pieces:sets.flatMap(s=>s.parts).filter(([kind])=>kind!=='aura'),
    auras:giftaleAuraCatalog().filter(([id])=>id).map(([id,name])=>['aura',id,name]),
    shop:storeWardrobeCatalog(renewalStoreCatalog).filter(x=>x.kind!=='theme'),
    render:avatarSVG, icon:wardrobePartSVG, tryOn:storeTryAppearance
  })
`, runtime);
const initial = JSON.stringify({hero,sets,shop});
const all = [...pieces,...auras];
const key = (k,v) => k + '/' + v;
const ids = new Set(all.map(([k,v])=>key(k,v)));
assert.equal(ids.size, all.length, 'Duplicate item IDs');
assert.ok(pieces.length>=278 && auras.length>=69 && sets.length>=59, 'Missing a reward catalogue');
assert.equal(pieces.filter(([k])=>k==='footwear').length,sets.length);
assert.equal(pieces.filter(([k])=>k==='earring').length,8);
assert.equal(pieces.filter(([k])=>k==='accessory').length,14);
assert(!pieces.some(([k])=>['legColor','shoeColor'].includes(k)));
assert.equal(shop.filter(p=>p.kind==='footwear').length,46);
const skus = new Set(shop.map(x=>key(x.kind,x.asset)));
for (const set of sets.filter(s=>s.id)) {
  assert.ok(skus.has(key('bundle',set.id)), set.name);
  for (const [k,v,name] of set.parts) assert.ok(skus.has(key(k,v)), name);
}

let checks=0;
function validate(svg, kinds, label) {
  const box = svg.match(/^<svg\b[^>]*\bviewBox="([^"]+)"/)?.[1].split(/\s+/).map(Number);
  assert.ok(box?.length===4 && box.every(Number.isFinite) && box[2]>0 && box[3]>0, label+' viewBox');
  assert.ok(svg.endsWith('</svg>') && /<(rect|polygon|path|ellipse|circle)\b/.test(svg), label+' art');
  assert.equal((svg.match(/<g\b/g)||[]).length,(svg.match(/<\/g>/g)||[]).length,label+' groups');
  assert.ok(!/NaN|undefined|Infinity|null/.test(svg), label+' invalid value');
  for (const [,color] of svg.matchAll(/\b(?:fill|stroke)="([^"]*)"/g)) {
    assert.ok(/^(?:none|#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8}))$/i.test(color), label+' color '+color);
  }
  for (const kind of kinds) {
    assert.ok(svg.includes('data-gear="'+kind+'"'), label+' missing light for '+kind);
  }
  checks++;
}
function character(a,kinds,label,shared='') {
  const before=JSON.stringify(a);
  for (const small of [false,true]) {
    const svg=render(a,small);
    validate(svg,kinds,label+(small?' small':' portrait'));
    assert.ok(svg.includes(shared),label+' differs from its standalone artwork');
  }
  assert.equal(JSON.stringify(a),before,label+' changed appearance');
}
for (const {kind,v,name} of starter) {
  if (kind==='outfit' || v) validate(icon(hero,kind,v),[kind],name+' starter');
  else assert.ok(icon(hero,kind,v).includes('wardrobe-none'),kind+' empty');
}
character(hero,['outfit','footwear'],'unequipped');
for (const [k,v,name] of all) {
  const svg=icon(hero,k,v);
  validate(svg,[k],name+' icon');
  const inks=new Set(Array.from(svg.matchAll(/\b(?:fill|stroke)="(#[a-f\d]+)"/gi),m=>m[1]));
  assert.ok(inks.size >= (k==='aura'?2:3),name+' has no contrast');
  // Tops wrap the legs, boots and hands when worn; the other layers are identical.
  const shared=k==='outfit'?'':svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'');
  character({...hero,[k]:v},[k],name,shared);
}
for (const set of sets) {
  const full={...hero,...Object.fromEntries(set.parts)};
  character(full,set.parts.map(([k])=>k),set.name);
}
// Mix sources and all eight slots, including the legacy colour IDs for tower equipment.
const mixed={hat:240,outfit:32,footwear:'#355779',earring:2,cape:200,accessory:1,held:9001,aura:100};
for (const [slot,value] of Object.entries(mixed)) assert.ok(ids.has(key(slot,value)),slot);
character({...hero,...mixed},Object.keys(mixed),'mixed loadout');
for (const item of shop) {
  const bundle = item.kind==='bundle';
  const parts = bundle ? sets.find(s=>s.id===item.asset)?.parts : [[item.kind,item.asset]];
  assert.ok(parts?.length,item.name);
  for (const combine of [false,true]) {
    const a=tryOn(item,combine);
    for (const [k,v] of parts) {
      assert.ok(ids.has(key(k,v)),item.name);
      assert.equal(String(a[k]),String(v),item.name);
    }
    validate(render(a,!combine),parts.map(([k])=>k),item.name+' try-on');
  }
}
assert.equal(JSON.stringify({hero,sets,shop}),initial,'Changed catalogue or original avatar');
console.log('PASS:',pieces.length,'items,',auras.length,'auras,',sets.length,'sets,',shop.length,'shop entries,',checks,'SVG renders');
