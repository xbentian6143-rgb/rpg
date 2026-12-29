'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const out=process.argv[2];if(!out)throw Error('Pass compiled build directory');
const guide=fs.readFileSync(out+'/ui/home-tutorial-20261230.js','utf8'),game=fs.readFileSync(out+'/game-home-onboarding-20261230-v1.js','utf8'),html=fs.readFileSync(out+'/index.html','utf8');
assert(game.includes("p.tutorialCompleteV2=true;p.workshopNextHintV1=true;giftaleHomeTutorial.begin(p);"));
assert(game.includes("if(body?.homeTutorial){giftaleHomeTutorial.open(d,body);return}"));
assert(!game.includes("queueGuide('チュートリアル完了！',{tutorialAdventure:true});"));
assert(game.includes("data-home-tutorial-explore"));
assert(html.indexOf('ui/home-tutorial-20261230.js')<html.indexOf('game-home-onboarding-20261230-v1.js'));
assert(html.includes('ui/home-tutorial-20261230.css'));
// Exercise the actual guide module with controlled DOM, existing save and
// reload state. No remote data, no mocked purchase or save scope changes.
let frames=[],timers=[],saved=[],continued=0,moved=0,queued=[],shown=null,buttons=[],els=[];
const style=()=>({removeProperty(k){delete this[k]}});
function element(tag){
 const classes=new Set(),events={};
 const el={tag,style:style(),attrs:{},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},offsetWidth:300,offsetHeight:180,setAttribute(k,v){this.attrs[k]=v},addEventListener(k,f){events[k]=f},querySelector(k){assert.equal(k,'[data-home-next]');let b={focus(){}};buttons.push(b);return b},showModal(){shown=this},close(){shown=null;events.close?.()},remove(){this.removed=true}};
 return el;
}
let navRect={left:120,top:650,width:80,height:50};const parent={append(el){els.push(el)}},target={getBoundingClientRect:()=>navRect};
const c=vm.createContext({p:{tutorialCompleteV2:true,records:{'grass-cave':{count:1}}},screen:'home',giftaleReading:false,giftaleCloudConflict:false,giftaleResetting:false,giftaleRestorePending:()=>false,guideOpen:false,guideQueue:[],requestAnimationFrame:f=>{frames.push(f);return frames.length},setTimeout:f=>timers.push(f),save(){saved.push(c.p.homeTutorialV1)},giftaleWorkshopDetailMark(k){assert.equal(k,'continued');continued++},giftaleEngagement:{workshopMove(){moved++}},showNextGuide(){},queueGuide(title,body){queued.push(body)},window:{addEventListener(){},removeEventListener(){},visualViewport:{height:720,addEventListener(){},removeEventListener(){}}},document:{body:parent,documentElement:{clientWidth:390,clientHeight:720},querySelector(s){return s==='dialog[open]'?shown:s.includes('data-home-tutorial-explore')?target:null},createElement:element,addEventListener(){}}});
vm.runInContext(guide+';globalThis.t=giftaleHomeTutorial',c);
const t=c.t,run=()=>{while(frames.length)frames.shift()()};
t.schedule();run();assert.equal(queued.length,0,'existing users are not interrupted');
t.begin(c.p);assert.equal(c.p.homeTutorialV1,1);t.schedule();t.schedule();run();assert.equal(queued.length,1);
const first=element('dialog');t.open(first,queued.pop());assert(c.guideOpen);assert.match(first.innerHTML,/ここがホームです/);assert.match(first.innerHTML,/だんだん説明があります/);
buttons.at(-1).onclick();assert.equal(c.p.homeTutorialV1,2);assert.equal(saved.at(-1),2);assert.match(first.innerHTML,/ストーリーを進めましょう/);assert(first.classList.contains('home-tutorial-anchored'));assert.equal(first.style.top,'452px','bottom navigation: dialog is above the button');assert(els.some(e=>e.className==='giftale-home-tutorial-ring'&&e.style.left==='120px'));
buttons.at(-1).onclick();assert.equal(c.p.homeTutorialV1,3);assert.equal(saved.at(-1),3);assert.equal(continued,1);assert.equal(moved,1);assert(!c.guideOpen);assert(els.some(e=>e.textContent==='これでチュートリアルは終了です！'));assert(els.find(e=>e.className==='giftale-home-tutorial-ring').removed);timers.forEach(f=>f());
t.schedule();run();assert(!queued.length,'finished users never see it again');
let resumed={tutorialCompleteV2:true,homeTutorialV1:2,records:{'grass-cave':true}};c.p=resumed;t.schedule();run();assert.equal(queued.length,1,'reload resumes saved step 2');navRect={left:120,top:17,width:80,height:44};const second=element('dialog');t.open(second,queued.pop());assert.match(second.innerHTML,/ストーリーを進めましょう/);assert.equal(second.style.top,'79px','desktop top navigation: dialog is below the button');second.close();
c.p={tutorialCompleteV2:true,homeTutorialV1:1,records:{'grass-cave':true,'pack-forest':true}};assert(!t.pending(c.p));t.schedule();run();assert.equal(queued.length,0,'already cleared 1-2 excluded');
console.log('Home tutorial: existing user exclusion, 3-stage UI, real nav target, one-time persistence, resumed step 2 and cleanup passed');
