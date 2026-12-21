// Presentation only. Combat calculations, rewards and unlock conditions stay unchanged.
const giftaleFxArt={
 fire:'<path d="M50 86Q18 71 33 44L42 57Q35 29 58 12Q54 36 71 45Q92 72 50 86Z"/><path d="M50 77Q36 65 51 48Q67 63 50 77Z"/>',
 water:'<path d="M50 12Q22 49 29 65Q34 81 50 81Q74 81 74 60Q74 45 50 12Z"/><ellipse cx="50" cy="81" rx="36" ry="9"/>',
 wind:'<path d="M17 27C43 3 91 16 84 40C80 58 43 59 40 43C38 32 60 27 65 39M12 61Q50 83 83 60M29 80Q54 96 75 80"/>',
 earth:'<path d="M9 77L30 50L45 59L61 28L91 77Z M45 59L54 75L45 90M61 28L74 52"/>',
 thunder:'<path d="M59 8L23 53H49L37 92L79 41H53Z"/><path d="M12 30L24 39M83 64L93 74"/>',
 blast:'<path d="M35 11L41 27L58 22L49 37L63 47L46 48L40 65L32 49L15 53L24 38L10 28L29 27ZM74 52L79 66L94 63L86 75L96 86L81 84L74 97L69 84L54 87L62 75L52 64L68 67Z"/>',
 ice:'<path d="M50 7V93M13 28L87 72M13 72L87 28M35 17L50 31L65 17M35 83L50 69L65 83M13 45L31 39L30 21M70 79L69 61L87 55M13 55L31 61L30 79M70 21L69 39L87 45"/>',
 lava:'<path d="M6 73C18 57 26 80 37 70C49 58 29 49 35 35C42 18 59 28 58 45C57 60 64 71 73 62C81 54 72 43 83 40C95 38 97 55 88 63Q81 75 94 73M6 89Q20 80 35 89T65 89T94 89"/><circle cx="17" cy="43" r="6"/><circle cx="24" cy="16" r="10"/><circle cx="72" cy="19" r="9"/>',
 plant:'<path d="M50 88Q65 48 42 13M51 63Q18 67 18 37Q45 35 51 63ZM53 48Q82 49 83 20Q54 24 53 48Z"/>',
 light:'<circle cx="50" cy="50" r="33"/><path d="M50 4V96M4 50H96M24 24L76 76M24 76L76 24"/><circle cx="50" cy="50" r="11"/>',
 dark:'<path d="M71 10A40 40 0 1 0 89 73A35 35 0 0 1 71 10Z"/><path d="M18 22L25 32M81 30L89 42"/>',
 poison:'<circle cx="30" cy="64" r="19"/><circle cx="65" cy="40" r="24"/><circle cx="28" cy="22" r="8"/><circle cx="76" cy="78" r="9"/>',
 crystal:'<path d="M50 8L71 34L64 76L50 94L36 76L29 34Z M50 8V94M29 34L71 34M7 63L22 48L29 73L15 88Z M76 50L93 63L85 88L71 75Z"/>',
 magnet:'<path stroke="#ff5362" d="M38 10Q-15 50 38 90M44 25Q12 50 44 75"/><path stroke="#4baaff" d="M62 10Q115 50 62 90M56 25Q88 50 56 75"/><path stroke="#fff3c7" d="M54 33L43 53H56L46 67"/>',
 sound:'<path d="M5 50H16L23 33L33 69L44 15L55 85L66 30L77 66L85 50H95"/>',
 gravity:'<ellipse cx="50" cy="50" rx="44" ry="20" transform="rotate(40 50 50)"/><ellipse cx="50" cy="50" rx="44" ry="20" transform="rotate(-40 50 50)"/><circle cx="50" cy="50" r="15" fill="#211839"/>',
 time:'<circle cx="50" cy="50" r="39"/><path d="M50 11V20M50 80V89M11 50H20M80 50H89M50 26V50L72 63"/>',
 space:'<ellipse cx="50" cy="50" rx="42" ry="30" transform="rotate(-35 50 50)"/><path d="M50 10L61 39L90 50L61 61L50 90L39 61L10 50L39 39Z"/>',
 life:'<path d="M50 86L16 51Q3 29 22 20Q40 11 50 33Q61 11 79 20Q98 29 84 51Z M22 53H41L48 38L56 67L64 53H78"/>',
 void:'<circle cx="50" cy="50" r="39" stroke-dasharray="20 9"/><circle cx="50" cy="50" r="22" fill="#141025"/><path d="M12 13L28 28M72 72L88 88M87 13L72 28M28 72L12 88"/>',
 heal:'<path d="M50 15V85M15 50H85"/><circle cx="50" cy="50" r="42" stroke-dasharray="9 6"/>',
 buff:'<path d="M22 54L50 25L78 54M22 76L50 47L78 76"/><ellipse cx="50" cy="82" rx="38" ry="9"/>',
 debuff:'<path d="M22 25L50 54L78 25M22 47L50 76L78 47"/><circle cx="50" cy="50" r="43" stroke-dasharray="9 6"/>'
};
function giftaleFxType(core){if(!String(core).startsWith('@'))return giftaleFxArt[core]?core:'buff';let a=learningArts.find(a=>a.id===core);return ['heal','mana','cure','supply','regen','manaregen','clean'].includes(a?.effect)?'heal':a?.target==='enemy'?'debuff':'buff'}
function giftaleFxSvg(core){const glyph=giftaleIcons.icon(core);if(glyph)return glyph.replace('class="gt-glyph"','class="gt-glyph fx-'+giftaleFxType(core)+'"');let k=giftaleFxType(core),color=({heal:'#7dffad',buff:'#a3dfff',debuff:'#dba1ff'})[k]||magicFxColors[k]||'#e4d7ff';return '<svg class="giftale-fx-art fx-'+k+'" viewBox="0 0 100 100" aria-hidden="true" style="--art-color:'+color+'" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'+giftaleFxArt[k]+'</svg>'}
function giftaleImpactClass(f,x,y,e,member){let hit=f?.impacts?.some(v=>v.x===x&&v.y===y&&v.damage>0);return hit?(e&&!e.hp&&!member?' giftale-defeat':' giftale-hit'):''}
function giftaleMagicDescription(a){let d={fire:'炎の力で敵を焼く。',water:'水の力で敵を打つ。',wind:'風の刃で敵を切り裂く。',earth:'大地の力を操り敵を打つ。',thunder:'雷撃を放ち敵を貫く。',blast:'爆発の力で敵を押し出す。',ice:'氷の力で敵を凍結させる。',lava:'熔岩の熱で敵に火傷を与える。',plant:'植物の力で敵の移動を封じる。',light:'光で敵を攻撃し、味方を癒す。',dark:'闇で敵の命中を妨げる。',poison:'毒で敵の体力を徐々に奪う。',crystal:'範囲内の敵を攻撃し、味方には次の一撃を軽減する障壁を張る。自分も範囲に入れば守れる。',magnet:'磁力で敵を引き寄せる。',sound:'共鳴で次の攻撃を強める。',gravity:'重力で敵の体力を割合で削る。',time:'時間の力で再行動の機会を生む。',space:'空間を操る未知の力。',life:'生命の力で回復と状態異常解除を行う。',void:'虚無の力で敵の属性耐性を崩す。'};if(!a.id.startsWith('@'))return d[a.id]||'新たな属性の力が目覚めた。';return giftaleArtDescriptions[a.effect]||'新たな補助魔法を習得した。'}
const giftaleArtDescriptions={
 heal:'自分のHPを回復',cure:'味方のHPを回復',regen:'毎ターンHPを回復',
 mana:'最大HPを消費し、自分のMPを回復',supply:'最大HPを消費し、味方のMPを回復',manaregen:'最大HPを消費し、毎ターンMPを回復',
 guard:'受けるダメージを減らす',shield:'次の一撃を軽減',wall:'マスに壁を作る',
 reflect:'次の一撃を防ぎ反射',nullify:'一定の確率で攻撃・毒・火傷のダメージを無効化',evade:'回避率を上げる',
 push:'敵を押し出す',pull:'敵を引き寄せる',dash:'敵や味方を移す',
 boost:'与えるダメージを増やす',weak:'敵の攻撃力を下げる',
 break:'敵が受けるダメージを増やす',blind:'敵の攻撃を外れやすくする',
 root:'敵の移動を封じる',seal:'敵の特殊能力を封じる',
 clean:'味方の状態異常を消す',block:'敵の回復を止める'
};
function giftaleNewCoreCards(owner,before,after,build=owner){let known=new Set([...(owner.learnedCoreCelebrated||[]),...before.map(s=>s.core)]),cards=[];for(let s of after){if(known.has(s.core))continue;known.add(s.core);let a=learnDef(s);if(!a||a.retired)continue;cards.push({kind:'magic',name:a.id.startsWith('@')?a.name:a.name+'属性',sub:a.id.startsWith('@')?'補助魔法 · '+learnShapeNames[s.shape]:learnName(s,{spells:after}),core:a.id,rare:a.tier==='rare',owner:owner===p?giftalePlayerName(p.avatarName):owner.name,description:giftaleMagicDescription(a),performance:giftaleLearnedStats(s,build),...(a.id.startsWith('@')&&typeof giftaleTalentHighlights==='function'?{talent:giftaleTalentHighlights(build.learning,{only:a.id})}: {})})}owner.learnedCoreCelebrated=[...known];return cards}
function giftaleRewardCards(messages,id){let cards=[],plain=[];for(let msg of messages){let set=endgameLootSets.find(s=>s.parts.some(a=>msg.startsWith(a.name+' を獲得！'))),part=set?.parts.find(a=>msg.startsWith(a.name+' を獲得！')),aura=endgameAuraData.find(a=>msg.startsWith(a.name+'（オーラ）を獲得！'));if(part){let origin=D[id]?.[0]||set.name,theme=({'raid-fire':'灼熱の炎を宿す','raid-water':'深海の静かな力を宿す','raid-wind':'自由な風をまとう','raid-earth':'揺るがぬ大地の力を宿す','raid-thunder':'天を駆ける雷光を宿す'})[set.key]||'塔の試練を乗り越えた証となる',partName=({hat:'頭装備',outfit:'衣装',shoeColor:'靴',legColor:'下衣',cape:'外套',accessory:'装飾',held:'持ち物'})[part.kind];cards.push({kind:'loot',name:part.name,rare:true,color:set.color,sub:partName+' / '+set.name,description:theme+'特別な装備。'+(part.floor?part.floor+'階を踏破した冒険者に贈られる。':'強敵を打ち破った冒険者だけが手にできる。'),origin,part,complete:msg.includes('コンプリート')})}else if(aura)cards.push({kind:'aura',name:aura.name,rare:true,color:aura.color,sub:'限定オーラ',description:aura.floor+'階の試練を乗り越えた冒険者に宿る輝き。',origin:D[id]?.[0],aura:aura.id});else plain.push(msg)}return {cards,plain}}
function giftaleCelebration(title,cards){if(cards.length)queueGuide(title,{celebration:true,cards})}
function giftaleCelebrationDialog(d,title,body){
 let i=0,cards=body.cards;d.className='guide-dialog giftale-celebration';function draw(){let c=cards[i],rare=c.rare,art=giftaleAchievementArt(c)||(c.kind==='magic'?giftaleFxSvg(c.core):c.kind==='title'?'<span class="celebrate-emblem">♛</span>':c.kind==='loot'||c.kind==='aura'?'<div class="celebrate-avatar">'+avatarSVG({...playerAvatar(),hat:0,outfit:0,cape:0,accessory:0,held:0,aura:0,...(c.part?{[c.part.kind]:c.part.v}:{aura:c.aura})})+'</div>':'✦');d.style.setProperty('--celebrate-color',c.color|| (rare?'#e9bf70':'#a6caff'));d.innerHTML='<div class="celebrate-frame '+(rare?'rare':'')+'"><small class="celebrate-kicker">'+esc(title)+'</small><div class="celebrate-art">'+art+'</div>'+(c.owner?'<small>'+esc(c.owner)+'</small>':'')+'<h2>'+esc(c.name)+'</h2>'+(c.sub?'<p class="celebrate-sub">'+esc(c.sub)+'</p>':'')+'<p>'+esc(c.description)+'</p>'+(c.performance?'<div class="gt-roll">'+c.performance.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+(c.talent?.some(row=>row.title)&&typeof giftaleTalentCards==='function'?'<section class="talent-summary"><h3>得意な魔法</h3>'+giftaleTalentCards(c.talent)+'</section>':'')+(c.origin?'<small>入手元：'+esc(c.origin)+'</small>':'')+(c.complete?'<p>シリーズコンプリート！</p>':'')+(cards.length>1?'<small>'+ (i+1)+' / '+cards.length+'</small>':'')+'</div><button class="primary" data-next>'+ (i+1<cards.length?'次へ':'閉じる')+'</button>'+(cards.length>1?'<button data-skip>まとめて閉じる</button>':'');let share=document.createElement('button');share.textContent='SNSで共有';share.onclick=()=>giftaleShareOpen(giftaleSharePayload(title,c,art));d.insertBefore(share,d.querySelector('[data-next]'));d.querySelector('[data-next]').onclick=()=>{if(++i<cards.length)draw();else d.close()};let skip=d.querySelector('[data-skip]');if(skip)skip.onclick=()=>d.close();giftaleAudio.effect('reward')}draw();document.body.append(d);guideOpen=true;d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()});d.showModal()}
