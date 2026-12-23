const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root='dist/media/promo/',clips=JSON.parse(fs.readFileSync(root+'clips.json')),images=JSON.parse(fs.readFileSync(root+'images.json'));
assert.equal(clips.filter(x=>x.kind==='awakening').length,29);
assert.equal(clips.filter(x=>x.kind==='casting').length,46);
assert.equal(images.length,14);
assert.equal(clips.filter(x=>x.set).length,17);
assert.equal(clips.find(x=>x.file==='awakening-set-primary-five.mp4').count,5);
for(const entry of [...clips,...images]){
 for(const f of [entry.file,entry.poster]){assert.equal(path.basename(f),f);assert(fs.statSync(root+f).size>0);}
 assert.equal(path.extname(entry.file),entry.kind==='image'?'.png':'.mp4');
}
const html=fs.readFileSync('dist/promo.html','utf8'),js=fs.readFileSync('dist/ui/promo.js','utf8');
assert(!/game\.js|storage\/account\.js/.test(html));assert(!/localStorage|sessionStorage|indexedDB/.test(js));
console.log('All 89 downloadable promo assets and their previews are present; no game/save initialization.');

// Simulate an iPhone file-capable Web Share implementation. Check the real
// asset bytes and MIME type supplied synchronously by the button for every item.
const vm=require('node:vm'),{File,Blob}=require('node:buffer');
async function testSharing(){
 const ids=new Map(),shared=[],buttons=['sets','awakening','casting','image'].map(kind=>({dataset:{kind},setAttribute(){}}));
 function node(){const classes=new Set();return {children:[],value:'',textContent:'',disabled:false,hidden:false,classList:{add(x){classes.add(x)},remove(x){classes.delete(x)},contains(x){return classes.has(x)}},replaceChildren(){this.children=[];this.value=''},append(x){if(this.children.length===0&&x.value)this.value=x.value;this.children.push(x)}}}
 const el=id=>{if(!ids.has(id))ids.set(id,node());return ids.get(id)};
 let supported=true;
 const navigator={canShare({files}){return supported&&files.length===1&&['video/mp4','image/png'].includes(files[0].type)},share({files}){shared.push(files[0]);return Promise.resolve()}};
 const context=vm.createContext({document:{getElementById:el,querySelectorAll:()=>buttons,createElement:node},navigator,File,AbortController,fetch:async file=>({ok:true,json:async()=>JSON.parse(fs.readFileSync('dist/'+file.split('?')[0])),blob:async()=>new Blob([fs.readFileSync('dist/'+file.split('?')[0])])})});
 vm.runInContext(js,context);
 const settle=()=>new Promise(r=>setImmediate(r));await settle();
 for(const entry of [...clips,...images]){
  el('item').value=entry.file;
  vm.runInContext('show()',context);await settle();
  assert.equal(el('share').hidden,false,entry.file);assert.equal(el('share').disabled,false,entry.file);
  const count=shared.length;
  el('share').onclick();assert.equal(shared.length,count+1,'share must occur synchronously on tap');
  const file=shared.at(-1);assert.equal(file.name,'Giftale_'+entry.file);assert.equal(file.type,entry.kind==='image'?'image/png':'video/mp4');assert.equal(file.size,fs.statSync(root+entry.file).size);
  await settle();assert.equal(el('share').disabled,false);
 }
 supported=false;el('item').value=clips[0].file;vm.runInContext('show()',context);await settle();
 assert(el('share').hidden);assert(el('download').classList.contains('primary-fallback'));assert(el('fallback-help').textContent.includes('ビデオを保存'));
 delete navigator.share;el('item').value=images[0].file;vm.runInContext('show()',context);await settle();
 assert(el('share').hidden);assert(el('fallback-help').textContent.includes('長押し'));
 console.log('All 89 assets tested for correct photo-share file payload and fallback instructions.');
}
testSharing().catch(e=>{console.error(e);process.exitCode=1});
