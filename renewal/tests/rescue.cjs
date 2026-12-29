// The read-only landing page never starts a game, sends a request or opens an auth session.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=process.argv[2],preview=process.argv.includes('--preview');
const html=fs.readFileSync(root+'/beta-rescue/index.html','utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const current='magic-rpg-auto-learning-v1',old='magic-rpg-auto-learning-legacy-v1';
const backup=current+'-backup',copy='giftale-beta-copy-v1:'+current,marker='giftale-dev-cloud-marker';
const hero={avatarName:'<b>旅人</b>',level:8,xp:2,hp:70,mp:50,power:80,t:{},g:[1,1,1],active:[],spells:[],history:[],uses:{},records:{},seen:{}};
const a={schemaVersion:1,activeCharacterId:'first',characters:{first:{progress:hero}}};
const json=JSON.stringify(a);
function run(data={},url='https://giftale.games/beta-rescue/'){
 const queries=[],nodes={};
 const tag=()=>({children:[],textContent:'',append(el){this.children.push(el)},replaceChildren(){this.children=[]}});
 const document={getElementById:k=>nodes[k]??=tag(),createElement:tag};
 document.getElementById('sample').value='found';
 vm.runInNewContext(script,{document,location:new URL(url),URLSearchParams,localStorage:{getItem(k){
  queries.push(k);if(data.deny)throw Error();return data[k]??null;
 }}});
 assert(queries.every(k=>[current,old,backup,copy,marker].includes(k)));
 if(preview||!url.startsWith('https://giftale.games/'))assert.deepEqual(queries,[]);
 return nodes;
}
if(preview){
 const n=run();
 for(const mode of ['missing','damaged','blocked','found','legacy','backup','copy']){
  n.sample.value=mode;n.sample.onchange();
  for(const action of n.actions.children.concat(n.linked.children)){
   assert(!action.href);action.onclick();assert(n.result.textContent);
  }
 }
 assert(!html.includes(current)&&!fs.existsSync(root+'/beta-rescue/play'));
}else{
 for(const data of [{[current]:json},{[current]:json,[copy]:json}]){
  const n=run(data);assert.match(n.character.textContent,/Lv\.8/);
  assert.equal(n.actions.children[0].href,'./play/');assert.equal(n.linked.children[0].href,'https://beta.giftale.games/');
 }
 for(const data of [{[old]:JSON.stringify(hero)},{[backup]:json},{[current]:'{',[backup]:json},{[copy]:json}]){
  const n=run(data);
  assert.equal(n.actions.children[0].href,'./local/');assert(!n.actions.children.some(c=>c.href==='./play/'));
 }
 assert.equal(run({[current]:json,[copy]:json}).actions.children[1].href,'./local/');
 assert.equal(run({[backup]:json,[marker]:'{"user":"other"}'}).actions.children[0].href,'./play/recovery');
 assert(run({[current]:json,[copy]:'{'}).result.textContent.includes('上書きせず'));
 for(const bad of [{},{[current]:'{'},{[current]:JSON.stringify({...a,edition:'giftale-v2'})},{[current]:'', [old]:JSON.stringify(hero)},{deny:true}]){
  const n=run(bad);assert(!n.actions.children.some(c=>c.href==='./play/'));
 }
 run({[current]:json},'https://beta.giftale.games/beta-rescue/');
 const index=fs.readFileSync(root+'/index.html','utf8');
 const guard=index.match(/<script>([\s\S]*?)<\/script>/)[1];
 for(const pending of ['none','wrong tab','corrupt','valid']){
  const location=new URL('https://giftale.games/?code=unused#access_token=mock');
  const sends=[];location.replace=t=>sends.push(t);
  const exec=()=>vm.runInNewContext(guard,{location,localStorage:{getItem:()=>pending==='none'?null:pending==='corrupt'?'{':JSON.stringify({mode:'switch',tab:'first'})},sessionStorage:{getItem:()=>pending==='wrong tab'?'second':'first'},history:{replaceState:(a,b,c)=>sends.push(c)}});
  if(pending==='valid'){exec();assert.deepEqual(sends,[])}
  else{assert.throws(exec,/restarted/);assert.deepEqual(sends,['/','/beta-rescue/?interrupted=1'])}
 }
}
console.log('PASS: '+(preview?'simulation has no live path or storage access':'beta records, corrupt/absent storage, blocked origins, interrupted login'));
