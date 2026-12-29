const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const base=path.join(process.argv[2]||path.join(__dirname,'../dist'),'core');
const handlers={},winHandlers={},started=[],stopped=[];
let resumes=0,suspends=0,context;
const param=()=>({value:1,setValueAtTime(){},setTargetAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}});
const node=()=>({gain:param(),threshold:param(),ratio:param(),connect(){},disconnect(){}});
class AudioContext {
 constructor(){this.state='suspended';this.currentTime=0;this.destination=node();context=this}
 createGain(){return node()}
 createDynamicsCompressor(){return node()}
 decodeAudioData(a){let name=a.name;return Promise.resolve({name,duration:.7,sampleRate:100,getChannelData:()=>new Float32Array(70).fill(.1)})}
 createBufferSource(){return {playbackRate:param(),connect(){},disconnect(){},start(){started.push(this.buffer.name)},stop(){stopped.push(this.buffer.name)}}}
 resume(){resumes++;this.state='running';this.onstatechange?.();return Promise.resolve()}
 suspend(){suspends++;this.state='suspended';return Promise.resolve()}
}
const document={visibilityState:'visible',body:{classList:{contains:()=>true}},currentScript:{hasAttribute:()=>false},getElementById:()=>null,addEventListener:(n,fn)=>(handlers[n]??=[]).push(fn)};
const window={AudioContext,addEventListener:(n,fn)=>(winHandlers[n]??=[]).push(fn)};
const env={document,window,localStorage:{getItem:()=>null},fetch:(url)=>Promise.resolve({ok:true,arrayBuffer:()=>{const name=url.match(/sfx\/(.*?)\.mp3/)[1];return {name,slice:()=>({name})}}}),performance:{now:()=>0},setTimeout,clearTimeout,setInterval,clearInterval,console};
vm.createContext(env);
vm.runInContext(fs.readFileSync(path.join(base,'sound-samples.js'),'utf8')+'\n'+fs.readFileSync(path.join(base,'audio.js'),'utf8')+'\nglobalThis.api=giftaleAudio;',env);
const fire=(map,n)=>map[n].forEach(fn=>fn({}));
const settle=()=>new Promise(r=>setImmediate(r));
(async()=>{
 fire(handlers,'pointerdown');await settle();await settle();
 assert.equal(context.state,'running');
 const b={phase:'magic',fx:{kind:'magic',core:'@heal',phase:'charge',impacts:[]}};
 env.api.observe(b);env.api.observe(b);
 b.fx.phase='release';env.api.observe(b);
 b.fx={kind:'magic',core:'@heal',impacts:[{heal:1}]};env.api.observe(b);env.api.observe(b);
 assert.deepEqual(started,['castcharge','heal']);
 document.visibilityState='hidden';fire(handlers,'visibilitychange');
 assert.equal(suspends,0,'must not explicitly suspend in background');
 context.state='interrupted';document.visibilityState='visible';fire(handlers,'visibilitychange');await settle();
 assert.ok(resumes>=2);assert.equal(context.state,'running');
 b.fx={kind:'magic',core:'lava',contactMs:360,impacts:[{damage:74}],audioStatuses:[{key:'burn',enemy:true}]};env.api.observe(b);
 assert.deepEqual(started.slice(-2),['lava','burn']);
 console.log('Magic charge once, separated impact/status, automatic foreground resume: OK');
})().catch(e=>{console.error(e);process.exitCode=1});
