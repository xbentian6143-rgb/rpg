// Run: node operations/tests/funnel-v176.cjs
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({URL,URLSearchParams,location:{hostname:'giftale.games',search:''},document:{referrer:'',addEventListener(){}},window:{addEventListener(){}}});
vm.runInContext(fs.readFileSync('auto-learning/core/funnel.js','utf8'),ctx);
for(const [q,r,expected] of [['?utm_source=twitter','','x'],['','https://www.google.co.jp/search?q=private','google'],['?utm_source=private-text','','campaign'],['','https://evilgoogle.com/','other'],['','','direct']])assert.equal(ctx.giftaleFunnelSource(q,r),expected);
assert.equal(ctx.giftaleFunnelPoint('intro','concept',false,null,[]).stage_rank,1);
assert.equal(ctx.giftaleFunnelPoint('battle','',false,{tutorial:true},[]).stage_rank,4);
assert.equal(ctx.giftaleFunnelPoint('battle','',true,{id:0,floor:2},['grass-cave']).last_stage,'battle:grass-cave:3');
console.log('8 assertions passed');
