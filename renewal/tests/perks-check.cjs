// Exercise the exact private preview page in a VM without accounts, storage or fetch.
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(process.argv[2],name),'utf8');
function element(){return {children:[],append(child){this.children.push(child)},querySelectorAll(){return []},setAttribute(k,v){this[k]=v}}}
const nodes={hero:element(),example:element(),modes:element()};
const ctx=vm.createContext({document:{getElementById:id=>nodes[id],createElement:element},window:{addEventListener(){}}});
const page=read('perks-check.html');
assert.match(page,/connect-src 'none'/);
for(const [,src,body] of page.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)){
 vm.runInContext(src?read(src.split('?')[0]):body,ctx,{filename:src||'check'});
}
for(const [i, count, message] of [[0,9,'始まりの星光'],[1,3,'ランタン'],[2,0,'引き継げる特典はありません'],[3,0,'ゲストでプレイ中'],[4,0,'特典を確認できませんでした']]){
 nodes.modes.children[i].onclick();
 assert.equal(nodes.modes.children.filter(x=>x['aria-pressed']==='true').length,1);
 assert(nodes.example.innerHTML.includes(message));
 assert.equal(nodes.example.innerHTML.split('class="pioneer-task"').length-1,count);
 assert(nodes.hero.innerHTML.startsWith('<svg'));
 if(i===0){
  assert(nodes.example.innerHTML.includes('原初の旅人の足元'));
  for(const kind of ['hat','outfit','footwear','cape','held','aura'])assert(nodes.hero.innerHTML.includes('data-gear="'+kind+'"'),kind);
 }
 assert(!/NaN|undefined/.test(nodes.hero.innerHTML));
}
console.log('Five isolated perks previews passed');
