// Exercise the real score, battle observer and audition cues with a silent clock.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function harness(room){
 const log={now:10,notes:0,storage:[],listeners:[],intervals:new Set(),timers:new Map(),gains:[]};
 const noop=()=>{};
 class Context {
  state='running';destination={};sampleRate=8000;
  get currentTime(){return log.now}
  node(){
   const param=()=>({cancelScheduledValues:noop,linearRampToValueAtTime:noop,exponentialRampToValueAtTime:noop,
    setTargetAtTime:(...args)=>log.gains.push(args),setValueAtTime:noop});
   return {context:this,gain:param(),frequency:param(),Q:param(),pan:param(),threshold:param(),ratio:param(),
    connect:noop,disconnect:noop,start:t=>{assert(Number.isFinite(t));log.notes++},stop:noop};
  }
  createGain(){return this.node()}
  createAnalyser(){return this.node()}
  createDynamicsCompressor(){return this.node()}
  createOscillator(){return this.node()}
  createStereoPanner(){return this.node()}
  createBiquadFilter(){return this.node()}
  createBufferSource(){return this.node()}
  createBuffer(_,n,sampleRate){const pcm=new Float32Array(n);return {sampleRate,getChannelData:()=>pcm}}
 }
 const c=vm.createContext({
  window:{AudioContext:Context,addEventListener:noop},
  document:{currentScript:{hasAttribute:key=>room&&key==='data-audition'},getElementById:()=>null,
   addEventListener:event=>log.listeners.push(event)},
  localStorage:{getItem:key=>{log.storage.push(['read',key]);return '{"bgm":45}'},setItem:key=>log.storage.push(['write',key])},
  performance:{now:()=>1000*log.now},
  setInterval:f=>{log.intervals.add(f);return f},clearInterval:f=>log.intervals.delete(f),
  setTimeout:(f,ms)=>{log.timers.set(f,ms);return f},clearTimeout:f=>log.timers.delete(f)
 });
 const load=path=>vm.runInContext(fs.readFileSync('dist/'+path+'.js','utf8'),c,{filename:path});
 load('core/audio');
 if(room) for(const path of ['data/learning-catalog','ui/first-light','ui/audio-cues'])load(path);
 return {log,audio:vm.runInContext('giftaleAudio',c),cues:room&&vm.runInContext('giftaleSoundCues',c)};
}
async function test(){
 const game=harness(false);
 assert.equal(game.audio.preview,undefined);
 assert.equal(game.audio.settings().bgm,45);
 assert(game.log.listeners.includes('click'));
 game.audio.setMuted(true);
 assert.deepEqual(game.log.storage,[['read','giftale-audio-v1'],['write','giftale-audio-v1']]);
 const {log,audio,cues:{items,player}}=harness(true),p=audio.preview;
 assert.equal(log.listeners.includes('click'),false);
 assert.equal(p.meter(),null);
 assert.equal(audio.settings().bgm,30);
 assert.equal(new Set(items.map(x=>x.id)).size,items.length);
 assert.deepEqual(['scene','bgm','se','awake'].map(tab=>items.filter(x=>x.tab===tab).length),[9,8,20,20]);
 assert.deepEqual(Array.from(items.filter(x=>x.song),x=>x.song).sort(),Object.keys(audio.tracks).sort());
 p.set('bgm',65);p.set('se',80);
 assert.equal(p.meter(),null);
 async function start(){
  p.stop();
  assert.equal(p.playing(),null);
  assert.equal(log.intervals.size,0);
  assert(!Array.from(log.timers.values()).some(ms=>ms>200),'stale awakening');
  assert(await p.start());assert(p.meter());assert.equal(p.playing(),null);
  return player();
 }
 const runs={};
 for(const item of items){
  const clock=await start(),at=log.now,tracks=[],sounds=[];
  assert.equal(item.steps[0].at,0);
  for(const [i,step] of item.steps.entries()){
   assert(step.at<item.seconds && (!i||step.at>item.steps[i-1].at),item.id);
   log.now=at+step.at;
   const notes=log.notes;
   if(i===0)clock.seek(item,0,'');else clock.fire(step);
   sounds.push(log.notes-notes);
   tracks.push(p.playing());
   assert(log.intervals.size<=1);
  }
  runs[item.id]={tracks,sounds};
  assert(sounds[0]>0,item.id);
  if(item.song)assert.equal(tracks[0],item.song);
  if(item.tab==='se')assert.equal(tracks[0],null);
  if(item.primary)assert(tracks.every(m=>m==='title')&&sounds.every(n=>n>0));
  for(let i=1;i<item.steps.length;i++){
   const c=await start(),notes=log.notes;
   c.seek(item,i,'');
   assert.equal(p.playing(),tracks[i],item.id+' jump '+i);
   assert(log.notes>notes,item.id+' silent jump '+i);
  }
 }
 assert.deepEqual(runs.adventure.tracks,['explore','battle','battle','boss']);
 assert.equal(runs.adventure.sounds[2],3);
 assert.deepEqual(runs.reveal.tracks,['boss',null,null,null,'boss']);
 assert.deepEqual(runs['cast-scene'].sounds.slice(1),[3,4,2]);
 assert.deepEqual(runs['regen-scene'].sounds.slice(1),[3,1,1,1,2]);
 assert.deepEqual(runs.opening.sounds.slice(-4,-1),[3,2,4]);
 assert.deepEqual(runs.victory.tracks,['boss','boss','explore','explore','explore']);
 const byId=id=>items.find(x=>x.id===id);
 const clock=await start();
 clock.seek(byId('se-win'),0,'battle');
 assert.equal(p.playing(),'battle');
 assert(log.gains.slice(-2)[0][0]===.3);
 assert(Math.abs(log.gains.at(-1)[1]-log.gains.at(-2)[1]-.75)<1e-6);
 p.stop();assert.equal(p.playing(),null);
 assert.deepEqual(log.storage,[]);
 const page=fs.readFileSync('dist/audio.html','utf8');
 assert.match(page,/core\/audio\.js[^>]+data-audition/);
 assert.doesNotMatch(page,/game\.js|storage\//);
 console.log('audio room OK: '+items.length+' items, scene switches, jumps, isolation');
}
test().catch(error=>{console.error(error);process.exitCode=1});
