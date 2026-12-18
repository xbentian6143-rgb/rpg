// Giftale redesign v5: ten-minute adventure, tactical magic. No production or network state.
// model.js supplies Giftale's existing seeded RNG, name catalogue.
// New normalized combat balance is intentionally isolated from the live game's formulas.
const RD_VERSION=5,RD_KEY='giftale-redesign-preview-v5';
const RD_ELEMENTS={
 plant:{name:'植物',icon:'🌿',color:'#83cc91',theme:'生命と拘束',intro:'蔓で敵の動きを封じ、仲間に攻撃の機会を作る力。',rival:'thunder',jobs:['bow','spear'],initial:'bind',tip:'迫る魔物を蔓で止めよう。仲間が離れた位置から攻撃できる。'},
 thunder:{name:'雷',icon:'⚡',color:'#f7d56c',theme:'瞬発力と増幅',intro:'味方に雷を宿し、一撃を強くする力。',rival:'earth',jobs:['greatsword','sword'],initial:'blessing',tip:'仲間に雷の加護をかけよう。次の2回の武器攻撃が強くなる。'},
 wind:{name:'風',icon:'🌪️',color:'#79d5de',theme:'機動力と位置操作',intro:'風で敵を吹き飛ばし、戦場の距離を操る力。',rival:'plant',jobs:['bow','spear'],initial:'gust',tip:'魔物を仲間から遠ざけてみよう。風は自分と敵の位置に応じて吹く。'},
 earth:{name:'土',icon:'🪨',color:'#d7ad81',theme:'防御と地形操作',intro:'大地の魔力で仲間を守り、戦場を築く力。',rival:'wind',jobs:['shield','sword'],initial:'blessrock',tip:'狙われている仲間に岩の加護を。次の2回の被ダメージを半減する。'}
};
const RD_WEAPONS={sword:{name:'剣',icon:'⚔️',damage:30,range:1,desc:'近接攻撃。威力が高い。'},bow:{name:'弓',icon:'🏹',damage:19,range:4,desc:'遠距離攻撃。距離を保てる。'}};
const RD_JOBS={
 greatsword:{name:'大剣使い',icon:'🗡️',hp:92,damage:33,range:1,move:2,desc:'接近し、重い一撃を与える。'},
 sword:{name:'剣士',icon:'⚔️',hp:94,damage:27,range:1,move:2,desc:'接近して、倒せる敵を優先する。'},
 bow:{name:'弓使い',icon:'🏹',hp:80,damage:23,range:4,move:2,desc:'距離を保ち、射線の通る敵を攻撃する。'},
 spear:{name:'槍使い',icon:'🔱',hp:86,damage:25,range:2,move:2,desc:'敵が直線に並ぶ位置から、まとめて攻撃する。'},
 shield:{name:'盾使い',icon:'🛡️',hp:110,damage:22,range:1,move:2,desc:'近くにいる主人公の被ダメージを軽減し、敵に接近する。'}
};
const RD_RIVALS={
 plant:{name:'フィオナ',line:'植物の魔法で魔物を足止めするの。私の相棒が仕留めてくれるわ。',show:'蔓が魔物を捕らえ、フィオナの仲間が弓を射る。',return:'根を広げる鍛錬を始めたの。',learn:'根の領域'},
 thunder:{name:'セシル',line:'僕の雷は刃を強くする。君なら、その力でどう戦う？',show:'雷を帯びた剣が魔物を退ける。',return:'雷を武器に纏わせる鍛錬を始めた。',learn:'雷纏い'},
 wind:{name:'シルフィ',line:'風で距離を操るんだ。戦いは力だけじゃないよ。',show:'突風が魔物を遠ざけ、シルフィが仲間を先導する。',return:'追い風なら仲間も速くできるんだ。',learn:'追い風'},
 earth:{name:'ガラン',line:'土の魔法は仲間や村を守れる。君の魔法も見てみたいな。',show:'岩壁が魔物の進路を遮り、その隙に仲間が切り込む。',return:'岩壁を作れるようになった。',learn:'岩壁'}
};
// Magic never directly damages an opponent. Coats add damage to a physical weapon hit.
const RD_SPELLS={
 bind:{el:'plant',name:'束縛の蔓',kind:'hit',damage:0,mp:18,range:4,shape:'point',effect:'root',effectStrength:60,role:'control',desc:'敵1体の移動を妨げる。抵抗力に応じて拘束または鈍足。'},
 roots:{el:'plant',name:'根の領域',kind:'hit',damage:0,mp:24,range:4,shape:'cross',effect:'root',effectStrength:65,role:'control',desc:'十字5マスの敵の移動を妨げる。'},
 treewall:{el:'plant',name:'樹壁',kind:'wall',damage:0,mp:14,range:3,shape:'wall2',duration:3,effectStrength:40,role:'defense',desc:'2マスの樹壁を作り、移動と射線を阻む。'},
 regen:{el:'plant',name:'生命の息吹',kind:'heal',damage:0,mp:18,range:4,shape:'cross',duration:2,effectStrength:24,role:'support',desc:'範囲内の味方のHPを即時・次ターンに回復。'},
 plantcoat:{el:'plant',name:'蔓纏い',kind:'coat',damage:14,mp:18,range:0,shape:'point',effect:'root',effectStrength:70,role:'control',desc:'武器に蔓を付与して即攻撃。初撃で拘束を試み、3回の武器攻撃を強化。'},
 blessing:{el:'thunder',name:'雷の加護',kind:'buff',damage:0,mp:18,range:4,shape:'point',duration:2,effect:'chargeAttack',effectStrength:50,role:'support',desc:'味方1人の次の2回の武器攻撃の威力を50%強化。'},
 paralyze:{el:'thunder',name:'麻痺雷',kind:'hit',damage:0,mp:20,range:4,shape:'point',effect:'paralyze',effectStrength:70,role:'control',desc:'敵1体を麻痺させる。抵抗力が高い場合は攻撃力低下。'},
 lightningbody:{el:'thunder',name:'雷装',kind:'buff',damage:0,mp:15,range:0,shape:'self',duration:3,role:'support',effect:'haste',effectStrength:40,desc:'自身の移動+1と武器威力+40%を3ターン。'},
 thunderfield:{el:'thunder',name:'雷鳴の陣',kind:'buff',damage:0,mp:24,range:0,shape:'team',duration:2,effect:'chargeAttack',effectStrength:40,role:'support',desc:'味方全員の次の2回の武器攻撃を40%強化。'},
 thundercoat:{el:'thunder',name:'雷纏い',kind:'coat',damage:22,mp:21,range:0,shape:'point',effect:'shock',role:'attack',desc:'武器に雷を付与して即攻撃。3回の武器攻撃を強化。'},
 gust:{el:'wind',name:'風圧',kind:'hit',damage:0,mp:16,range:4,shape:'point',effect:'push',effectStrength:75,distance:2,role:'control',desc:'敵を自分から遠ざける。抵抗力に応じて最大3マス押し出す。'},
 gale:{el:'wind',name:'暴風',kind:'hit',damage:0,mp:22,range:4,shape:'cross',effect:'push',effectStrength:85,distance:2,role:'control',desc:'十字範囲の敵を中心から押し出す。'},
 vortex:{el:'wind',name:'風の渦',kind:'hit',damage:0,mp:19,range:4,shape:'cross',effect:'pull',effectStrength:75,distance:2,role:'control',desc:'十字範囲の敵を指定した中心へ引き寄せる。'},
 tailwind:{el:'wind',name:'追い風',kind:'buff',damage:0,mp:14,range:0,shape:'team',duration:3,role:'support',effect:'windwalk',effectStrength:40,desc:'味方全員の移動力+2を3ターン。'},
 windcoat:{el:'wind',name:'風纏い',kind:'coat',damage:12,mp:18,range:0,shape:'point',effect:'windreach',effectStrength:75,distance:1,role:'control',desc:'武器に風を付与して即攻撃。初撃で押し出し、3回の攻撃は射程+1・威力強化。'},
 blessrock:{el:'earth',name:'岩の加護',kind:'buff',damage:0,mp:18,range:4,shape:'point',duration:2,effect:'chargeGuard',effectStrength:50,role:'defense',desc:'味方1人の次の2回の被ダメージを50%軽減。'},
 rockwall:{el:'earth',name:'岩壁',kind:'wall',damage:0,mp:16,range:4,shape:'wall3',duration:3,effectStrength:55,role:'defense',desc:'直線3マスに岩壁を作る。'},
 rockarmor:{el:'earth',name:'岩装',kind:'buff',damage:0,mp:22,range:3,shape:'cross',duration:3,role:'defense',effect:'guard',effectStrength:40,desc:'範囲内の味方の被ダメージを3ターン軽減。'},
 prison:{el:'earth',name:'岩牢',kind:'hit',damage:0,mp:21,range:4,shape:'point',effect:'root',effectStrength:90,role:'control',desc:'敵を岩で囲い、抵抗力に応じて移動を妨げる。'},
 earthcoat:{el:'earth',name:'岩纏い',kind:'coat',damage:15,mp:18,range:0,shape:'point',effect:'stoneguard',effectStrength:40,role:'defense',desc:'武器に岩を付与して即攻撃。3回の攻撃を強化し、攻撃のたび次の被ダメージを軽減。'}
};
const RD_LOOKS={男:['👨','👨‍🦱','👨‍🦰','👨‍🦳'],女:['👩','👩‍🦱','👩‍🦰','👩‍🦳']};
const RD_PERSONALITIES=['慎重だが仲間想い','行動力のある楽天家','冷静な観察者','口数は少ないが誠実','負けず嫌いの努力家'];
const RD_QUESTS={
 rescue:{name:'行方不明者の救出',desc:'洞窟に取り残された冒険者を解放し、守護者を倒す。',icon:'✦',ending:'行方不明だった冒険者を無事に村へ送り届けた。'},
 hunt:{name:'村を守る討伐',desc:'洞窟の守護者とその手下をすべて倒し、村の安全を取り戻す。',icon:'⚔',ending:'洞窟の魔物を討伐し、村の安全を取り戻した。'}
};
const RD_SHAPES={point:'単点',cross:'十字5マス',square:'四角9マス',line:'直線',chain:'最大3体連鎖',wall2:'壁2マス',wall3:'壁3マス',self:'自身',team:'味方全員'};
// One shared resistance, set by the enemy's physique rather than level.
const RD_RESISTANCE={'大きな魔物':80,'硬い魔物':80,'小さな魔物':30,'突進する魔物':45,'洞窟ゴブリン':50,'魔物の斥候':40,'小型魔物':30,'岩の番人':80,'魔物の弓手':45,'洞窟の守護者':120,'石の魔物':70};
const RD_STRENGTH_LABELS={root:'拘束力',paralyze:'麻痺力',push:'押出力',pull:'吸引力',chargeAttack:'強化力',chargeGuard:'防護力',windreach:'押出力',haste:'強化力',windwalk:'強化力',guard:'防護力',stoneguard:'防護力'};
function rdStrengthLabel(s){return s.kind==='wall'?'壁強度':s.kind==='heal'?'回復力':RD_STRENGTH_LABELS[s.effect]||'効果強度'}
function rdControlType(p){return p.effect==='windreach'?'push':['root','paralyze','push','pull'].includes(p.effect)?p.effect:null}
function rdBuffValue(u,k){return u.effects[k]?(u.buffValues?.[k]||0):0}
function rdAttackFactor(u){return 1+(rdBuffValue(u,'haste')+(u.boons?.chargeAttack?.strength||0))/100}
function rdMoveBonus(u){return (u.effects.haste?1:0)+rdBuffValue(u,'windwalk')}
function rdBuffMagnitude(p){return p.effect==='windwalk'?Math.floor(p.effectStrength/20):p.effectStrength}
function rdResistance(e){return e.resistance*(e.effects.ccResist?2:1)}
function rdResistanceKey(e){return e.name+'|'+e.resistance}
function rdKnownResistance(r,e){return !!r.knownResistance[rdResistanceKey(e)]}
// Forecast and application use the same deterministic calculation.
function rdControlOutcome(e,p){
 const type=rdControlType(p);if(!type||!p.effectStrength)return null;
 const resistance=rdResistance(e),ratio=p.effectStrength/resistance;
 const slow=()=>({type:'slow',amount:Math.min(Math.max(0,e.move-1),ratio>=.5?2:1),turns:1,resistance});
 if(type==='root')return ratio>=1?{type:'root',turns:ratio>=1.5?2:1,resistance}:slow();
 if(type==='paralyze')return ratio>=1?{type:'paralyze',turns:1,resistance}:{type:'weaken',amount:Math.max(1,Math.round(40*Math.min(1,ratio))),turns:1,resistance};
 const distance=Math.min(3,Math.floor(p.distance*Math.min(2,ratio)));
 return distance>0?{type,amount:distance,resistance}:slow();
}
function rdOutcomeText(o,forecast=false){
 if(!o)return '';
 if(o.type==='root')return '移動不能 '+o.turns+'ターン';
 if(o.type==='paralyze')return '行動不能 '+o.turns+'ターン';
 if(o.type==='push'||o.type==='pull')return (o.type==='push'?'押し出し ':'引き寄せ ')+(forecast?'最大':'')+o.amount+'マス';
 if(o.type==='weaken')return '攻撃力−'+o.amount+'%（1ターン）';
 return o.amount?'移動力−'+o.amount+'（1ターン）':'抵抗された（移動力変化なし）';
}
const RD_ROLES={attack:'攻撃',control:'妨害',defense:'防御',support:'支援'};
const rdDist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),rdSame=(a,b)=>a.x===b.x&&a.y===b.y,rdKey=p=>p.x+','+p.y;
const rdInside=(x,y)=>x>=0&&x<7&&y>=0&&y<7;
const rdTiles=()=>Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)}));
const rdNeighbors=p=>[{x:p.x+1,y:p.y},{x:p.x-1,y:p.y},{x:p.x,y:p.y+1},{x:p.x,y:p.y-1}].filter(v=>rdInside(v.x,v.y));
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
function rdRandom(r){r.randomState=(Math.imul(r.randomState,1664525)+1013904223)>>>0;return r.randomState/4294967296}
function rdNew(seed,gender='男',forced=null){
 const rand=learningRandom(seed),elements=Object.keys(RD_ELEMENTS),el=elements.includes(forced)?forced:elements[Math.floor(rand()*elements.length)],e=RD_ELEMENTS[el];
 // Innate talent is a set of learnable applications, never numeric quality.
 const candidates=Object.keys(RD_SPELLS).filter(id=>RD_SPELLS[id].el===el&&id!==e.initial&&RD_SPELLS[id].kind!=='coat');
 const coat=Object.keys(RD_SPELLS).find(id=>RD_SPELLS[id].el===el&&RD_SPELLS[id].kind==='coat');
 const first=candidates.splice(Math.floor(rand()*candidates.length),1)[0],second=candidates.splice(Math.floor(rand()*candidates.length),1)[0];
 const potential=[coat,first,second];
 const job=e.jobs[Math.floor(rand()*e.jobs.length)],gender2=rand()<.5?'男':'女',names=giftaleCompanionNames(gender2),name=names[Math.floor(rand()*names.length)]||'旅の冒険者',j=RD_JOBS[job];
 const hero={id:'hero',name:'あなた',gender,el,hp:100,maxHp:100,mp:100,maxMp:100,power:100,defense:100,pos:{x:2,y:5},effects:{},weapon:'sword',level:1,potential,spells:[e.initial],mastery:{[e.initial]:0},improved:{},coat:null};
 const ally={id:'ally',name,gender:gender2,job,personality:RD_PERSONALITIES[Math.floor(rand()*RD_PERSONALITIES.length)],hp:j.hp,maxHp:j.hp,damage:j.damage+Math.floor(rand()*5)-2,pos:{x:4,y:5},effects:{}};
 ally.look=RD_LOOKS[gender2][(seed>>>7)%4];
 return {version:RD_VERSION,seed:seed>>>0,randomState:(seed^0xa5a5c3c3)>>>0,phase:'reveal',gender,el,hero,ally,rival:e.rival,floor:-1,joined:false,round:1,step:'move',selected:null,aim:null,origin:null,enemies:[],walls:[],log:[],quest:null,rescued:false,attempts:0,startedAt:Date.now(),stats:{damage:0,weaponDamage:0,allyDamage:0,control:0,healing:0,blocked:0,enchantedHits:0,spells:0,bonusDamage:0,allyBoost:0,magicBlocked:0,walls:0,displaced:0,turns:0,allyFalls:0},training:[],trainingRound:0,clears:0,enhanced:false,knownResistance:{},effectReports:[],testing:!!forced,replay:false};
}
function rdPerf(r,id){
 const h=r.hero;
 if(id==='weapon'){const w=RD_WEAPONS[h.weapon],coat=h.coat&&h.coat.hits>0?h.coat:null,buffed=rdAttackFactor(h);return {...w,kind:'weapon',shape:'point',mp:0,damage:Math.round(w.damage*h.power/100*buffed),bonus:coat?.bonus||0,range:w.range+(coat?.effect==='windreach'?1:0),desc:coat?'魔法付与：残り'+coat.hits+'回。'+coat.name:w.desc}}
 const s=RD_SPELLS[id];if(!s)return null;
 const up=h.improved[id]||{},factor=h.power/100;
 const strength=s.damage?Math.max(1,Math.round(s.damage*factor*(s.kind==='hit'?rdAttackFactor(h):1)*(1+.22*(up.damage||0)))):0;
 const mp=Math.max(1,Math.round(s.mp*(1-.16*(up.mp||0))));
 const effectStrength=s.effectStrength?Math.min(['guard','stoneguard','haste','chargeGuard','chargeAttack'].includes(s.effect)?85:999,s.effectStrength+(up.effect?Math.ceil(s.effectStrength*.4/5)*5:0)):0;
 const w=RD_WEAPONS[h.weapon],range=s.kind==='coat'?w.range+(s.effect==='windreach'?1:0):s.range+(up.range||0),charges=s.kind==='coat'?3+(up.charges||0):0;
 return {...s,desc:s.kind==='coat'?s.desc.replace('3回',charges+'回').replace('その後2回','その後'+(charges-1)+'回'):s.desc,damage:strength,mp,range,charges,baseDamage:s.kind==='coat'?Math.round(w.damage*factor*rdAttackFactor(h)):0,effectStrength,amount:s.kind==='heal'?effectStrength:0,enhanced:!!h.improved[id]};
}
function rdParty(r){return r.phase==='battle'||r.joined?[r.hero,r.ally]:[r.hero]}
const rdTimelines=new WeakMap();
function rdBeginTimeline(r){const list=[];rdTimelines.set(r,list);return list}
function rdFinishTimeline(r){const list=rdTimelines.get(r)||[];rdTimelines.delete(r);return list}
function rdRecord(r,event){
 const list=rdTimelines.get(r);if(!list)return;
 const state=JSON.parse(JSON.stringify(r));state.phase='battle';state.last=[];
 list.push({state,...JSON.parse(JSON.stringify(event))});
}
function rdActionTarget(u,text,type='effect'){return {x:u.pos.x,y:u.pos.y,text,type,id:u.id,hp:u.hp,maxHp:u.maxHp,unit:u}}
function rdMovementEvent(r,u,from,actor){if(rdSame(from,u.pos))return;rdRecord(r,{actor,kind:'move',title:u.name+'が移動',detail:rdDist(from,u.pos)+'マス移動',source:from,move:{id:u.id,from,to:{...u.pos}},targets:[]})}
function rdLog(r,s){r.log.unshift(s);if(r.log.length>80)r.log.length=80}
function rdTerrain(r,x,y){return r.walls.find(w=>w.x===x&&w.y===y)}
function rdBlocked(r,x,y){return !rdInside(x,y)||!!rdTerrain(r,x,y)}
function rdOccupied(r,x,y,except){return rdParty(r).some(p=>p!==except&&p.hp>0&&rdSame(p.pos,{x,y}))||r.enemies.some(e=>e!==except&&e.hp>0&&rdSame(e.pos,{x,y}))}
function rdMoves(r,unit,n){
 const q=[{...unit.pos,steps:0}],seen=new Set([rdKey(unit.pos)]);
 for(let i=0;i<q.length;i++){const p=q[i];if(p.steps>=n)continue;for(const v of rdNeighbors(p)){const k=rdKey(v);if(seen.has(k)||rdBlocked(r,v.x,v.y)||rdOccupied(r,v.x,v.y,unit))continue;seen.add(k);q.push({...v,steps:p.steps+1})}}
 return q;
}
// Bresenham-style visual line; walls obstruct ranged attacks. Units do not block projectiles.
function rdLOS(r,a,b){
 let x=a.x,y=a.y,dx=Math.abs(b.x-x),dy=Math.abs(b.y-y),sx=Math.sign(b.x-x),sy=Math.sign(b.y-y),err=dx-dy;
 while(x!==b.x||y!==b.y){let e=2*err;if(e>-dy){err-=dy;x+=sx}if(e<dx){err+=dx;y+=sy}if(x===b.x&&y===b.y)break;if(rdBlocked(r,x,y))return false}
 return true
}
function rdDirection(a,b){const dx=b.x-a.x,dy=b.y-a.y;return Math.abs(dx)>=Math.abs(dy)?{x:Math.sign(dx)||1,y:0}:{x:0,y:Math.sign(dy)||1}}
function rdBoardCells(r,id,aim,pos=r.hero.pos){
 const p=rdPerf(r,id);if(!p||!aim||!rdInside(aim.x,aim.y))return [];
 if(p.shape==='self')return rdSame(aim,pos)?[pos]:[];
 if(p.shape==='team')return rdSame(aim,pos)?rdParty(r).filter(u=>u.hp>0).map(u=>u.pos):[];
 if(rdDist(pos,aim)>p.range)return [];
 if(p.kind==='wall'&&rdSame(pos,aim))return [];
 if(p.kind!=='wall'&&rdBlocked(r,aim.x,aim.y))return [];
 if(!rdLOS(r,pos,aim))return [];
 let cells=[];
 if(p.shape==='point')cells=[aim];
 else if(p.shape==='cross'||p.shape==='square'){cells=rdTiles().filter(v=>p.shape==='cross'?rdDist(v,aim)<=1:Math.max(Math.abs(v.x-aim.x),Math.abs(v.y-aim.y))<=1)}
 else if(p.shape==='line'){const d=rdDirection(pos,aim);for(let i=1;i<=p.range;i++){const v={x:pos.x+d.x*i,y:pos.y+d.y*i};if(rdBlocked(r,v.x,v.y))break;cells.push(v)}}
 else if(p.shape==='wall2'||p.shape==='wall3'){const d=rdDirection(pos,aim),perp={x:-d.y,y:d.x};cells=(p.shape==='wall2'?[0,1]:[-1,0,1]).map(i=>({x:aim.x+perp.x*i,y:aim.y+perp.y*i})).filter(v=>!rdBlocked(r,v.x,v.y)&&!rdOccupied(r,v.x,v.y)&&!(r.floor===1&&r.quest==='rescue'&&!r.rescued&&r.captive&&rdSame(r.captive,v)))}
 else if(p.shape==='chain'){let e=r.enemies.find(e=>e.hp>0&&rdSame(e.pos,aim));if(!e)return [];const chosen=[e];for(let i=0;i<2;i++){let next=r.enemies.filter(x=>x.hp>0&&!chosen.includes(x)&&rdDist(x.pos,e.pos)<=2&&rdLOS(r,e.pos,x.pos)).sort((a,b)=>rdDist(a.pos,e.pos)-rdDist(b.pos,e.pos)||a.hp-b.hp)[0];if(!next)break;chosen.push(next);e=next}cells=chosen.map(x=>x.pos)}
 return cells.filter(v=>rdInside(v.x,v.y)&&(p.kind==='wall'||!rdBlocked(r,v.x,v.y)));
}
function rdPreview(r,id,aim,pos=r.hero.pos){
 const p=rdPerf(r,id);if(!p||!r.hero.hp||p.mp>r.hero.mp||(id!=='weapon'&&!r.hero.spells.includes(id))||(p.kind==='coat'&&r.hero.coat?.hits>0))return {p,cells:[],targets:[],allies:[],valid:false};
 const cells=rdBoardCells(r,id,aim,pos),targets=r.enemies.filter(e=>e.hp>0&&cells.some(v=>rdSame(v,e.pos))),allies=rdParty(r).filter(u=>u.hp>0&&cells.some(v=>rdSame(v,u.pos)));
 const valid=cells.length>0&&(['hit','weapon','coat'].includes(p.kind)?targets.length>0:p.kind==='heal'||p.kind==='buff'?allies.length>0:true);
 return {p,cells,targets,allies,valid};
}
function rdCreateEnemy(id,name,hp,damage,range,move,x,y,kind='melee'){return {id,name,hp,maxHp:hp,damage,range,move,pos:{x,y},kind,resistance:RD_RESISTANCE[name]||(kind==='boss'?120:kind==='guard'?80:50),effects:{},warning:null}}
function rdEnemyIcon(e){return e.kind==='boss'?'🗿':e.kind==='ranged'?'👁️':e.kind==='guard'?'🪨':'👹'}
function rdStartFloor(r,floor){
 r.floor=floor;r.phase='battle';r.round=1;r.step='move';r.origin=null;r.selected=null;r.aim=null;r.turnRecap=[];r.log=[];r.effectReports=[];r.fields=[];r.walls=[];r.last=[];
 r.joined=floor>=0;
 for(const u of [r.hero,r.ally]){u.hp=u.maxHp;u.effects={};u.buffValues={};u.boons={};u.pos=u.id==='hero'?{x:2,y:5}:{x:4,y:4}}
 r.hero.mp=r.hero.maxMp;r.hero.coat=null;r.hero.magicWard=false;r.ally.magicWard=false;
 if(floor===-1)r.ally.hp=Math.ceil(r.ally.maxHp*.68);
 if(floor===1)r.rescued=false;
 let defs;
 if(floor===-1){
  defs=[['突進する魔物',r.el==='thunder'?68:55,19,1,2,4,2,'melee'],['小型魔物',36,12,1,2,2,3,'melee']];
  if(r.el==='earth')defs[0][6]=3;
 }else if(floor===0){
  defs=[['洞窟ゴブリン',56,18,1,2,3,3,'melee'],['魔物の斥候',45,13,3,1,4,1,'ranged']];
  r.walls=[{x:1,y:3,fixed:true},{x:5,y:3,fixed:true}];
 }else{
  defs=[['洞窟の守護者',r.quest==='rescue'?136:160,27,1,2,3,2,'boss'],['石の魔物',47,15,1,2,2,3,'melee']];
  if(r.quest==='hunt')defs.push(['魔物の弓手',37,11,3,1,5,1,'ranged']);
  r.walls=[{x:1,y:3,fixed:true},{x:5,y:3,fixed:true}];
  if(r.quest==='rescue')r.captive={x:5,y:1};else r.captive=null;
 }
 r.enemies=defs.map((d,i)=>rdCreateEnemy('e'+i,...d));
 rdLog(r,floor<0?'負傷した'+r.ally.name+'が魔物に襲われている！':floor===0?'洞窟に入った。HP・MPは全回復。':r.quest==='rescue'?'守護者の奥に捕らわれた冒険者がいる！':'村を守るため魔物をすべて倒そう！');
}
function rdChooseQuest(r,id){if(r.phase!=='quest'||!RD_QUESTS[id])return false;r.quest=id;rdStartFloor(r,0);return true}
function rdCheckRescue(r){if(r.floor!==1||r.quest!=='rescue'||r.rescued||!r.captive)return false;if(rdDist(r.hero.pos,r.captive)>1)return false;r.rescued=true;rdLog(r,'捕らわれた冒険者を解放した！');rdRecord(r,{actor:'hero',kind:'rescue',title:'冒険者を解放！',detail:'救出目標を達成した',source:r.hero.pos,targets:[{...r.captive,text:'救出成功',type:'heal'}]});return true}
function rdObjectiveDone(r){return !r.enemies.some(e=>e.hp>0)&&(r.floor!==1||r.quest!=='rescue'||r.rescued)}

function rdFreeRescue(r){return r.floor===1&&r.quest==='rescue'&&!r.rescued&&!r.enemies.some(e=>e.hp>0)}
function rdHeroMoves(r){return rdFreeRescue(r)?20:2+rdMoveBonus(r.hero)}
function rdMove(r,v){
 if(r.phase!=='battle'||r.step!=='move'||!rdMoves(r,r.hero,rdHeroMoves(r)).some(p=>rdSame(p,v)))return false;
 r.origin={...r.hero.pos};r.hero.pos={x:v.x,y:v.y};rdMovementEvent(r,r.hero,r.origin,'hero');if(rdFreeRescue(r)){rdCheckRescue(r);if(rdObjectiveDone(r))rdWin(r);return true}r.step='act';r.selected=r.hero.spells.find(id=>rdPerf(r,id).mp<=r.hero.mp)||'weapon';r.aim=null;return true;
}
function rdUndo(r){if(r.step!=='act')return;r.hero.pos=r.origin||r.hero.pos;r.origin=null;r.step='move';r.selected=null;r.aim=null}
function rdHurt(r,e,d,owner='hero',type='magic'){
 if(!e.hp||d<=0)return 0;let val=Math.max(1,Math.round(d));if(e.kind==='guard'&&type==='weapon')val=Math.round(val*.85);
 const hit=Math.min(e.hp,val);e.hp-=hit;if(owner==='hero'){r.stats.damage+=hit;if(type==='weapon')r.stats.weaponDamage+=hit}else r.stats.allyDamage+=hit;
 rdLog(r,(owner==='hero'?'あなた':r.ally.name)+' → '+e.name+' '+hit+'ダメージ'+(e.hp===0?'（撃破）':''));r.last.push({x:e.pos.x,y:e.pos.y,value:'−'+hit,kind:'damage'});return hit;
}
function rdPush(r,e,origin,d,pull=false){
 let moved=0;
 for(let i=0;i<d;i++){const dir=rdDirection(rdSame(origin,e.pos)?r.hero.pos:origin,e.pos),v={x:e.pos.x+dir.x*(pull?-1:1),y:e.pos.y+dir.y*(pull?-1:1)};if(pull&&rdSame(e.pos,origin)||rdBlocked(r,v.x,v.y)||rdOccupied(r,v.x,v.y,e))break;e.pos=v;moved++}
 if(moved){r.stats.control++;r.stats.displaced+=moved;}
 return moved;
}
function rdApplyControl(r,e,p,origin){
 const o=rdControlOutcome(e,p);if(!o)return;const from={...e.pos};
 const key=rdResistanceKey(e),known=rdKnownResistance(r,e);
 r.knownResistance[key]=true;
 if(!known)rdLog(r,e.name+'：基礎抵抗力 '+e.resistance+' が判明。');
 let text;
 if(!e.hp)text='撃破（特殊効果なし）';
 else if(o.type==='push'||o.type==='pull'){
  const actual=rdPush(r,e,origin,o.amount,o.type==='pull');const label=o.type==='pull'?'引き寄せ':'押し出し';text=actual?label+' '+actual+'マス':label+'不可（壁・他のユニット）';
 }else{
  if(o.type==='root'||o.type==='paralyze'){
   e.effects[o.type]=Math.max(e.effects[o.type]||0,o.turns);
   // A full stop builds temporary resistance for two subsequent enemy turns.
   e.effects.ccResist=Math.max(e.effects.ccResist||0,o.turns+2);
   r.stats.control++;
  }else if(o.amount){e.effects[o.type]=Math.max(e.effects[o.type]||0,o.amount);r.stats.control++}
  text=rdOutcomeText(o);
 }
 const report={enemy:e.name,strength:p.effectStrength,label:rdStrengthLabel(p),resistance:o.resistance,base:e.resistance,result:text,newlyKnown:!known};
 r.effectReports.push(report);rdLog(r,e.name+'：'+text+'（'+report.label+p.effectStrength+'／抵抗力'+o.resistance+'）');
 rdRecord(r,{actor:'hero',kind:'control',core:r.el,title:(p.name||'魔法の力')+'：'+e.name,detail:text+'（'+report.label+p.effectStrength+' / 抵抗力 '+o.resistance+'）',source:origin,move:rdSame(from,e.pos)?null:{id:e.id,from,to:{...e.pos}},targets:[rdActionTarget(e,text,'effect')]});
}
function rdHeal(r,u,amount){if(!u.hp)return;const before=u.hp,a=Math.min(u.maxHp-u.hp,amount);u.hp+=a;r.stats.healing+=a;if(a){rdLog(r,u.name+' HP+'+a);r.last.push({...u.pos,value:'+'+a,kind:'heal'})}
 rdRecord(r,{actor:'hero',kind:'heal',core:'plant',title:u.name+'を回復',detail:'HP '+before+' → '+u.hp,source:r.hero.pos,targets:[rdActionTarget(u,a?'HP +'+a:'HP満タン','heal')]})
}
function rdUseBoon(u,type){const b=u.boons?.[type];if(!b)return;if(--b.hits<=0)delete u.boons[type]}
function rdWeaponHit(r,e,base,first=false){
 const h=r.hero,coat=h.coat,unboosted=RD_WEAPONS[h.weapon].damage,bonus=coat?.bonus||0;
 const before=e.hp,hit=rdHurt(r,e,base+bonus,'hero','weapon');
 const physicalBase=e.kind==='guard'?Math.round(unboosted*.85):unboosted;
 const extra=Math.max(0,hit-Math.min(before,physicalBase));r.stats.bonusDamage+=extra;
 rdUseBoon(h,'chargeAttack');
 rdRecord(r,{actor:'hero',kind:'hit',core:coat?r.el:null,weapon:h.weapon,title:(coat?coat.name+' · ':'')+RD_WEAPONS[h.weapon].name+'の攻撃',detail:e.name+' に '+hit+'ダメージ'+(extra?'（魔法で +'+extra+'）':'')+(e.hp?'':'　撃破！'),source:h.pos,targets:[{...rdActionTarget(e,'−'+hit,'damage'),before,bonus:extra,defeated:!e.hp}]});
 if(!coat||!coat.hits)return;
 r.stats.enchantedHits++;
 if(first&&e.hp&&rdControlType(coat))rdApplyControl(r,e,coat,h.pos);
 if(coat.effect==='stoneguard'){h.effects.ward=Math.max(h.effects.ward||0,coat.effectStrength);h.magicWard=true}
 coat.hits--;rdLog(r,coat.name+'：残り'+coat.hits+'回');if(!coat.hits)h.coat=null;
}

function rdCast(r,id,aim){
 if(r.phase!=='battle'||r.step!=='act')return false;
 const {p,cells,targets,allies,valid}=rdPreview(r,id,aim);if(!valid)return false;r.last=[];r.effectReports=[];r.hero.mp-=p.mp;
 if(id!=='weapon'){r.stats.spells++;r.hero.mastery[id]=(r.hero.mastery[id]||0)+1;rdLog(r,'あなた：'+p.name+'（MP −'+p.mp+'）');rdRecord(r,{actor:'hero',kind:'cast',core:r.el,title:p.name,detail:'MP −'+p.mp+'　'+(p.kind==='coat'?'武器に魔法を付与':p.kind==='buff'?'味方を強化':p.kind==='hit'?'敵の動きを妨害':p.kind==='heal'?'回復魔法':'壁を生成'),source:r.hero.pos,aim,targets:cells.map(v=>({...v,type:'area'}))})}
 if(p.kind==='weapon'){
  rdWeaponHit(r,targets[0],p.damage);
 }else if(p.kind==='hit'){
  for(const e of targets){if(rdControlType(p))rdApplyControl(r,e,p,p.shape==='point'?r.hero.pos:aim)}
 }else if(p.kind==='coat'){r.hero.coat={name:p.name,hits:p.charges,bonus:p.damage,effect:p.effect,effectStrength:p.effectStrength,distance:p.distance};rdLog(r,'武器に'+RD_ELEMENTS[r.el].name+'の魔力を付与し、そのまま攻撃！');rdWeaponHit(r,targets[0],p.baseDamage,true)}
 else if(p.kind==='wall'){r.stats.walls+=cells.length;for(const v of cells)r.walls.push({...v,hp:p.effectStrength,turns:p.duration+1,element:p.el});rdLog(r,'壁を'+cells.length+'マスに生成した。');rdRecord(r,{actor:'hero',kind:'wall',core:r.el,title:p.name+'を生成',detail:cells.length+'マスの移動・射線を遮る',source:r.hero.pos,targets:cells.map(v=>({...v,text:'壁 HP '+p.effectStrength,type:'effect'}))})}
 else if(p.kind==='heal'){for(const u of allies){rdHeal(r,u,p.amount);u.effects.regen={amount:p.amount,turns:1};}}
 else if(p.kind==='buff'){for(const u of allies){if(['chargeAttack','chargeGuard'].includes(p.effect)){(u.boons??={})[p.effect]={strength:p.effectStrength,hits:p.duration};rdLog(r,u.name+'：'+p.name+'（残り'+p.duration+'回）')}else{u.effects[p.effect]=p.duration+1;(u.buffValues??={})[p.effect]=rdBuffMagnitude(p);rdLog(r,u.name+'：'+p.name+'（'+p.duration+'ターン）')}}
  const label=p.effect==='chargeAttack'?'武器威力 +'+p.effectStrength+'% · '+p.duration+'回':p.effect==='chargeGuard'?'被ダメージ −'+p.effectStrength+'% · '+p.duration+'回':p.effect==='guard'?'被ダメージ −'+p.effectStrength+'% · '+p.duration+'ターン':p.effect==='haste'?'威力 +'+p.effectStrength+'% / 移動 +1':p.effect==='windwalk'?'移動力 +'+rdBuffMagnitude(p):p.name;
  rdRecord(r,{actor:'hero',kind:'buff',core:r.el,title:p.name+'が効いた！',detail:allies.map(u=>u.name).join('・')+'：'+label,source:r.hero.pos,targets:allies.map(u=>rdActionTarget(u,label,'buff'))})
 }
 rdEndTurn(r);return true;
}
function rdRecover(r){if(r.phase!=='battle'||r.step!=='act')return false;r.last=[];r.effectReports=[];const amount=Math.min(r.hero.maxMp-r.hero.mp,24);r.hero.mp+=amount;rdLog(r,'魔力を集中：MP+'+amount);rdRecord(r,{actor:'hero',kind:'focus',core:'heal',title:'魔力を集中',detail:'MP +'+amount,source:r.hero.pos,targets:[rdActionTarget(r.hero,'MP +'+amount,'heal')]});rdEndTurn(r);return true}
function rdWait(r){if(r.phase!=='battle'||r.step!=='act')return false;r.last=[];r.effectReports=[];if((r.hero.effects.ward||0)<40){r.hero.effects.ward=40;r.hero.magicWard=false;}rdLog(r,'防御態勢：次の被ダメージを軽減。');rdRecord(r,{actor:'hero',kind:'buff',core:'earth',title:'防御態勢',detail:'次の被ダメージを軽減',source:r.hero.pos,targets:[rdActionTarget(r.hero,'防御','buff')]});rdEndTurn(r);return true}
function rdWarnings(r){return r.enemies.filter(e=>e.hp>0).flatMap(e=>e.warning||[])}
function rdWarningAt(r,p){return rdWarnings(r).some(v=>rdSame(v,p))}
function rdAllyPlan(r){
 const u=r.ally,j=RD_JOBS[u.job],es=r.enemies.filter(e=>e.hp>0);if(!u.hp||!es.length)return null;
 const move=j.move+rdMoveBonus(u),positions=u.effects.root?[u.pos]:rdMoves(r,u,move);
 const plans=[];
 for(const p of positions){
  const hits=es.filter(e=>rdDist(e.pos,p)<=j.range&&rdLOS(r,p,e.pos));
  let main=hits.slice().sort((a,b)=>(a.hp<=u.damage?-1:0)-(b.hp<=u.damage?-1:0)||a.hp-b.hp||rdDist(a.pos,p)-rdDist(b.pos,p))[0],targets=main?[main]:[];
  if(u.job==='spear'&&main){const groups=hits.map(e=>{let d=rdDirection(p,e.pos);return hits.filter(x=>{const q=rdDirection(p,x.pos);return q.x===d.x&&q.y===d.y&&(x.pos.x===p.x||x.pos.y===p.y)})});const best=groups.sort((a,b)=>b.length-a.length||a.reduce((s,e)=>s+e.hp,0)-b.reduce((s,e)=>s+e.hp,0))[0];if(best?.length>targets.length)targets=best}
  let near=Math.min(...es.map(e=>rdDist(e.pos,p))),heroDist=rdDist(r.hero.pos,p),danger=rdWarningAt(r,p)?65:0;
  let score=targets.length*32+targets.filter(e=>e.hp<=u.damage).length*20-danger-(p.steps||0)*.35;
  if(u.job==='bow')score+=Math.min(near,4)*4-(near>4?near-4:0)*6;else if(u.job==='shield')score+=Math.max(0,4-heroDist)*8-near*3;else score-=Math.max(0,near-j.range)*8;
  // If every reachable firing point is blocked, prefer getting around the obstacle.
  if(!targets.length&&u.job==='bow')score-=near*3;
  plans.push({pos:{x:p.x,y:p.y},targets,score});
 }
 return plans.sort((a,b)=>b.score-a.score||a.pos.y-b.pos.y||a.pos.x-b.pos.x)[0]
}
function rdAllyTurn(r){const p=rdAllyPlan(r);if(!p)return;const u=r.ally;if(!rdSame(u.pos,p.pos)){const from={...u.pos};u.pos=p.pos;rdLog(r,u.name+'が移動。');rdMovementEvent(r,u,from,'ally')}if(p.targets.length){for(const e of p.targets){const before=e.hp,base=e.kind==='guard'?Math.round(u.damage*.85):u.damage,hit=rdHurt(r,e,u.damage*rdAttackFactor(u),'ally','weapon');const bonus=Math.max(0,hit-Math.min(before,base));if(bonus){r.stats.allyBoost+=bonus;r.stats.bonusDamage+=bonus;rdLog(r,'魔法の強化で '+bonus+' ダメージ増加！')}rdUseBoon(u,'chargeAttack');rdRecord(r,{actor:'ally',kind:'hit',core:bonus?r.el:null,weapon:u.job,title:u.name+'の攻撃',detail:e.name+' に '+hit+'ダメージ'+(bonus?'（あなたの魔法で +'+bonus+'！）':'')+(e.hp?'':'　撃破！'),source:u.pos,targets:[{...rdActionTarget(e,'−'+hit,'damage'),before,bonus,defeated:!e.hp}]})}}else{rdLog(r,u.name+'は次の攻撃に備えた。');rdRecord(r,{actor:'ally',kind:'miss',title:u.name+'は攻撃できない',detail:'次の攻撃に備える',source:u.pos,targets:[]})}}
function rdDamageParty(r,u,d,enemy=null){
 if(!u.hp)return;const hpBefore=u.hp;let reduce=1;
 if(u.id==='hero'){reduce*=100/u.defense;if(r.ally.job==='shield'&&r.ally.hp>0&&rdDist(u.pos,r.ally.pos)<=1){reduce*=.70;rdLog(r,r.ally.name+'が主人公を守った。')}}
 const beforeMagic=Math.min(u.hp,Math.max(1,Math.round(d*reduce)));let magic=false;
 if(u.effects.guard){reduce*=1-rdBuffValue(u,'guard')/100;magic=true}
 if(u.boons?.chargeGuard){reduce*=1-u.boons.chargeGuard.strength/100;magic=true;rdUseBoon(u,'chargeGuard')}
 if(u.effects.ward){reduce*=1-u.effects.ward/100;magic=magic||!!u.magicWard;delete u.effects.ward;u.magicWard=false}
 const val=Math.min(u.hp,Math.max(1,Math.round(d*reduce)));u.hp-=val;r.stats.blocked+=Math.max(0,Math.min(u.hp+val,d)-val);
 const prevented=magic?Math.max(0,beforeMagic-val):0;if(magic){r.stats.magicBlocked+=prevented;if(prevented)rdLog(r,'魔法で '+prevented+' ダメージを防いだ！')}
 if(!u.hp&&u.id==='ally')r.stats.allyFalls++;
 rdLog(r,u.name+'が'+val+'ダメージを受けた'+(!u.hp?'（戦闘不能）':''));r.last.push({...u.pos,value:'−'+val,kind:'hurt'});rdRecord(r,{actor:'enemy',kind:'hit',weapon:enemy?.kind==='ranged'?'bow':'claw',core:prevented?r.el:null,title:(enemy?.name||'魔物')+'の攻撃',detail:u.name+' に '+val+'ダメージ'+(prevented?'（魔法で '+prevented+' 軽減！）':'')+(u.hp?'':'　戦闘不能'),source:enemy?.pos||u.pos,targets:[{...rdActionTarget(u,'−'+val,'hurt'),before:hpBefore,blocked:prevented,defeated:!u.hp}]});
}

function rdEnemyTurn(r,e){
 if(!e.hp)return;
 const damage=Math.max(1,Math.round(e.damage*(1-(e.effects.weaken||0)/100)));
 if(e.effects.paralyze){rdLog(r,e.name+'は麻痺で動けない。');rdRecord(r,{actor:'enemy',kind:'miss',core:'thunder',title:e.name+'は麻痺で行動不能',detail:'あなたの魔法で敵の行動を防いだ！',source:e.pos,targets:[rdActionTarget(e,'行動不能','effect')]});return}
 if(e.warning){const hit=rdParty(r).filter(u=>u.hp>0&&e.warning.some(v=>rdSame(v,u.pos)));rdLog(r,e.name+'の予告攻撃！');rdRecord(r,{actor:'enemy',kind:'blast',title:e.name+'の広範囲攻撃！',detail:hit.length?hit.map(u=>u.name).join('・')+'が範囲内にいる':'全員が攻撃範囲から退避！',source:e.pos,targets:e.warning.map(v=>({...v,type:'danger'}))});hit.forEach(u=>rdDamageParty(r,u,Math.max(1,Math.round((e.damage+8)*(1-(e.effects.weaken||0)/100))),e));e.warning=null;return}
 const party=rdParty(r).filter(u=>u.hp>0);if(!party.length)return;
 const positions=e.effects.root?[e.pos]:rdMoves(r,e,Math.max(0,e.move-(e.effects.slow||0)));
 let options=[];
 for(const p of positions){const eligible=party.filter(u=>rdDist(u.pos,p)<=e.range&&rdLOS(r,p,u.pos));let target=eligible.slice().sort((a,b)=>rdDist(a.pos,p)-rdDist(b.pos,p)||a.hp-b.hp)[0];const near=Math.min(...party.map(u=>rdDist(u.pos,p)));let score=(target?55:0)-(p.steps||0)*.2;
  if(e.kind==='ranged')score+=near<=e.range?near*6:-(near-e.range)*9;else score-=near*8;
  options.push({pos:{x:p.x,y:p.y},target,score})}
 const best=options.sort((a,b)=>b.score-a.score)[0];if(best){const from={...e.pos};e.pos=best.pos;rdMovementEvent(r,e,from,'enemy')}
 if(e.kind==='boss'&&r.round%3===2){const target=party.slice().sort((a,b)=>rdDist(a.pos,e.pos)-rdDist(b.pos,e.pos))[0];e.warning=rdTiles().filter(v=>Math.max(Math.abs(v.x-target.pos.x),Math.abs(v.y-target.pos.y))<=1);rdLog(r,e.name+'が広範囲攻撃を予告した！ 赤いマスから離れよう。');rdRecord(r,{actor:'enemy',kind:'warning',title:e.name+'が大技を構える！',detail:'次のターンまでに赤いマスから離れよう',source:e.pos,targets:e.warning.map(v=>({...v,type:'danger'}))});return}
 if(best?.target){rdLog(r,e.name+'の攻撃。');rdDamageParty(r,best.target,damage,e);return}
 const wall=r.walls.find(w=>!w.fixed&&rdDist(w,e.pos)<=1);if(wall){wall.hp-=damage;rdLog(r,e.name+'が魔法の壁を攻撃。');if(wall.hp<=0){r.walls=r.walls.filter(w=>w!==wall);rdLog(r,'壁が壊れた。')}rdRecord(r,{actor:'enemy',kind:'hit',title:e.name+'が魔法の壁を攻撃',detail:wall.hp<=0?'壁が壊れた':'壁のHP '+wall.hp,source:e.pos,targets:[{x:wall.x,y:wall.y,text:'−'+damage,type:'hurt'}]})}else if(e.effects.root||e.effects.slow){rdRecord(r,{actor:'enemy',kind:'miss',core:r.el,title:e.name+'は接近できない',detail:'移動妨害で攻撃を防いだ！',source:e.pos,targets:[rdActionTarget(e,e.effects.root?'拘束':'鈍足','effect')]})}
}
function rdTick(r){
 for(const e of r.enemies){for(const k of Object.keys(e.effects)){if(k==='slow'||k==='weaken'||--e.effects[k]<=0)delete e.effects[k]}}
 for(const u of rdParty(r)){for(const k of Object.keys(u.effects)){if(k==='regen'){// Heal next round, not on the turn of casting.
    if(u.effects.regen.delay!==false){u.effects.regen.delay=false;continue}rdHeal(r,u,u.effects.regen.amount);if(--u.effects.regen.turns<=0)delete u.effects.regen;
   }else if(k!=='ward'&&--u.effects[k]<=0)delete u.effects[k]}}
 r.walls=r.walls.filter(w=>w.fixed||--w.turns>0)
}
function rdEndTurn(r){
 r.stats.turns++;rdCheckRescue(r);
 if(rdObjectiveDone(r)){rdWin(r);return}
 rdAllyTurn(r);if(rdObjectiveDone(r)){rdWin(r);return}
 for(const e of r.enemies){if(!r.hero.hp)break;rdEnemyTurn(r,e)}
 if(!r.hero.hp||r.floor===-1&&!r.ally.hp){r.attempts++;rdRecord(r,{actor:'enemy',kind:'defeat',title:'戦闘不能',detail:'同じ魔法で再挑戦できる',targets:[]});r.phase='defeat';return}
 rdTick(r);r.round++;r.step='move';r.selected=null;r.aim=null;r.origin=null;
}

function rdTrainingOptions(r){
 return r.hero.potential.filter(id=>!r.hero.spells.includes(id));
}
function rdWin(r){
 rdRecord(r,{actor:'hero',kind:'victory',title:r.floor===-1?'救出成功！':r.floor===1?'冒険完結！':'戦闘勝利！',detail:r.floor===-1?'冒険者を助けた':r.floor===1?'依頼を達成した':'洞窟の奥へ進もう',targets:[]});
 r.hero.effects={};r.hero.coat=null;r.ally.effects={};r.hero.boons={};r.ally.boons={};
 if(r.floor===-1){r.joined=true;r.phase='join';return}
 if(r.floor===1){r.clears++;r.phase='result';r.finishedAt=Date.now();r.completedQuest=r.quest;r.result=rdResult(r);return}
 r.phase='bossReady';
}
function rdLearn(r,id){
 if(r.phase!=='training'||!r.training.includes(id)||r.hero.spells.includes(id))return false;r.hero.spells.push(id);r.hero.mastery[id]=0;r.lastLearned=id;r.phase='quest';return true
}
function rdResult(r){
 const s=r.stats,e=RD_ELEMENTS[r.el],q=RD_QUESTS[r.quest];
 const styles=[
  {score:s.enchantedHits*16+s.bonusDamage*.3*(s.enchantedHits>0),kind:'enchant',titles:{plant:'翠緑の刃',thunder:'雷光の剣士',wind:'疾風の武人',earth:'大地の武人'},line:s.enchantedHits+'回の魔法付与攻撃を駆使して道を切り開いた。'},
  {score:s.control*15+s.displaced*4,kind:'control',titles:{plant:'森の導き手',thunder:'雷鳴の策士',wind:'風を操る者',earth:'岩牢の策士'},line:'敵の動きを'+s.control+'回妨げ、仲間と戦況を切り開いた。'},
  {score:s.allyBoost*.95,kind:'boost',titles:{plant:'緑の先導者',thunder:'雷光の導き手',wind:'追い風の導き手',earth:'大地の導き手'},line:'魔法で仲間の攻撃を'+s.allyBoost+'ダメージ分強めた。'},
  {score:(s.magicBlocked+s.healing)*.85+s.walls*8,kind:'guard',titles:{plant:'生命の守り手',thunder:'雷鳴の守護者',wind:'風の守り手',earth:'大地の守り手'},line:(s.magicBlocked?'魔法で'+s.magicBlocked+'ダメージを防ぎ、':'')+(s.healing?'HPを'+s.healing+'回復し、':'')+(s.walls?'壁で道を守り、':'')+'仲間と冒険を成し遂げた。'},
  {score:Math.max(4,s.weaponDamage*.10),kind:'weapon',titles:{plant:'翠緑の冒険者',thunder:'雷の旅人',wind:'風渡りの旅人',earth:'大地の旅人'},line:'武器で'+s.weaponDamage+'ダメージを与え、仲間と力を合わせた。'}
 ].sort((a,b)=>b.score-a.score);
 const st=styles[0];let title=st.titles[r.el];if(st.kind==='enchant'&&r.hero.weapon==='bow')title=e.name+'の魔弓使い';return {title,kind:st.kind,story:st.line,ending:q.ending,quest:q.name,element:e.name,spellNames:r.hero.spells.map(id=>RD_SPELLS[id].name),ally:r.ally.name,allyRole:RD_JOBS[r.ally.job].name,weapon:RD_WEAPONS[r.hero.weapon].name,stats:{...s},attempts:r.attempts,allyStanding:r.ally.hp>0,elapsed:Math.max(0,Math.round((r.finishedAt-r.startedAt)/1000))};
}

function rdEnhance(r,id,goal){
 if(r.phase!=='enhance'||!r.hero.spells.includes(id)||!['damage','mp','range','charges','effect'].includes(goal))return false;
 const p=rdPerf(r,id);if(goal==='damage'&&!p.damage||goal==='effect'&&!p.effectStrength||goal==='range'&&(p.kind==='coat'||!p.range||p.range>=6)||goal==='charges'&&p.kind!=='coat')return false;
 r.hero.improved[id]={[goal]:(r.hero.improved[id]?.[goal]||0)+1};r.enhanced=true;r.phase='continuation';return true
}
function rdChangeWeapon(r,id){if(r.phase==='battle'||!RD_WEAPONS[id])return false;r.hero.weapon=id;r.hero.coat=null;return true}
function rdContinue(r){
 if(r.phase==='reveal')rdStartFloor(r,-1);
 else if(r.phase==='join')r.phase='rival';
 else if(r.phase==='rival'){r.hero.level++;r.training=rdTrainingOptions(r);r.phase='training'}
 else if(r.phase==='bossReady')rdStartFloor(r,1);
 else if(r.phase==='defeat')rdStartFloor(r,r.floor);
 else if(r.phase==='result'){r.firstResult??=r.result;r.phase=r.enhanced?'continuation':'enhance'}
 else if(r.phase==='continuation'){r.replay=true;r.stats={damage:0,weaponDamage:0,allyDamage:0,control:0,healing:0,blocked:0,enchantedHits:0,spells:0,bonusDamage:0,allyBoost:0,magicBlocked:0,walls:0,displaced:0,turns:0,allyFalls:0};r.startedAt=Date.now();r.attempts=0;r.phase='quest'}
}
