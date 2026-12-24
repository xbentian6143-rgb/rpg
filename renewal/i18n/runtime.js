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
  root.GiftaleI18n={translate,setLanguage,get language(){return lang},originalText,missing:()=>Array.from(missing),clearMissing:()=>missing.clear()};
  if(typeof module!=='undefined')module.exports=root.GiftaleI18n;
  if(!root.document)return;
  function mount(){
    const host=document.querySelector('.header-tools')||document.body;
    host.prepend(makeToggle('giftale-language-switch'));battleToggle();
    setLanguage(lang);
    observer=new MutationObserver(records=>{for(const r of records){if(r.type==='characterData')textNode(r.target);else if(r.type==='attributes')attrNode(r.target);else for(const n of r.addedNodes)scan(n)}battleToggle()});
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrNames});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})(typeof window!=='undefined'?window:globalThis);
