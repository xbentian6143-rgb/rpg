/* Sparring-only controller. The main game owns its save and the shared
   presentation helpers; this controller never mutates normal battle state. */
(()=>{
'use strict';
const E=window.GiftaleSpar, R=window.GiftaleSparResults, parties=[], app=document.querySelector('#app'),label=document.querySelector('#spar-label'),visitHelp=document.querySelector('#spar-visit-help');
const esc=x=>String(x??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s])),fmt=x=>Number(x||0).toLocaleString('ja-JP'),day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date()),attrs={fire:'炎',water:'水',wind:'風',earth:'土',thunder:'雷',lava:'溶岩',poison:'毒',light:'光',dark:'闇',blast:'爆発',magnet:'磁力',plant:'植物',crystal:'結晶',void:'虚無',life:'生命',ice:'氷',time:'時間',space:'空間',gravity:'重力',sound:'音'};
const params=new URLSearchParams(location.search);
const territory=true,territoryMode=params.get('mode')||'attack';let bridge=null;try{if(window.parent!==window)bridge=window.parent.GiftaleTerritoryBattle}catch{}if(!bridge||!bridge.ownParty()||!bridge.getOpponent()){app.textContent='訓練画面から開いてください。';return;}
let data={xp:0,gp:0,visits:{},history:[],uses:{},coreUses:{},daily:{day:day(),opponents:[],count:0}};
data=bridge.getRecord();
function ensureTotals(){R.normalize(data)}
function refreshRecord(){if(bridge)data=bridge.getRecord();if(!bridge?.online&&data.daily.day!==day())data.daily={day:day(),opponents:[],count:0};ensureTotals()}
refreshRecord();
function save(){}
let serverError="",starting=false,settling=false,tutorialLesson=null;
let screen=params.get('opponent')?'visit':'list',opponent=Number(params.get('opponent'))||1,battle=null,battleId=null,selected=null,phase='move',move=null,spell=null,aim=null,aiTimer=null,rewards=null,popup=null,busy=false,lastTap=null,speed=1,fxFrame=null,castPlan=null,castNotice=null,animationOrder=null,opponentIntro=null,animation=0,detailIndex=0,detailReturn="visit",recordTab="outgoing";
if(bridge){let own=bridge.ownParty();if(own)parties[0]=own;const rival=bridge.getOpponent?.();if(rival)parties[opponent]=territory?rival:mergePortraits(rival,parties[opponent]);}
function mergePortraits(snapshot,original){return {...snapshot,chars:snapshot.chars.map((c,j)=>({...c,portrait:original.chars[j].portrait}))}}
if(!territory&&screen==='visit'&&(bridge?bridge.needsVisitHelp():!data.visitHelpSeen))popup={type:'visithelp',first:true};
const btn=(text,a,off=false,extra='')=>'<button type="button" data-action="'+a+'" '+(off?'disabled ':'')+extra+'>'+text+'</button>';
const icon=x=>giftaleIcons.icon(x), sound=x=>bridge?.playSound(x);
function ownParty(){if(bridge)return bridge.ownParty();let p=JSON.parse(JSON.stringify(parties[0]));for(let [j,u] of p.chars.entries())for(let s of u.spells){let n=data.coreUses[j+':'+s.core]||0,m=data.uses[j+':'+s.id]||0,ratio=E.proficiency(s.uses+n,s.spellUses+m)/E.proficiency(s.uses,s.spellUses);s.damage=Math.round(s.damage*ratio);s.strength*=ratio;if(s.special?.rate&&['burn','poison','blind'].includes(s.effect))s.special.rate*=ratio;}return p}
function record(){
 const responding=recordTab==='incoming';
 // A read-only shared snapshot will supply the received matches. Never infer
 // zero received challenges from the isolated device's outgoing save.
 const incoming=bridge?.getIncomingRecord?.()??data.incoming??null,snapshot=responding?incoming:data,summary=R.summarize(snapshot,responding);
 const tabs='<div class="spar-record-tabs" role="group" aria-label="戦績の種類">'+[['outgoing','挑戦した'],['incoming','挑戦された']].map(([key,title])=>btn(title,'record-tab',false,'data-tab="'+key+'" aria-pressed="'+(recordTab===key)+'" class="'+(recordTab===key?'active':'')+'"')).join('')+'</div>';
 const stat=(title,value)=>'<div><small>'+title+'</small><b>'+value+'</b></div>',unknown='未集計';
 const stats='<div class="spar-stats spar-record-summary">'+stat('対戦数',summary?fmt(summary.count):unknown)+stat('勝利',summary?fmt(summary.wins):unknown)+stat('敗北',summary?fmt(summary.losses):unknown)+'</div>';
 const row=(k,n)=>'<div class="spar-record-row"><span>'+k+'</span><strong>'+esc(n)+'</strong></div>';
 const visitCount=responding?(Number.isSafeInteger(incoming?.visitCount)&&incoming.visitCount>=0?fmt(incoming.visitCount):unknown):fmt(Object.values(data.visits).reduce((a,b)=>a+b,0));
 const extra=row('勝率',summary?.count?(100*summary.wins/summary.count).toFixed(1)+'%':'—')+row(responding?'自分の拠点への累計訪問回数':'自分が拠点を訪問した回数',visitCount)+(responding?'':row('獲得経験値','+'+fmt(data.xp))+row('獲得ギルドポイント','+'+fmt(data.gp))+row('本日のギルドポイント枠',data.daily.count+' / 3'));
 const rivals=summary?.rivals.length?'<div class="spar-rivals"><h3>旅団別の戦績</h3>'+summary.rivals.map(r=>'<div class="spar-record-row"><span>'+esc(r.name)+'</span><strong><span class="spar-win">'+fmt(r.win)+'勝</span> <span class="spar-loss">'+fmt(r.loss)+'敗</span></strong></div>').join('')+'</div>':'';
 const history=summary?.history.length?'<h3>直近の対戦</h3><ul class="spar-history">'+summary.history.map(h=>'<li><span>'+esc(h.name)+'</span><strong class="'+(h.result==='win'?'spar-win':'spar-loss')+'">'+(h.result==='win'?'勝利':'敗北')+'</strong>'+(!responding?'<small>EXP '+fmt(h.xp)+' / GP '+fmt(h.gp)+'</small>':'')+'</li>').join('')+'</ul>':'';
 const empty=!summary?'<p class="spar-record-empty">他の旅団からの挑戦は、共有サーバー接続後に集計されます。</p>':!summary.count?'<p class="spar-record-empty">'+(responding?'まだ挑戦を申し込まれていません。':'まだ模擬戦の記録がありません。')+'</p>':'';
 return '<section class="panel spar-record"><h2>模擬戦の記録</h2>'+tabs+stats+extra+empty+rivals+history+'</section>';
}
function list(){if(bridge&&params.get('record'))return record()+btn('ギルドへ戻る','close-parent',false,'class="primary spar-wide"');return '<h2>ギルドランキング</h2>'+parties.slice(1).map((p,i)=>'<article class="panel spar-list"><img src="'+p.chars[0].portrait+'" alt=""><div><strong>'+esc(p.guild)+'</strong><small>Lv.'+p.level+'</small></div>'+btn('拠点訪問・模擬戦','visit',false,'data-index="'+(i+1)+'" class="primary"')+'</article>').join('')+record()}
const themeKey=t=>['classic','abyss','stars','parchment','sakura','holy','forest','ocean','flame','frost','clockwork','dream','aurora'].includes(t)?t:'classic';
function portrait(p,j){return bridge?.visitorPortrait(opponent,j)||p.chars[j].portrait}
function visitStats(p){
 const totalVisits=bridge?.publicVisitCount?.(opponent),hasTotal=Number.isSafeInteger(totalVisits)&&totalVisits>=0;
 const other=data.matchTotals[p.name]||{},daily=Math.min(3,Math.max(0,Number(data.daily.count)||0)),used=data.daily.opponents.includes(opponent);
 return '<section class="spar-visit-stats" aria-label="この旅団との記録">'+
 '<div class="spar-levels"><div><small>自分の旅団</small><strong>Lv.'+fmt(parties[0].level)+'</strong></div><span>VS</span><div><small>相手の旅団</small><strong>Lv.'+fmt(p.level)+'</strong></div></div>'+
 '<div class="spar-visit-results"><div><small>全旅団からの累計訪問回数</small><strong>'+(hasTotal?fmt(totalVisits)+'<small> 回</small>':'未集計')+'</strong></div><div><small>この旅団との戦績</small><strong><span class="spar-win">'+fmt(other.win||0)+'勝</span> <span class="spar-loss">'+fmt(other.loss||0)+'敗</span></strong>'+'</div></div>'+
 '<div class="spar-daily"><div><small>本日のギルドPt獲得枠</small><strong>'+daily+' / 3</strong></div><div class="spar-daily-track" aria-label="'+daily+'回使用済み">'+Array.from({length:3},(_,i)=>'<i class="'+(i<daily?'used':'')+'"></i>').join('')+'</div><small>'+ (daily>=3?'本日の獲得枠は終了（経験値は獲得可能）':used?'この旅団との本日の対象戦は完了':'残り '+(3-daily)+' 回')+'</small></div></section>';
}
function visit(){
 if(territory)return territoryVisit();
 refreshRecord();let p=parties[opponent],shared=bridge?.visitorMarkup(opponent,p.theme);
 if(shared)return shared.replace('</section>',visitStats(p)+(serverError?'<p class="spar-record-empty" role="alert">'+esc(serverError)+'</p>':'')+'</section>');
 return '<section class="gh-home gh-hideout gh-visitor" style="--gh-bg:url(../media/hideouts/'+themeKey(p.theme)+'-pixel.webp)"><div class="gh-hud">'+btn('‹ 戻る','list',false,'class="gh-visit-back"')+'<strong class="gh-visit-name">'+esc(p.guild)+'</strong></div><div class="gh-stage"><div class="gh-side right">'+btn('相手の詳細','all-details',false,'class="gh-action"')+'</div><div class="gh-party-scene" data-count="3">'+[1,0,2].map(j=>'<button class="gh-scene-member" data-action="detail" data-index="'+j+'"><img class="spar-portrait" src="'+esc(portrait(p,j))+'" alt=""><span>'+esc(p.chars[j].name)+'</span></button>').join('')+'</div></div><div class="gh-adventure"><div class="home-actions gh-explore">'+btn('<strong>模擬戦する</strong>','start',false,'class="home-primary"')+'</div></div>'+visitStats(p)+'</section>';
}
function territoryVisit(){
 const p=parties[opponent],info=bridge.encounter(),between=territoryMode==='between',carry=info.carry||[];
 const members=[1,0,2].map(j=>'<button type="button" class="tw-encounter-member" data-action="detail" data-index="'+j+'"><img src="'+esc(portrait(p,j))+'" alt=""><span>'+esc(p.chars[j].name)+'</span></button>').join('');
 const remaining=between&&carry.length?'<div class="tw-encounter-carry"><strong>味方の残存戦力</strong>'+carry.map((u,i)=>'<span>'+esc(parties[0].chars[i].name)+'　HP '+u.health+'/'+u.maxHP+'　MP '+u.mana+'</span>').join('')+'</div>':'';
 const lesson=between&&info.chainLesson?'<section class="tw-chain-lesson"><strong>守備隊を撃破！</strong><p>連戦は半分のスタミナ10でもう一部隊と対戦できます。HPとMPは引き継がれるため、消耗具合に応じて決めましょう。</p></section>':'';
 const actions=between?'<div class="tw-encounter-actions">'+btn('連戦する　⚡10','territory-chain',!info.unlimited&&info.energy<10,'class="tw-encounter-primary"')+btn('撤退する','territory-retreat',false,'class="tw-encounter-secondary"')+'</div>':btn('戦闘開始！','start',false,'class="tw-encounter-primary"');
 return '<section class="tw-encounter"><header class="tw-encounter-head"><small>'+esc(info.fort)+'</small><h2 class="tw-encounter-title">'+(between?'次の守備隊に遭遇！':'守備隊に遭遇！')+'</h2><p class="tw-encounter-guild">'+esc(p.guild)+'</p><div class="tw-encounter-status"><span>Lv.'+fmt(p.level)+'</span>'+(info.chapter==='first'?'':'<span>耐久値 '+fmt(info.durability)+'/100</span>')+'<span data-tw-deadline="'+info.deadline+'"></span></div></header><div class="tw-encounter-stage">'+btn('相手の詳細','all-details',false,'class="tw-encounter-detail"')+'<div class="tw-encounter-members">'+members+'</div></div><footer class="tw-encounter-footer">'+remaining+(lesson||(!info.tutorial?'<p>防衛側が先攻します。'+(between?' HP・MPは引き継がれます。':'')+'</p>':'') )+actions+'</footer></section>';
}
function attrLabel(c){return (c.attributes||[]).map(x=>'<span>'+icon(x)+esc(attrs[x]||x)+'</span>').join(' × ')}
function details(p,j){
 const c=p.chars[j],identity=bridge?.visitorIdentity(opponent,j),room=bridge?.roomBackground(p.theme)||'../media/rooms/'+themeKey(p.theme)+'-pixel.webp';
 return '<section class="gm-hub spar-member-detail" aria-label="'+(territoryMode==='ally'?'味方部隊の詳細':'相手の詳細')+'" style="--gm-bg:url('+esc(room)+')">'+
 '<header class="gm-title">'+btn('‹ 戻る','detail-back',false,'class="gh-visit-back"')+'<strong>'+esc(identity?.guild||p.guild)+'</strong></header>'+
 '<div class="gm-tabs" data-count="'+p.chars.length+'" aria-label="表示する仲間">'+p.chars.map((m,k)=>'<button type="button" data-action="detail" data-index="'+k+'" class="'+(k===j?'current':'')+'" aria-pressed="'+(k===j)+'" title="'+esc(m.name)+'"><img class="spar-portrait" src="'+esc(portrait(p,k))+'" alt=""><span>'+esc(m.name)+'</span></button>').join('')+'</div>'+
 '<section class="spar-equipped" aria-label="装備中の魔法"><h3>装備中の魔法 <small>'+c.spells.length+'/6</small></h3><div class="battle-deck spar-detail-spells">'+c.spells.map(s=>'<div class="battle-spell gt-card" style="--gt-glow:'+giftaleIcons.color(s.core)+'">'+face(s,c)+'</div>').join('')+'</div></section>'+
 '<div class="gm-stage"><div class="gm-character"><div class="gm-portrait"><img class="spar-portrait" src="'+esc(portrait(p,j))+'" alt="'+esc(c.name)+'"></div></div></div>'+
 '<div class="gm-identity"><div class="gm-identity-line">'+(identity?.title?'<small>'+esc(identity.title)+'</small>':'')+'<div class="gm-name-row"><h2>'+esc(c.name)+'</h2></div><small>Lv.'+fmt(c.level)+'</small></div><div class="gm-elements">'+attrLabel(c)+'</div></div>'+
 '<div class="gm-stats">'+[['HP',c.hp],['MP',c.mp],['魔力',c.power],['防御',c.defense]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+fmt(v)+'</strong></div>').join('')+'</div></section>';
}
function face(s,u){if(bridge)return bridge.cardFace(s,u);return giftaleIcons.chip(s.core)+icon(s.core)+'<strong>'+esc(s.name)+'</strong><small>'+(s.attack?'威力 '+fmt(s.damage)+' / ':'')+'MP '+s.mp+'<br>射程 '+s.range+'</small>'}
function battleBar(k,n,max,color){return '<div class="battle-party-bar" title="'+k+' '+n+' / '+max+'"><span>'+k+' '+n+'</span><div style="background:#45434b;border-radius:8px;overflow:hidden"><div style="height:100%;background:'+color+';width:'+Math.max(0,Math.min(100,100*n/max))+'%"></div></div></div>'}
function statuses(u){return '<div class="spar-statuses">'+Object.keys(u.fx).map(k=>'<span>'+esc(E.statuses[k]||k)+'</span>').join('')+'</div>'}
function allyCards(){return '<div class="battle-party" aria-label="味方">'+battle.units.filter(u=>u.team===0).map(u=>{let current=u.id===selected,off=busy||battle.turn!==0||phase!=='move'||u.acted||!E.alive(u);return '<button type="button" class="battle-ally battle-party-member'+(current?' current':'')+(u.acted?' acted':'')+'" data-action="choose" data-id="'+u.id+'" '+(off?'disabled ':'')+'aria-label="'+esc(u.name)+' HP '+u.health+' / '+u.maxHP+' MP '+u.mana+' / '+u.mp+(u.acted?' 行動済み':'')+'" aria-pressed="'+current+'"><strong class="battle-ally-name">'+esc(u.name)+(current?' <span class="battle-current-mark">●</span>':'')+'</strong><div class="battle-vitals">'+battleBar('HP',u.health,u.maxHP,'#78bd87')+battleBar('MP',u.mana,u.mp,'#78a9ef')+'</div>'+(!E.alive(u)?'<small>戦闘不能</small>':'')+statuses(u)+'</button>'}).join('')+'</div>'}
function enemyCards(){return '<div class="battle-enemies" aria-label="相手旅団">'+battle.units.filter(u=>u.team===1).map(u=>'<button class="enemy-card spar-enemy-card" type="button" data-action="inspect" data-id="'+u.id+'" '+(busy?'disabled ':'')+'aria-label="'+esc(u.name)+' HP '+u.health+' / '+u.maxHP+' MP '+u.mana+' / '+u.mp+' 詳細"><div class="enemy-thumb"><img src="'+u.portrait+'" alt=""></div><div class="enemy-info"><strong>'+esc(u.name)+(u.acted?' ✓':'')+'</strong><span>HP '+u.health+' / '+u.maxHP+'</span><div class="enemy-hp"><i style="width:'+100*u.health/u.maxHP+'%"></i></div><span>MP '+u.mana+' / '+u.mp+'</span>'+statuses(u)+'</div></button>').join('')+'</div>'}
const wallArt='<svg aria-label="障害物" viewBox="0 0 24 24" style="width:90%;height:90%;display:block;margin:auto" shape-rendering="crispEdges"><path d="M2 13L6 5H17L22 12V20L15 23H5L2 19Z" fill="#626b66"/><path d="M6 5H17L20 10L12 13L3 12Z" fill="#a3aaa0"/></svg>';
function gridUnit(u,p){return '<span class="giftale-unit"'+(fxFrame&&bridge?bridge.fxUnit(fxFrame,p.x,p.y):'')+'><span class="grid-avatar '+(u.team?'spar-rival':u.id==='0-0'?'hero':'ally')+(u.id===selected&&battle.turn===0&&!busy?' active':'')+(u.acted?' acted':'')+(!E.alive(u)?' fallen':'')+'"><img src="'+u.portrait+'" alt=""><span class="avatar-marker"></span>'+(!E.alive(u)?'<span class="avatar-ko">×</span>':'')+'</span></span>'+(u.team&&E.alive(u)?'<small class="spar-enemy-hp">'+u.health+'</small>':'')}
function chosen(){return battle?.units.find(u=>u.id===selected)}
function currentMove(){let u=chosen();return move||u?.pos}
function selectedSpell(){return chosen()?.spells[spell]}
function validAim(){let u=chosen(),s=selectedSpell();if(!u||!s||!aim||!E.canCast(u,s))return false;const area=E.cells(battle,u,s,currentMove(),aim);return !!(area.length&&(!E.areaTeleport(s)||E.teleportUnits(battle,u,currentMove(),area).length))}
function orderView(b){
 const view=animationOrder||{round:b.round,slots:E.turnOrder(b)};
 const html=view.slots.map((slot,i)=>{
  const state=slot.state,description=(state==='done'?'行動済み':state==='current'?'行動中':'未行動')+(slot.extra?'・再行動':'');
  return '<span class="spar-order-step '+(slot.team?'rival':'own')+' '+state+'" role="listitem" aria-label="'+esc(slot.name+' '+description)+'" '+(state==='current'?'aria-current="step"':'')+' title="'+esc(description)+'">'+(state==='done'?'<span class="spar-order-check" aria-hidden="true">✓</span>':'')+esc(slot.name)+(slot.extra?'<span class="spar-order-extra" aria-label="再行動">＋</span>':'')+'</span>';
 }).join('<span class="spar-order-arrow" aria-hidden="true">→</span>');
 return '<section class="spar-order" aria-label="TURN '+view.round+' の行動順"><span class="spar-order-caption">行動順</span><div class="spar-order-track" role="list">'+html+'</div></section>';
}
function renderBattle(){
 let b=battle,u=chosen(),active=b.turn===0&&!busy&&u&&E.alive(u)&&!u.acted,actualMove=currentMove(),s=phase==='magic'?selectedSpell():null;
 let movable=active&&phase==='move'?new Set(E.moves(b,u).map(E.key)):new Set(),range=s&&active?new Set(E.aims(b,u,s,actualMove).map(E.key)):new Set(),area=s&&active&&aim?new Set(E.cells(b,u,s,actualMove,aim).map(E.key)):new Set(),aimOK=validAim();
 const grid=[...Array(49).keys()].map(k=>{let p=E.xy(k),unit=b.units.find(t=>E.alive(t)&&E.key(castPlan&&t.id===castPlan.id?castPlan.pos:t===u&&phase==='magic'&&actualMove&&!busy?actualMove:t.pos)===k)||b.units.find(t=>!E.alive(t)&&E.key(t.pos)===k),w=E.blocked(b,p),bg=bridge?.battleGround(p.x,p.y)||'#49564a',border='#65676b';if(!w){if(movable.has(k)){bg='#356d50';border='#74b18a'}else if(area.has(k)){bg=aimOK?'#996139':'#754444';border=aimOK?'#e1a16b':'#c17c7c'}else if(range.has(k)){bg='#285b82';border='#6d9ebf'}}let mark=s&&aim&&E.key(aim)===k;const lessonHit=tutorialLesson?.key==='damage'?tutorialLesson.impacts.filter(h=>E.key(h)===k).reduce((sum,h)=>sum+h.damage,0):0;let hit=lessonHit?'<span class="spar-hit-label spar-lesson-damage-number" style="--spar-lesson-font-fit:'+(1/((String(lessonHit).length+1)*0.78)).toFixed(4)+'">−'+lessonHit+'</span>':fxFrame&&bridge?bridge.fxCell(fxFrame,p.x,p.y):(!busy||fxFrame?b.last||[]:[]).filter(z=>E.key(z.pos)===k).slice(-1).map(z=>'<span class="spar-hit-label '+esc(z.tone)+'">'+esc(z.text)+'</span>').join('');
 return '<button type="button" data-action="tile" data-index="'+k+'" aria-label="'+(p.x+1)+'列 '+(p.y+1)+'行'+(unit?' '+esc(unit.name):'')+(w?' 障害物':'')+(movable.has(k)?' 移動可能':range.has(k)?' 射程内':'')+'" style="min-width:0;min-height:0;aspect-ratio:1;padding:0;position:relative;background:'+esc(bg)+';border:'+(mark?'2px solid gold':'1px solid '+border)+'">'+(unit?gridUnit(unit,p):w?wallArt:'')+hit+'</button>'}).join('');
 let control='',deck='';
 if(active&&phase==='move'){
  const rest=E.naturalAmount(u,'rest'),mana=E.naturalAmount(u,'mana');
  control='<div class="battle-controls phase-actions move-phase-actions">'+btn('移動しない','skip-move')+(territory?'':btn('待機（HP +'+rest+' / 残'+(3-(u.rests||0))+'回）','rest',!rest)+btn('魔力生成（MP +'+mana+' / 残'+(3-(u.generates||0))+'回）','mana',!mana))+'</div>';
 }else if(active&&phase==='magic'){
  control='<div class="battle-actions phase-actions">'+btn('魔法発動','cast',!aimOK)+btn('待機','pass')+btn('移動取消','undo-move')+'</div>';
  deck='<div class="panel"><div class="battle-deck-title">装備魔法 '+u.spells.length+'種</div><div class="battle-deck">'+u.spells.map((m,i)=>'<button type="button" class="battle-spell gt-card" style="--gt-glow:'+giftaleIcons.color(m.core)+'" aria-pressed="'+(spell===i)+'" data-action="spell" data-index="'+i+'" '+(!E.canCast(u,m)?'disabled':'')+'>'+face(m,u)+'</button>').join('')+'</div></div>';
 }
 let message=busy?(fxFrame?(fxFrame.phase==='charge'?'詠唱中…':fxFrame.phase==='release'?'魔法発動！':'魔法の効果'):b.turn===1?(territory&&b.actions===0?'防衛側の先攻：':'')+(E.enemyReady(b)[0]?.name||'相手旅団')+' の行動中…':'行動中…'):active&&phase==='move'?'行動する仲間と移動先を選択':active?'魔法と発動地点を選択':'行動する仲間を選択';
 return '<div class="panel"><h2 class="gt-battle-title"><span>'+(territory?'領地戦':'模擬戦')+' · '+esc(parties[opponent].name)+' · TURN '+(animationOrder?.round??b.round)+'</span><select aria-label="戦闘速度" data-action="speed" '+(busy?'disabled':'')+'>'+[.75,1,2,3].map(v=>'<option value="'+v+'" '+(v===speed?'selected':'')+'>×'+v+'</option>').join('')+'</select>'+btn('?','help',busy,'class="compact-help" aria-label="操作・仕組み"')+'</h2>'+orderView(b)+'<div class="battle-stage"><div class="battle-top"><aside class="battle-rail" aria-label="戦闘情報"><div class="battle-objective"><div class="battle-objective-row"><strong>相手旅団を全滅させる</strong><span class="battle-objective-progress">残り '+E.team(b,1).length+'人</span></div></div>'+allyCards()+enemyCards()+'</aside><div class="battle-board">'+grid+(fxFrame&&bridge?bridge.fxOverlay(fxFrame):'')+'</div></div><div class="spar-action-status" role="status">'+(castNotice?'<div class="spar-cast-notice '+(castNotice.team?'rival':'ally')+'">'+icon(castNotice.core)+'<strong>'+(castNotice.team?'相手':'味方')+'：'+esc(castNotice.name)+'</strong><span>「'+esc(castNotice.spell)+'」</span></div>':'')+'<p class="battle-event">'+esc(message)+'</p></div>'+control+'</div></div>'+deck+'<div class="panel"><div class="battle-utilities">'+btn('戦闘ログ','log',busy)+btn('相手の詳細','all-details',busy)+btn('降参','surrender',busy)+'</div></div>';
}
function pendingResult(){return '<div class="panel spar-result"><h2>戦闘結果を同期しています</h2><p role="status">'+esc(serverError||'サーバーで勝敗と報酬を確認しています。')+'</p>'+btn('再試行','retry-settle',settling,'class="primary spar-wide"')+'</div>'}
function result(){let r=battle.result,p=parties[opponent],title=r==='win'?'勝利！':'敗北';return '<div class="panel spar-result"><img src="'+parties[0].chars[0].portrait+'" alt=""><h2>'+title+'</h2><p>'+esc(p.name)+'との模擬戦 · TURN '+battle.round+'</p><div class="spar-stats">'+[['経験値','+'+fmt(rewards.xp)],['ギルドPt','+'+rewards.gp],['魔法使用',rewards.uses]].map(([k,n])=>'<div><small>'+k+'</small><b>'+n+'</b></div>').join('')+'</div><p>'+ (r==='surrender'?'降参による報酬はありません。':'使用した魔法の熟練度が上昇しました。')+'</p><div class="spar-two">'+btn('拠点へ戻る','return')+btn('再戦','start',false,'class="primary"')+'</div>'+btn('ギルドへ戻る','list',false,'class="spar-wide"')+'</div>'+record()}
const effectExplanation='魔法によるダメージや回復量は通常戦闘の表記通りではありません。魔法の性能・相手の防御力・最大HPに応じた特殊効果などを考慮した、模擬戦専用の効果量になります。';
const helpList=items=>'<ul class="spar-help-list">'+items.map(item=>'<li>'+esc(item)+'</li>').join('')+'</ul>';
function popupMarkup(){
 if(!popup)return '';let title='',body='';
 if(popup.type==='visithelp'){
  title='拠点訪問・模擬戦とは？';
  body=helpList([
   '他の旅団の拠点を訪問し、3対3の模擬戦を行えます。',
   '相手の魔法や戦い方を学びましょう。',
   territory?'防衛側が先攻。HP・MP回復魔法は調整された効果量で利用できます。待機・魔力生成はできません。':'戦闘開始時は必ず相手が先攻します。',
   effectExplanation,
   '毎日、異なる旅団との対戦で1日最大3回、ギルドポイントを獲得できます（勝敗と相手のレベルに応じます）。',
   'それ以降や同じ旅団との再戦でも、勝敗がつけば経験値を獲得できます。'
  ]);
 }else if(popup.type==='teleport'){
  title='転移先を選択';
  const {cast,units,area,placements}=popup,actor=battle.units.find(t=>t.id===cast.id),step=Object.keys(placements).length,target=units[step];
  const destinations=target?new Set(E.teleportDestinations(battle,actor,cast.pos,area,placements).map(E.key)):new Set();
  body='<p class="spar-teleport-instruction">'+(target?esc(target.name)+' の転移先を選んでください（'+(step+1)+'/'+units.length+'）':'すべての転移先を選択しました。')+'</p><p class="spar-teleport-hint">範囲内の味方・敵を移動できます。元の場所に留まることも可能です。</p><div class="spar-teleport-grid">'+Array.from({length:49},(_,k)=>{
   const tile=E.xy(k),resident=battle.units.find(t=>E.alive(t)&&E.key(t.id===actor.id?cast.pos:t.pos)===k),assigned=units.find(t=>placements[t.id]&&E.key(placements[t.id])===k),inArea=area.some(p=>E.key(p)===k),current=target&&E.key(target.pos)===k;
   const contents=assigned?'<span class="spar-teleport-dest">'+esc(assigned.name.slice(0,3))+'</span>':resident?'<span class="'+(resident.team?'spar-teleport-enemy':'spar-teleport-ally')+'">'+esc(resident.name.slice(0,3))+'</span>':E.blocked(battle,tile)?'×':'';
   return btn(contents,'teleport-tile',!destinations.has(k),'data-index="'+k+'" class="'+(inArea?'in-area ':'')+(current?'current ':'')+(assigned?'assigned':'')+'" aria-label="'+(tile.x+1)+'列 '+(tile.y+1)+'行 '+esc(assigned?.name||resident?.name||'空き')+'"');
  }).join('')+'</div><div class="spar-teleport-summary">'+units.map(t=>'<div><span>'+esc(t.name)+'</span><span>'+(placements[t.id]?'→ '+(placements[t.id].x+1)+'列 '+(placements[t.id].y+1)+'行':'未選択')+'</span></div>').join('')+'</div>'+btn('一つ戻る','teleport-back',step===0,'class="spar-wide"')+btn('転移する','teleport-confirm',!!target,'class="primary spar-wide"');
 }else if(popup.type==='log'){
  title='戦闘ログ';body='<div class="spar-log">'+battle.log.map(x=>'<p>'+esc(x)+'</p>').join('')+'</div>';
 }else if(popup.type==='surrender'){
  title=territory?'領地戦を終了する？':'模擬戦を終了する？';body=helpList(territory?['降参は敗北として記録されます。','防衛側の耐久値が10減少し、進軍を終了します。']:['降参は敗北として記録されます。','経験値・ギルドポイント・熟練度は獲得できません。'])+btn('降参する','confirm-surrender',false,'class="primary spar-wide"');
 }else{
  title='操作・仕組み';
  body=helpList([
   '緑のマスへ移動（または移動しない）し、魔法を選択します。',
   '青のマスで発動地点を指定し、「魔法発動」を押します。射程内の同じマスを素早く2回タップしても発動できます。',
   territory?'防衛側が先攻し、一人ずつ交互に行動します。HP・MP回復魔法の効果量は調整されます。待機・魔力生成はできません。':'戦闘開始時は必ず相手が先攻し、基本は交互に行動します。',
   '場にいる全員が行動すると次のターンに進みます。',
   '相手は固定順、自分は未行動の仲間を自由に選択できます。',
   '戦闘不能などで片側の未行動者がいない場合は、もう片側の行動が続きます。',
   effectExplanation
  ]);
 }
 return '<dialog class="guide-dialog gh-menu-dialog spar-popup" aria-label="'+title+'"><header><h2>'+title+'</h2>'+btn('×','close',false,'class="gh-close" aria-label="閉じる"')+'</header><div class="gh-menu-content">'+body+'</div>'+btn('閉じる','close',false,'class="spar-wide"')+'</dialog>';
}
const tutorialText={
 order:{title:'領地戦の行動順',text:'今までと違い、戦争では相手も魔法使いで、魔法を使ってきます。また、行動順も一人一人交互になり、画面上部で確認できます。守備側が必ず先攻です。自分のパーティ内での行動順は自由に選択できます。'},
 damage:{title:'魔法使いへの攻撃',text:'魔法使いへの攻撃は、相手の防御力も加味した数値となるため、魔法の威力そのままではなくなります。また、MPやHPの回復量も固有の計算がされ、今までとは異なる効果量になります。'}
};
function inFirstTutorial(){return territory&&bridge?.encounter().tutorial&&bridge.encounter().chapter==='first'}
function tutorialMarkup(){
 if(!tutorialLesson)return '';
 const t=tutorialText[tutorialLesson.key];
 return '<div class="spar-lesson-overlay" role="dialog" aria-modal="true" aria-label="'+esc(t.title)+'"><div class="spar-lesson-spotlight" aria-hidden="true"></div><section class="spar-lesson-card"><h2>'+esc(t.title)+'</h2><p>'+esc(t.text)+'</p>'+btn('次へ','lesson-next',false,'class="spar-lesson-next"')+'</section></div>';
}
function positionLesson(){
 if(!tutorialLesson)return;
 const overlay=app.querySelector('.spar-lesson-overlay'),card=overlay?.querySelector('.spar-lesson-card'),ring=overlay?.querySelector('.spar-lesson-spotlight');
 const focus=tutorialLesson.key==='order'?app.querySelector('.spar-order'):app.querySelector('.battle-board [data-index="'+E.key(tutorialLesson.impacts[0])+'"]');
 if(!overlay||!focus||!card||!ring)return;
 const vh=window.innerHeight,vw=window.innerWidth,pad=5;
 let box=focus.getBoundingClientRect();
 if(box.top<0||box.bottom>vh){focus.scrollIntoView({block:'center',inline:'nearest'});box=focus.getBoundingClientRect()}
 const top=Math.max(0,box.top-pad),left=Math.max(0,box.left-pad),bottom=Math.min(vh,box.bottom+pad),right=Math.min(vw,box.right+pad);
 Object.assign(ring.style,{top:top+'px',left:left+'px',width:Math.max(1,right-left)+'px',height:Math.max(1,bottom-top)+'px'});
 const gap=12,above=top-gap-8,below=vh-bottom-gap-8,useBelow=below>=above;
 card.style.maxHeight=Math.max(110,useBelow?below:above)+'px';
 card.style.top=useBelow?(bottom+gap)+'px':'auto';
 card.style.bottom=useBelow?'auto':(vh-top+gap)+'px';
 if(tutorialLesson.key==='order')overlay.classList.add('spar-lesson-order');
}
function explainTutorial(key,impacts=[]){
 if(!inFirstTutorial()||bridge.tutorialLessonSeen(key))return Promise.resolve();
 bridge.tutorialLessonStart(key,impacts);busy=true;
 return new Promise(resolve=>{tutorialLesson={key,impacts,resolve};render();app.querySelector('.spar-lesson-next')?.focus({preventScroll:true})});
}
window.addEventListener('resize',positionLesson);
app.addEventListener('scroll',positionLesson,{passive:true});
function render(){
 const previous=app.scrollTop;document.body.dataset.screen=screen==='visit'?'home':screen==='detail'?'dex':screen==='battle'?'battle':'sparring';document.body.dataset.sparring=screen;document.body.dataset.earlyBattlePhase=phase;label.textContent=territory?(territoryMode==='ally'?'味方部隊の詳細':screen==='detail'?'相手の詳細':'領地戦'):screen==='visit'?'拠点訪問':screen==='detail'?'相手の詳細':screen==='result'?'模擬戦結果':'模擬戦';bridge?.setView(screen);visitHelp.hidden=territory||!['visit','detail'].includes(screen);
 app.innerHTML=(screen==='list'?list():screen==='visit'?visit():screen==='detail'?details(parties[opponent],detailIndex):screen==='battle'?renderBattle():screen==='pending'?pendingResult():result())+popupMarkup()+tutorialMarkup();
 app.scrollTop=previous;positionLesson();let d=app.querySelector('dialog');if(d){d.addEventListener('cancel',e=>{e.preventDefault();popup=null;render()},{once:true});d.showModal();if(popup?.type==='visithelp'&&popup.first){if(bridge)bridge.markVisitHelp();else{data.visitHelpSeen=true;save()}}}
}
function resetSelection(){selected=null;phase='move';move=null;spell=null;aim=null;lastTap=null;let u=E.ready(battle,0)[0];if(battle.turn===0&&u)selected=u.id}
function enterMagic(pos){let u=chosen();move={...pos};phase='magic';spell=u.spells.findIndex(s=>E.canCast(u,s));if(spell<0)spell=null;aim=spell!==null&&u.spells[spell].range===0?{...move}:null;lastTap=null;sound('move');render()}
function finishResult(){if(territory){if(settling)return;settling=true;busy=true;clearTimeout(aiTimer);clearOpponentIntro();bridge?.fxSound(null,speed);render();bridge?.settleTerritory(battleId,battle);return}if(bridge?.online){void finishOnline();return}clearOpponentIntro();fxFrame=null;castPlan=null;animationOrder=null;bridge?.fxSound(null,speed);if(screen!=='battle'||!battle.result)return;clearTimeout(aiTimer);busy=false;popup=null;if(bridge){let r=bridge.settle(battleId,battle.result,battle.units.filter(x=>x.team===0).map(x=>x.used));if(!r){rewards={xp:0,gp:0,uses:0}}else{rewards=r.reward;data=r.data;parties[0]=bridge.ownParty()}screen='result';render();app.scrollTop=0;return}let outcome=battle.result,used=data.daily.opponents.includes(opponent);rewards=E.reward(parties[0].level,parties[opponent].level,outcome,data.daily.count,used);rewards.uses=0;if(outcome!=='surrender'){for(let [j,u] of battle.units.filter(x=>x.team===0).entries()){for(let [id,n] of Object.entries(u.used)){data.uses[j+':'+id]=(data.uses[j+':'+id]||0)+n;rewards.uses+=n}for(let [id,n] of Object.entries(u.usedCore))data.coreUses[j+':'+id]=(data.coreUses[j+':'+id]||0)+n}if(!used&&data.daily.count<3&&['win','loss'].includes(outcome)){data.daily.opponents.push(opponent);data.daily.count++}data.xp+=rewards.xp;data.gp+=rewards.gp;}R.record(data,parties[opponent].name,outcome,rewards.xp,rewards.gp);save();screen='result';render();app.scrollTop=0}
async function finishOnline(){
 if(settling||!battle?.result||!['battle','pending'].includes(screen))return;
 clearOpponentIntro();clearTimeout(aiTimer);aiTimer=null;fxFrame=null;castPlan=null;animationOrder=null;bridge.fxSound(null,speed);busy=true;settling=true;popup=null;serverError='';screen='pending';render();
 try{const r=await bridge.settle(battleId,battle.result);if(!r)throw Error('戦闘結果を保存できません。');rewards=r.reward;data=r.data;parties[0]=bridge.ownParty();screen='result';busy=false;render();app.scrollTop=0}
 catch(e){serverError=e.message||'通信状況を確認し、再試行してください。';screen='pending';busy=false}
 finally{settling=false;render()}
}
// One cast path for both sides. Resolve the engine exactly once at impact,
// and allow the final hit to finish animating before a result/reward screen.
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function applyFx(f){fxFrame=f;render();bridge?.fxSound(f,speed)}
async function animateCast(plan){
 const b=battle,u=b.units.find(t=>t.id===plan.id),s=u?.spells[plan.index];
 if(!s||!E.eligible(b,u)||!E.canCast(u,s))return false;
 const area=E.cells(b,u,s,plan.pos,plan.aim);if(!area.length||!E.validateTeleport(b,u,s,plan.pos,plan.aim,plan.teleportPlan))return false;
 const token=++animation,still=()=>token===animation&&screen==='battle'&&battle===b;
 busy=true;animationOrder={round:b.round,slots:E.turnOrder(b)};castPlan={id:u.id,pos:{...plan.pos}};castNotice={team:u.team,name:u.name,spell:s.name,core:s.core};
 const base={kind:'magic',core:s.core,form:s.form,source:{...plan.pos},aim:{...plan.aim},pathCells:area,cells:[],impacts:[]};
 applyFx({...base,phase:'charge',chargeMs:300});await sleep(300/speed);if(!still())return false;
 applyFx({...base,phase:'release',cells:area});await sleep(300/speed);if(!still())return false;
 if(!E.cast(b,plan.id,plan.pos,plan.index,plan.aim,plan.teleportPlan)){fxFrame=null;castPlan=null;animationOrder=null;bridge?.fxSound(null,speed);busy=false;render();return false}
 if(u.team===0&&(bridge?.online||territory)){
  const action={kind:"cast",id:plan.id,pos:plan.pos,index:plan.index,aim:plan.aim,...(plan.teleportPlan?{teleportPlan:plan.teleportPlan}:{})};
  if(territory){if(await bridge.action(action)===false||!still())return false}else bridge.action(action);
 }
 castPlan=null;const impactFrame=b.lastCast,impactTime=bridge?.fxDuration(impactFrame)||890;applyFx(impactFrame);
 const firstDamage=u.team===0&&s.attack&&inFirstTutorial()&&!bridge.tutorialLessonSeen('damage')?impactFrame.impacts.filter(h=>h.damage>0):[];
 if(firstDamage.length){
  bridge.checkpoint(window.GiftaleSparReplay.checkpoint(b));bridge.tutorialLessonStart('damage',firstDamage);
  await sleep(Math.min(impactTime,420)/speed);if(!still())return false;
  fxFrame=null;bridge.fxSound(null,speed);await explainTutorial('damage',firstDamage);if(!still())return false;
 }else{await sleep(impactTime/speed);if(!still())return false;}

 if(b.lastCast.ticks.length){
  const impacts=b.lastCast.ticks.map(h=>({...h.pos,...(h.tone==='heal'?{heal:Number(h.text.slice(1))}:{damage:Number(h.text.slice(1))})}));
  fxFrame={kind:'magic',core:'',cells:[],impacts};render();await sleep(450/speed);if(!still())return false;
 }
 fxFrame=null;animationOrder=null;bridge?.fxSound(null,speed);b.last=[];busy=false;advance();return true;
}
function advance(){
 if(territory&&battle)bridge.checkpoint(window.GiftaleSparReplay.checkpoint(battle));
 clearTimeout(aiTimer);aiTimer=null;animationOrder=null;
 if(screen!=='battle'||!battle||opponentIntro||tutorialLesson)return;
 if(inFirstTutorial()&&!bridge.tutorialLessonSeen('order')){void explainTutorial('order').then(()=>advance());return}
 if(battle.result){finishResult();return}
 if(territory&&bridge.sharedBattle?.()&&battle.turn===0){
  if(bridge.confirmedResult(battleId)){finishResult();return}
  const server=bridge.serverCheckpoint(battleId),replay=window.GiftaleSparReplay;
  if(!server||replay.syncSignature(server)!==replay.syncSignature(replay.checkpoint(battle))){busy=true;bridge.pauseBattle('画面とサーバーの戦闘状態が一致しません。保存済みの位置から再開してください。');return}
 }
 resetSelection();
 if(battle.turn===1){
  const b=battle,action=b.actions,actor=E.enemyReady(b)[0];
  if(!actor){busy=false;render();return}
  busy=true;castNotice=null;render();
  const still=()=>screen==='battle'&&battle===b&&!b.result&&b.turn===1&&b.actions===action&&E.eligible(b,actor);
  aiTimer=setTimeout(async()=>{
   aiTimer=null;if(!still())return;
   const a=E.planAI(b);let ok=false;
   if(a?.kind==='cast'){ok=await animateCast(a);if(ok||!still())return}
   else if(a?.kind==='mana')ok=E.natural(b,a.id,'mana');
   else if(a?.kind==='pass')ok=E.pass(b,a.id,a.pos);
   // Invalid/stale AI plans must never consume a different character's turn or
   // spin the scheduler. Only the still-eligible fixed actor may fall back.
   if(!ok&&still())ok=E.pass(b,actor.id,actor.pos);
   if(ok){busy=false;advance()}else if(still()){busy=false;render()}
  },territory&&action===0?1250:550/speed)
 }else{busy=false;render()}
}
function clearOpponentIntro(){
 const intro=opponentIntro;if(!intro)return;
 opponentIntro=null;clearTimeout(intro.cueTimer);clearTimeout(intro.endTimer);
 intro.node.remove();app.inert=false;
}
function showOpponentIntro(){
 clearOpponentIntro();
 const b=battle,p=parties[opponent],token=animation;
 const node=document.createElement('div');
 node.className='giftale-cinema reveal spar-opponent-cinema';node.setAttribute('role','status');
 node.setAttribute('aria-label','OPPONENT '+p.guild);
 const group=[1,0,2].filter(j=>p.chars[j]).map(j=>
  '<div class="spar-opponent-member'+(j===0?' leader':'')+'"><img src="'+esc(portrait(p,j))+'" alt="" draggable="false"><strong>'+esc(p.chars[j].name)+'</strong></div>').join('');
 node.innerHTML='<div class="giftale-cinema-scene"><div class="giftale-cinema-glow"></div><div class="spar-opponent-party whole">'+group+'</div><div class="giftale-cinema-banner"><small>OPPONENT</small><strong>'+esc(p.guild)+'</strong></div></div>';
 app.inert=true;document.body.append(node);
 const intro={node,cueTimer:null,endTimer:null};opponentIntro=intro;
 const still=()=>opponentIntro===intro&&screen==='battle'&&battle===b&&token===animation&&!b.result;
 node.addEventListener('click',e=>e.stopPropagation());
 sound('boss');
 intro.cueTimer=setTimeout(()=>{if(still())node.classList.add('cue')},844);
 intro.endTimer=setTimeout(()=>{if(!still())return;clearOpponentIntro();busy=false;advance()},2450);
}
async function start(){if(typeof territoryMode!=='undefined'&&territoryMode&&territoryMode!=='attack')return;if(bridge?.online){void startOnline();return}
 if(screen==='battle'||starting)return;clearTimeout(aiTimer);aiTimer=null;clearOpponentIntro();animationOrder=null;recordTab='outgoing';popup=null;
 let own=ownParty();if(bridge){let info=bridge.begin(opponent);if(!info)return;battleId=info.id;own=info.party}
 if(territory&&bridge.sharedBattle?.()){starting=true;try{if(await bridge.ready()===false)return}finally{starting=false}}
 const isTerritory=typeof territory!=='undefined'&&territory;battle=isTerritory&&bridge.savedCheckpoint()?window.GiftaleSparReplay.restore(bridge.savedCheckpoint()):E.start(own,parties[opponent],isTerritory?{territory:true,carry:bridge.carry(),random:window.GiftaleSparReplay.random(bridge.seed())}:{});if(isTerritory)bridge.checkpoint(window.GiftaleSparReplay.checkpoint(battle));screen='battle';busy=true;castNotice=null;fxFrame=null;castPlan=null;animation++;resetSelection();render();app.scrollTop=0;
 const savedLesson=inFirstTutorial()?bridge.tutorialLessonPending():null;
 if(savedLesson?.key==='damage'&&savedLesson.detail?.length&&!bridge.tutorialLessonSeen('damage')){void explainTutorial('damage',savedLesson.detail).then(()=>{busy=false;advance()});return}
 if(inFirstTutorial()&&battle.result){advance();return}
 showOpponentIntro();
}
async function startOnline(){
 if(starting||screen==='battle'||screen==='pending')return;starting=true;serverError='';
 try{const info=await bridge.begin(opponent);if(!info)throw Error('戦闘を開始できませんでした。');battleId=info.id;parties[0]=info.party;parties[opponent]=mergePortraits(info.opponent,parties[opponent]);clearTimeout(aiTimer);aiTimer=null;clearOpponentIntro();animationOrder=null;recordTab='outgoing';popup=null; battle=window.GiftaleSparReplay.initial(info.party,parties[opponent],info.seed);screen='battle';busy=true;castNotice=null;fxFrame=null;castPlan=null;animation++;resetSelection();render();app.scrollTop=0;showOpponentIntro()}
 catch(e){serverError=e.message||'模擬戦サーバーに接続できません。';render()}
 finally{starting=false}
}
function nav(s){clearTimeout(aiTimer);aiTimer=null;clearOpponentIntro();animationOrder=null;animation++;fxFrame=null;castPlan=null;castNotice=null;bridge?.fxSound(null,speed);busy=false;popup=null;screen=s;render();app.scrollTop=0}
function cast(){let u=chosen();if(busy||phase!=='magic'||!u||!validAim())return;const plan={id:u.id,pos:{...currentMove()},index:spell,aim:{...aim}},s=selectedSpell();if(E.areaTeleport(s)){const area=E.cells(battle,u,s,plan.pos,plan.aim);popup={type:'teleport',cast:plan,area,units:E.teleportUnits(battle,u,plan.pos,area),placements:{}};lastTap=null;render()}else void animateCast(plan)}
app.addEventListener('change',e=>{if(e.target.dataset.action==='speed'){speed=Number(e.target.value)||1;document.documentElement.style.setProperty('--battle-speed',speed)}});
app.addEventListener('click',async e=>{
 let el=e.target.closest('button[data-action]');if(!el||el.disabled)return;let a=el.dataset.action,j=Number(el.dataset.index),u=chosen();
 if(tutorialLesson){if(a==='lesson-next'){const completed=tutorialLesson;tutorialLesson=null;bridge.tutorialLessonComplete(completed.key);render();completed.resolve()}return}
 if(screen==='battle'&&busy)return;
 if(popup?.type==='teleport'){
  const {cast,units,area,placements}=popup,actor=battle.units.find(t=>t.id===cast.id),step=Object.keys(placements).length;
  if(a==='close'){popup=null;render()}
  else if(a==='teleport-back'&&step){delete placements[units[step-1].id];render()}
  else if(a==='teleport-tile'&&units[step]&&E.teleportDestinations(battle,actor,cast.pos,area,placements).some(p=>E.key(p)===j)){placements[units[step].id]=E.xy(j);render()}
  else if(a==='teleport-confirm'&&E.validateTeleport(battle,actor,actor.spells[cast.index],cast.pos,cast.aim,placements)){popup=null;void animateCast({...cast,teleportPlan:placements})}
  return;
 }
 if(a==='retry-settle'){void finishOnline();return}
 if(a==='record-tab'&&['list','result'].includes(screen)){if(['outgoing','incoming'].includes(el.dataset.tab)){recordTab=el.dataset.tab;refreshRecord();render();if(bridge?.online)void bridge.refresh().then(()=>{refreshRecord();render()}).catch(()=>{});app.querySelector('[data-action=record-tab][data-tab='+recordTab+']')?.focus({preventScroll:true})}return}
 if(a==='close-parent'||bridge&&a==='list'){bridge.close();return}
 if(a==='list'){nav('list');return}
 if(a==='visit'){opponent=j;data.visits[j]=(data.visits[j]||0)+1;save();nav('visit');return}
 if(a==='return'){nav('visit');return}
 if(territory&&['return','visit','list'].includes(a))return;
 if(territory&&a==='territory-chain'&&territoryMode==='between'){bridge.chain();return}
 if(territory&&a==='territory-retreat'&&territoryMode==='between'){bridge.retreat();return}
 if(a==='detail'||a==='all-details'||a==='inspect'){
  if(screen!=='detail')detailReturn=screen;
  detailIndex=a==='detail'?j:a==='inspect'?Number(el.dataset.id.slice(2)):0;
  if(!parties[opponent].chars[detailIndex])detailIndex=0;
  popup=null;screen='detail';render();app.scrollTop=0;return
 }
 if(a==='detail-back'&&screen==='detail'){if(territoryMode==='ally'){bridge.close();return}screen=detailReturn;render();app.scrollTop=0;return}
 if(a==='start'){void start();return}
 if(a==='close'){popup=null;render();return}
 if(a==='log'||a==='help'||a==='surrender'){popup={type:a};render();return}
 if(a==='confirm-surrender'){popup=null;busy=true;if(territory){if(await bridge.action({kind:'surrender'})===false)return}else if(bridge?.online)bridge.action({kind:'surrender'});E.surrender(battle);finishResult();return}
 if(screen!=='battle'||battle.turn!==0||busy||!u)return;
 if(a==='choose'&&phase==='move'){selected=el.dataset.id;move=null;spell=null;aim=null;lastTap=null;render()}
 else if(a==='tile'){
  const pos=E.xy(j);
  if(phase==='move'){let ally=E.ready(battle,0).find(t=>E.key(t.pos)===j);if(ally&&ally.id!==u.id){selected=ally.id;render()}else if(E.moves(battle,u).some(x=>E.key(x)===j))enterMagic(pos)}
  else if(phase==='magic'&&spell!==null){let now=Date.now(),double=lastTap&&lastTap.k===j&&lastTap.spell===spell&&now-lastTap.time<=350;aim=pos;lastTap=double?null:{k:j,spell,time:now};if(double&&validAim())cast();else render()}
 }
 else if(a==='skip-move'&&phase==='move')enterMagic(u.pos);
 else if(a==='undo-move'&&phase==='magic'){phase='move';move=null;spell=null;aim=null;lastTap=null;render()}
 else if(a==='spell'&&phase==='magic'){spell=j;lastTap=null;if(u.spells[j].range===0)aim={...currentMove()};render()}
 else if(a==='pass'&&phase==='magic'){if(E.pass(battle,u.id,currentMove())){const x={kind:'pass',id:u.id,pos:{...currentMove()}};if(territory){busy=true;render();if(await bridge.action(x)===false)return}else if(bridge?.online)bridge.action(x);advance()}}
 else if((a==='rest'||a==='mana')&&phase==='move'){if(E.natural(battle,u.id,a)){const x={kind:a,id:u.id};if(territory){busy=true;render();if(await bridge.action(x)===false)return}else if(bridge?.online)bridge.action(x);advance()}}
 else if(a==='cast')cast();
});
visitHelp.addEventListener('click',()=>{if(['visit','detail'].includes(screen)&&!popup){popup={type:'visithelp'};render()}});
if(territory&&bridge){document.body.dataset.territory=territoryMode;if(territoryMode==='ally'){screen='detail';detailIndex=0;detailReturn='ally-map';render()}else if(territoryMode==='attack'&&(bridge.savedCheckpoint()||params.get('autostart')==='1')){void start()}else render();setInterval(()=>{const t=app.querySelector('[data-tw-deadline]');if(t){const sec=Math.max(0,Math.ceil((Number(t.dataset.twDeadline)-Date.now())/1000));t.textContent='残り '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}},250)}else render();
})();
