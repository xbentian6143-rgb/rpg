const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const out=process.argv[2];
const h=fs.readFileSync(path.join(out,'index.html'),'utf8'),r=h.match(/<script id="giftale-game-script" src="([^"?]+)\?v=([^"]+)">/);
const game=fs.readFileSync(path.join(out,r[1]),'utf8'),guide=fs.readFileSync(path.join(out,'ui/home-tutorial-20270102-fit-v2.js'),'utf8'),css=fs.readFileSync(path.join(out,'ui/home-tutorial-20270102-fit-v2.css'),'utf8');
assert.match(r[1],/game-onboarding-finish/);assert(!game.includes('3人の候補から選んだ仲間は、後から選び直せません。'));
const dex=game.match(/"dex": \[[\s\S]*?\n  \]/)[0];
for(const text of ['章の進行に応じて仲間が増えます。','仲間の能力値は主人公のレベルに合わせて変化します。','戦闘と着せ替えは加入時からできます。'])assert(dex.includes(text));
assert.match(guide,/各ボタンの使い方は、ストーリーを進めると順に説明されます。/);
assert.match(css,/\[data-stage="1"\] \.home-tour-bubble\{overflow:visible;max-height:none;height:auto;min-height:0\}/);
const block=guide.slice(guide.indexOf('    // Prefer the stage'),guide.indexOf('    return;',guide.indexOf('    // Prefer the stage')));
function run({w,h,stageTop,partyTop,railWidth,navTop,offset=0}){
 const vt=offset,vb=vt+h,l=railWidth+6,r=w-railWidth-6,sr={top:stageTop,bottom:navTop-4},pr={top:partyTop},nav={top:navTop};
 const rect=x=>x,clamp=(x,a,b)=>Math.max(a,Math.min(Math.max(a,b),x)),bubble={style:{},get offsetHeight(){return parseInt(this.style.width)<200?164:122}};
 vm.runInNewContext(block,{vt,vb,w,l,r,sr,pr,nav,rect,clamp,bubble,vv:{width:w,offsetLeft:0},hr:{left:0,right:w},root:{dataset:{}}});
 assert.equal(bubble.style.maxHeight,'none');
 const {left,top,width}=Object.fromEntries(Object.entries(bubble.style).filter(([k])=>k!=='maxHeight').map(([k,v])=>[k,parseFloat(v)]));
 assert(top>=vt+6);assert(top+bubble.offsetHeight<=vb-6);assert(left>=6&&left+width<=w-6);
 assert(width>=Math.min(w-12,380));
}
for(const dim of [{w:390,h:665,stageTop:235,partyTop:325,railWidth:72,navTop:610},{w:320,h:480,stageTop:225,partyTop:280,railWidth:62,navTop:427},{w:430,h:745,stageTop:180,partyTop:420,railWidth:70,navTop:690},{w:1024,h:730,stageTop:120,partyTop:410,railWidth:85,navTop:700},{w:390,h:520,stageTop:270,partyTop:310,railWidth:75,navTop:554,offset:50}])run(dim);
const hash=s=>crypto.createHash('sha256').update(s).digest('hex').slice(0,12);
for(const file of ['index.html','notice-check-20261225-v3.html']){const x=fs.readFileSync(path.join(out,file),'utf8');assert(x.includes(r[1]+'?v='+hash(game)));assert(x.includes('ui/home-tutorial-20270102-fit-v2.js?v='+hash(guide)));assert(x.includes('ui/home-tutorial-20270102-fit-v2.css?v='+hash(css)))}
assert(game.includes('giftaleBeginUnifiedLink')&&game.includes('giftaleEquippedDetailCard'));
console.log('PASS home guide natural height and full CTA across viewport/banner layouts, companion explanation removal, release hashes and prior Google/magic features');
