const fs=require('fs'),assert=require('node:assert/strict'),read=f=>fs.readFileSync('dist/'+f+'.js','utf8');
const files=['data/definitions','core/endgame','data/learning-catalog','core/learning','core/learning-performance','core/learning-tuning','core/renewal','core/geometry','core/battle','core/effects','core/learning-effects','core/learning-battle','core/enemy-ai','core/turn-flow','core/spell-icons','core/presentation','ui/art-fx','ui/impact-marks','ui/battle-fx','ui/enemy-feedback','ui/status-marks','core/spell-ui'];
const names=read('game').split('\n').filter(s=>/^(const (esc|effectName|extraNames|learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames|learnEffectNames|partyKeys)=|function (learnDef|learnIcon|learnMeta|learnName|learnBaseName|learnRecovery|battleChar|statusLine|enemyLabel|enemyNumber|enemyCards|partyStore|partyLoad|partyPanel)\()/.test(s)).join('\n');
const header=files.map(read).join('\n')+'\n'+names+'\n'+`const styleCast=()=>{},styleDamage=()=>{},achievementAdd=()=>{},achievementMax=()=>{},monsterArt=()=>'';
let lastTap=null,p,b;
const text=s=>s.replace(/<[^>]*>/g,'').replace(/\\s+/g,' ').trim();
`;
Function('assert',header+`
function probe(seed,random=0,mode=''){
 p={power:100,hp:185,mp:180,level:2,defense:100,uses:{},spellUses:{}};learningInitCharacter(p,seed);
 const s=p.learning.spells.find(v=>v.level===2&&!v.core.includes('@'));
 const e={x:3,y:2,id:'slime',name:'スライム',hp:1000,max:1000,atk:20,pattern:0,turn:0,range:2,effects:{}};
 b={pos:{x:3,y:4},aim:{x:3,y:2},enemies:[e],id:1,fields:[],walls:[],hp:p.hp,mp:p.mp,phase:'magic',deck:[s.id],effects:{},turn:0,log:[]};
 if(s.core==='life'){b.hp-=10;b.effects.burn={n:2,q:1}}
 if(mode==='boost'){e.effects.break={n:2,q:1};e.effects.resonance={n:1,q:1};b.effects.boost={n:2,q:1}}
 if(mode==='cool')e.effects.ccCooldown={n:1,q:1};

 for(const ms of learningResolveCast(p,b,s.id,{random:()=>random})){}
 return [s.core,text(enemyFeedback.heads(b.fx)),text(statusLine(e.effects)),b.log.join('/')];
}

for(const [seed,display] of [[3,'耐性無効化'],[5,'火傷'],[8,'拘束'],[9,'凍結'],[10,'毒'],[14,'暗闇'],[70,'共鳴']]){
 const [core,heads,status,log]=probe(seed);
 assert.equal(heads,display,core);
 assert(status.includes(display+' ')&&status.includes('ターン'),core);
 assert(log.includes(display+'を付与'),core);
 assert.doesNotMatch(log,/poison|burn|freeze|ccCooldown|voidWeak|resonance/);
}
assert.equal(probe(9,.999)[1],'凍結失敗');
assert.equal(probe(9,0,'cool')[1],'凍結耐性');
assert.equal(probe(0)[1],'再行動');
assert.equal(probe(0,.999)[1],'再行動なし');
assert.equal(probe(6)[1],'火傷解除HP回復');
assert.equal(probe(2)[1],'引き寄せ');
const blast=probe(12,0,'boost')[1];
for(const str of ['攻撃強化','共鳴発動','防御低下','押し出し'])assert(blast.includes(str));
for(const l of b.fx.labels.filter(t=>t.text!=='攻撃強化')){
 assert.equal(l.x,b.enemies[0].x);assert.equal(l.y,b.enemies[0].y);
}
assert.equal(b.fx.impacts[0].y,b.enemies[0].y);
const support={pos:{x:1,y:2},hp:12,effects:{}},expected={
 guard:'防御強化',boost:'攻撃強化',regen:'HP再生',manaregen:'MP再生',evade:'回避強化',
 reflect:'反射',nullify:'ダメージ無効',shield:'障壁',poison:'毒',burn:'火傷',paralyze:'麻痺'
};
for(const [key,label] of Object.entries(expected)){
 const first={n:2,q:1};
 support.effects[key]=first;
 const fx={kind:'magic',impacts:[]};
 const subject={t:support,x:1,y:2,hp:12,was:first,fx:JSON.stringify(support.effects)};
 support.effects[key]={...first};
 castFeedback({fx,enemies:[]},{target:'ally'},{effect:key},[support.pos],[subject]);
 assert.equal(text(enemyFeedback.heads(fx)),label,'refresh '+key);
 const member=enemyFeedback.member(support,false);
 assert(member.includes(label+' 2ターン'),member);
 assert.doesNotMatch(member,/最大|軽減|2T/);
 assert(text(statusLine(support.effects,p)).includes(label+' 2ターン'));
}
assert.equal(enemyFeedback.member({...support,hp:0},false),'戦闘不能');
assert.equal(enemyFeedback.heads(null),'');
const first={x:0,y:0,text:'火傷',tone:'harm'};
const group=enemyFeedback.heads({labels:[first,first,{...first,text:'毒'},{...first,x:1,text:'<b>'},{...first,y:7,text:'invalid'}]});
assert.equal(text(group),'火傷毒&lt;b>');
assert(group.includes('grid-area:1/1')&&group.includes('grid-area:1/2'));
assert.match(giftaleArtWall(25,3),/壁生成 3ターン/);
console.log('PASS: localized names, application and activation, refresh, party status and head placement');
`)(assert);
