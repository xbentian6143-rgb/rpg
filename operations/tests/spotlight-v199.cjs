const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync('auto-learning/core/onboarding.js','utf8'),ctx);
const rect=(left,top,right,bottom)=>({left,top,right,bottom});
const local=(r,o)=>JSON.parse(JSON.stringify(ctx.giftaleSpotlightLocalRect(r,o,360,1200)));
const before=local(rect(42,504,86,548),{left:10,top:100});
assert.deepEqual(before,{l:32,t:404,r:76,b:448});
assert.deepEqual(local(rect(42,204,86,248),{left:10,top:-200}),before); // internal scrolling
assert.deepEqual(local(rect(12,-46,56,-2),{left:-20,top:-450}),before); // viewport movement
assert.deepEqual(local(rect(4,93,380,1330),{left:10,top:100}),{l:0,t:0,r:360,b:1200});
const game=fs.readFileSync('auto-learning/game.js','utf8'),html=fs.readFileSync('auto-learning/index.html','utf8'),sw=fs.readFileSync('auto-learning/sw.js','utf8');
assert.match(game,/targets=get\('\.battle-deck \.battle-spell'\)\.slice\(0,1\)/);
assert.ok(game.includes('同じマスを素早く2回タップしても発動できるよ'));
assert.ok(game.includes('targets.push(aimed)'));
assert.ok(game.includes("if(step!=='cast'"));
assert.ok(game.includes('if(double&&canCastSelected())cast(b.selected)'));
assert.ok(game.includes('app.append(root)'));
assert.ok(game.includes("targets.forEach(el=>el.classList.add('giftale-spotlight-target'))"));
assert.ok(game.includes('giftaleSpotlightLocalRect(r,origin,width,height,pad)'));
assert.ok(html.includes('.spell-spotlight{position:absolute;'));
assert.ok(html.includes('.giftale-spotlight-target{outline:'));
assert.ok(sw.includes('game.js?v=199-dev')&&sw.includes('core/onboarding.js?v=199-dev'));
console.log('Scroll-content coordinates, native outlines, first spell, both cast methods and cache version passed');
