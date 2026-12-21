// Play the final landscape animation on a 320×116 in-memory canvas.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const run=vm.createContext({assert});
for(const f of ['core/spell-icons','core/road-story','ui/road-landscape','ui/road-book']){
 vm.runInContext(fs.readFileSync('dist/'+f+'.js','utf8'),run,{filename:f+'.js'});
}
vm.runInContext(`
const colors=[['water','crystal'],['wind','poison'],['earth','dark']];
const p={returnMap:{honors:colors.map(cores=>({cores}))}};
let image,motion=false;
const pending=[];
const requestAnimationFrame=fn=>pending.push(fn);globalThis.matchMedia=()=>({matches:motion});
const canvas={
 isConnected:true,
 dataset:{land:'7'},
 getContext(){return this},
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
 putImageData(frame){image=frame.data.slice()}
};
const element={querySelectorAll:sel=>sel==='canvas[data-land]'?[canvas]:[]};
const at=(x,y)=>4*(x+y*320);
const tick=time=>pending.shift()(time);
const palette=JSON.stringify(p);
giftaleRoadBook.paint(element);
const dark=image;
tick(0);tick(850);const midway=image;
tick(1920);
const palace=at(240,56),outskirts=at(100,90);
assert(image[palace]>dark[palace]);
assert.deepEqual(image.slice(outskirts,outskirts+8),dark.slice(outskirts,outskirts+8));
tick(3300);
assert.equal(pending.length,0);
const lit=image;
assert.notDeepEqual(lit,dark);
assert.deepEqual(lit,giftaleRoadLandscape.frames[7].data);
assert.equal(JSON.stringify(p),palette);
p.returnMap.honors[0].cores=['fire','time'];
giftaleRoadBook.paint(element);
assert.deepEqual(image,dark);
tick(0);tick(850);assert.notDeepEqual(image,midway);
canvas.isConnected=false;tick(950);assert.equal(pending.length,0);
canvas.isConnected=true;motion=true;
giftaleRoadBook.paint(element);
assert.equal(pending.length,0);assert(image[palace]>dark[palace]);
canvas.dataset.land='8';giftaleRoadBook.paint(element);
assert.notDeepEqual(image,lit);assert.deepEqual(image.slice(0,at(0,60)),lit.slice(0,at(0,60)));
assert.deepEqual(lit,giftaleRoadLandscape.frames[7].data);
`,run);
console.log('PASS: party colors, gradual city lighting, cached landscape, interruption, reduced motion and return carts');
