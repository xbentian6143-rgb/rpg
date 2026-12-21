// From the project root, run node tests/cave-dialog.cjs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('dist/ui/awake-journey.js','utf8');
const noop=()=>{};
const learning={renewalPrimary:'fire',renewalSecondary:'ice',spells:[{level:2,core:'ice'}]};
function open(body,step,reduced=false){
 const p={learning,returnMap:{awakeStep:step}},lines=[],frames=[],events={},writes=[],extra={};
 const node=()=>({append:noop,remove:noop,focus:noop,querySelector:()=>({}),classList:{add:noop,remove:noop}});
 const nodes={
  '.aw-hold':node(),'.aw-subject':node(),'.aw-stage':node(),'.aw-gained':node(),
  '.aw-caption':{...node(),replaceChildren(){lines.length=0},append(el){lines.push(el.textContent)}},
  '[data-go]':node(),'[data-again]':node(),'[data-sound]':node()
 };
 const dialog={
  style:{setProperty:noop},setAttribute:noop,addEventListener(name,fn){events[name]=fn},
  showModal:noop,remove:noop,close:()=>events.close(),querySelector:key=>nodes[key]
 };
 let finish;
 const render=vm.runInNewContext(source+'\ngiftaleAwakeDialog',{
  p,save:()=>writes.push(p.returnMap.awakeStep),
  document:{body:{append:noop},createElement:node},matchMedia:()=>({matches:reduced}),
  playerAvatar:noop,avatarSVG:noop,avatarData:noop,giftaleWorkshopSpotlightClear:noop,
  showNextGuide:noop,giftaleWorkshopSpotlightSchedule:noop,giftaleDiversityPage:(d,finish)=>{extra.finish=finish;extra.diversity=true},giftaleTalentDialogPage:(d,l,n,a,finish)=>{extra.finish=finish;extra.talents=true},giftalePlayerName:()=> 'あなた',giftaleAwakeSpellPanel:noop,learnName:()=> 'アイスランス',
  giftaleIcons:{color:()=>'#abcdef',name:id=>id==='fire'?'火':'氷',icon:()=>''},
  giftaleAwakeStage:{
   lines:{ice:'氷'},create:()=>time=>frames.push(time),
   clock(draw,core,done){
    finish=done;
    return {start:()=>draw(0),seek:draw,close:noop};
   }
  }
 });
 render(dialog,{...body,onFinish(){if(!body.replay&&!body.recallAlly)assert(!('awakeStep' in p.returnMap))}});
 const next=nodes['[data-go]'];
 let blocked=false;
 const before=next.textContent;
 events.cancel({preventDefault(){blocked=true}});
 assert(blocked);
 assert.equal(next.textContent,before);
 if(!extra.finish)assert.doesNotMatch(next.textContent+nodes['[data-again]'].textContent,/閉じる/);
 return {nodes,next,lines,frames,writes,finish,extra,step:()=>p.returnMap.awakeStep};
}
for(const reading of [false,true]){
 const boss={boss:true,reading};
 const first=open(boss);
 if(reading)assert.match(first.lines[0],/ゴーレムの障壁/);
 assert.match(first.lines[reading?1:0],/火属性の魔法が効かない/);
 assert.match(first.lines.at(-1),/^どうしたら…+。?$/);
 assert.doesNotMatch(first.lines.join(''),/そのとき|もしかして/);
 assert.equal(first.next.textContent,'次へ');
 assert.deepEqual(first.frames,[0]);
 first.next.onclick();
 assert.match(first.lines[0],/^そのとき/);
 assert.match(first.lines.join(''),/もしかして/);
 assert.deepEqual(first.writes,['heartbeat']);
 const second=open(boss,first.step());
 assert.deepEqual(second.lines,first.lines);
 assert.equal(second.next.textContent,'鼓動に耳を澄ます');
 assert.deepEqual(second.frames,[0]);
 second.next.onclick();
 assert.equal(second.next.textContent,'演出をスキップ');
 assert.match(second.nodes['.aw-caption'].innerHTML,/とくん/);
 assert.deepEqual(second.writes,['play']);
}
for(const scene of [{boss:true},{boss:true,reading:true},{ally:{learning},allyName:'リゼ'}]){
 const start=open(scene,scene.boss?'heartbeat':undefined);
 if(scene.ally)assert.equal(start.next.textContent,'ふたりで見守る');
 start.next.onclick();
 const movie=open(scene,start.step());
 assert.equal(movie.next.textContent,'演出をスキップ');
 movie.finish();
 assert.deepEqual(movie.writes,['revealed']);
 const reveal=open(scene,movie.step());
 assert.equal(reveal.next.textContent,'魔法を確かめる');
 reveal.next.onclick();
 assert.deepEqual(reveal.writes,['result']);
 const result=open(scene,reveal.step());
 assert.equal(result.next.textContent,scene.ally?'才能を確認する':scene.reading?'新しい魔法で道を開く':'新しい魔法で戦う');
 assert.equal(result.nodes['.aw-gained'].hidden,false);
 assert.deepEqual(result.writes,[]);
 result.next.onclick();
 if(scene.ally){
  assert(result.extra.talents);assert.equal(result.step(),'talents');
  const talents=open(scene,'talents');assert(talents.extra.talents);talents.extra.finish();
  assert.equal(talents.step(),undefined);
 }else{
  assert.equal(result.step(),undefined);assert(!result.extra.talents&&!result.extra.diversity);
  for(const old of ['talents','diversity']){
   const legacy=open(scene,old);
   assert.equal(legacy.step(),'result');
   assert.equal(legacy.next.textContent,result.next.textContent);
   legacy.next.onclick();assert.equal(legacy.step(),undefined);
  }
 }
 const skip=open(scene,'play',true);
 assert.equal(skip.next.textContent,'魔法を確かめる');
 assert.deepEqual(skip.writes,['revealed']);
}
for(const body of [{replay:true},{ally:{learning},recallAlly:true}]){
 const replay=open(body,'heartbeat',true);
 if(body.ally)replay.next.onclick();
 replay.next.onclick();
 assert.doesNotMatch(replay.next.textContent,/閉じる/);
 replay.next.onclick();
 assert.equal(replay.step(),'heartbeat');
 assert.deepEqual(replay.writes,[]);
}
console.log('PASS: hero returns directly to the golem, reader and ally scenes resume independently, including former guide checkpoints.');
