/* Localization presentation layer. Internal game strings & saved data remain canonical Japanese. */
(function(root){
  'use strict';
  const ja=/[\u3040-\u30ff\u3400-\u9fff]/;
  const dict=root.GiftaleEnglishDictionary||{};
  const exact=new Map(Object.entries(dict));
  const key='giftale-display-language-v1';
  const knownPrefixes=['ブラスト','アイス','マグマ','ヴァイン','ホーリー','シャドウ','ヴェノム','クリスタル','マグネット','ソニック','グラビティ','クロノ','アストラル','ライフ','ヴォイド'];
  const knownSuffixes=['ボール','アロー','ランス','ノヴァ','ブラスト','カノン','ウェーブ','ストーム','オーラ','フィールド'];
  const elements=['火','炎','水','風','土','雷','爆発','氷','溶岩','植物','光','闇','毒','結晶','磁力','音','重力','時間','空間','生命','虚無'];
  const actor=s=>s==='主人公'?'You':translate(s);
  const count=(n,s)=>n+' '+s+(Number(n)===1?'':'s');
  // Full sentences generated from names, values, and story choices need grammar,
  // not independent word replacements. These rules run before generic token fallback.
  const structured=[
    [/^最大HPを\s*(\d+)消費$/,m=>'Costs '+m[1]+' Max HP'],
    [/^最大HP\s*(\d+)\s*消費$/,m=>'Costs '+m[1]+' Max HP'],
    [/^(毒|火傷)：最大HPの\s*([\d.]+)%$/,m=>translate(m[1])+': '+m[2]+'% of max HP'],
    [/^(毒|火傷)：最大HPの\s*([\d.]+)%\s*\/\s*ターン\s*\/\s*持続\s*(\d+)ターン$/,m=>translate(m[1])+': '+m[2]+'% of max HP per turn · Lasts '+count(m[3],'turn')],
    [/^魔法書の案内\s*(\d+\/\d+)$/,m=>'Spellbook Guide '+m[1]],

    [/^(.+?)の魔法使い$/,m=>translate(m[1].replace(/×/g,' / '))+' Mage'],
    [/^(.+?)の共有カード$/,m=>translate(m[1])+"'s Share Card"],
    [/^(.+?)「(.+?)」$/,m=>translate(m[1])+': '+translate('「'+m[2]+'」')],
    [/^(.+?)が指さす先に、折れた石柱が並んでいる。$/,m=>translate(m[1])+' points toward a row of broken stone pillars.'],
    [/^(.+?)が、古びた絵葉書をそっとしまった。$/,m=>translate(m[1])+' quietly puts away the old postcard.'],
    [/^(.+?)が、そっと絵葉書を取り出した。$/,m=>translate(m[1])+' gently takes out the postcard.'],
    [/^吹き抜けた風に、(.+?)の手帳から古い絵葉書が一枚、舞い落ちた。$/,m=>'A gust of wind sends an old postcard fluttering from '+translate(m[1])+"'s notebook."],
    [/^(.+?)が子どもを抱き上げ、あなたが石段の上からふたりを引き上げた。最後の一段が波に沈んだ。$/,m=>translate(m[1])+' lifts the child, and you pull them both up the stone steps. The last step disappears beneath the waves.'],
    [/^月の回廊を抜けた夜。たき火を囲んでいた(.+?)が、ふいに胸に手を当てた。$/,m=>'That night, after leaving the Moonlit Corridor, '+translate(m[1])+' suddenly places a hand over their heart by the campfire.'],
    [/^私が使うのは(.+?)と(.+?)の魔法だよ。$/,m=>'I use '+translate(m[1])+' and '+translate(m[2])+' magic.'],
    [/^(.+?)と(.+?)が使えるよ！\s*初めて(.+?)に目覚めた日、(.+?)んだ！$/,m=>'I can use '+translate(m[1])+' and '+translate(m[2])+' magic! When my '+translate(m[3])+' gift first awakened, '+translate(m[4]).replace(/^I /,'I ')+'!'],
    [/^最初は(.+?)だけだったよ。ある日、(.+?)の。それが初めての(.+?)の魔法。$/,m=>'At first, I only knew '+translate(m[1])+' magic. Then one day, '+translate(m[2])+'. That was my first taste of '+translate(m[3])+' magic.'],
    [/^得意な属性は(.+?)と(.+?)です。(.+?)のが、(.+?)に目覚めたきっかけでした。$/,m=>'My gifts are '+translate(m[1])+' and '+translate(m[2])+'. '+translate(m[3])+'. That was when my '+translate(m[4])+' gift awakened.'],
    [/^……(.+?)と(.+?)が使える。ある日、(.+?)。あの時が最初だった。$/,m=>'...I can use '+translate(m[1])+' and '+translate(m[2])+' magic. One day, '+translate(m[3])+'. That was the first time.'],
    [/^(.+?)が(.+?)を狙って大技を溜めた（移動後に射程(\d+)マス）$/,m=>translate(m[1])+' charges a special attack targeting '+(m[2]==='主人公'?'you':actor(m[2]))+' (range '+m[3]+' after moving).'],
    [/^(.+?)の大技は不発（(.+?)）$/,m=>translate(m[1])+"'s special attack failed ("+translate(m[2])+').'],
    [/^(.+?)：攻撃を無効化し(\d+)ダメージ反射$/,m=>actor(m[1])+' negated the attack and reflected '+m[2]+' damage.'],
    [/^(.+?)：攻撃を無効化$/,m=>actor(m[1])+' negated the attack.'],
    [/^(.+?)：(.+?)ダメージを無効化$/,m=>actor(m[1])+' negated '+translate(m[2]).toLowerCase()+' damage.'],
    [/^(.+?)の(.+?)：(.+?)に(\d+)ダメージ（障壁で(\d+)軽減・障壁消費）$/,m=>translate(m[1])+' used '+translate(m[2])+' on '+actor(m[3])+' for '+m[4]+' damage (barrier absorbed '+m[5]+').'],
    [/^(.+?)の魔力吸収：(.+?)のMP −(\d+)$/,m=>translate(m[1])+' drained '+m[3]+' MP from '+actor(m[2])+'.'],
    [/^(.+?)は(.+?)で(\d+)ダメージを受けた$/,m=>actor(m[1])+' took '+m[3]+' '+translate(m[2]).toLowerCase()+' damage.'],
    [/^(.+?)の自己再生\s*[+＋]?(\d+)$/,m=>translate(m[1])+' regenerated '+m[2]+' HP.'],
    [/^(.+?)は大技を準備中$/,m=>translate(m[1])+' is charging a special attack.'],
    [/^(.+?)が移動$/,m=>translate(m[1])+' moved.'],
    [/^(.+?)を1マス押し出した$/,m=>'Pushed '+actor(m[1])+' back 1 tile.'],
    [/^外殻：直接ダメージ(\d+)%軽減（HP50%超）$/,m=>'Shell: '+m[1]+'% direct damage reduction while above 50% HP'],
    [/^(.+?)がダメージを無効化$/,m=>translate(m[1])+' negated the damage.'],
    [/^(.+?)の装備している魔法を変更可能に！$/,m=>'You can now change '+translate(m[1])+"'s equipped spells!"],
    [/^(.+?)(?:が|の)得意な魔法$/,m=>translate(m[1])+"'s Spell Specialties"],
    [/^近距離の(.+?)魔法$/,m=>'Melee '+translate(m[1])+' Magic'],
    [/^遠距離の(.+?)魔法$/,m=>'Ranged '+translate(m[1])+' Magic'],
    [/^(.+?)の魔法$/,m=>translate(m[1])+' Magic'],
    [/^(.+?)の攻撃魔法$/,m=>translate(m[1])+' Attack Spells'],
    [/^(.+?)の範囲拡大$/,m=>translate(m[1])+' — Wider Area'],
    [/^(.+?)の射程延長$/,m=>translate(m[1])+' — Longer Range'],
    [/^(.+?)の消費効率$/,m=>translate(m[1])+' — MP Efficiency'],
    [/^(.+?)の持続延長$/,m=>translate(m[1])+' — Longer Duration'],
    [/^累計(\d+)日\s*・\s*受取済み(\d+).*$/,m=>m[1]+' days played · '+m[2]+' claimed'],
    [/^ソロ塔\s*(\d+)F・共闘塔\s*(\d+)F$/,m=>'Solo Tower '+m[1]+'F · Co-op Tower '+m[2]+'F'],
    [/^(\d+)F踏破$/,m=>'Floor '+m[1]+' Cleared'],
    [/^第([一二三四五0-9]+)章クリア$/,m=>'Chapter '+chapterNum(m[1])+' Cleared'],
    [/^(.+?)（自分なら最大(\d+)）$/,m=>translate(m[1])+' (up to '+m[2]+' on self)'],
    [/^(.+?)が「(.+?)」を習得$/,m=>translate(m[1])+' learned '+translate(m[2])+'!'],
    [/^レベルアップ！ Lv\.(\d+)$/,m=>'Level Up! Lv. '+m[1]],
    [/^次の解放 Lv\.(\d+)$/,m=>'Next Unlock: Lv. '+m[1]],
    [/^(.+?)は未開放です$/,m=>translate(m[1])+' is not unlocked yet.'],
    [/^「(.+?)」を装備解除して、空き枠を作ってみよう。$/,m=>'Unequip '+translate(m[1])+' to free up a spell slot.'],
    [/^空いた枠に「(.+?)」を装備してみよう。$/,m=>'Equip '+translate(m[1])+' in the empty slot.'],
    [/^「(.+?)」の「改良」を押してみよう。$/,m=>'Select Refine on '+translate(m[1])+'.'],
    [/^(.+?)の着せ替え$/,m=>translate(m[1])+"'s Wardrobe"],
    [/^(.+?)の才能$/,m=>translate(m[1])+"'s Gifts"],
    [/^(.+?)で解放$/,m=>'Unlocks at '+translate(m[1])],
    [/^(.+?)が授けられました！$/,m=>'Awarded: '+translate(m[1])+'!'],
    [/^(.+?)が付与されました！$/,m=>'Granted: '+translate(m[1])+'!'],
    [/^(.+?)に「(.+?)」が宿りました。$/,m=>translate(m[1])+' gained '+translate(m[2])+'.'],
    [/^交換チケットで1セット入手（残り(\d+)枚）$/,m=>'Redeem 1 Set ('+m[1]+' tickets left)'],
    [/^(.+?)を交換チケット1枚で1セット永久入手しますか？$/,m=>'Redeem 1 ticket to permanently own the '+translate(m[1])+' set?'],
    [/^毎月1枚獲得。対象の衣装シリーズを永久に入手できます。現在(\d+)枚所持。$/,m=>'Earn one ticket each month to permanently unlock an eligible outfit set. You have '+count(m[1],'ticket')+'.'],
    [/^未所持の(\d+)点だけ追加購入。¥\s*(\d+)$/,m=>'Buy only the '+m[1]+' missing items: ¥'+m[2]],
    [/^デザインを選ぶ（(\d+)種）$/,m=>'Choose Design ('+m[1]+')'],
    [/^色を選ぶ（(\d+)色）$/,m=>'Choose Color ('+m[1]+')'],
    [/^(.+?)を受け取りました！$/,m=>'Received '+translate(m[1])+'!'],
    [/^(.+?)が装備中$/,m=>'Equipped by '+translate(m[1])],
    [/^(.+?)に装備する$/,m=>'Equip on '+translate(m[1])],
    [/^初めて使えたのは、(.+?)の魔法。草原でスライムを退けた。$/,m=>'Your first gift was '+translate(m[1])+' magic. You drove off a slime in the grasslands.'],
    [/^ゴーレムの障壁に行く手を阻まれたとき、あなたの中で(.+?)の魔法が目を覚ました。$/,m=>'When the golem’s barrier blocked your path, '+translate(m[1])+' magic awakened within you.'],
    [/^「(.+?)」が、障壁を突き破った。$/,m=>translate(m[1])+' shattered the barrier.'],
    [/^あなたは「(.+?)」と書いた。$/,m=>'You wrote “'+translate(m[1])+'.”'],
    [/^(.+?)は二枚の紙を魔法書に挟んだ。$/,m=>translate(m[1])+' tucked both pieces of paper into the spellbook.'],
    [/^(.+?)は荷物をまとめ、帰り支度を始めた。$/,m=>translate(m[1])+' packed up and prepared to head home.'],
    [/^(.+?)が、?正式に旅の仲間になった。$/,m=>translate(m[1])+' officially joined your party.'],
    [/^(.+?)の手から、初めて(.+?)の魔法が放たれた。$/,m=>translate(m[1])+' cast '+translate(m[2])+' magic for the first time.'],
    [/^(.+?)は、(.+?)の力を別の形で使えるようになった。$/,m=>translate(m[1])+' learned to wield '+translate(m[2])+' in a new way.'],
    [/^(.+?)は絵葉書を取り出し、目の前の景色と見比べた。$/,m=>translate(m[1])+' took out the postcard and compared it with the landscape.'],
    [/^あなたが肩を貸し、(.+?)が靴を預かる。$/,m=>'You offered a shoulder while '+translate(m[1])+' held the shoes.'],
    [/^(.+?)が片足で跳ねるたびに、三人で笑った。$/,m=>'The three of you laughed whenever '+translate(m[1])+' hopped on one foot.'],
    [/^そう言って、(.+?)は紙を二枚ちぎり、ふたりに差し出した。$/,m=>'With that, '+translate(m[1])+' tore off two pieces of paper and handed them to you both.'],
    [/^「(.+?)」は、あとから魔法書でも装備できます。$/,m=>'You can equip '+translate(m[1])+' later in the Spellbook.'],
    [/^(.+?)の癒し手$/,m=>translate(m[1])+' Healer'],
    [/^(.+?)の策士$/,m=>translate(m[1])+' Tactician'],
    [/^(.+?)の守り手$/,m=>translate(m[1])+' Guardian'],
    [/^(.+?)の灯守$/,m=>translate(m[1])+' Lightkeeper'],
    [/^(.+?)の術師$/,m=>translate(m[1])+' Mage'],
    [/^(.+?)のHPを少しずつ回復する$/,m=>'Gradually restore HP to '+translate(m[1])],
    [/^(.+?)のMPを少しずつ回復する$/,m=>'Gradually restore MP to '+translate(m[1])],
    [/^(.+?)の(防御力|攻撃力)を(高める|下げる)$/,m=>(m[3]==='高める'?'Boost ':'Reduce ')+translate(m[1])+"'s "+(m[2]==='防御力'?'defense':'attack')],
    [/^(.+?)の状態異常を取り除く$/,m=>'Remove status ailments from '+translate(m[1])],
    [/^(.+?)にバリアを張る$/,m=>'Shield '+translate(m[1])],
    [/^(.+?)の動きを封じる$/,m=>'Immobilize '+translate(m[1])],
    [/^(.+?)の視界を奪う$/,m=>'Blind '+translate(m[1])],
    [/^(.+?)の回復を妨げる$/,m=>'Block healing for '+translate(m[1])],
    [/^(.+?)を押し出す$/,m=>'Push back '+translate(m[1])],
    [/^(.+?)を引き寄せる$/,m=>'Pull '+translate(m[1])+' closer'],
    [/^(.+?)の魔法を封じる$/,m=>'Seal '+translate(m[1])+"'s magic"],
    [/^ほか(\d+)つの魔法$/,m=>'And '+count(m[1],'more spell')],
  ];
  const patterns=[
    [/^(.+?)の攻撃準備$/,m=>translate(m[1])+' prepares an attack.'],
    [/^(.+?)の行動$/,m=>translate(m[1])+' takes a turn.'],
    [/^(.+?)の範囲攻撃[！!]$/,m=>translate(m[1])+' uses an area attack!'],
    [/^(.+?)属性の覚醒$/,m=>translate(m[1])+' Awakening'],
    [/^(\d+)マス先の敵を狙う$/,m=>'Target an enemy '+count(m[1],'tile')+' away.'],
    [/^毒が(\d+)ターン続く。敵の体力を削りながら距離をとろう。$/,m=>'Poison lasts '+count(m[1],'turn')+'. Keep your distance while it wears the enemy down.'],
    [/^凍結が決まれば、(\d+)ターンのあいだ敵の動きを止められる。$/,m=>'A successful freeze immobilizes the enemy for '+count(m[1],'turn')+'.'],
    [/^火傷で(\d+)ターンにわたり追加のダメージを与える。$/,m=>'Burn the enemy for extra damage over '+count(m[1],'turn')+'.'],
    [/^(\d+)ターンのあいだ敵の移動を封じる。(離れた位置から狙おう。|足止めしている間に距離をとろう。)$/,m=>'Root the enemy for '+count(m[1],'turn')+'. '+(m[2].startsWith('離れ')?'Attack from a safe distance.':'Use the time to back away.')],
    [/^敵を攻撃しながら自分のHPを(\d+)回復。(範囲内の仲間も癒せる。)?$/,m=>'Damage enemies and restore '+m[1]+' of your HP.'+(m[2]?' Allies in the area are healed too.':'')],
    [/^敵の視界を奪い、(\d+)ターンのあいだ攻撃を外しやすくする。$/,m=>'Blind enemies, making their attacks more likely to miss for '+count(m[1],'turn')+'.'],
    [/^敵を攻撃して自分に障壁。次の一撃を最大(\d+)軽減する。$/,m=>'Attack an enemy and shield yourself, absorbing up to '+m[1]+' damage from the next hit.'],
    [/^敵を狙えば攻撃。自分を狙えば次の一撃を最大(\d+)軽減する。$/,m=>'Target an enemy to attack, or yourself to absorb up to '+m[1]+' damage from the next hit.'],
    [/^敵を攻撃し、自分(と範囲内の仲間)?のHPを(\d+)回復。状態異常も取り除く。$/,m=>'Damage enemies and restore '+m[2]+' HP to yourself'+(m[1]?' and nearby allies':'')+'. Also removes status ailments.'],
    [/^敵の耐性を崩す。(\d+)ターンのあいだ、効きにくい属性でも攻められる。$/,m=>'Weaken enemy resistances for '+count(m[1],'turn')+', allowing normally resisted elements to deal damage.'],
    [/^(毒|火傷)：最大HPの\s*([\d.]+)%\s*\/\s*ターン$/,m=>translate(m[1])+': '+m[2]+'% of max HP per turn'],
    [/^単点\s*1\s*マス$/,()=> 'Single Target'],
    [/^自分のHP＋(\d+)$/,m=>'Restore '+m[1]+' HP to self'],
    [/^自分のMP＋(\d+)$/,m=>'Restore '+m[1]+' MP to self'],
    [/^この階層の魔物\s*(\d+)種類$/,m=>'Monsters on This Floor: '+count(m[1],'type')],
    [/^討伐\s*(\d+)体\s*·\s*耐性\s*(\d+\/\d+)$/,m=>'Defeated: '+m[1]+' · Elements revealed: '+m[2]],
    [/^(.+?)属性の魔法が効かない[……？?]+$/,m=>'My '+translate(m[1]).toLowerCase()+' magic isn’t working?!'],
    [/^(.+?)\s*撃破[！!]$/,m=>translate(m[1])+' defeated!'],
    [/^(.+?)の「(.+?)」：(.+?)に(\d+)ダメージ（属性倍率×([\d.]+)）$/,m=>actor(m[1])+(m[1]==='主人公'?' cast ':' casts ')+translate(m[2])+' on '+translate(m[3])+' for '+m[4]+' damage (×'+m[5]+').'],
    [/^ゴーレムの障壁に弾かれた！\s*(.+?)属性\s*0%$/,m=>'The golem’s barrier blocked your '+translate(m[1]).toLowerCase()+' magic! (0% damage)'],
    [/^第二属性が目覚めた。MPが全回復し、「(.+?)」を習得！$/,m=>'Your second gift awakened! MP fully restored. Learned '+translate(m[1])+'!'],
    [/^(.+?)の「(.+?)」で(.+?)に障壁（(\d+)ターン）$/,m=>actor(m[1])+' cast '+translate(m[2])+', shielding '+translate(m[3])+' for '+count(m[4],'turn')+'.'],
    [/^(.+?)の(.+?)：(.+?)に(\d+)ダメージ$/,m=>translate(m[1])+' used '+translate(m[2])+' on '+(m[3]==='主人公'?'you':actor(m[3]))+' for '+m[4]+' damage.'],
    [/^(.+?)：(.+?)に(\d+)\s*割合ダメージ（耐性無視）$/,m=>actor(m[1])+' dealt '+m[3]+' proportional damage to '+translate(m[2])+' (ignores resistance).'],
    [/^(.+?)の障壁が消えた（持続ターン終了）$/,m=>translate(m[1])+'’s barrier expired.'],
    [/^(.+?)は戦闘不能になった$/,m=>actor(m[1])+(m[1]==='主人公'?' were':' was')+' knocked out.'],
    [/^(.+?)\s*は麻痺で行動不能$/,m=>actor(m[1])+' cannot act due to paralysis.'],
    [/^(.+?)\s*が壁を攻撃$/,m=>translate(m[1])+' attacked a wall.'],
    [/^(.+?)は(.+?)で(\d+)ダメージ$/,m=>translate(m[1])+' took '+m[3]+' damage from '+translate(m[2])+'.'],
    [/^(.+?)は(.+?)を狙って力を溜めた$/,m=>translate(m[1])+' is charging an attack on '+actor(m[2])+'.'],
    [/^(.+?)の(.+?)は誰にも命中しなかった$/,m=>translate(m[1])+' used '+translate(m[2])+', but hit no one.'],

    [/^最大\s*(\d+)\s*マス$/,m=>'Up to '+m[1]+' tiles'],
    [/^敵\s*(\d+)$/,m=>'Enemy '+m[1]],
    [/^(.+?)で魔物に遭遇した。$/,m=>'Encountered a monster in '+translate(m[1])+'.'],
    [/^(.+?)は移動した$/,m=>translate(m[1])+' moved.'],
    [/^(.+?)\s*は行動不能$/,m=>translate(m[1])+' cannot act.'],
    [/^待機（HP \+(\d+) \/ 残(\d+)回）$/,m=>'Wait (HP +'+m[1]+' / '+m[2]+' left)'],
    [/^魔力生成（MP \+(\d+) \/ 残(\d+)回）$/,m=>'Mana (MP +'+m[1]+' / '+m[2]+' left)'],
    [/^(\d+)列 (\d+)行(.*)$/,m=>'Column '+m[1]+', Row '+m[2]+(m[3].trim()?' · '+translate(m[3].trim()):'')],
    [/^装備魔法 (\d+)種$/,m=>'Equipped Spells '+m[1]],
    [/^習得 (\d+) 種$/,m=>m[1]+' Learned'],
    [/^第([一二三四五0-9]+)章のストーリーが解放されました$/,m=>'Chapter '+chapterNum(m[1])+' Unlocked'],
    [/^① 移動先を選択（最大\s*(\d+)\s*マス）$/,m=>'① Choose a destination (up to '+m[1]+' tiles)'],
    [/^② 魔法発動.*$/,()=> '② Choose a spell and target'],
    [/^(.*?)属性魔法$/,m=>translate(m[1])+' Magic'],
    [/^(.*?)属性$/,m=>translate(m[1])+' Element'],
    [/^第([一二三四五六七八九十0-9]+)章(.*)$/,m=>'Chapter '+chapterNum(m[1])+(m[2].trim()?' — '+translate(m[2].trim()):'')],
    [/^(\d+)\s*種類?$/,m=>count(m[1],'type')],
    [/^(\d+)\s*\/\s*(\d+)種類$/,m=>m[1]+' / '+m[2]+' types'],
    [/^(\d+)\s*マス$/,m=>count(m[1],'tile')],
    [/^(\d+)\s*ターン(?:継続)?$/,m=>count(m[1],'turn')],
    [/^(\d+)\s*階$/,m=>'Floor '+m[1]],
    [/^(\d+)\s*人$/,m=>count(m[1],'player')],
    [/^(\d+)\s*体$/,m=>m[1]+(Number(m[1])===1?' enemy':' enemies')],
    [/^Lv\.(\d+)で習得$/,m=>'Learned at Lv.'+m[1]],
    [/^名前：\s*(.+)$/,m=>'Name: '+m[1]],
    [/^(.+?)の魔法書$/,m=>m[1]+"'s Spellbook"],
    [/^(.+?)の新たな適性$/,m=>m[1]+"'s new affinity"],
    [/^(.+?)が覚えた魔法$/,m=>m[1]+"'s new spells"],
    [/^(.+?)に目覚めた[！!]?$/,m=>'Awakened: '+translate(m[1])],
    [/^(.+?)を獲得[！!]$/,m=>'Earned '+translate(m[1])+'!'],
    [/^(.+?)（オーラ）を獲得[！!]$/,m=>'Aura earned: '+translate(m[1])+'!'],
    [/^(.+?)の塔・(.+)$/,m=>translate(m[1])+' Tower · '+translate(m[2])],
    [/^(.*?)\s*（(.+?)）$/,m=>{const a=translate(m[1]),b=translate(m[2]);return ja.test(a+b)?m[0]:a+' ('+b+')'}],
    [/^(.+?)\s+(\d+)$/,m=>{const a=translate(m[1]);return a===m[1]?m[0]:a+' '+m[2]}],
    [/^([⚡🔥💧🌪️🪨🌋🌿☀️🌑☠️🌀⏳🌌🌱🟣✦✓★\s]+)(.+)$/u,m=>m[1]+translate(m[2])],
    [/^(.+?)は魔力生成でMPを(\d+)回復した$/,m=>translate(m[1])+' generated '+m[2]+' MP.'],
    [/^(.+?)は休息でHPを(\d+)回復した$/,m=>translate(m[1])+' rested and recovered '+m[2]+' HP.'],
    [/^(.+?)は魔法を発動せず待機した$/,m=>translate(m[1])+' waited without casting.'],
    [/^(.+?)の攻撃[！!]$/,m=>translate(m[1])+' attacks!'],
  ];
  function chapterNum(s){return ({一:1,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10})[s]||s}
  const replaceTokens=Array.from(exact.entries()).filter(([k])=>k.length>=2&&!/[。！？、\n]/.test(k)).sort((a,b)=>b[0].length-a[0].length);
  // Very short tokens only apply when explicitly part of a known numeric label or elemental compound.
  const numericLabels=['魔力','防御','攻撃力','攻撃','威力','射程','範囲','消費MP','MP消費','熟練度','持続','攻略済み','討伐','耐性','遭遇済み','習得','装備魔法','獲得経験値','最大HP','前回遭遇時HP','HP回復量','MP回復量','敵攻撃力','回避率','被ダメージ','与ダメージ','この階層の魔物','レベルアップ！ Lv.'];
  for(const l of numericLabels){const a=exact.get(l)||({'習得':'Learned','レベルアップ！ Lv.':'Level Up! Lv.'})[l];if(a)patterns.push([new RegExp('^'+l.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')+'\\s*([−＋+\\-]?[0-9].*)$'),m=>a+' '+translate(m[1])])}
  // Explicit structured strings: translate labels without ever changing IDs, names in save or event handlers.
  function translate(str,depth=0){
    if(typeof str!=='string'||!ja.test(str)||depth>8)return str;
    const trimmed=str.trim();
    if(!trimmed)return str;
    if(exact.has(trimmed))return str.replace(trimmed,exact.get(trimmed));
    if(trimmed.startsWith('名前：'))return str.replace(trimmed,'Name: '+(exact.get(trimmed.slice(3).trim())||trimmed.slice(3).trim()));
    if(trimmed.endsWith('セット')){const t=translate(trimmed.slice(0,-3),depth+1);if(!ja.test(t))return str.replace(trimmed,t+' Set')}
    for(const [re,fn] of structured){const m=trimmed.match(re);if(m){const t=fn(m);if(t!==trimmed&&!ja.test(t))return str.replace(trimmed,t)}}
    // These strings are built at runtime; translate complete labels before splitting.
    for(const [re,fn] of patterns.slice(0,37)){const m=trimmed.match(re);if(m){const t=fn(m);if(t!==trimmed&&!ja.test(t))return str.replace(trimmed,t)}}
    if(trimmed.includes('・')){const parts=trimmed.split('・').map(x=>translate(x,depth+1));if(parts.every(x=>!ja.test(x)))return str.replace(trimmed,parts.join(' · '))}
    if(trimmed.includes('の')&&trimmed.length<24){const i=trimmed.lastIndexOf('の'),a=trimmed.slice(0,i),b=trimmed.slice(i+1);if(exact.has(a)&&exact.has(b))return str.replace(trimmed,exact.get(a)+' '+exact.get(b))}
    if(trimmed.includes('\n'))return str.split('\n').map(s=>translate(s,depth+1)).join('\n');
    if(/\s[\/·]\s/.test(trimmed)){const chunks=trimmed.split(/(\s[\/·]\s)/);const value=chunks.map(x=>translate(x,depth+1)).join('');if(value!==trimmed)return str.replace(trimmed,value)}
    if(/^残\s*\d+回$/.test(trimmed))return str.replace(trimmed,trimmed.match(/\d+/)[0]+' left');
    for(const [re,fn] of patterns){
      const m=trimmed.match(re);if(m){let t=fn(m);if(t!==trimmed&&!ja.test(t))return str.replace(trimmed,t)}
    }
    for(const p of knownPrefixes)if(trimmed.startsWith(p))for(const suffix of knownSuffixes)if(trimmed===p+suffix)return exact.get(p)+' '+exact.get(suffix);
    for(const e of elements)if(trimmed===e+'属性魔法'||trimmed===e+'属性')return exact.get(e)+(trimmed.endsWith('魔法')?' Magic':' Element');
    if(trimmed.length<=150&&!/[。！？]/.test(trimmed)){
      let t=trimmed;
      // Token substitution is accepted only when it translates the whole string.
      for(const [a,b] of replaceTokens)if(t.includes(a))t=t.split(a).join(' '+b+' ');
      t=t.replace(/(\d+)\s*マス/g,(_,n)=>count(n,'tile')).replace(/(\d+)\s*種類?/g,(_,n)=>count(n,'type')).replace(/(\d+)\s*階/g,'Floor $1').replace(/(\d+)\s*体/g,'$1').replace(/(\d+)\s*人/g,'$1').replace(/\s+/g,' ').replace(/\s*\/\s*/g,' / ').trim();
      if(!ja.test(t)&&t!==trimmed)return str.replace(trimmed,t);
    }
    return str;
  }
  const safeRead=()=>{try{return root.localStorage.getItem(key)}catch{return null}};
  let lang=safeRead();if(!['ja','en'].includes(lang))lang=(root.navigator?.language||'ja').toLowerCase().startsWith('ja')?'ja':'en';
  const before=new WeakMap(),attrs=new WeakMap(),missing=new Set();
  const attrNames=['title','aria-label','placeholder','alt'];
  function rememberMissing(s){if(ja.test(s)&&s.trim()&&missing.size<2500)missing.add(s.trim())}
  const skip='script,style,noscript,textarea,[data-i18n-ignore],svg:not(svg[role="img"])';
  function textNode(node){
    if(!node.parentElement||node.parentElement.closest(skip))return;
    const current=node.nodeValue,old=before.get(node);
    const original=old&&old.rendered===current?old.original:current;
    let rendered=lang==='en'?translate(original):original;
    if(lang==='en'){
      if(original.trim()==='図鑑'&&node.parentElement.closest('button')?.getAttribute('onclick')?.includes('giftaleBattleDexOpen'))rendered='Bestiary';
      if(node.parentElement.classList.contains('fl-aptitude')&&original.trim()==='あなたの適性：')rendered='Your Gift: ';
    }
    if(lang==='en')rememberMissing(rendered);
    before.set(node,{original,rendered});
    if(current!==rendered)node.nodeValue=rendered;
  }
  function attrNode(el){
    if(el.closest('script,style,[data-i18n-ignore]'))return;
    let store=attrs.get(el);if(!store)attrs.set(el,store={});
    for(const a of attrNames){
      if(!el.hasAttribute(a))continue;
      const current=el.getAttribute(a),old=store[a],original=old&&old.rendered===current?old.original:current;
      const rendered=lang==='en'?translate(original):original;
      store[a]={original,rendered};
      if(current!==rendered)el.setAttribute(a,rendered);
    }
  }
  function scan(node){
    if(!node)return;
    if(node.nodeType===3)return textNode(node);
    if(node.nodeType!==1&&node.nodeType!==9&&node.nodeType!==11)return;
    if(node.nodeType===1){if(node.matches('svg')){attrNode(node);return}if(node.matches(skip))return;attrNode(node)}
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode(n){if(n.nodeType===1&&n.matches('svg')){attrNode(n);return NodeFilter.FILTER_REJECT}return n.nodeType===1&&n.matches(skip)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}});
    for(let n;n=walker.nextNode();)n.nodeType===3?textNode(n):attrNode(n);
  }
  let observer;
  function updateButton(btn){
      btn.textContent=lang==='ja'?'EN':'日本語';
      btn.setAttribute('aria-label',lang==='ja'?'Switch to English':'日本語に切り替える');
      btn.title=lang==='ja'?'English':'日本語';
  }
  function makeToggle(id){
    const btn=document.createElement('button');btn.type='button';btn.id=id;btn.dataset.i18nIgnore='';btn.dataset.giftaleLangToggle='';btn.className='giftale-language-switch';btn.onclick=()=>setLanguage(lang==='ja'?'en':'ja');updateButton(btn);return btn;
  }
  function battleToggle(){const title=document.querySelector('.gt-battle-title');if(title&&!title.querySelector('#giftale-battle-language-switch'))title.append(makeToggle('giftale-battle-language-switch'))}
  function setLanguage(next){
    if(!['ja','en'].includes(next))return;
    lang=next;
    try{root.localStorage.setItem(key,next)}catch{}
    if(!root.document)return;
    document.documentElement.lang=next;
    document.documentElement.dataset.giftaleLocale=next;
    document.querySelectorAll('[data-giftale-lang-toggle]').forEach(updateButton);
    scan(document.querySelector('title'));scan(document.body);
    root.dispatchEvent(new Event('giftale-language-change'));
  }
  function originalText(el){return Array.from(el.childNodes).map(n=>n.nodeType===3?(before.get(n)?.original??n.nodeValue):n.textContent).join('')}
  const display=s=>lang==='en'?translate(s):s;
  root.GiftaleI18n={translate,display,setLanguage,get language(){return lang},originalText,missing:()=>Array.from(missing),clearMissing:()=>missing.clear()};
  if(typeof module!=='undefined')module.exports=root.GiftaleI18n;
  if(!root.document)return;
  // Native prompts bypass the DOM. Preserve defaults and return values.
  for(const name of ['alert','confirm','prompt']){
    const original=root[name];if(typeof original==='function')root[name]=function(message,...args){return original.call(root,display(message),...args)};
  }
  function mount(){
    const host=document.querySelector('.header-tools')||document.body;
    host.prepend(makeToggle('giftale-language-switch'));battleToggle();
    setLanguage(lang);
    observer=new MutationObserver(records=>{for(const r of records){if(r.type==='characterData')textNode(r.target);else if(r.type==='attributes')attrNode(r.target);else for(const n of r.addedNodes)scan(n)}battleToggle()});
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrNames});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})(typeof window!=='undefined'?window:globalThis);
