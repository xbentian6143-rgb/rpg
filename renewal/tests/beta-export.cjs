// Run both legacy export pages without a network or access to real browser storage.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm');
const current='magic-rpg-auto-learning-v1',previous=current+'-backup',snapshot=current+'-beta-rescue-char';
const sample=level=>JSON.stringify({schemaVersion:1,characters:{char:{progress:{avatarName:'旅人',level}}},activeCharacterId:'char'});
async function run(script,href,{blocked=false,empty=false}={}){
 const data={'giftale-v2-save-v1':'{"edition":"giftale-v2"}','giftale-dev-auth-v1':'{"access_token":"mock-token"}','giftale-map-save-v1':'{"slot":"map"}'};
 if(!empty)Object.assign(data,{[current]:sample(14),[previous]:sample(13)});
 const entries=Object.keys(data),reads=[],links=[],display={items:{append(){}},summary:{},export:{}};
 const localStorage={length:entries.length,key:i=>entries[i],getItem:k=>{reads.push(k);return data[k]}};
 const indexedDB={open(name){
  assert.equal(name,'giftale-local-recovery-v1');
  const req={};
  queueMicrotask(()=>{if(blocked){req.onblocked();return}
   req.result={objectStoreNames:{contains:k=>k==='saves'},close(){},transaction(table,mode){
    assert.equal(table,'saves');assert.equal(mode,'readonly');
    return {objectStore:()=>({getAll(){
     const q={result:empty?[]:[{key:snapshot,raw:sample(12)}]};
     queueMicrotask(()=>q.onsuccess());return q;
    }})};
   }};req.onsuccess()
  });
  return req;
 }};
 let file;
 const context={window:{indexedDB},indexedDB,localStorage,location:new URL(href),setTimeout(){},Blob,
  document:{getElementById:id=>display[id],body:{append(){}},createElement:()=>({click(){links.push(this.download)},remove(){}})},
  URL:{createObjectURL:b=>{file=b;return 'blob:local-test'}}};
 assert.throws(()=>vm.runInNewContext(script,{...context,location:new URL('https://other.invalid/recovery')}),/Unexpected beta/);
 assert.deepEqual(reads,[]);
 vm.runInNewContext(script,context);await new Promise(done=>setImmediate(done));
 assert.equal(display.export.disabled,empty);
 assert(reads.every(k=>[current,previous].includes(k)));
 if(empty)return;
 display.export.onclick();
 assert.equal(file.type,'application/json');assert.match(links[0],/^giftale-recovery-\d+\.json$/);
 const exported=JSON.parse(await file.text());
 const expected={[current]:JSON.parse(sample(14)),[previous]:JSON.parse(sample(13))};
 if(!blocked)expected[snapshot]=JSON.parse(sample(12));
 assert.deepEqual(exported,{version:1,entries:expected});
}
(async()=>{
 const {buildBeta}=await import('../beta.mjs');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'giftale-export-'));
 try{
  buildBeta(path.resolve(__dirname,'../../beta-origin'),tmp);
  for(const [root,origin] of [[tmp,'https://beta.giftale.games/'],[path.join(process.argv[2],'beta-rescue/play'),'https://giftale.games/beta-rescue/play/']]){
   const html=fs.readFileSync(path.join(root,'recovery.html'),'utf8');
   const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
   await run(script,origin+'recovery');await run(script,origin+'recovery.html',{blocked:true});await run(script,origin+'recovery',{empty:true});
  }
  console.log('PASS: beta JSON export, current + previous + protected snapshot, blocked database, no auth or v2 data');
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
