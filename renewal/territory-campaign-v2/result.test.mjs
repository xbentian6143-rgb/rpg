import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import vm from 'node:vm';
import {createLive as beta} from './edge/handler.mjs';
import {createLive as latest} from './edge/handler.mjs';

for(const createLive of [beta,latest]){
 let eligible=true,opened=true,winner=null,reads=0,history;
 const run=createLive({
  identity:async()=>({}),context:async()=>({eligible,opened,reason:'training'}),
  read:async()=>assert.fail('status must not read the full campaign'),readWinner:async()=>{reads++;return winner},readOutcome:async()=>({winner,my_history:history,players:{id1:{side:'A',name:'A low'},id2:{side:'A',name:'A high'},id3:{side:'B',name:'B one'}},stats:{id1:{merit:10},id2:{merit:30},id3:{merit:20}}}),commit:()=>assert.fail('status must never write')
 });
 const status=()=>run({}, {protocol:4,op:'campaign-status'});
 assert.deepEqual((await status()).data,{opened:true,eligible:true,reason:'open',winner:null});
 for(const side of ['A','B']){
  winner=side;
  assert.deepEqual((await status()).data,{opened:false,eligible:true,reason:'finished',winner:side,rankings:{A:[{name:'A high',merit:30},{name:'A low',merit:10}],B:[{name:'B one',merit:20}]}});
  opened=false;
  assert.equal((await status()).data.winner,side);
  opened=true;
 }
 history=[{opponent:'Personal player',role:'defense'}];winner='A';assert.deepEqual((await status()).data.myHistory,history);winner=null;opened=false;
 assert.equal((await status()).data.reason,'waiting');
 const before=reads;eligible=false;
 assert.deepEqual((await status()).data,{opened:false,eligible:false,reason:'training'});
 assert.equal(reads,before,'ineligible status cannot read campaign');
 assert.equal((await run({}, {protocol:3,op:'campaign-status'})).status,409);
}

const source=readFileSync(process.argv[2]?resolve(process.argv[2],'territory/story-integration.js'):new URL('./web/story-integration.js',import.meta.url),'utf8');
const owner={records:{'world-tree':true},territoryChapter6V1:{version:1,tutorial:true,chapter:'done',players:{trainee:{side:'A'}},nodes:[],attacks:{}}};
let campaign={opened:true,eligible:true,reason:'open',winner:null};
let membership={qualified:true,side:'A'},renderCount=0;
const scope={p:owner,accountSave:{activeCharacterId:'a'},screen:'dungeon',endgameTab:'territory',render(){renderCount++},GiftaleChapter6:{stages:{done:true},countries:{A:'セレディア王国',B:'ヴァルグレア帝国'}},GiftaleTerritoryRules:{},GiftaleStage1Membership:{current:()=>membership,confirmQualification:async()=>membership},GiftaleTerritoryLive:{campaignStatus:async()=>campaign}};
scope.window=scope;
vm.createContext(scope);vm.runInContext(source,scope);
const story=scope.GiftaleChapter6Story;
await story.refreshWaiting();assert.match(story.waiting(),/開戦中/);assert.match(story.waiting(),/領地戦へ/);
for(const [side,name] of [['A','セレディア王国'],['B','ヴァルグレア帝国']]){
 campaign={opened:false,eligible:true,reason:'finished',winner:side,rankings:{A:[{name:'<script>',merit:30},{name:'A low',merit:10}],B:[{name:'B one',merit:20}]}};
 await story.refreshWaiting();const html=story.waiting();
 assert.ok(html.includes(name+'勝利！'));assert.match(html,/次回出兵までしばしお待ちください/);
 assert.ok(html.includes("GiftaleTerritoryFeedback.open('waiting')"));
 assert.doesNotMatch(html,/領地戦へ|開戦中|累積武勲|<script>/);assert.match(html,/武勲ランキング/);assert.match(html,/&lt;script&gt;/);assert.match(html,/B one/);
}
campaign={opened:false,eligible:true,reason:'finished',winner:'A',previousCampaign:true,opens_at:'2027-01-03T03:00:00Z',rankings:{A:[{name:'Prior',merit:42}],B:[]}};
await story.refreshWaiting();assert.match(story.waiting(),/前回の領地戦/);assert.match(story.waiting(),/12:00（日本時間）/);assert.match(story.waiting(),/Prior/);assert.doesNotMatch(story.waiting(),/領地戦へ/);
campaign={opened:false,eligible:true,reason:'waiting',winner:null};
await story.refreshWaiting();assert.match(story.waiting(),/出兵待ち/);assert.doesNotMatch(story.waiting(),/勝利！/);
campaign={opened:true,eligible:true,reason:'open',winner:null};
await story.refreshWaiting();assert.match(story.waiting(),/領地戦へ/);
scope.accountSave.activeCharacterId='b';assert.doesNotMatch(story.waiting(),/開戦中/);
assert.ok(renderCount>0);
console.log('Territory result: both winners, closed gate, next campaign, account switch, feedback, no campaign writes OK');
