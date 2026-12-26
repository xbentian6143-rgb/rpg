'use strict';
const path=require('node:path'),root=process.argv[2],migrations=path.resolve(__dirname,'../../../supabase/migrations');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(root+'/ui/feature-announcements.js','utf8')+';this.api=giftaleFeatureAnnouncements',ctx);
const api=ctx.api,keys=['grass-cave','pack-forest','flame-ruins','deep-sea-temple','sky-tower','demon-castle','twin-fort','phantom-maze','union-sanctuary','silver-city','moon-corridor','forgotten-palace','star-waste','void-gate','world-tree'];
const owner=n=>({records:Object.fromEntries(keys.slice(0,n).map(k=>[k,{count:1}]))});
const result=(p,s,screen='home',n=2)=>JSON.stringify(api.choose(p,s,screen,n));
const expect=(p,s,screen,kind,features)=>assert.equal(result(p,s,screen),JSON.stringify({kind,features}));
const no=(p,s,screen,n=2)=>assert.equal(result(p,s,screen,n),'null');
const next=owner(8),nextState=api.capture(next);no(next,nextState,'home');no(next,nextState,'dungeon');
next.records=owner(9).records;next.returnMap={pending:'leader'};no(next,nextState,'dungeon');
delete next.returnMap;expect(next,nextState,'dungeon','story',['ranking']);
api.mark(nextState,api.choose(next,nextState,'dungeon',2));no(next,nextState,'home');
const reload=JSON.parse(JSON.stringify(next));assert.equal(api.capture(reload).mode.ranking,'story');no(reload,api.capture(reload),'home');
reload.records=owner(10).records;reload.returnMap={result:{name:'白銀の廃都',story:'勝利'}};no(reload,api.capture(reload),'dungeon');
delete reload.returnMap;expect(reload,api.capture(reload),'dungeon','story',['report']);api.mark(api.capture(reload),api.choose(reload,api.capture(reload),'dungeon',2));no(reload,api.capture(reload),'home');
const oldRank=owner(9),oldRankState=api.capture(oldRank);no(oldRank,oldRankState,'dungeon');expect(oldRank,oldRankState,'home','update',['ranking']);api.mark(oldRankState,api.choose(oldRank,oldRankState,'home',2));no(oldRank,oldRankState,'home');oldRank.records=owner(10).records;expect(oldRank,oldRankState,'dungeon','story',['report']);
const oldBoth=owner(15),oldBothState=api.capture(oldBoth);no(oldBoth,oldBothState,'dungeon');expect(oldBoth,oldBothState,'home','update',['ranking','report']);api.mark(oldBothState,api.choose(oldBoth,oldBothState,'home',2));no(oldBoth,oldBothState,'home');
const reportOnly=owner(10),reportOnlyState=api.capture(reportOnly);reportOnlyState.seen.ranking=true;expect(reportOnly,reportOnlyState,'home','update',['report']);
const pending=owner(9);pending.returnMap={pending:'invite'};const pendingState=api.capture(pending);assert.equal(pendingState.mode.ranking,'story');no(pending,pendingState,'dungeon');delete pending.returnMap;expect(pending,pendingState,'dungeon','story',['ranking']);
const pendingReport=owner(10);pendingReport.returnMap={result:{name:'白銀の廃都',story:'勝利'}};const pendingReportState=api.capture(pendingReport);assert.equal(pendingReportState.mode.report,'story');no(pendingReport,pendingReportState,'dungeon');delete pendingReport.returnMap;expect(pendingReport,pendingReportState,'dungeon','story',['report']);
const before=owner(0),beforeState=api.capture(before);for(const screen of ['intro','battle','dungeon','home','shop'])no(before,beforeState,screen);before.records=owner(9).records;for(const screen of ['intro','battle','shop','book','story'])no(before,beforeState,screen);no(before,beforeState,'home',1);
for(const k of ['ranking','report']){
 const h=api.markup({kind:'story',features:[k]},[{name:'<bad>',label:'遠距離・狙撃手'}]);
 assert(h.includes('data-feature-action="'+k+'"')&&!h.includes('アップデート')&&!h.includes('<bad>'));
}
const both=api.markup({kind:'update',features:['ranking','report']});assert(both.includes('Giftale アップデート')&&both.includes('data-feature-action="ranking"')&&both.includes('data-feature-action="report"'));
const rank=api.markup({kind:'update',features:['ranking']});assert(rank.includes('ギルドランキング')&&!rank.includes('冒険の記録'));
const report=api.markup({kind:'update',features:['report']});assert(report.includes('冒険の記録')&&!report.includes('ギルドランキング'));
const game=fs.readFileSync(root+'/game.js','utf8'),engagement=fs.readFileSync(root+'/ui/engagement.js','utf8'),index=fs.readFileSync(root+'/index.html','utf8');
assert(game.includes('giftaleFeatureAnnouncements.capture(p)')&&!game.includes('giftaleDetailAnalysis.scheduleNotice()'));
assert(engagement.indexOf('if(!safe())return;')<engagement.indexOf('giftaleFeatureAnnouncements.check()'));
assert(index.indexOf('ui/feature-announcements.js')<index.indexOf('id="giftale-game-script"'));
console.log('Feature announcements: new, pre-threshold, old, mixed, pending story/result, reload, no repeat, safe screens, markup, production integration passed.');

for(const kind of ['story','update']){const html=api.markup({kind,features:['report']});for(const term of ['魔法発動回数','累計与ダメージ','敵撃破数'])assert(html.includes(term),kind+' missing '+term)}

for(const kind of ['story','update']){const html=api.markup({kind,features:['ranking']});assert(html.includes('実績を見てみましょう'));assert(!html.includes('競'))}