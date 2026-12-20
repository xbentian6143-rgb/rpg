const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=process.argv[2],host='https://giftale-v2-check.poeticanvil18.chatgpt.site';
const script=fs.readFileSync(root+'/google-check.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const gate=fs.readFileSync(root+'/index.html','utf8').match(/<script>(window\.v2GoogleEnabled=[^<]+)<\/script>/)[1];
for(const origin of [host,'https://giftale.games','https://beta.giftale.games','https://giftale-v2-check.example']){
 const values=new Map(),nodes={},nav=[];
 const ctx=vm.createContext({window:{},location:{origin,assign:x=>nav.push(x)},document:{getElementById:k=>nodes[k]??={disabled:true}},
 sessionStorage:{getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}});
 vm.runInContext(gate,ctx);assert.equal(ctx.window.v2GoogleEnabled,false);
 vm.runInContext(script,ctx);
 assert.equal(nodes.url.textContent,host+'/');
 if(origin===host){
  assert.equal(nodes.accept.disabled,false);nodes.try.onclick();assert.equal(nav.length,0);
  nodes.accept.checked=true;nodes.accept.onchange();nodes.try.onclick();
  assert.deepEqual(nav,['./']);assert.deepEqual([...values.keys()],['giftale-v2-google-test']);
  vm.runInContext(gate,ctx);assert.equal(ctx.window.v2GoogleEnabled,true);
  nodes.back.onclick();vm.runInContext(gate,ctx);assert.equal(ctx.window.v2GoogleEnabled,false);
 }else{
  values.set('giftale-v2-google-test','ready');vm.runInContext(gate,ctx);
  assert.equal(ctx.window.v2GoogleEnabled,false);assert(!nodes.try?.onclick);
 }
}
console.log('PASS: development provider gate and exact origin');
