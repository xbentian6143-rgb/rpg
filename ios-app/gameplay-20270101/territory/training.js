/* Chapter 6 only: no multiplayer transport, test seats or local campaign. */
(()=>{'use strict';
const R=window.GiftaleTerritoryRules,C=R.C,NPC=window.GiftaleTerritoryNPC,T=window.GiftaleChapter6,E=window.GiftaleSpar,my='trainee',mode='tutorial';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=R.copy,clock=()=>Date.now(),COUNTRIES=T.countries;
let storyContext=null,tutorialKey=null,tutorialParty=null,defenseRunning=false,tutorialReview=null,reviewMenu=false,reviewSerial=0,state,dialog=null,frame=null,selection=null,notice='',battleData=null,frameKind=null,opening=false;
const theme=t=>['classic','abyss','stars','parchment','sakura','holy','forest','ocean','flame','frost','clockwork','dream','aurora'].includes(t)?t:'classic';
function own(){return tutorialParty}
function persist(){if(!storyContext||tutorialReview||storyContext.review)return;const stored=window.GiftaleChapter6Story.store(storyContext.owner,state);if(stored&&state.chapter==='done'&&!storyContext.qualifying){storyContext.qualifying=true;void window.GiftaleStage1Membership.confirmQualification().catch(()=>{});}}
function sync(){if(R.expire(state,clock())){T.advance(state,my,clock());persist()}}
function readBattle(){if(tutorialReview)return tutorialReview.battle||null;try{return JSON.parse(localStorage.getItem(tutorialKey+':battle'))}catch{return null}}
function saveBattle(){if(tutorialReview){tutorialReview.battle=battleData?clone(battleData):null;return}if(battleData)localStorage.setItem(tutorialKey+':battle',JSON.stringify(battleData));else localStorage.removeItem(tutorialKey+':battle')}
function mutate(fn){sync();try{fn(clock());notice='';persist();return true}catch(e){notice=e.message||'操作できません';persist();return false}}
function getMe(){return R.player(state,my)}
function active(){return R.attackOf(state,my)}
function number(n){return Number(n).toLocaleString('ja-JP')}
function duration(until){let sec=Math.max(0,Math.ceil((until-clock())/1000));return Math.floor(sec/3600)>0?Math.floor(sec/3600)+'時間 '+Math.floor(sec%3600/60)+'分':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
function partyFor(n,g){
 if(!g)return null;
 if(!g.npc)return g.actor===my?own():null;
 const level=mode==='tutorial'?T.level(state,n,g):C.npcLevel;
 return NPC.create({seed:state.seed,fort:n.id+(mode==='tutorial'?':'+g.index:''),name:n.name+' 守備隊',level,portrait:seed=>{
  const avatar=avatarData(seed);Object.assign(avatar,{outfit:0,hat:0,cape:0,held:0,aura:0,earring:0,accessory:0,footwear:'#344c78'});
  return 'data:image/svg+xml,'+encodeURIComponent(avatarSVG(avatar,true));
 }});
}
function opponent(n){return partyFor(n,R.front(n))}
function friendly(n){const npc=n.npcRemaining>0?Array.from({length:n.npcRemaining},(_,i)=>({npc:true,index:n.npcRemaining-i,name:n.name+' NPC守備隊',durability:i?100:n.npcDurability??100})):[];return [...npc,...(n.guards||[])]}
function allegiance(n){return n.owner===getMe().side?'own':'enemy'}
function mapY(n){const rank=getMe().side==='A'?7-n.row:n.row;return mode==='tutorial'?10+rank*80/7:8+rank*12}
function btn(label,action,off=false,cls=''){return '<button type="button" class="'+cls+'" data-tw="'+action+'" '+(off?'disabled':'')+'>'+label+'</button>'}
function country(side){return COUNTRIES[side]||side}
function displayName(n){return n.name.replace(/^([AB])国\s*/,(_,k)=>country(k)+' ')}
function prepClock(until){const sec=Math.max(0,Math.ceil((until-clock())/1000));return Math.floor(sec/3600)+':'+String(Math.floor(sec%3600/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
function fortStatus(n){const fighting=!!state.attacks[n.id],preparing=n.occupiedUntil>clock();return {fighting,preparing}}
// All guard counts are authoritative remaining NPCs + player squads.
// Opposing counts remain confidential even if a local drill knows them.
function fortGuards(n){return n.owner===getMe().side&&Array.isArray(n.guards)?n.guards:[]}
function fortGuardCount(n){return n.owner===getMe().side&&!n.decorative&&Number.isFinite(n.npcRemaining)?Math.max(0,n.npcRemaining)+fortGuards(n).length:null}
function mapIcon(type){return '<b class="tw-map-icon tw-icon-'+type+'" aria-hidden="true"></b>'}
function guardMark(n){const count=fortGuardCount(n);if(count===null)return '';const mine=fortGuards(n).some(g=>g.actor===my);return '<i class="tw-guard-marker'+(mine?' tw-guard-mine':'')+(count===0?' tw-guard-empty':'')+'" aria-hidden="true"><em>'+count+'</em></i>'}
function fortIconRow(n,icon){return '<span class="tw-fort-icon-row" aria-hidden="true"><b class="tw-fort-glyph">'+icon+'</b></span>'+guardMark(n)}
function mapStatusLegend(){return '<span>'+mapIcon('crossed')+' 交戦中</span><span>'+mapIcon('hammer')+' 出兵準備中</span><span><i class="tw-guard-marker tw-legend-count" aria-hidden="true"><em>1</em></i> 守備隊数（<b class="tw-legend-mine">金色</b>：自分）</span>'}
function fortStatusLabel(n){const {fighting,preparing}=fortStatus(n),count=fortGuardCount(n);return (count!==null?' 守備隊 '+count+'隊'+(fortGuards(n).some(g=>g.actor===my)?' 自分の旅団':''):'')+(fighting?' 交戦中':'')+(preparing?' 出兵準備中 残り '+prepClock(n.occupiedUntil):'')}
function fortStatusMarkup(n){
 const {fighting,preparing}=fortStatus(n);
 return (fighting?'<i class="tw-combat-fx" aria-hidden="true"><b class="tw-smoke tw-smoke-one"></b><b class="tw-smoke tw-smoke-two"></b><b class="tw-map-icon tw-icon-sword tw-sword tw-sword-left"></b><b class="tw-map-icon tw-icon-sword tw-sword tw-sword-right"></b></i>':'')+
 (preparing?'<i class="tw-construction" aria-hidden="true"><b class="tw-map-icon tw-icon-hammer tw-hammer"></b></i><i class="tw-prep-clock" data-tw-prep-until="'+n.occupiedUntil+'">'+prepClock(n.occupiedUntil)+'</i>':'');
}

async function openStory(index){
 const S=window.GiftaleChapter6Story;if(!S||dialog?.open||frame||opening||defenseRunning)return;
 let ctx=S.context(),kind=S.access(ctx.owner,index);if(kind==='locked')return;
 const party=S.party();if(!party){void giftaleDialog.notice('主人公と仲間2人の魔法を装備してから、第6章に挑戦してください。');return}
 opening=true;try{
  const options=await window.GiftaleStage1Membership.storyOptions();
  if(S.context().owner!==ctx.owner||S.context().battleKey!==ctx.battleKey||dialog?.open)return;
  const saved=S.read(ctx.owner);
  if(saved&&S.progress(saved).homeSide!==options.homeSide)throw Error('保存された故郷と所属台帳が一致しません。運営にお問い合わせください。');
  storyContext={...ctx,review:kind==='review',index};tutorialParty=party;tutorialKey=ctx.battleKey;
  tutorialReview=null;reviewMenu=false;notice='';selection=null;
  state=saved?clone(saved):S.create(ctx.owner,ctx.characters,party.guild,clock(),options);
  makeDialog();
  if(kind==='review'){reviewMenu=true;startReview(S.chapters[index-1].start);return}
  T.resume(state,my);selection=active()?.fort||null;persist();draw();if(active())launch();
 }catch(e){void giftaleDialog.notice(e.message)}finally{opening=false}
}
function leaveStory(destination='dungeon'){
 if(!storyContext||defenseRunning||frame&&!tutorialReview)return;
 if(tutorialReview)clearReviewFrame();else persist();
 storyContext=null;tutorialReview=null;reviewMenu=false;
 dialog?.close();dialog?.remove();dialog=null;
 void window.GiftaleChapter6Story.returnTo(destination);
}
function clearReviewFrame(){
 if(!tutorialReview)return;
 frame?.remove();frame=null;frameKind=null;battleData=null;tutorialReview.battle=null;
 dialog?.classList.remove('tw-battle','tw-review-battle');
}
function openReviewMenu(){
 if(defenseRunning||frame&&!tutorialReview)return;
 clearReviewFrame();reviewMenu=true;draw();
}
function finishReview(){
 if(defenseRunning)return;if(storyContext?.review){leaveStory();return}
 clearReviewFrame();
 if(tutorialReview){const previous=tutorialReview.original;({state,selection,notice}=previous);tutorialReview=null}
 reviewMenu=false;draw();if(active())launch();
}
function startReview(scene){
 if(defenseRunning||!reviewMenu)return;
 const p=getMe();
 const carry=own().chars.slice(0,3).map(c=>({health:Math.max(1,Math.round(c.hp*.85)),maxHP:c.hp,mana:Math.round(c.mp*.75)}));
 let fresh;try{fresh=T.reviewCheckpoint(my,p.name,p.side,scene,carry,clock())}catch(e){notice=e.message;draw();return}
 if(!tutorialReview)tutorialReview={original:{state,selection,notice},battle:null,serial:0};
 tutorialReview.battle=null;tutorialReview.serial=++reviewSerial;
 state=fresh;reviewMenu=false;selection=active()?.fort||null;notice='';draw();if(active())launch();
}
function reviewControls(){
 if(storyContext)return '<div class="tw-title-actions">'+(storyContext.review?btn('場面を選ぶ','tutorial-review-menu',defenseRunning,'tw-secondary'):'')+btn('閉じる',storyContext.review?'tutorial-review-return':'tutorial-leave',defenseRunning,'tw-secondary')+'</div>';
 return '<div class="tw-title-actions">'+btn('場面確認','tutorial-review-menu',defenseRunning,'tw-secondary')+btn(tutorialReview||reviewMenu?'元の進行に戻る':'閉じる',tutorialReview||reviewMenu?'tutorial-review-return':'tutorial-leave',defenseRunning,'tw-secondary')+'</div>';
}
function reviewPicker(){
 const groups=storyContext?.review?[T.reviewGroups[storyContext.index-1]]:T.reviewGroups;
 return '<section class="tw-story tw-review-picker"><h2>'+(storyContext?'第6章　回想':'第6章　場面確認（開発用）')+'</h2><p>確認したい場面を選んでください。確認中の操作は通常の訓練進行に反映されません。</p>'+groups.map(([group,scenes])=>'<section class="tw-review-group"><h3>'+esc(group)+'</h3><div>'+scenes.map(([id,label])=>btn(esc(label),'tutorial-review:'+id,false,'tw-secondary')).join('')+'</div></section>').join('')+'</section>';
}
let raidMarch=false;
function raidMarchMarkup(layout){
 if(!raidMarch)return '';const base=layout.nodes.find(f=>f.id==='base'),fort=layout.nodes.find(f=>f.id==='second');if(!base||!fort)return '';
 const actors=partyFor(base,R.front(R.node(state,'base')))?.chars||[];
 return '<div class="tw-raid-track" aria-hidden="true" style="--raid-start:'+(mapY(base)+6)+'%;--raid-end:'+(mapY(fort)-7)+'%"><div class="tw-raid-party">'+actors.map(c=>'<img src="'+esc(c.portrait)+'" alt="">').join('')+'<b>▼</b></div></div>';
}
function tutorialDraw(){
 const stage=T.stages[state.chapter],p=getMe(),target=T.target(state),n=target&&R.node(state,target),a=active();
 if(reviewMenu){dialog.classList.remove('tw-chat-open');dialog.innerHTML='<div class="tw-title"><strong>第6章　故郷の旗</strong>'+btn(storyContext?'回想を閉じる':'元の進行に戻る','tutorial-review-return',false,'tw-secondary')+'</div><div class="tw-content">'+reviewPicker()+'</div>';return}
 const label=state.chapter==='base'?'無制限':p.energy+' / '+C.capacity,storyOnly=['letter','briefing'].includes(state.chapter),hideStamina=storyOnly||['first','first-clear'].includes(state.chapter),captureScene=['first-clear','second-clear'].includes(state.chapter);
 let action='';
 if(state.chapter==='letter')action=btn('依頼を受けよう','tutorial-accept',false,'tw-primary')+btn('今は受けない','tutorial-leave',false,'tw-secondary');
 else if(state.chapter==='briefing')action=btn('訓練場へ向かう','tutorial-training',false,'tw-primary');
 else if(['first','second','base','deploy','defend','prepare'].includes(state.chapter)){
   const defending=['deploy','defend','prepare'].includes(state.chapter),deploying=state.chapter==='deploy';
   const layout=T.visualMap(state,my);
   action=(!a&&(!defending||deploying)&&selection!==target?'<p class="tw-tap-instruction">▼ マップの「'+esc(n.name)+'」をタップして選択してください</p>':'')+'<div class="tw-map tw-training-map tw-view-'+p.side+'" aria-label="演習マップ。金色の進軍ルートと砦の状況"><canvas aria-hidden="true"></canvas>'+layout.nodes.map(f=>{
     const isTarget=f.id===target&&(!defending||deploying),isOwn=f.owner===p.side,where=' style="left:'+100*f.x+'%;top:'+mapY(f)+'%"',icon=f.base?'♜':'⚑';
     if(f.decorative)return '<div class="tw-fort tw-training-landmark tw-'+f.owner+'"'+where+' role="img" aria-label="'+esc(f.name)+'（今回の演習対象外）"><span aria-hidden="true">'+icon+'</span><small>'+esc(f.name)+'</small></div>';
     const cls='tw-fort tw-training-route-fort tw-'+(isOwn?'own':'enemy')+' tw-'+f.owner+(f.base?' tw-base':'')+(isTarget?' tw-attackable tw-training-target':'')+(isTarget&&selection===f.id?' tw-selected':'')+(isTarget&&selection!==f.id?' tw-tap-target':'');
     if(isTarget)return '<button type="button" class="'+cls+'"'+where+' data-tw-node="'+f.id+'" aria-label="'+esc(f.name)+(deploying?'　派遣対象':'　攻撃対象')+fortStatusLabel(f)+'" aria-pressed="'+(selection===f.id)+'"><span class="tw-training-target-label">'+(selection===f.id?(deploying?'派遣対象':'攻撃対象'):'ここをタップ')+'</span>'+fortIconRow(f,icon)+'<small>'+esc(f.name)+'</small>'+fortStatusMarkup(f)+'</button>';
     return '<div class="'+cls+'"'+where+' role="img" aria-label="'+esc(f.name)+(isOwn?'（自陣）':'（未攻略）')+fortStatusLabel(f)+'">'+fortIconRow(f,icon)+'<small>'+esc(f.name)+'</small>'+fortStatusMarkup(f)+'</div>';
   }).join('')+raidMarchMarkup(layout)+'</div><div class="tw-training-legend"><i aria-hidden="true"></i> 今回の攻略ルート</div>';
   const picked=selection===target;
   if(defending){
    action+='<div class="tw-legend">'+mapStatusLegend()+'</div><section class="tw-fort-info tw-training-action">';
    if(deploying)action+=(picked?'<strong>'+esc(n.name)+'</strong>':'<p class="tw-hint">マップの街道の砦をタップしてください。</p>')+btn('守備隊を派遣　⚡20','tutorial-deploy',!picked,'tw-primary');
    else if(state.chapter==='defend')action+='<strong>'+esc(n.name)+'　守備隊派遣済み</strong>'+btn(defenseRunning?'自動戦闘中…':'5分経過・防衛戦へ','tutorial-defend',defenseRunning,'tw-primary');
    else action+=btn('2時間経過','tutorial-prepare',false,'tw-primary');
    action+='</section>';
   }else action+='<section class="tw-fort-info tw-training-action">'+(picked?'<strong>'+esc(n.name)+'</strong>':a?'':'<p class="tw-hint">先に「'+esc(n.name)+'」をタップしてください。</p>')+btn(a?'戦闘へ戻る':state.chapter==='first'?'出撃する':state.chapter==='base'?'本陣へ出撃する':'出陣　⚡20',a?'resume':'tutorial-attack',!a&&(!picked||!R.permitted(state,my,target,clock())),'tw-primary')+'</section>';
 }else if(state.chapter==='first-clear'||state.chapter==='second-clear')action=btn(storyContext?'探索へ戻る':'次へ','tutorial-capture-next',false,'tw-primary');
 else action='<div class="tw-banner">訓練が完了しました！</div>'+(storyContext&&!storyContext.review?btn('領地戦へ','tutorial-territory',false,'tw-primary')+btn('ホームへ戻る','tutorial-home',false,'tw-secondary'):btn('ホームへ戻る','tutorial-home',false,'tw-primary'));
 dialog.classList.remove('tw-chat-open');dialog.innerHTML='<div class="tw-title"><strong>第6章　故郷の旗</strong>'+reviewControls()+'</div><div class="tw-affiliation tw-'+p.side+'"><span>故郷：'+country(p.side)+'</span>'+(tutorialReview?'<small class="tw-review-indicator">場面確認中</small>':storyOnly?'':'<small>個別訓練</small>')+'</div>'+(hideStamina?'':'<div class="tw-energy-row">訓練スタミナ '+label+'</div>')+'<div class="tw-content"><section class="tw-story'+(state.chapter==='first'?' tw-first-map-story':'')+'"><h2>'+esc(stage.title)+'</h2>'+(window.GiftaleChapter6Art?.markup(state.chapter,p.side,own().chars)||'')+T.storyLines(state,my).map(l=>'<p>'+esc(l)+'</p>').join('')+(stage.guide?'<div class="tw-banner">'+esc(stage.guide)+'</div>':'')+(notice&&!captureScene?'<p role="status"'+(defenseRunning?' class="tw-raid-alert"':'')+'>'+esc(notice)+'</p>':'')+action+'</section></div>';
 window.GiftaleChapter6Art?.paint(dialog);
 if(dialog.querySelector('.tw-map canvas'))paint();
}
async function tutorialDefense(){
 if(defenseRunning||state.chapter!=='defend')return;const checkpoint=clone(state);defenseRunning=true;try{raidMarch=true;notice='敵の本陣から街道の砦へ進軍中！';tutorialDraw();dialog.querySelector('.tw-training-map')?.scrollIntoView({block:'nearest',behavior:'smooth'});await new Promise(r=>setTimeout(r,1800));raidMarch=false;notice='敵の部隊が街道の砦を攻撃！ NPC守備隊が迎撃しています。';
 // The exercise explicitly stages the first NPC defense being breached,
 // then resolves the trainee's actual defense using the same tactical AI.
 const n=R.node(state,'second'),enemy='training-enemy',now=clock();n.occupiedUntil=Math.max(now,n.occupiedUntil-Math.max(0,n.protectedUntil-now));n.protectedUntil=0;R.player(state,enemy).energy=C.capacity;
 // The attack originates from the opposing base during the simulated raid.
 R.begin(state,enemy,n.id,now);tutorialDraw();dialog.querySelector('.tw-training-map')?.scrollIntoView({block:'nearest',behavior:'smooth'});await new Promise(r=>setTimeout(r,2400));R.resolve(state,enemy,'win',3,[],now+1);R.chain(state,enemy,clock());notice='NPC守備隊が突破されました。自分の守備隊が交戦中！';tutorialDraw();await new Promise(r=>setTimeout(r,600));
 const invading=NPC.create({seed:606,fort:'raid',name:'敵の演習隊',level:12});
 const battle=E.start(invading,own(),{territory:true});let turns=0;
 while(!battle.result&&turns++<400){if(!E.ai(battle))break;if(turns%8===0)await new Promise(r=>setTimeout(r,30))}
 const result=battle.result==='win'?'win':battle.result==='loss'?'loss':'loss',kills=battle.units.filter(u=>u.team===1&&u.health<=0).length;
 R.resolve(state,enemy,result,kills,[],clock());
 if(n.owner!==getMe().side){ // Replay training defense if the fort is lost.
   n.owner=getMe().side;n.npcRemaining=1;n.npcDurability=100;n.guards=[];getMe().deployed=null;getMe().energy=C.capacity;state.chapter='deploy';notice='砦を奪われました。守備訓練に再挑戦しましょう。';
 }else{state.chapter='prepare';notice='反撃を退けました！ 守備隊の耐久 '+(R.front(n)?.durability??0)+' / 100。'}
 }catch(e){state=checkpoint;notice='守備訓練を再試行してください。'+e.message}finally{raidMarch=false;defenseRunning=false;persist();draw()}
}
function draw(){if(dialog?.open&&!frame)tutorialDraw()}
function paint(){
 const c=dialog.querySelector('.tw-map canvas');if(!c)return;const rect=c.getBoundingClientRect(),w=rect.width,h=rect.height,d=devicePixelRatio||1;if(!w||!h)return;c.width=w*d;c.height=h*d;const ctx=c.getContext('2d');ctx.scale(d,d);
 const layout=mode==='tutorial'?T.visualMap(state,my):state;const points=layout.nodes.map(n=>({n,x:n.x*w,y:mapY(n)*h/100}));
 function clip(poly,p,q){const dx=q.x-p.x,dy=q.y-p.y,mx=(p.x+q.x)/2,my=(p.y+q.y)/2,v=t=>(t.x-mx)*dx+(t.y-my)*dy;let out=[];for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],av=v(a),bv=v(b);if(av<=0)out.push(a);if((av<0&&bv>0)||(av>0&&bv<0)){let t=av/(av-bv);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})}}return out}
 for(const p of points){let poly=[{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];for(const q of points)if(p!==q&&poly.length)poly=clip(poly,p,q);if(!poly.length)continue;const blue=p.n.owner==='A';ctx.beginPath();poly.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();ctx.fillStyle=blue?'rgba(17,86,154,.68)':'rgba(151,37,48,.70)';ctx.fill();ctx.strokeStyle=blue?'#76b6e6':'#efa3a8';ctx.lineWidth=1;ctx.stroke()}
 if(true){
  // The map is wide, but only the center is the drill. Darken the side fields
  // without obscuring ownership, and keep side links much quieter.
  ctx.fillStyle='rgba(9,19,30,.25)';ctx.fillRect(0,0,w*.32,h);ctx.fillRect(w*.68,0,w*.32,h);
  for(const [a,b] of layout.edges){const x=points.find(p=>p.n.id===a),y=points.find(p=>p.n.id===b);if(!x.n.decorative&&!y.n.decorative)continue;ctx.strokeStyle='rgba(215,227,226,.34)';ctx.lineWidth=1;ctx.setLineDash([3,5]);ctx.beginPath();ctx.moveTo(x.x,x.y);ctx.lineTo(y.x,y.y);ctx.stroke()}
  ctx.setLineDash([]);
  for(const [a,b] of layout.edges){const x=points.find(p=>p.n.id===a),y=points.find(p=>p.n.id===b);if(x.n.decorative||y.n.decorative)continue;
   const mx=(x.x+y.x)/2,my=(x.y+y.y)/2,angle=Math.atan2(y.y-x.y,y.x-x.x);
   ctx.strokeStyle='rgba(22,25,31,.85)';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(x.x,x.y);ctx.lineTo(y.x,y.y);ctx.stroke();
   ctx.strokeStyle='#ffdb80';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x.x,x.y);ctx.lineTo(y.x,y.y);ctx.stroke();
   ctx.fillStyle='#ffebae';ctx.beginPath();ctx.moveTo(mx+Math.cos(angle)*8,my+Math.sin(angle)*8);ctx.lineTo(mx-Math.cos(angle)*5+Math.cos(angle+Math.PI/2)*7,my-Math.sin(angle)*5+Math.sin(angle+Math.PI/2)*7);ctx.lineTo(mx-Math.cos(angle)*5-Math.cos(angle+Math.PI/2)*7,my-Math.sin(angle)*5-Math.sin(angle+Math.PI/2)*7);ctx.closePath();ctx.fill();
  }
 }else for(const [a,b] of layout.edges){let x=points.find(p=>p.n.id===a),y=points.find(p=>p.n.id===b);const cross=x.n.owner!==y.n.owner;ctx.strokeStyle=cross?'#ffda9b':'#edebd480';ctx.lineWidth=cross?2.5:1.7;ctx.setLineDash(cross?[4,3]:[]);ctx.beginPath();ctx.moveTo(x.x,x.y);ctx.lineTo(y.x,y.y);ctx.stroke()}
 ctx.setLineDash([]);
}

function makeDialog(){
 dialog=document.createElement('dialog');dialog.className='tw-dialog';dialog.setAttribute('aria-label','第6章　故郷の旗');dialog.addEventListener('click',click);
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(tutorialReview||reviewMenu)finishReview();else if(!frame)leaveStory()});document.body.append(dialog);dialog.showModal();
}
function attach(kind,autoStart=false){
 frame?.remove();frameKind=kind;frame=document.createElement('iframe');frame.title=kind==='ally'?'味方部隊の詳細':'領地戦';frame.src='chapter6-battle/index.html?territory=1&mode='+kind+'&opponent=1&ui=chapter6-v18'+(autoStart?'&autostart=1':'');dialog.innerHTML=tutorialReview?'<div class="tw-review-battle-bar"><small>場面確認中</small>'+reviewControls()+'</div>':'';dialog.append(frame);dialog.classList.remove('tw-chat-open');dialog.classList.add('tw-battle');dialog.classList.toggle('tw-review-battle',!!tutorialReview);
}
function launch(){
 sync();const a=active();if(!a){notice='砦を占領しました。';draw();return}
 const n=R.node(state,a.fort),g=R.front(n),o=opponent(n);if(!o){draw();return}
 if(a.phase==='between'){battleData={id:null,own:own(),opponent:o,carry:a.carry,fort:n.name,durability:g.durability,deadline:a.deadline};attach('between');return}
 const saved=readBattle(),id=(tutorialReview?'review:'+tutorialReview.serial+':':'')+a.id+'-'+a.rounds;battleData=saved?.id===id?{...saved,fort:n.name,durability:g.durability,deadline:a.deadline}:{id,own:own(),opponent:o,carry:a.carry,seed:crypto.getRandomValues(new Uint32Array(1))[0],checkpoint:null,fort:n.name,durability:g.durability,deadline:a.deadline};saveBattle();attach('attack',a.rounds>1);
}
function endFrame(){frame?.remove();frame=null;frameKind=null;dialog?.classList.remove('tw-battle','tw-review-battle');battleData=null;saveBattle();draw()}
function settle(id,battle){
 if(!battleData||id!==battleData.id)return;
 const carry=battle.units.filter(u=>u.team===0).map(u=>({health:u.health,maxHP:u.maxHP,mana:u.mana}));
 const kills=battle.units.filter(u=>u.team===1&&u.health<=0).length;let result=battle.result;const fought=active()?.fort;
 if(mutate(now=>{const fort=active().fort;R.resolve(state,my,result,kills,carry,now);if(true){T.advance(state,my,now);selection=active()?.fort||null}notice=R.node(state,fort).owner===getMe().side?'砦を占領しました！':''})){notice=state.winner===getMe().side||(!active()&&state.nodes.some(n=>n.id===fought&&n.owner===getMe().side))?'砦を占領しました！':result==='win'?'守備隊を撃破！ 次の旅団に挑戦できます。':'攻撃終了。耐久値と戦果を記録しました。'}
 if(active()?.phase==='between'){battleData=null;saveBattle();launch()}else endFrame()
}
function click(e){const el=e.target.closest('button');if(!el||el.disabled)return;const node=el.dataset.twNode;if(node){selection=node;notice='';draw();dialog.querySelector('.tw-fort-info')?.scrollIntoView({block:'nearest',behavior:'smooth'});return}const a=el.dataset.tw;if(!a)return;
 if(true){if(a==='tutorial-review-menu'){openReviewMenu();return}if(a==='tutorial-review-return'){finishReview();return}if(a.startsWith('tutorial-review:')){startReview(a.slice('tutorial-review:'.length));return}if(a==='tutorial-leave'){leaveStory();return}if(a==='tutorial-territory'&&storyContext&&!tutorialReview&&state.chapter==='done'){leaveStory('territory');return}if(a==='tutorial-home'){if(tutorialReview){finishReview();return}if(storyContext){leaveStory('home');return}leaveStory();return}if(a==='tutorial-accept'){T.accept(state);selection=T.target(state);persist();draw();return}if(a==='tutorial-training'){T.enterTraining(state);selection=null;persist();draw();return}if(a==='tutorial-capture-next'){if(storyContext?.review){leaveStory();return}T.continueAfterCapture(state,my);selection=null;notice='';persist();if(storyContext){leaveStory();return}draw();return}if(a==='tutorial-attack'){if(selection!==T.target(state))return;if(state.chapter==='base')getMe().energy=C.capacity;if(mutate(now=>{R.begin(state,my,T.target(state),now);T.advance(state,my,now)})&&active())launch();else draw();return}if(a==='resume'){launch();return}if(a==='tutorial-deploy'){if(state.chapter!=='deploy'||selection!==T.target(state))return;if(mutate(now=>{R.deploy(state,my,selection,now);T.deployed(state)})){selection=null;draw();}return}if(a==='tutorial-defend'){void tutorialDefense();return}if(a==='tutorial-prepare'){mutate(now=>T.prepared(state,my,now));selection=null;draw();return}return}
}

const record=()=>({xp:0,gp:0,visits:{},history:[],uses:{},coreUses:{},daily:{day:'',opponents:[],count:0}});
window.GiftaleTerritoryBattle={
 online:false,getRecord:record,ownParty:()=>battleData?.own,getOpponent:()=>battleData?.opponent,carry:()=>battleData?.carry,sharedBattle:()=>false,
 tutorialLessonSeen:key=>T.lessonSeen(state,key),tutorialLessonPending:()=>state.pendingLesson?.battleId===battleData?.id?state.pendingLesson:null,
 tutorialLessonStart:(key,detail)=>{if(T.startLesson(state,key,detail,battleData?.id))persist()},tutorialLessonComplete:key=>{T.completeLesson(state,key);persist()},
 begin:()=>{sync();return frameKind==='attack'&&active()?.phase==='battle'&&battleData?.id?{id:battleData.id,party:battleData.own}:null},
 ready:async()=>true,serverCheckpoint:()=>null,confirmedResult:()=>null,pauseBattle:message=>{notice=message;endFrame()},
 encounter:()=>({fort:battleData?.fort,durability:battleData?.durability,deadline:battleData?.deadline,energy:state.players[my].energy,carry:battleData?.carry,chainLesson:T.chainLesson(state),tutorial:true,chapter:state.chapter,unlimited:state.chapter==='base'}),
 chain:()=>{if(frameKind!=='between')return;if(state.chapter==='base')getMe().energy=C.capacity;if(mutate(now=>R.chain(state,my,now)))launch();else endFrame()},
 retreat:()=>{if(frameKind==='between'){mutate(now=>{R.retreat(state,my,now);T.advance(state,my,now)});endFrame()}},
 action:async()=>true,seed:()=>battleData?.seed,checkpoint:cp=>{if(frameKind==='attack'&&battleData){battleData.checkpoint=cp;saveBattle()}},savedCheckpoint:()=>battleData?.checkpoint,settleTerritory:settle,
 needsVisitHelp:()=>false,markVisitHelp:()=>{},setView:()=>{},close:()=>{if(frameKind==='between'){window.GiftaleTerritoryBattle.retreat();return}if(!battleData?.checkpoint)return;if(confirm('途中離脱は敗北扱いになります。終了しますか？')){mutate(now=>{R.resolve(state,my,'surrender',0,null,now);T.advance(state,my,now)});endFrame()}},
 visitorPortrait:(_,j)=>battleData?.opponent.chars[j]?.portrait,visitorIdentity:()=>null,roomBackground:t=>'../media/rooms/'+theme(t)+'-pixel.webp'
};
for(const k of ['cardFace','battleGround','fxCell','fxOverlay','fxUnit','fxDuration','fxSound','playSound'])window.GiftaleTerritoryBattle[k]=(...args)=>window.GiftaleSparring[k](...args);
window.GiftaleChapter6Training={openStory};
function tickFortClocks(){let expired=false;for(const t of dialog.querySelectorAll('[data-tw-prep-until]')){const until=Number(t.dataset.twPrepUntil);if(until<=clock())expired=true;t.textContent=prepClock(until)}return expired}
setInterval(()=>{if(dialog?.open&&!frame&&tickFortClocks()&&!defenseRunning)draw()},1000);window.addEventListener('resize',()=>{if(dialog?.open&&!frame)paint()});})();
