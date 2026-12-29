'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=process.argv[2],read=f=>fs.readFileSync(path.join(root,f),'utf8');
const css=read('ui/battle-awakening-viewport-20261227-v1.css');
assert.equal(css,fs.readFileSync(path.join(__dirname,'battle-awakening-viewport.css'),'utf8'));
assert.match(css,/html:not\(\[data-giftale-x-browser\]\) body\[data-screen=battle\] #app::before/);
assert.match(css,/html\[data-giftale-x-browser\] body dialog\.aw-film\[open\]/);
assert.match(css,/grid-template-rows:minmax\(0,auto\) auto/);
assert(!css.includes('[data-screen=home]'));
const version=JSON.parse(read('release-version.json')).version;
for(const file of ['index.html','notice-check-20261225-v3.html']){
 const html=read(file),hash=crypto.createHash('sha256').update(css).digest('hex').slice(0,12);
 assert(html.includes('ui/battle-awakening-viewport-20261227-v1.css?v='+hash));
 assert.equal(html.match(/name="giftale-release-version" content="([^"]+)"/)[1],version);
}
console.log('Mobile spacing + compact awakening CSS; version and scoped selectors passed.');
