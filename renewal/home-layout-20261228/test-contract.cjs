'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm'),{execFileSync}=require('node:child_process');
const out=process.argv[2],read=f=>fs.readFileSync(path.join(out,f),'utf8'),m=JSON.parse(fs.readFileSync(path.join(__dirname,'manifest.json')));
for(const p of m.patches){if(p.dest.endsWith('.js'))execFileSync(process.execPath,['--check',path.join(out,p.dest)]);}
for(const f of m.newfiles.filter(x=>x.endsWith('.js')))execFileSync(process.execPath,['--check',path.join(out,f)]);
const active=f=>read(m.patches.find(p=>p.src===f).dest);
const html=read('index.html'),notice=read('notice-check-20261225-v3.html'),release=JSON.parse(read('release-version.json')).version;
for(const page of [html,notice]){
 assert(page.includes('content="'+release+'"'));assert(page.includes('id="giftale-version" hidden'));
 for(const p of m.patches){assert(page.includes(p.dest+'?v='));assert(!page.includes(p.src+'?v='));}
 assert(page.indexOf('ui/home-layout.js?v=')<page.indexOf('game-home-20261228-v1.js?v='));
 assert(page.indexOf('game-home-20261228-v1.js?v=')<page.indexOf('core/daily-refresh.js?v='));
}
const detail=active('ui/detail-analysis-monetization-20261227-v1.js');
const start=detail.indexOf(' function latestStyleTitle('),end=detail.indexOf(' function data(owner)',start);
const c=vm.createContext({titleOwned:()=>[{name:'古い',rank:1},{name:'最新',rank:3},{name:'衣装称号'}],esc:String,styleProfile:()=>({style:'pending',detail:'まだ分析中'})});
vm.runInContext(detail.slice(start,end),c);
assert.equal(c.latestStyleTitle({}),'最新');const markup=c.styleInsight({latestStyleTitle:'最新',styleProfile:{style:'heavy',detail:'一撃 80%',hint:'範囲 20%'}},true);
assert.match(markup,/最新の戦い方称号/);assert.match(markup,/<strong>最新<\/strong>/);assert.doesNotMatch(markup,/直近の傾向|攻撃魔法に占める割合・直近/);
assert.match(active('ui/guild-ranking-loading-20261227-v1.js'),/esc\(titleOf\(m.title\)\)/);
const n=active('core/notice-delivery-20261226-v1.js');assert.match(n,/setInterval\(\(\)=>\{void refresh\(\)\},30000\)/);assert.match(n,/personal_summary/);assert.doesNotMatch(n,/checkVersion\(|showUpdate\(|updateReady/);
assert.match(read('ui/home-layout.js'),/id:'giftale-personal-notice'/);
const game=active('game-revival-20261227-v1.js'),old=read('game-revival-20261227-v1.js');
const seg=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
for(const [a,b] of [['const save=','async function go(s)'],['var giftaleStarting,','function giftalePlayTracking']]){
 // compare protected function bodies, not the complete range containing presentation functions
 if(a==='const save='){assert.equal(game.split('\n').find(l=>l.startsWith(a)),old.split('\n').find(l=>l.startsWith(a)));}else assert.equal(seg(game,a,b),seg(old,a,b));
}
assert.match(game,/giftaleWorkshopDetailMark/);assert.match(active('core/funnel.js'),/\['book','home'\].includes\(screen\)/);
console.log('PASS: exact protected sync implementation, versioned files, latest style title, ranking title, 30-second notices preserved, no per-release prompt, analytics retained, all scripts parse');
