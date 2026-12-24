const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=process.argv[2];if(!dist)throw Error('Provide distribution path');
const sandbox={window:{navigator:{language:'ja-JP'},localStorage:{getItem:()=>null,setItem(){}}}};
vm.createContext(sandbox);
for(const f of ['en.js','runtime.js'])vm.runInContext(fs.readFileSync(path.join(dist,'i18n',f),'utf8'),sandbox);
const t=sandbox.window.GiftaleI18n;
assert.equal(t.language,'ja');
const cases={'ホーム':'Home','ファイアボール':'Fireball','マグマストーム':'Magma Storm','火属性魔法':'Fire Magic','① 移動先を選択（最大 2 マス）':'① Choose a destination (up to 2 tiles)','第七章':'Chapter 7','Lv.2で習得':'Learned at Lv.2','名前：本田':'Name: 本田','魔力 23':'Power 23','スライムの攻撃！':'Slime attacks!','風属性':'Wind Element','エミリア':'Emilia','魔法書':'Spellbook','土属性 / 放出系 / 直線':'Earth Element / Projected Area / Line','紅蓮の闘士':'Crimson Flame Fighter','翠緑の騎士セット':'Verdant Knight Set','4列 4行 移動可能':'Column 4, Row 4 · Move Available','HP +0 / 残3回':'HP +0 / 3 left'};
Object.assign(cases,{
 '火属性の魔法が効かない……？':'My fire magic isn’t working?!',
 '雷属性の魔法が効かない……？':'My lightning magic isn’t working?!',
 'ゴーレム 撃破！':'Golem defeated!',
 '討伐 1体 · 耐性 1/20':'Defeated: 1 · Elements revealed: 1/20',
 'この階層の魔物 1種類':'Monsters on This Floor: 1 type',
 'この階層の魔物 3種類':'Monsters on This Floor: 3 types',
 '主人公の「フレイムランス」：ゴブリン 1に42ダメージ（属性倍率×1.2）':'You cast Flame Lance on Goblin 1 for 42 damage (×1.2).',
 '階層クリア！次の階層へ進めます。\n主人公の「フレイムランス」：ゴブリン 1に42ダメージ（属性倍率×1.2）\n主人公は移動した':'Floor cleared! You can move on to the next floor.\nYou cast Flame Lance on Goblin 1 for 42 damage (×1.2).\nYou moved.',
 'ゴーレムの障壁に弾かれた！　火属性 0%':'The golem’s barrier blocked your fire magic! (0% damage)',
 '1マス':'1 tile',
 'ゴブリン 2の攻撃準備':'Goblin 2 prepares an attack.',
 'ゴブリン 2の行動':'Goblin 2 takes a turn.',
 '毒属性の覚醒':'Poison Awakening',
 '2マス先の敵を狙う':'Target an enemy 2 tiles away.',
 '毒が2ターン続く。敵の体力を削りながら距離をとろう。':'Poison lasts 2 turns. Keep your distance while it wears the enemy down.',
 '毒：最大HPの 5.8% / ターン':'Poison: 5.8% of max HP per turn',

 '単点1マス':'Single Target',
 '自分のHP＋45':'Restore 45 HP to self',
 'ゴーレム 撃破！':'Golem defeated!',
 '2マス':'2 tiles'
});
for(const [a,b] of Object.entries(cases))assert.equal(t.translate(a),b,a);
assert.equal(t.translate('未知の日本語テキストです。'),'未知の日本語テキストです。');
t.setLanguage('en');assert.equal(t.language,'en');t.setLanguage('ja');assert.equal(t.language,'ja');
const html=fs.readFileSync(path.join(dist,'index.html'),'utf8');assert.match(html,/i18n\/runtime.js/);
const game=fs.readFileSync(path.join(dist,'game.js'),'utf8');assert.match(game,/GiftaleI18n\?\.translate/);
assert.match(fs.readFileSync(path.join(dist,'core/titles.js'),'utf8'),/GiftaleI18n\?\.originalText/);
console.log('Localization smoke tests passed ('+Object.keys(cases).length+' translation cases and language toggles).');
