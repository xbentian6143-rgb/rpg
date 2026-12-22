import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {previewTools} from '../dev-preview.mjs';
const root=process.argv[2]||'reset-preview';
const web=name=>readFileSync(new URL('../web/'+name,import.meta.url),'utf8');
const read=name=>readFileSync(join(root,name),'utf8');
const bank=new Map(),tab=new Map();
const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)});
const origin='https://giftale-v2-check.poeticanvil18.chatgpt.site';
const id='01234567-abcd-4123-8123-0123456789ab';
function slot(o=origin,session=tab,path='/'){
 const ctx=vm.createContext({location:new URL(path,o),URLSearchParams,localStorage:storage(bank),sessionStorage:storage(session)});
 vm.runInContext(web('dev-slot.js'),ctx);return s=>vm.runInContext(s,ctx);
}
let run=slot();
const key='giftale-v2-save-v1';
bank.set(key,'old-save');bank.set('giftale-v2-auth-v1','old-session');
assert.equal(run('v2DevKey("'+key+'")'),key);
assert(run('v2DevSelectSlot("'+id+'")'));
assert.equal(run('v2DevKey("'+key+'")'),key);
const fresh=slot();
for(const k of [key,'giftale-v2-auth-v1','giftale-v2-cloud-marker','giftale-v2-recovery-v1','giftale-v2-oauth-pending-v2','giftale-story-bookmark-1']){
 assert.equal(fresh('v2DevKey("'+k+'")'),'giftale-v2-dev-slot-'+id+':'+k);
 assert(!bank.has(fresh('v2DevKey("'+k+'")')));
}
assert.equal(bank.get(key),'old-save');
assert.equal(bank.get('giftale-v2-auth-v1'),'old-session');
assert.equal(slot(origin,new Map(),'/?other=1')('v2DevSlot'),id);
for(const path of ['/recovery.html','/recovery','/recovery/']){
 assert.equal(slot(origin,new Map(),path+'?slot=original')('v2DevSlot'),'original');
 assert.equal(slot(origin,new Map(),path+'?slot=invalid')('v2DevSlot'),id);
}
assert.equal(slot(origin,new Map(),'/?slot=original')('v2DevSlot'),id);
assert.equal(read('game.js').split('v2DevRecoveryHref()').length-1,2,'Both recovery links must use the active slot');
assert.equal(slot('https://giftale.games')('v2DevSlot'),'original');
assert.equal(slot('https://giftale.games')('v2DevSelectSlot("'+id+'")'),false);
assert(fresh('v2DevSelectSlot("original")'));
assert.equal(slot()('v2DevKey("'+key+'")'),key);
assert.match(read('index.html'),/v2-dev-reset-header/);
assert.match(read('core/release.js'),/開発用リセット/);
// Unit-test the release transform on a minimal source fixture, without bypassing
// the separate release build guard on the current development-only co-op branch.
const tmp=mkdtempSync(join(tmpdir(),'giftale-reader-release-'));
try{
 const src={
  'index.html':'<script src="ui/reader.js?v=before"></script>',
  'game.js':"const giftaleReading=typeof location!=='undefined'&&new URLSearchParams(location.search).get('story')==='1';",
  'core/release.js':web('dev.js')
 };
 const put=(name,s)=>{src[name]=s},get=name=>src[name],replace=(s,a,b)=>{const t=s.replace(a,()=>b);assert.notEqual(t,s);return t};
 // The reader file must be removed, not merely hidden.
 const fs=await import('node:fs');fs.mkdirSync(join(tmp,'ui'));writeFileSync(join(tmp,'ui/reader.js'),'throw Error("reader shipped")');
 previewTools({release:true},tmp,put,get,replace,web);
 assert(!existsSync(join(tmp,'ui/reader.js')));
 assert(!src['index.html'].includes('reader.js'));
 assert(!src['core/release.js'].includes('story=1'));
 assert(!src['core/release.js'].includes('開発用リセット'));
 for(const search of ['?story=1','?story=0','?save=map&story=1','']){
  assert.equal(vm.runInNewContext(src['game.js']+'\ngiftaleReading',{location:{search},URLSearchParams}),false);
 }
}finally{rmSync(tmp,{recursive:true,force:true})}
console.log('PASS: reset-slot isolation, resume original, production host and direct reader URL guards');
