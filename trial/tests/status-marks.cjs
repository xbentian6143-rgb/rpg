// Effects remain visible in the status rows while the grid stays clear.
const assert=require('node:assert/strict'),fs=require('node:fs');
const read=id=>fs.readFileSync('dist/'+id+'.js','utf8');
const game=read('game'),gallery=read('ui/cast-gallery');
const status=game.split('\n').find(s=>s.startsWith('function statusLine('));
const {statusLine,artExamples,decayEnemyPhaseEffects,consumeActionBuffs,actionBuffSnapshot,decayAttackDebuffs}=
 Function(['core/spell-icons','core/effects','core/learning-effects','ui/enemy-feedback','ui/status-marks','ui/art-examples'].map(read).join('\n')+'\n'+status+
 '\nreturn {statusLine,artExamples,decayEnemyPhaseEffects,consumeActionBuffs,actionBuffSnapshot,decayAttackDebuffs}')();
for(const src of [game,gallery,read('ui/status-marks')]){
 assert.doesNotMatch(src,/giftaleStatus\.marks\(|gt-status\b|gt-sign\b|gt-shell\b/);
}
assert.match(game,/statusLine\(b.effects,battleChar\(\)\)/);
assert.match(game,/statusLine\(e.effects\)/);
for(const ex of Object.values(artExamples)){
 for(const phase of ex.phases){
  for(const u of [phase,...phase.enemies]){
   const html=statusLine(u.effects);
   for(const v of Object.values(u.effects)){
    assert(html.includes('<svg')&&html.includes(v.n+'ターン'),ex.effect);
   }
  }
 }
}
assert.match(statusLine({shield:{q:1,n:2}},{hp:200}),/障壁 2ターン<\/span>/);
assert.doesNotMatch(statusLine({shield:{q:1,n:2}},{hp:200}),/軽減|最大/);
const fx={guard:{n:2},boost:{n:1},root:{n:1}};
assert.match(statusLine(fx),/拘束 1ターン/);
decayEnemyPhaseEffects(fx);
assert.match(statusLine(fx),/防御強化 1ターン/);
assert.match(statusLine(fx),/攻撃強化/);
assert.doesNotMatch(statusLine(fx),/拘束/);
consumeActionBuffs(fx,actionBuffSnapshot(fx));
assert.doesNotMatch(statusLine(fx),/攻撃強化/);
decayEnemyPhaseEffects(fx);
assert.doesNotMatch(statusLine(fx),/gt-state-icon/);
const enemy={effects:{resonance:{n:1,fresh:true}}};
decayAttackDebuffs([enemy]);assert.match(statusLine(enemy.effects),/共鳴/);
decayAttackDebuffs([enemy]);assert.doesNotMatch(statusLine(enemy.effects),/共鳴/);
assert.match(statusLine({boost:{n:2},weak:{n:1}}),/攻撃強化 2ターン.*攻撃低下 1ターン/);
console.log('PASS: off-grid status rows, simultaneous effects, expiry and no persistent tiles');
