const path=require('node:path'),root=process.argv[2],migrations=path.resolve(__dirname,'../../../supabase/migrations');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({location:{origin:'https://giftale-v2-check.poeticanvil18.chatgpt.site'},giftaleProduction:false,giftaleReading:false});
vm.runInContext(fs.readFileSync(root+'/core/titles.js','utf8'),ctx);
vm.runInContext(fs.readFileSync(root+'/ui/detail-analysis.js','utf8')+';this.api=giftaleDetailAnalysis',ctx);
const {api}=ctx;
assert(api.enabled());ctx.giftaleProduction=true;assert(api.enabled()&&!api.preview());ctx.giftaleReading=true;assert(!api.enabled());ctx.giftaleReading=false;
const a=api.data({achievementStats:{styleV1:{totals:{casts:10,attack:7,damage:1000,kills:3,gravityTracked:2,gravityDamage:100},byCore:{fire:{casts:7,damage:1000,'form:basic':5,'form:area':2},'@heal':{casts:3,'form:basic':3}},contributionV1:{totals:{indirectDamage:60,indirectKills:1,poisonDamage:40,burnDamage:20,casts:5},byCore:{fire:{indirectDamage:60}},completeRuns:2,partialRuns:1}},counters:{'statusApplied:root':2,'statusApplied:poison':3,'statusApplied:ccCooldown':1}}});
assert.equal(a.support,3);assert.equal(a.damage,1060);assert.equal(a.kills,4);assert.equal(a.byCore[0].damage,1060);assert.equal(a.byForm.basic,8);assert.equal(a.statuses.length,2);assert.equal(a.statuses[0].name,'毒');
const free=api.render(a,false),paid=api.render(a,true);
assert(free.includes('30%')&&!free.includes('火傷'));assert(paid.includes('火傷')&&paid.includes('拘束')&&paid.includes('重力の割合ダメージ')&&paid.includes('1,060'));
assert(api.render(api.data({}),true).includes('未計測'));
console.log('Detail analysis aggregates, no double counting, free versus paid, status coverage and production guard passed.');
const b=api.data({achievementStats:{styleV1:{totals:{casts:5,attack:2,damage:300,kills:2},byCore:{water:{casts:2,damage:300,'form:basic':2},'@heal':{casts:3,'form:aura':3}},casts:[{maxHit:250}],contributionV1:{totals:{casts:5,indirectDamage:10,poisonDamage:10},completeRuns:1}}}});
const members=[{name:'一人目',stats:a},{name:'二人目',stats:b}],joined=api.aggregate(members,3600);
assert.equal(joined.casts,15);assert.equal(joined.damage,1370);assert.equal(joined.kills,6);assert.equal(joined.byForm.basic,10);assert.equal(joined.maxHit,250);assert.equal(joined.seconds,3600);
assert(api.render(joined,false).includes('conic-gradient')&&api.render(joined,false).includes('1時間'));
assert(api.render(joined,true).includes('パーティの与ダメージ比較'));
assert(api.render(b,true).includes('魔法使用回数 TOP 10'));
assert(api.render(api.data({}),false).includes('未計測'));
console.log('Party aggregation, report charts, missing values and individual drilldown passed.');

const shield=api.data({achievementStats:{counters:{'statusApplied:shield':2,'statusApplied:burn':0},styleV1:{totals:{casts:3,attack:1,damage:50},contributionV1:{totals:{casts:3},completeRuns:1}}}});
const shieldReport=api.render(shield,true);
assert(shieldReport.includes('防御付与')&&!shieldReport.includes('shield'));
for(const absent of ['火傷','毒','重力の割合ダメージ','設置・持続床','反射'])assert(!shieldReport.includes(absent),absent);
assert.equal(shield.statuses.length,1);
assert(!api.render(b,true).includes('火傷')&&!api.render(b,true).includes('重力の割合ダメージ'));

const window=(n,attack,forms,heavy,sweep,efficient)=>({n,attack,forms,elements:{},arts:{},effective:0,heavy,sweep,efficient,sacrifice:0,wins:0,low:0});
const sniper=api.styleProfile(window(300,280,{ranged:240,area:6,emission:34},59,18,152));
const sweeper=api.styleProfile(window(300,245,{melee:8,ranged:34,area:148,emission:25,aura:30},65,51,90));
const fighter=api.styleProfile(window(190,178,{melee:87,ranged:89,emission:2},42,0,87));
assert.equal(sniper.style,'ranged');assert.equal(sniper.detail,'遠距離単点 85.7%');
assert.equal(sweeper.style,'sweep');assert.equal(sweeper.detail,'複数の敵を同時撃破 20.8%');assert.equal(sweeper.hint,'範囲魔法 60.4%');
assert.equal(fighter.style,'melee');assert.equal(fighter.detail,'近距離単点 48.9%');assert.equal(fighter.hint,'遠距離単点 50%');
assert.equal(api.castProfile(Array.from({length:29},()=>({attack:1,form:'basic',reach:'ranged'}))).style,'pending');
assert.equal(api.castProfile(Array.from({length:31},()=>({attack:1,form:'basic'}))).style,'pending','old untracked reach must not be guessed');
assert.equal(api.castProfile(Array.from({length:35},()=>({attack:0,effect:'heal',heal:5}))).style,'heal');
const tracked=api.data({achievementStats:{styleV1:{totals:{casts:1000,attack:1000},casts:Array.from({length:301},()=>({attack:1,form:'basic',reach:'ranged',core:'water'}))}}});
assert.equal(tracked.styleProfile.n,300);assert.equal(tracked.styleProfile.style,'ranged');
const styles=api.aggregate([{name:'A',stats:{...a,styleProfile:sniper}},{name:'B',stats:{...b,styleProfile:sweeper}},{name:'C',stats:{...b,styleProfile:fighter}}],null);
for(const label of ['遠距離・狙撃手','掃討者','近距離・魔闘士'])assert(api.render(styles,true).includes(label));
const freeStyles=api.render(styles,false),paidStyles=api.render(styles,true);
assert(freeStyles.includes('戦い方の傾向'));
for(const label of ['遠距離・狙撃手','掃討者','近距離・魔闘士'])assert(freeStyles.includes(label));
for(const detail of [sniper.detail,sweeper.detail,sweeper.hint,fighter.detail,fighter.hint,'直近 300回','攻撃魔法に占める割合']){
 assert(!freeStyles.includes(detail),'Free report exposes detail '+detail);
 assert(paidStyles.includes(detail),'Paid report missing detail '+detail);
}
assert(api.render({...a,styleProfile:sniper},false).includes('遠距離・狙撃手'));
assert(!api.render({...a,styleProfile:sniper},false).includes(sniper.detail));
console.log('Recent battle style, distinct real aggregate patterns, title thresholds, missing reach, free gating passed.');

assert.match(fs.readFileSync(root+'/ui/detail-analysis.js','utf8'),/if\(!isDev\)paid=active/);
