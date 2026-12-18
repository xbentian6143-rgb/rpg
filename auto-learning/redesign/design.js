// Giftale redesign v4: first-dungeon sandbox. No production or network state.
// model.js supplies Giftale's existing seeded RNG, name catalogue.
// New normalized combat balance is intentionally isolated from the live game's formulas.
const RD_VERSION=4,RD_KEY='giftale-redesign-preview-v4';
const RD_ELEMENTS={
 plant:{name:'植物',icon:'🌿',color:'#83cc91',theme:'成長と拘束',intro:'蔓や根を操り、敵の動きを封じる力。',rival:'thunder',jobs:['bow','sword'],initial:'bind'},
 thunder:{name:'雷',icon:'⚡',color:'#f7d56c',theme:'瞬発力と速度',intro:'雷を放出し、強力な一撃を与える力。',rival:'earth',jobs:['shield','spear'],initial:'bolt'},
 wind:{name:'風',icon:'🌪️',color:'#79d5de',theme:'機動力と位置操作',intro:'風を操り、敵との距離を変える力。',rival:'plant',jobs:['bow','spear'],initial:'blade'},
 earth:{name:'土',icon:'🪨',color:'#d7ad81',theme:'防御と地形操作',intro:'岩石を操り、戦場を築き上げる力。',rival:'wind',jobs:['bow','sword'],initial:'rock'}
};
const RD_WEAPONS={sword:{name:'剣',icon:'⚔️',damage:25,range:1,desc:'近接攻撃。威力が高い。'},bow:{name:'弓',icon:'🏹',damage:16,range:4,desc:'遠距離攻撃。距離を保てる。'}};
const RD_JOBS={
 sword:{name:'剣士',icon:'⚔️',hp:90,damage:29,range:1,move:2,desc:'接近して、倒せる敵を優先する。'},
 bow:{name:'弓使い',icon:'🏹',hp:76,damage:25,range:4,move:2,desc:'距離を保ち、射線の通る敵を攻撃する。'},
 spear:{name:'槍使い',icon:'🔱',hp:86,damage:24,range:2,move:2,desc:'敵が直線に並ぶ位置から、まとめて攻撃する。'},
 shield:{name:'盾使い',icon:'🛡️',hp:110,damage:17,range:1,move:2,desc:'近くにいる主人公の被ダメージを軽減し、敵に接近する。'}
};
const RD_RIVALS={
 plant:{name:'フィオナ',line:'敵を倒すだけじゃなく、動きを止めるのも私の戦い方。',show:'蔓が魔物を捕らえ、仲間への接近を阻む。',return:'根を広げる鍛錬を始めたの。今度はもっと多くの敵を止められそう。',learn:'根の領域'},
 thunder:{name:'セシル',line:'僕は雷を使う。強烈な一撃で勝負を決めたいんだ。',show:'稲妻が遠くの魔物を打ち抜く。',return:'次は雷を武器に纏わせてみる。放つだけが雷じゃないんだ。',learn:'雷纏い'},
 wind:{name:'シルフィ',line:'風で距離を操るんだ。近づかせなければ怖くないよ。',show:'風刃が魔物を吹き飛ばし、距離をつくる。',return:'追い風を覚えたよ。自分だけじゃなく、仲間も速くできるんだ。',learn:'追い風'},
 earth:{name:'ガラン',line:'土の魔法が得意だ。岩で攻撃することも、守ることもできる。',show:'地面から岩の槍が突き出し、魔物を退ける。',return:'岩壁を作れるようになった。君とは違う戦い方になりそうだな。',learn:'岩壁'}
};
// Each spell has a distinct action: damage, weapon enchantment, group control,
// healing, or terrain. Fixed base performance; only selected upgrades and combat buffs modify it.
const RD_SPELLS={
 bind:{el:'plant',name:'束縛の蔓',kind:'hit',damage:35,mp:20,range:3,shape:'point',effect:'root',effectStrength:60,role:'control',desc:'蔓で敵の移動を妨げる。抵抗力に応じて拘束または鈍足。'},
 thorn:{el:'plant',name:'樹槍',kind:'hit',damage:62,mp:24,range:3,shape:'point',role:'attack',desc:'鋭い樹槍で敵を貫く。'},
 roots:{el:'plant',name:'根の領域',kind:'hit',damage:31,mp:26,range:3,shape:'cross',effect:'root',effectStrength:55,role:'control',desc:'十字5マスに根を伸ばす。効果は敵ごとの抵抗力で決まる。'},
 treewall:{el:'plant',name:'樹壁',kind:'wall',damage:0,mp:13,range:3,shape:'wall2',duration:2,effectStrength:35,role:'defense',desc:'2マスの壁を作る。敵の移動と射線を阻む。'},
 regen:{el:'plant',name:'生命の息吹',kind:'heal',damage:0,mp:15,range:3,shape:'cross',duration:2,effectStrength:23,role:'support',desc:'範囲内の味方を即時回復し、さらに次のターンも回復。'},
 plantcoat:{el:'plant',name:'蔓纏い',kind:'coat',damage:15,mp:15,range:0,shape:'point',effect:'root',effectStrength:60,role:'control',desc:'武器に蔓を纏わせ、同時に攻撃。初撃で移動を妨害、その後2回の武器攻撃にも追加威力。'},
 bolt:{el:'thunder',name:'雷撃',kind:'hit',damage:58,mp:25,range:4,shape:'point',role:'attack',desc:'遠方の敵に雷を落とす。'},
 palm:{el:'thunder',name:'雷掌',kind:'hit',damage:84,mp:18,range:1,shape:'point',role:'attack',desc:'至近距離で雷を解き放つ強烈な一撃。'},
 chain:{el:'thunder',name:'連鎖雷撃',kind:'hit',damage:42,mp:27,range:3,shape:'chain',role:'attack',desc:'指定した敵から距離2以内の敵へ最大3体まで連鎖。'},
 paralyze:{el:'thunder',name:'麻痺雷',kind:'hit',damage:40,mp:23,range:3,shape:'point',effect:'paralyze',effectStrength:65,role:'control',desc:'抵抗力に応じて麻痺または攻撃力低下。確率判定なし。'},
 lightningbody:{el:'thunder',name:'雷装',kind:'buff',damage:0,mp:14,range:0,shape:'self',duration:3,role:'support',effect:'haste',effectStrength:40,desc:'3ターン、移動力+1・攻撃威力を強化。'},
 thundercoat:{el:'thunder',name:'雷纏い',kind:'coat',damage:22,mp:18,range:0,shape:'point',effect:'shock',role:'attack',desc:'武器に雷を纏わせ、同時に攻撃。初撃を含む3回の武器攻撃に追加威力。'},
 blade:{el:'wind',name:'風刃',kind:'hit',damage:37,mp:18,range:4,shape:'point',effect:'push',effectStrength:60,distance:1,role:'control',desc:'遠距離攻撃。抵抗力に応じて敵を押し出すか鈍足にする。'},
 vacuum:{el:'wind',name:'真空刃',kind:'hit',damage:55,mp:26,range:5,shape:'point',role:'attack',desc:'長射程から鋭い風の一撃。'},
 tornado:{el:'wind',name:'旋風',kind:'hit',damage:33,mp:29,range:3,shape:'square',role:'attack',desc:'四角9マスに竜巻を発生させる。'},
 gale:{el:'wind',name:'暴風',kind:'hit',damage:29,mp:23,range:3,shape:'cross',effect:'push',effectStrength:75,distance:2,role:'control',desc:'十字範囲の敵をまとめて吹き飛ばす。距離は敵ごとの抵抗力で決まる。'},
 tailwind:{el:'wind',name:'追い風',kind:'buff',damage:0,mp:12,range:0,shape:'team',duration:3,role:'support',effect:'windwalk',effectStrength:40,desc:'自身と仲間の移動力を3ターン強化。'},
 windcoat:{el:'wind',name:'風纏い',kind:'coat',damage:12,mp:13,range:0,shape:'point',effect:'windreach',effectStrength:60,distance:1,role:'control',desc:'風を纏わせ同時に攻撃。初撃で押し出しを試み、初撃を含む3回の武器攻撃は射程+1・追加威力。'},
 rock:{el:'earth',name:'岩槍',kind:'hit',damage:62,mp:19,range:2,shape:'point',role:'attack',desc:'近距離から岩を突き出す。'},
 fissure:{el:'earth',name:'地割れ',kind:'hit',damage:45,mp:24,range:3,shape:'line',role:'attack',desc:'指定方向の直線3マスを攻撃する。'},
 rockwall:{el:'earth',name:'岩壁',kind:'wall',damage:0,mp:16,range:3,shape:'wall3',duration:3,effectStrength:50,role:'defense',desc:'直線3マスに壁を生成。壁強度が耐久HPになる。'},
 rockarmor:{el:'earth',name:'岩装',kind:'buff',damage:0,mp:13,range:3,shape:'cross',duration:3,role:'defense',effect:'guard',effectStrength:40,desc:'範囲内の味方の被ダメージを3ターン軽減。'},
 prison:{el:'earth',name:'岩牢',kind:'hit',damage:35,mp:20,range:3,shape:'point',effect:'root',effectStrength:90,role:'control',desc:'敵を岩で囲い、移動を強く妨げる。抵抗力に応じて拘束または鈍足。'},
 earthcoat:{el:'earth',name:'岩纏い',kind:'coat',damage:15,mp:15,range:0,shape:'point',effect:'stoneguard',effectStrength:40,role:'defense',desc:'岩を纏わせ同時に攻撃。初撃を含む3回の武器攻撃に追加威力、攻撃のたび次の被ダメージを軽減。'}
};
const RD_SHAPES={point:'単点',cross:'十字5マス',square:'四角9マス',line:'直線',chain:'最大3体連鎖',wall2:'壁2マス',wall3:'壁3マス',self:'自身',team:'味方全員'};
// One shared resistance, set by the enemy's physique rather than level.
const RD_RESISTANCE={'大きな魔物':80,'硬い魔物':80,'小さな魔物':30,'突進する魔物':45,'洞窟ゴブリン':50,'魔物の斥候':40,'小型魔物':30,'岩の番人':80,'魔物の弓手':45,'洞窟の守護者':120,'石の魔物':70};
const RD_STRENGTH_LABELS={root:'拘束力',paralyze:'麻痺力',push:'押出力',windreach:'押出力',haste:'強化力',windwalk:'強化力',guard:'防護力',stoneguard:'防護力'};
function rdStrengthLabel(s){return s.kind==='wall'?'壁強度':s.kind==='heal'?'回復力':RD_STRENGTH_LABELS[s.effect]||'効果強度'}
function rdControlType(p){return p.effect==='windreach'?'push':['root','paralyze','push'].includes(p.effect)?p.effect:null}
function rdBuffValue(u,k){return u.effects[k]?(u.buffValues?.[k]||0):0}
function rdAttackFactor(u){return 1+rdBuffValue(u,'haste')/100}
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
 return distance>0?{type:'push',amount:distance,resistance}:slow();
}
function rdOutcomeText(o,forecast=false){
 if(!o)return '';
 if(o.type==='root')return '移動不能 '+o.turns+'ターン';
 if(o.type==='paralyze')return '行動不能 '+o.turns+'ターン';
 if(o.type==='push')return '押し出し '+(forecast?'最大':'')+o.amount+'マス';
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
 const ally={id:'ally',name,gender:gender2,job,hp:j.hp,maxHp:j.hp,damage:j.damage+Math.floor(rand()*5)-2,pos:{x:4,y:5},effects:{}};
 return {version:RD_VERSION,seed:seed>>>0,randomState:(seed^0xa5a5c3c3)>>>0,phase:'reveal',gender,el,hero,ally,rival:e.rival,floor:-1,joined:false,round:1,step:'move',selected:null,aim:null,origin:null,enemies:[],walls:[],log:[],stats:{damage:0,weaponDamage:0,allyDamage:0,control:0,healing:0,blocked:0,enchantedHits:0,spells:0},training:[],trainingRound:0,clears:0,enhanced:false,knownResistance:{},effectReports:[],testing:!!forced,replay:false};
}
function rdPerf(r,id){
 const h=r.hero;
 if(id==='weapon'){const w=RD_WEAPONS[h.weapon],coat=h.coat&&h.coat.hits>0?h.coat:null,buffed=rdAttackFactor(h);return {...w,kind:'weapon',shape:'point',mp:0,damage:Math.round(w.damage*h.power/100*buffed),bonus:coat?.bonus||0,range:w.range+(coat?.effect==='windreach'?1:0),desc:coat?'魔法付与：残り'+coat.hits+'回。'+coat.name:w.desc}}
 const s=RD_SPELLS[id];if(!s)return null;
 const up=h.improved[id]||{},factor=h.power/100;
 const strength=s.damage?Math.max(1,Math.round(s.damage*factor*(s.kind==='hit'?rdAttackFactor(h):1)*(1+.22*(up.damage||0)))):0;
 const mp=Math.max(1,Math.round(s.mp*(1-.16*(up.mp||0))));
 const effectStrength=s.effectStrength?Math.min(['guard','stoneguard','haste'].includes(s.effect)?85:999,s.effectStrength+(up.effect?Math.ceil(s.effectStrength*.4/5)*5:0)):0;
 const w=RD_WEAPONS[h.weapon],range=s.kind==='coat'?w.range+(s.effect==='windreach'?1:0):s.range+(up.range||0),charges=s.kind==='coat'?3+(up.charges||0):0;
 return {...s,desc:s.kind==='coat'?s.desc.replace('3回',charges+'回').replace('その後2回','その後'+(charges-1)+'回'):s.desc,damage:strength,mp,range,charges,baseDamage:s.kind==='coat'?Math.round(w.damage*factor*rdAttackFactor(h)):0,effectStrength,amount:s.kind==='heal'?effectStrength:0,enhanced:!!h.improved[id]};
}
function rdParty(r){return r.joined?[r.hero,r.ally]:[r.hero]}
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
 else if(p.shape==='wall2'||p.shape==='wall3'){const d=rdDirection(pos,aim),perp={x:-d.y,y:d.x};cells=(p.shape==='wall2'?[0,1]:[-1,0,1]).map(i=>({x:aim.x+perp.x*i,y:aim.y+perp.y*i})).filter(v=>!rdBlocked(r,v.x,v.y)&&!rdOccupied(r,v.x,v.y))}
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
 r.floor=floor;r.phase='battle';r.round=1;r.step='move';r.origin=null;r.selected=null;r.aim=null;r.log=[];r.effectReports=[];r.fields=[];r.walls=[];r.last=[];
 r.joined=floor>=0;
 for(let u of [r.hero,r.ally]){u.hp=u.maxHp;u.effects={};u.buffValues={};u.pos=u.id==='hero'?{x:2,y:5}:{x:4,y:5}}
 r.hero.mp=r.hero.maxMp;r.hero.coat=null;
 const mk=(n,h,d,ra,m,x,y,k)=>rdCreateEnemy('e'+r.enemies.length,n,h,d,ra,m,x,y,k);
 let defs;
 if(floor===-1){
  defs=r.el==='thunder'?[['大きな魔物',85,13,1,1,3,3,'guard'],['小さな魔物',30,8,1,2,4,2,'melee']]:r.el==='wind'?[['突進する魔物',62,16,1,2,3,3,'melee'],['突進する魔物',62,16,1,2,4,2,'melee']]:r.el==='earth'?[['硬い魔物',66,12,1,1,2,3,'guard'],['小さな魔物',40,9,1,2,4,2,'melee']]:[['突進する魔物',50,13,1,2,2,3,'melee'],['小さな魔物',41,9,1,2,4,2,'melee']];
 }else if(floor===0){defs=[['洞窟ゴブリン',62,15,1,2,3,3,'melee'],['魔物の斥候',44,11,3,2,4,1,'ranged'],['小型魔物',40,9,1,1,2,2,'melee']]}
 else if(floor===1){defs=[['岩の番人',80,16,1,1,3,2,'guard'],['魔物の弓手',54,12,4,2,5,2,'ranged'],['洞窟ゴブリン',60,14,1,2,1,2,'melee']];r.walls=[{x:1,y:4,fixed:true},{x:5,y:4,fixed:true}]}
 else{defs=[['洞窟の守護者',222,28,1,2,3,1,'boss'],['石の魔物',56,15,1,2,2,3,'melee'],['魔物の弓手',55,13,3,1,4,2,'ranged']];r.walls=[{x:1,y:3,fixed:true},{x:5,y:3,fixed:true}]}
 r.enemies=[];for(const d of defs)r.enemies.push(mk(...d));rdLog(r,floor<0?'街外れの魔物が現れた！':'洞窟 '+(floor+1)+'F に到着。HP・MPを全回復した。');
}
function rdHeroMoves(r){return 2+rdMoveBonus(r.hero)}
function rdMove(r,v){
 if(r.phase!=='battle'||r.step!=='move'||!rdMoves(r,r.hero,rdHeroMoves(r)).some(p=>rdSame(p,v)))return false;
 r.origin={...r.hero.pos};r.hero.pos={x:v.x,y:v.y};r.step='act';r.selected=r.hero.spells.find(id=>rdPerf(r,id).mp<=r.hero.mp)||'weapon';r.aim=null;return true;
}
function rdUndo(r){if(r.step!=='act')return;r.hero.pos=r.origin||r.hero.pos;r.origin=null;r.step='move';r.selected=null;r.aim=null}
function rdHurt(r,e,d,owner='hero',type='magic'){
 if(!e.hp)return 0;let val=Math.max(1,Math.round(d));if(e.kind==='guard'&&type==='weapon')val=Math.round(val*.85);
 const hit=Math.min(e.hp,val);e.hp-=hit;if(owner==='hero'){r.stats.damage+=hit;if(type==='weapon')r.stats.weaponDamage+=hit}else r.stats.allyDamage+=hit;
 rdLog(r,(owner==='hero'?'あなた':r.ally.name)+' → '+e.name+' '+hit+'ダメージ'+(e.hp===0?'（撃破）':''));r.last.push({x:e.pos.x,y:e.pos.y,value:'−'+hit,kind:'damage'});return hit;
}
function rdPush(r,e,origin,d){
 let moved=0;
 for(let i=0;i<d;i++){const dir=rdDirection(rdSame(origin,e.pos)?r.hero.pos:origin,e.pos),v={x:e.pos.x+dir.x,y:e.pos.y+dir.y};if(rdBlocked(r,v.x,v.y)||rdOccupied(r,v.x,v.y,e))break;e.pos=v;moved++}
 if(moved)r.stats.control++;
 return moved;
}
function rdApplyControl(r,e,p,origin){
 const o=rdControlOutcome(e,p);if(!o)return;
 const key=rdResistanceKey(e),known=rdKnownResistance(r,e);
 r.knownResistance[key]=true;
 if(!known)rdLog(r,e.name+'：基礎抵抗力 '+e.resistance+' が判明。');
 let text;
 if(!e.hp)text='撃破（特殊効果なし）';
 else if(o.type==='push'){
  const actual=rdPush(r,e,origin,o.amount);text=actual?'押し出し '+actual+'マス':'押し出し不可（壁・他のユニット）';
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
}
function rdHeal(r,u,amount){if(!u.hp)return;const a=Math.min(u.maxHp-u.hp,amount);u.hp+=a;r.stats.healing+=a;if(a){rdLog(r,u.name+' HP+'+a);r.last.push({...u.pos,value:'+'+a,kind:'heal'})}}
function rdWeaponHit(r,e,base,first=false){
 const coat=r.hero.coat;
 rdHurt(r,e,base,'hero','weapon');
 if(!coat||!coat.hits)return;
 r.stats.enchantedHits++;
 if(e.hp)rdHurt(r,e,coat.bonus,'hero','magic');
 if(first&&rdControlType(coat))rdApplyControl(r,e,coat,r.hero.pos);
 if(coat.effect==='stoneguard')r.hero.effects.ward=Math.max(r.hero.effects.ward||0,coat.effectStrength);
 coat.hits--;rdLog(r,coat.name+'：残り'+coat.hits+'回');if(!coat.hits)r.hero.coat=null;
}
function rdCast(r,id,aim){
 if(r.phase!=='battle'||r.step!=='act')return false;
 const {p,cells,targets,allies,valid}=rdPreview(r,id,aim);if(!valid)return false;r.last=[];r.effectReports=[];r.hero.mp-=p.mp;
 if(id!=='weapon'){r.stats.spells++;r.hero.mastery[id]=(r.hero.mastery[id]||0)+1;rdLog(r,'あなた：'+p.name+'（MP −'+p.mp+'）')}
 if(p.kind==='weapon'){
  rdWeaponHit(r,targets[0],p.damage);
 }else if(p.kind==='hit'){
  for(const e of targets){rdHurt(r,e,p.damage);if(rdControlType(p))rdApplyControl(r,e,p,p.shape==='point'?r.hero.pos:aim)}
 }else if(p.kind==='coat'){r.hero.coat={name:p.name,hits:p.charges,bonus:p.damage,effect:p.effect,effectStrength:p.effectStrength,distance:p.distance};rdLog(r,'武器に'+RD_ELEMENTS[r.el].name+'の魔力を付与し、そのまま攻撃！');rdWeaponHit(r,targets[0],p.baseDamage,true)}
 else if(p.kind==='wall'){for(const v of cells)r.walls.push({...v,hp:p.effectStrength,turns:p.duration+1,element:p.el});rdLog(r,'壁を'+cells.length+'マスに生成した。')}
 else if(p.kind==='heal'){for(const u of allies){rdHeal(r,u,p.amount);u.effects.regen={amount:p.amount,turns:1};}}
 else if(p.kind==='buff'){for(const u of allies){u.effects[p.effect]=p.duration+1;(u.buffValues??={})[p.effect]=rdBuffMagnitude(p);rdLog(r,u.name+'：'+p.name+'（'+p.duration+'ターン）')}}
 rdEndTurn(r);return true;
}
function rdRecover(r){if(r.phase!=='battle'||r.step!=='act')return false;r.last=[];r.effectReports=[];const amount=Math.min(r.hero.maxMp-r.hero.mp,24);r.hero.mp+=amount;rdLog(r,'魔力を集中：MP+'+amount);rdEndTurn(r);return true}
function rdWait(r){if(r.phase!=='battle'||r.step!=='act')return false;r.last=[];r.effectReports=[];r.hero.effects.ward=Math.max(r.hero.effects.ward||0,40);rdLog(r,'防御態勢：次の被ダメージを軽減。');rdEndTurn(r);return true}
function rdWarnings(r){return r.enemies.filter(e=>e.hp>0).flatMap(e=>e.warning||[])}
function rdWarningAt(r,p){return rdWarnings(r).some(v=>rdSame(v,p))}
function rdAllyPlan(r){
 const u=r.ally,j=RD_JOBS[u.job],es=r.enemies.filter(e=>e.hp>0);if(!r.joined||!u.hp||!es.length)return null;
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
function rdAllyTurn(r){const p=rdAllyPlan(r);if(!p)return;const u=r.ally;if(!rdSame(u.pos,p.pos)){u.pos=p.pos;rdLog(r,u.name+'が移動。')}if(p.targets.length){for(const e of p.targets)rdHurt(r,e,u.damage,'ally','weapon')}else rdLog(r,u.name+'は次の攻撃に備えた。')}
function rdDamageParty(r,u,d){
 if(!u.hp)return;let before=d,reduce=1;
 if(u.id==='hero'){reduce*=100/u.defense;if(r.joined&&r.ally.job==='shield'&&r.ally.hp>0&&rdDist(u.pos,r.ally.pos)<=1){reduce*=.70;rdLog(r,r.ally.name+'が主人公を守った。')}}
 if(u.effects.guard)reduce*=1-rdBuffValue(u,'guard')/100;if(u.effects.ward){reduce*=1-u.effects.ward/100;delete u.effects.ward}
 const val=Math.min(u.hp,Math.max(1,Math.round(d*reduce)));u.hp-=val;r.stats.blocked+=Math.max(0,before-val);rdLog(r,u.name+'が'+val+'ダメージを受けた'+(!u.hp?'（戦闘不能）':''));r.last.push({...u.pos,value:'−'+val,kind:'hurt'});
}
function rdEnemyTurn(r,e){
 if(!e.hp)return;
 const damage=Math.max(1,Math.round(e.damage*(1-(e.effects.weaken||0)/100)));
 if(e.effects.paralyze){rdLog(r,e.name+'は麻痺で動けない。');return}
 if(e.warning){const hit=rdParty(r).filter(u=>u.hp>0&&e.warning.some(v=>rdSame(v,u.pos)));rdLog(r,e.name+'の予告攻撃！');hit.forEach(u=>rdDamageParty(r,u,Math.max(1,Math.round((e.damage+8)*(1-(e.effects.weaken||0)/100)))));e.warning=null;return}
 const party=rdParty(r).filter(u=>u.hp>0);if(!party.length)return;
 const positions=e.effects.root?[e.pos]:rdMoves(r,e,Math.max(0,e.move-(e.effects.slow||0)));
 let options=[];
 for(const p of positions){const eligible=party.filter(u=>rdDist(u.pos,p)<=e.range&&rdLOS(r,p,u.pos));let target=eligible.slice().sort((a,b)=>rdDist(a.pos,p)-rdDist(b.pos,p)||a.hp-b.hp)[0];const near=Math.min(...party.map(u=>rdDist(u.pos,p)));let score=(target?55:0)-(p.steps||0)*.2;
  if(e.kind==='ranged')score+=near<=e.range?near*6:-(near-e.range)*9;else score-=near*8;
  options.push({pos:{x:p.x,y:p.y},target,score})}
 const best=options.sort((a,b)=>b.score-a.score)[0];if(best)e.pos=best.pos;
 if(e.kind==='boss'&&r.round%3===2){const target=party.slice().sort((a,b)=>rdDist(a.pos,e.pos)-rdDist(b.pos,e.pos))[0];e.warning=rdTiles().filter(v=>Math.max(Math.abs(v.x-target.pos.x),Math.abs(v.y-target.pos.y))<=1);rdLog(r,e.name+'が広範囲攻撃を予告した！ 赤いマスから離れよう。');return}
 if(best?.target){rdLog(r,e.name+'の攻撃。');rdDamageParty(r,best.target,damage);return}
 const wall=r.walls.find(w=>!w.fixed&&rdDist(w,e.pos)<=1);if(wall){wall.hp-=damage;rdLog(r,e.name+'が魔法の壁を攻撃。');if(wall.hp<=0){r.walls=r.walls.filter(w=>w!==wall);rdLog(r,'壁が壊れた。')}}
}
function rdTick(r){
 for(const e of r.enemies){for(const k of Object.keys(e.effects)){if(k==='slow'||k==='weaken'||--e.effects[k]<=0)delete e.effects[k]}}
 for(const u of rdParty(r)){for(const k of Object.keys(u.effects)){if(k==='regen'){// Heal next round, not on the turn of casting.
    if(u.effects.regen.delay!==false){u.effects.regen.delay=false;continue}rdHeal(r,u,u.effects.regen.amount);if(--u.effects.regen.turns<=0)delete u.effects.regen;
   }else if(k!=='ward'&&--u.effects[k]<=0)delete u.effects[k]}}
 r.walls=r.walls.filter(w=>w.fixed||--w.turns>0)
}
function rdEndTurn(r){
 if(!r.enemies.some(e=>e.hp>0)){rdWin(r);return}
 rdAllyTurn(r);if(!r.enemies.some(e=>e.hp>0)){rdWin(r);return}
 for(const e of r.enemies){if(!r.hero.hp)break;rdEnemyTurn(r,e)}
 if(!r.hero.hp){r.phase='defeat';return}
 rdTick(r);r.round++;r.step='move';r.selected=null;r.aim=null;r.origin=null;
}
function rdTrainingOptions(r){
 return r.hero.potential.filter(id=>!r.hero.spells.includes(id));
}
function rdWin(r){
 r.hero.effects={};r.hero.coat=null;r.ally.effects={};
 if(r.floor===-1){r.phase='join';return}
 if(r.floor===2){r.clears++;r.phase=r.enhanced?'clear':'enhance';return}
 if(r.replay){r.phase='stairs';return}
 r.hero.level++;r.trainingRound=r.floor+1;r.training=rdTrainingOptions(r);r.phase='training';
}
function rdLearn(r,id){
 if(r.phase!=='training'||!r.training.includes(id)||r.hero.spells.includes(id))return false;r.hero.spells.push(id);r.hero.mastery[id]=0;r.lastLearned=id;r.phase='stairs';return true
}
function rdEnhance(r,id,goal){
 if(r.phase!=='enhance'||!r.hero.spells.includes(id)||!['damage','mp','range','charges','effect'].includes(goal))return false;
 const p=rdPerf(r,id);if(goal==='damage'&&!p.damage||goal==='effect'&&!p.effectStrength||goal==='range'&&(p.kind==='coat'||!p.range||p.range>=6)||goal==='charges'&&p.kind!=='coat')return false;
 r.hero.improved[id]={[goal]:1};r.enhanced=true;r.phase='clear';return true
}
function rdChangeWeapon(r,id){if(r.phase==='battle'||!RD_WEAPONS[id])return false;r.hero.weapon=id;r.hero.coat=null;return true}
function rdContinue(r){
 if(r.phase==='reveal')r.phase='weapon';
 else if(r.phase==='weapon')r.phase='rival';
 else if(r.phase==='rival')rdStartFloor(r,-1);
 else if(r.phase==='join')rdStartFloor(r,0);
 else if(r.phase==='stairs')rdStartFloor(r,r.floor+1);
 else if(r.phase==='defeat')rdStartFloor(r,r.floor);
 else if(r.phase==='clear'){r.replay=true;rdStartFloor(r,0)}
}
