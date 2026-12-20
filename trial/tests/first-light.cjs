// From the project root: node tests/first-light.cjs
// Drive the actual opening with a manual clock, without booting or changing a save.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('dist/ui/first-light.js','utf8');
const noop=()=>{};
function check(core,reduced,saved){
 const nodes={},sounds=[],frames=new Map();
 const p={learning:{seed:1},returnMap:{lightStep:saved}},steps=[];
 let now=0,id=0,paints=0,trace=null;
 function record(...coords){trace?.push(coords.map(Math.round))}
 const el=key=>nodes[key]??={focus:noop,style:{}};
 const canvas=()=>({getContext:()=>({
  drawImage(){paints++},clearRect:noop,fillRect:record,beginPath:noop,fill:noop,stroke:noop,
  ellipse:record,lineTo:record,createRadialGradient:()=>({addColorStop:noop}),globalAlpha:1
 })});
 const root={dataset:{core},querySelector:el,querySelectorAll:()=>[canvas(),canvas()],scrollIntoView:noop,isConnected:true};
 const mount=vm.runInNewContext(source+'\ngiftaleFirstLightMount',{
  p,save:()=>steps.push(p.returnMap.lightStep),document:{getElementById:()=>root,createElement:canvas,hidden:false},
  matchMedia:()=>({matches:reduced}),giftaleHorizon:noop,giftaleIcons:{color:()=>'#abcdef'},
  giftaleAudio:{effect:key=>sounds.push(key)},
  requestAnimationFrame(fn){frames.set(++id,fn);return id},cancelAnimationFrame:key=>frames.delete(key)
 });
 function advance(ms){
  for(let i=0;i<ms;i+=50){
   now+=50;
   assert.ok(frames.size<=1,'multiple animation loops');
   const queue=[...frames.values()];frames.clear();
   for(const fn of queue)fn(now);
  }
 }
 mount();
 if(saved){
  assert.equal(root.dataset.step,reduced?'result':saved);
  advance(4200);
  assert.equal(root.dataset.step,'result');
  assert.equal(el('.fl-path').hidden,false);
  assert.deepEqual(steps,saved==='play'?['result']:[]);
  if(saved==='result')assert.deepEqual(sounds,[]);
  return;
 }
 assert.equal(root.dataset.step,'story');
 assert.equal(el('.fl-act').textContent,'手をかざす');
 assert.equal(el('.fl-prose').hidden,false);
 assert.equal(frames.size,0,'story must wait for the button');
 advance(10000);
 assert.equal(paints,1,'story must show a single static frame');
 assert.deepEqual(sounds,[]);
 el('.fl-act').onclick();
 if(reduced){
  assert.equal(root.dataset.step,'result');
  assert.equal(el('.fl-again').hidden,true);
  assert.deepEqual(sounds,['cast']);
  assert.deepEqual(steps,['result']);
  assert.equal(frames.size,0);
  return;
 }
 assert.equal(root.dataset.step,'play');
 assert.deepEqual(sounds,['lab-charge']);
 advance(300);
 assert.ok(paints>1);
 el('.fl-act').onclick(); // Skip, then replay the same spell from the start.
 assert.equal(root.dataset.step,'result');
 sounds.length=0;
 el('.fl-again').onclick();
 assert.equal(root.dataset.step,'play');
 advance(4200);
 assert.equal(root.dataset.step,'result');
 const start=paints;
 advance(1000);
 assert.equal(paints-start,20,core+' must paint every simulated 50 ms frame after awakening');
 assert.deepEqual(sounds,['lab-charge','lab-cast','lab-impact','reward']);
 assert.deepEqual(steps,['play','result','play','result']);
 // Compare actual particle positions with an uninterrupted play clock, including the former loop boundary.
 const draw=mount.theatre(root,core);
 function geometry(time,phase){
  trace=[];draw(time,phase);return trace;
 }
 for(const time of [0,.45,1.2,90.25]){
  assert.deepEqual(geometry(time,'result'),geometry(mount.duration+time,'play'),core+' motion at '+time);
 }
}
for(const core of ['fire','water','wind','earth','thunder']){
 check(core,false);
 check(core,true);
 for(const step of ['play','result']){
  check(core,false,step);
  check(core,true,step);
 }
}
console.log('PASS: all five opening scenes wait, play, skip, replay, resume, keep full speed on results and respect reduced motion');
