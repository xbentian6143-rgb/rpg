import assert from 'node:assert/strict';
import {readFileSync,readdirSync,statSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {brandFiles} from './apply.mjs';
const dir=dirname(fileURLToPath(import.meta.url));
const [after,before]=process.argv.slice(2);
const sha=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
function walk(root,sub=''){
 return readdirSync(join(root,sub)).flatMap(n=>{
  const p=join(sub,n);
  return statSync(join(root,p)).isDirectory()?walk(root,p):[p];
 });
}
for(const [name,size] of Object.entries({'brand-pwa-180.png':180,'brand-pwa-192.png':192,'brand-pwa-512.png':512,'brand-pwa-maskable-512.png':512,'brand-pwa-1024.png':1024})){
 const b=readFileSync(join(dir,name));
 assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);
 assert.equal(b[25],2,'RGB PNG without alpha');
}
for(const [dest,src] of Object.entries(brandFiles))assert.equal(sha(join(after,dest)),sha(join(dir,src)),dest);
const allow=new Set([...Object.keys(brandFiles),'index.html','manifest.webmanifest']);
for(const p of walk(before))if(!allow.has(p))assert.equal(sha(join(after,p)),sha(join(before,p)),p+' changed');
const prior=new Set(walk(before));
for(const p of walk(after))if(!allow.has(p))assert.ok(prior.has(p),'Unexpected new file: '+p);
const h=readFileSync(join(after,'index.html'),'utf8');
assert.ok(h.includes('rel="icon" href="favicon.ico?v=brand-20261231"'));
const b=readFileSync(join(before,'index.html'),'utf8');
const normalize=s=>s.replace(/<link\b[^>]*\brel=["'](?:shortcut )?icon["'][^>]*>/gi,'').replaceAll('?v=brand-20261231','');
assert.equal(normalize(h),normalize(b),'Only icon references may change');
if(walk(before).includes('manifest.webmanifest')){
 const m=JSON.parse(readFileSync(join(after,'manifest.webmanifest'),'utf8'));
 const original=JSON.parse(readFileSync(join(before,'manifest.webmanifest'),'utf8'));
 m.icons.forEach(i=>i.src=i.src.split('?')[0]);
 assert.deepEqual(m,original,'Manifest identity and scope must stay unchanged');
}
console.log('Giftale brand: dimensions, opaque PNGs, assets, manifest identity, HTML-only branding, and all other output file hashes passed');
