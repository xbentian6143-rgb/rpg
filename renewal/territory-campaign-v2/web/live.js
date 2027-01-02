/* Authenticated live campaign: no test seats, local battle writes, or adventure save mutations. */
(()=>{'use strict';
const baseR=window.GiftaleTerritoryRules,NPC=window.GiftaleTerritoryNPC,clock=()=>Date.now(),clone=baseR.copy;
let R=baseR,C=R.C;
const COUNTRIES={A:'セレディア王国',B:'ヴァルグレア帝国'},mode='shared',campaignPresentation=true;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names=id=>state.players[id]?.name||'旅団';
let state,my,remote,dialog,frame,frameKind,battleData,oldBridge,selection,tab='map',notice='',seen=0,chatDraft='',chatSending=false,chatComposing=false,operating=false,polling=false,pending=0,nextPoll=0,pollFailures=0,queue=Promise.resolve(),battleQueue=Promise.resolve(),battleFailed=false;
const scope=()=>giftaleCloudClient&&giftaleCloudReady&&!giftaleCloudConflict&&!giftalePlayPaused&&!giftaleResetting&&!giftaleLocalFailed&&!giftaleRestorePending()&&v2DeviceCurrent()?JSON.stringify([giftaleCloudUser,accountSave.activeCharacterId]):null;
const theme=t=>['classic','abyss','stars','parchment','sakura','holy','forest','ocean','flame','frost','clockwork','dream','aurora'].includes(t)?t:'classic';
function decorateParty(p){const out=clone(p);for(const c of out.chars){const a=c.avatarSeed!=null?avatarData(c.avatarSeed):{...avatarData(123),...c.appearance};c.portrait='data:image/svg+xml,'+encodeURIComponent(avatarSVG(a,true))}return out}
function own(){return decorateParty(remote.view.friendlyParties[my])}
function partyFor(n,g){if(!g.npc)return decorateParty(remote.view.friendlyParties[g.actor]);return decorateParty(NPC.create({seed:state.seed,fort:n.id,name:n.name+' 守備隊',level:n.npcLevel??C.npcLevel,longRange:C.npcLongRange??0}))}
function decoratedCheckpoint(cp,own,other){const out=clone(cp);for(const u of out.battle.units){const j=Number(u.id.split('-')[1]);u.portrait=(u.team?other:own).chars[j]?.portrait||''}return out}
function getMe(){return R.player(state,my)}
function active(){return R.attackOf(state,my)}
function number(n){return Number(n).toLocaleString('ja-JP')}
function duration(until){let sec=Math.max(0,Math.ceil((until-clock())/1000));return Math.floor(sec/3600)>0?Math.floor(sec/3600)+'時間 '+Math.floor(sec%3600/60)+'分':Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}

// Battle/chat stay responsive, idle maps are lighter, waiting and failed
// connections back off. Jitter avoids a synchronized burst across clients.
const jitter=(ms)=>Math.round(ms*(.9+Math.random()*.2));
function pollDelay(){return !state?30000:frame&&frameKind!=='ally'||tab==='chat'?5000:10000}
function schedulePoll(failed=false){
 if(failed){pollFailures=Math.min(4,pollFailures+1);nextPoll=clock()+jitter(Math.min(60000,Math.max(pollDelay(),5000)*2**(pollFailures-1)))}
 else{pollFailures=0;nextPoll=clock()+jitter(pollDelay())}
}
async function request(op,body={}){
 const session=remote,requestedCampaign=state?.campaign;if(!session||scope()!==session.scope)throw Error('冒険データが切り替わりました。');
 const run=async()=>{if(remote!==session||scope()!==session.scope)throw Error('冒険データが切り替わりました。');pending++;try{
 const payload={protocol:4,timeRuleVersion:1,op,request_id:crypto.randomUUID(),campaign_id:requestedCampaign,...body};
 if(op==='state'&&state&&session.view?.actor===my&&Number.isSafeInteger(session.view.revision)){
  payload.known_actor=my;payload.known_revision=session.view.revision;
 }
 const res=await giftaleCloudClient.functions.invoke('giftale-territory-campaign-dev-v2',{body:payload});
 if(remote!==session||scope()!==session.scope)throw Error('冒険データが切り替わりました。');
 if(res.error)throw Error('通信または参加資格を確認してください。');
 const data=res.data;if(!data?.opened){state=null;session.view=data;throw Error(data?.reason==='waiting'?'次回出兵待ちです。':data?.reason==='finished'?'戦争は終了しました。':'配属・参加資格を確認してください。')}
 if(data.protocol!==4)throw Error('領地戦を更新してください。');
 if(data.unchanged===true){
  if(!state||data.campaign_id!==state.campaign||session.view?.revision!==data.revision||data.actor!==my||!state.players?.[my]){
   if(session.view)session.view.revision=null;
   throw Error('戦況を再取得してください。');
  }
  schedulePoll();return session.view;
 }
 if(!data.state?.players?.[data.actor])throw Error('領地戦を更新してください。');
 const previous=state?.campaign;session.view=data;my=data.actor;state=data.state;R=baseR.forState(state);C=R.C;if(previous!=null&&previous!==state.campaign){selection=null;seen=0;if(frame){endFrame();notice='新しい領地戦が開始されました。';}}schedulePoll();return data
 }finally{pending--}};
 const result=queue.then(run,run);queue=result.catch(()=>{});return result
}
function titleActions(){return '<div class="tw-title-actions">'+btn('フィードバック','feedback',false,'tw-secondary tw-feedback-action')+btn('ルール','rules',false,'tw-secondary')+btn('閉じる','close',false,'tw-secondary')+'</div>'}
// Show once per signed-in account on this device, independent of adventure saves.
const betaIntroSeen=new Set(),betaIntroPending=new Set();
async function betaIntro(){
 if(!dialog?.open||!state||frame||!scope())return;
 const key='giftale-territory-beta-intro-v1:'+giftaleCloudUser;
 if(betaIntroSeen.has(key)||betaIntroPending.has(key))return;
 try{if(localStorage.getItem(key)==='1'){betaIntroSeen.add(key);return}}catch{}
 betaIntroPending.add(key);
 try{
  const acknowledged=await giftaleDialog.notice('領地戦は現在ベータ版です。不具合や遊びにくい点、ゲームバランスなど、ぜひフィードバックをお寄せください。画面上部の「フィードバック」ボタンから送信できます。',{title:'領地戦β版へようこそ',yes:'了解しました'});
  if(acknowledged){betaIntroSeen.add(key);try{localStorage.setItem(key,'1')}catch{}}
 }finally{betaIntroPending.delete(key)}
}
function status(message){if(!dialog?.open)return;dialog.classList.remove('tw-battle','tw-chat-open');dialog.innerHTML='<div class="tw-title"><strong>領地戦 <span class="tw-beta-tag">β版</span></strong>'+titleActions()+'</div>'+'<section class="tw-connect"><p role="status">'+esc(message)+'</p>'+btn('再確認','refresh',false,'tw-primary')+'</section>'}
async function remoteOp(op,body={},after){if(operating)return;operating=true;try{await request(op,body);notice='';if(after)after();else draw()}catch(e){schedulePoll(remote?.view?.reason!=='waiting');notice=e.message;if(frame)endFrame();else if(state)draw();else status(notice)}finally{operating=false}}
async function poll(){if(!dialog?.open||document.hidden||polling||pending||operating||clock()<nextPoll)return;nextPoll=clock()+jitter(pollDelay());polling=true;const seq=state?.seq,campaign=state?.campaign;try{await request('state');if(frame&&frameKind!=='ally'&&!active()&&clock()>=(battleData?.deadline||0)){notice='攻撃制限時間を超えました。';endFrame();return}if(!frame&&(state.seq!==seq||state.campaign!==campaign)){if(tab==='chat'&&dialog.querySelector('.tw-compose'))refreshChat();else draw()}}catch(e){if(scope()!==remote?.scope){close();return}schedulePoll(remote?.view?.reason!=='waiting');if(!state){if(frame)endFrame();status(e.message)}}finally{polling=false}}
function friendly(n){const npc=n.npcRemaining>0?Array.from({length:n.npcRemaining},(_,i)=>({npc:true,index:n.npcRemaining-i,name:n.name+' NPC守備隊',durability:i?C.durability:n.npcDurability??C.durability})):[];return [...npc,...(n.guards||[])]}
function allegiance(n){return n.owner===getMe().side?'own':'enemy'}
function mapY(n){const rows=state.nodes.map(n=>n.row),min=Math.min(...rows),max=Math.max(...rows),rank=(n.row-min)/Math.max(1,max-min);return 8+84*(getMe().side==='A'?1-rank:rank)}
function btn(label,action,off=false,cls=''){return '<button type="button" class="'+cls+'" data-tw="'+action+'" '+(off?'disabled':'')+'>'+label+'</button>'}
function country(side){return COUNTRIES[side]||side}
function displayName(n){return n.name.replace(/^([AB])国\s*/,(_,k)=>country(k)+' ')}
function header(){
 const p=getMe(),otherSide=p.side==='A'?'B':'A';R.regen(p,clock());const myCount=state.nodes.filter(n=>n.owner===p.side).length,other=state.nodes.length-myCount;
 return '<div class="tw-title"><strong>領地戦 <span class="tw-beta-tag">β版</span> <small>第'+number(state.campaign||1)+'戦</small>'+ (state.definition?' <small>'+esc(state.definition.name)+'</small>':'')+'</strong>'+titleActions()+'</div>'+'<div class="tw-affiliation tw-'+p.side+'"><span>'+esc(p.name)+'　所属：'+country(p.side)+'</span><small>'+(state.winner?'戦争終了':mode==='shared'?'開戦中':'端末内検証')+'</small></div><div class="tw-score"><div class="tw-A"><small>'+country('A')+'</small><strong>'+state.nodes.filter(n=>n.owner==='A').length+'</strong></div><div class="tw-score-bar" aria-label="領土の割合"><i style="width:'+100*state.nodes.filter(n=>n.owner==='A').length/state.nodes.length+'%"></i></div><div class="tw-B"><small>'+country('B')+'</small><strong>'+state.nodes.filter(n=>n.owner==='B').length+'</strong></div></div><div class="tw-energy-row"><span>⚡ スタミナ <b data-tw-energy>'+p.energy+' / '+C.capacity+'</b></span><small data-tw-recover>'+(p.energy===C.capacity?'全回復':'次の1ポイント '+duration(p.energyAt+C.regenMs))+'</small></div>';

}
// Public fort status: ownership is deliberately irrelevant to both indicators.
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
function publicWarFeed(){
 const fighting=Object.keys(state.attacks).length,base=state.nodes.find(n=>n.base&&n.owner===getMe().side&&state.attacks[n.id]);
 const labels={attack:'へ進軍',capture:'を占領！',victory:'を攻略し勝利！',loss:'への攻撃に敗北',timeout:'への攻撃が時間切れ',retreat:'から撤退'}; const countA=state.nodes.filter(n=>n.owner==='A').length,countB=state.nodes.length-countA,lead=countA===countB?'両国互角':country(countA>countB?'A':'B')+'が領土数で優勢';
 return '<section class="tw-war-feed"><div class="tw-war-feed-head"><strong>戦況速報</strong><span>'+fighting+'拠点で交戦中</span></div><div class="tw-war-lead">'+esc(lead)+' · '+countA+' 対 '+countB+'</div>'+(base?'<p class="tw-war-alert">自国本陣が攻撃されています！</p>':'')+(state.publicEvents||[]).slice(0,5).map(e=>'<p><time>'+new Date(e.at).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'})+'</time> <b class="tw-'+(e.side==='A'?'A':'B')+'">'+esc(country(e.side))+'</b> '+esc(R.node(state,e.fort)?.name||'戦場')+(labels[e.type]||'')+'</p>').join('')+'</section>';
}
function mapView(){
 const positions=state.nodes.map(n=>{const own=allegiance(n)==='own',can=R.permitted(state,my,n.id,clock()),captured=(state.publicEvents||[]).some(e=>e.type==='capture'&&e.fort===n.id&&clock()-e.at<60000);return '<button type="button" data-tw-node="'+n.id+'" class="tw-fort tw-'+allegiance(n)+' tw-'+n.owner+(n.base?' tw-base':'')+(can?' tw-attackable':'')+(state.attacks[n.id]?' tw-engaged':'')+(captured?' tw-recent-capture':'')+(selection===n.id?' tw-selected':'')+'" style="left:'+100*n.x+'%;top:'+mapY(n)+'%" aria-label="'+(own?'自陣 ':'敵陣 ')+esc(displayName(n))+(can?' 攻撃可能':'')+fortStatusLabel(n)+'">'+fortIconRow(n,n.base?'♜':'⚑')+'<small>'+(n.base?'本陣':esc(n.name.replace(/^[AB]国 /,'').replace('の砦','')))+'</small>'+fortStatusMarkup(n)+'</button>'}).join('');
 const info=state.winner?'<div class="tw-banner">'+(state.winner===getMe().side?'自陣':'敵陣')+'の勝利！ 次の出兵が決まるまでお待ちください。</div>':'';
 const p=getMe(),deployed=(p.deployed||p.autoGuard)?R.node(state,p.deployed||p.autoGuard):null;
 return info+publicWarFeed()+(deployed?'<div class="tw-deployed-bar"><span>'+mapIcon('shield')+(p.autoGuard?' 本陣を自動防衛中（消費なし）':' 自分の守備隊：'+esc(displayName(deployed)))+'</span><button type="button" class="tw-secondary" data-tw-node="'+deployed.id+'">確認</button></div>':p.autoExhausted?'<div class="tw-deployed-bar tw-auto-guard-ended"><span>今戦の本陣自動守備は終了しました。スタミナを消費した手動での本陣防衛は可能です</span><button type="button" class="tw-secondary tw-auto-help" data-tw="auto-guard-help" aria-label="本陣自動守備の説明">?</button></div>':'')+'<div class="tw-map tw-view-'+getMe().side+'"><canvas aria-hidden="true"></canvas><div class="tw-map-side tw-map-enemy">敵陣・'+country(getMe().side==='A'?'B':'A')+'</div>'+positions+'<div class="tw-map-side tw-map-own">自陣・'+country(getMe().side)+'</div></div><div class="tw-legend"><span class="tw-A">● 青：王国</span><span class="tw-B">● 赤：帝国</span><span>金枠：攻撃可能</span>'+mapStatusLegend()+'</div>'+(selection?fortView(R.node(state,selection)):'<p class="tw-hint">砦をタップして状況を確認</p>');
}
function fortView(n){
 const p=getMe(),a=active(),lock=state.attacks[n.id],ownFort=allegiance(n)==='own',g=mode==='shared'&&!ownFort?{durability:n.firstDurability}:R.front(n);
 let html='<section class="tw-fort-info tw-fort-'+allegiance(n)+'"><header><h2>'+esc(displayName(n))+'</h2><span class="tw-'+n.owner+'">'+(ownFort?'自陣':'敵陣')+'</span></header>';
 if(ownFort){const guards=friendly(n);html+=guards.length?'<strong>守備隊 '+guards.length+'隊</strong>'+guards.map((x,i)=>{const f=partyFor(n,x);return '<button type="button" class="tw-friendly-card" data-tw="friendly:'+i+'"><span class="tw-friendly-sprites">'+f.chars.map(c=>'<img src="'+esc(c.portrait)+'" alt="">').join('')+'</span><span><strong>'+esc(x.name)+(x.actor===my?'（自分）':'')+(x.auto?'（自動守備）':'')+'</strong><small>Lv.'+number(f.level)+' ・耐久 '+x.durability+'/'+C.durability+'</small></span><span class="tw-detail-arrow">詳細 ›</span></button>'}).join(''):'<p class="tw-empty-guard">防衛陣地がありません。</p>'}
 else html+='<div class="tw-intel"><small>最前列の防衛陣地耐久</small><strong>'+(g?.durability??0)+' / '+C.durability+'</strong><progress aria-label="防衛陣地耐久" value="'+(g?.durability??0)+'" max="'+C.durability+'"></progress></div><p class="tw-hint">攻撃するまで守備隊の情報は非公開です。</p>';
 if(n.occupiedUntil>clock())html+='<p class="tw-banner">出兵準備中　残り <span data-tw-prep-until="'+n.occupiedUntil+'">'+prepClock(n.occupiedUntil)+'</span>（進軍起点になるまで）</p>';
 if(n.protectedUntil>clock())html+='<p class="tw-banner">占領保護　残り <span data-tw-until="'+n.protectedUntil+'">'+duration(n.protectedUntil)+'</span></p>';
 if(lock)html+='<p class="tw-banner">交戦中　残り <span data-tw-until="'+lock.deadline+'">'+duration(lock.deadline)+'</span></p>';
 if(a?.fort===n.id)html+=btn(a.phase==='between'?'次の部隊へ':'戦闘へ戻る','resume',false,'tw-primary');
 else if(ownFort){if(p.autoGuard===n.id)html+='<p class="tw-banner">本陣の自動守備中。交戦していなければ、攻撃・他砦への派遣で自動的に離れます。</p>';else if(p.deployed===n.id)html+=btn('防衛から撤退','withdraw',!!lock,'tw-secondary');else html+=(lock?'<p class="tw-hint">交戦中でも増援できます。現在の守備隊の後ろに加わります。</p>':'')+btn((lock?'増援に派遣　⚡':'防衛に派遣　⚡')+C.deploy,'deploy',!!p.deployed||!!a||state.winner||R.autoLocked(state,p)||p.energy<C.deploy,'tw-primary')}
 else html+=btn('ここを攻撃する　⚡'+C.attack,'attack',!R.permitted(state,my,n.id,clock())||p.energy<C.attack,'tw-primary');
 return html+'</section>';
}
function chatView(){
 const me=getMe(),blocked=[],messages=state.chat.filter(m=>m.side===me.side&&!blocked.includes(m.actor));
 const e=state.events.filter(x=>['attack','capture','victory','defeated'].includes(x.type)&&state.players[x.actor]?.side===me.side).map(x=>({...x,system:true}));
 const items=[...messages,...e].sort((a,b)=>a.at-b.at).slice(-50);
 const labels={attack:'への攻撃を開始しました',capture:'を占領しました',defeated:'の守備隊を撃破しました',victory:'の戦争に勝利しました'};
 return '<section class="tw-chat"><p class="tw-hint">'+(mode==='shared'?country(me.side)+' の陣営チャット（敵陣には非公開）':'開発用ローカルチャット。外部プレイヤーには送信されません。')+'</p><div class="tw-messages">'+(items.length?items.map(m=>m.system?'<div class="tw-system">⚑ '+esc(names(m.actor))+'が'+esc(displayName(R.node(state,m.fort)))+labels[m.type]+'。</div>':'<article><header><strong>'+esc(m.name)+'</strong><small>'+new Date(m.at).toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit'})+'</small></header><p>'+esc(m.text)+'</p>'+(m.actor!==my?btn('通報','report:'+m.id)+btn('ブロック','block:'+m.actor):'')+'</article>').join(''):'<p class="tw-hint">まだメッセージがありません。</p>')+'</div><form class="tw-compose"><div class="tw-compose-field"><textarea name="message" rows="3" required placeholder="メッセージを入力" aria-label="メッセージ" aria-describedby="tw-chat-count"></textarea><output id="tw-chat-count" class="tw-chat-count">0/200</output></div><button type="submit" class="tw-primary tw-send" aria-label="送信" title="送信" disabled><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3 3 10l8 3 3 8 7-18Z"/><path d="m11 13 10-10"/></svg></button></form></section>';
}
// Count Unicode code points, including line breaks, rather than UTF-16 units.
function ensureChatStyles(){/* dev-composer-v8.css owns chat layout; avoid a duplicate late style overriding viewport rules. */}
const CHAT_LIMIT=200;
function chatLength(value){return Array.from(value).length}
function updateComposer(){
 const form=dialog?.querySelector('.tw-compose');if(!form)return;
 const field=form.elements.message,n=chatLength(field.value),over=n>CHAT_LIMIT;
 const counter=form.querySelector('.tw-chat-count');
 counter.textContent=n+'/'+CHAT_LIMIT;counter.classList.toggle('tw-count-over',over);
 field.setAttribute('aria-invalid',String(over));field.classList.toggle('tw-count-over',over);
 const send=form.querySelector('.tw-send');
 send.disabled=chatSending||chatComposing||over||!field.value.trim();
 send.setAttribute('aria-busy',String(chatSending));
 send.title=chatSending?'送信中…':'送信';send.setAttribute('aria-label',send.title);
}
function fitChat(){
 if(!dialog?.classList.contains('tw-chat-open'))return;
 const viewport=window.visualViewport, height=Math.max(1,Math.floor(viewport?.height||window.innerHeight)),width=Math.max(1,Math.floor(viewport?.width||window.innerWidth));
 const compact=height<520||window.innerHeight-height>130;
 const boxHeight=Math.min(height,850);
 dialog.style.setProperty('--tw-chat-vh',boxHeight+'px');
 dialog.style.setProperty('--tw-chat-top',Math.max(0,(viewport?.offsetTop||0)+(height-boxHeight)/2)+'px');
 dialog.style.setProperty('--tw-chat-width',width+'px');
 dialog.classList.toggle('tw-chat-compact',compact);
 dialog.classList.toggle('tw-chat-tiny',height<310);
}
function refreshChat(forceBottom=false){
 const scroll=dialog?.querySelector('.tw-messages');if(!scroll)return;
 const atBottom=forceBottom||scroll.scrollHeight-scroll.clientHeight-scroll.scrollTop<40,pos=scroll.scrollTop;
 const next=document.createElement('template');next.innerHTML=chatView();
 scroll.innerHTML=next.content.querySelector('.tw-messages').innerHTML;
 if(atBottom)scroll.scrollTop=scroll.scrollHeight;else scroll.scrollTop=pos;
 // Keep the composer and its active IME/caret untouched during polling.
 const hdr=document.createElement('template');hdr.innerHTML=header();
 const score=dialog.querySelector('.tw-score');if(score)score.replaceWith(hdr.content.querySelector('.tw-score'));
 const content=dialog.querySelector('.tw-content');let error=content?.querySelector('.tw-error');
 if(notice){if(!error){error=document.createElement('p');error.className='tw-error';error.setAttribute('role','alert');content.prepend(error)}error.textContent=notice}
 else error?.remove();
 seen=state.seq;const chatTab=dialog.querySelector('[data-tw="tab:chat"]');if(chatTab)chatTab.textContent='陣営チャット';
 updateComposer();
}
async function sendChat(){
 const form=dialog?.querySelector('.tw-compose');if(!form||chatSending||chatComposing||operating)return;
 const val=form.elements.message.value;chatDraft=val;
 if(!val.trim()||chatLength(val)>CHAT_LIMIT){updateComposer();return}
 chatSending=true;updateComposer();
 try{
  operating=true;await request('chat',{text:val});notice=''
  // Do not erase edits made while the request was in flight.
  if(chatDraft===val){chatDraft='';const current=dialog?.querySelector('.tw-compose textarea');if(current)current.value=''}
 }catch(e){notice=e.message||'メッセージを送信できませんでした。'}
 finally{chatSending=false;operating=false;if(dialog?.open&&!frame&&tab==='chat'&&state)refreshChat(!notice)}
}
function historyMarkup(rows){
 const items=Array.isArray(rows)?rows:[];
 return '<section class="tw-history"><h3>戦歴</h3><p class="tw-history-note">直近100戦・戦闘終了時刻（日本時間）</p>'+(items.length?'<ol class="tw-history-list">'+items.map(x=>{
  const defense=x.role==='defense',date=new Date(x.at),when=Number.isFinite(date.getTime())?date.toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}):'—';
  const reason=x.reason==='timeout'?'（攻撃側時間切れ）':x.reason==='surrender'?'（攻撃側途中離脱）':'';
  return '<li><div class="tw-history-top"><time>'+esc(when)+'</time><span class="tw-history-role">'+(defense?'守備':'攻撃')+'</span><strong class="'+(x.win?'tw-history-win':'tw-history-loss')+'">'+(x.win?'勝利':'敗北')+'</strong></div><div class="tw-history-opponent">'+esc(x.opponent)+' <small>'+(x.npc?'NPC':'プレイヤー')+'</small></div><div class="tw-history-fort">'+esc(x.fort)+esc(reason)+'</div><div class="tw-history-bottom"><span>'+(defense?'自陣耐久':'敵陣耐久')+' <b>'+number(x.before)+' → '+number(x.after)+'</b> <strong class="tw-history-damage">−'+number(x.damage)+'</strong></span><strong class="tw-history-merit">武勲 +'+number(x.merit)+'</strong></div></li>'
 }).join('')+'</ol>':'<p class="tw-history-empty">まだ戦闘結果はありません。</p>')+'</section>';
}
function recordView(){const s=state.stats[my];return '<section class="tw-story"><h2>累積武勲 '+number(s.merit||0)+'</h2><p class="tw-hint">プレイヤーとの戦闘はNPC戦より多くの武勲を獲得できます。</p></section><div class="tw-record">'+[['攻撃回数',s.attacks],['撃破旅団',s.wins],['耐久値減少',s.damage],['砦占領',s.captures],['防衛派遣',s.deployments],['防衛成功',s.defenses],['敗北',s.losses]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+number(v)+'</strong></div>').join('')+'</div>'+historyMarkup(state.battleHistory)}
function draw(){if(!dialog?.open||frame)return;if(!state){status(notice||'戦況を取得中…');return}let a=active();if(a){selection=a.fort;tab='map'}dialog.classList.toggle('tw-chat-open',tab==='chat');if(tab!=='chat')dialog.classList.remove('tw-chat-compact','tw-chat-tiny');dialog.classList.toggle('tw-campaign',campaignPresentation);dialog.innerHTML=header()+'<nav class="tw-tabs">'+[['map','戦況マップ'],['chat','陣営チャット'],['record','戦歴'],].map(([k,n])=>btn(n+(k==='chat'&&state.chat.filter(m=>m.side===getMe().side&&m.id>seen).length?' ●':''),'tab:'+k,false,tab===k?'tw-current':'')).join('')+'</nav><div class="tw-content">'+(notice?'<p role="alert" class="tw-error">'+esc(notice)+'</p>':'')+(tab==='chat'?chatView():tab==='record'?recordView():mapView())+'</div>';
 if(tab==='map')paint();if(!a)void betaIntro().catch(()=>{});if(tab==='chat'){ensureChatStyles();seen=state.seq;const currentTab=dialog.querySelector('[data-tw="tab:chat"]');if(currentTab)currentTab.textContent='陣営チャット';const field=dialog.querySelector('.tw-compose textarea');if(field)field.value=chatDraft;updateComposer();fitChat();let m=dialog.querySelector('.tw-messages');if(m)m.scrollTop=m.scrollHeight}
}
// Each fort owns a geographic cell; actual controlled cells, not the original
// front line, define the blue/red territory. Clip Voronoi cells to the map.
function paint(){
 const c=dialog.querySelector('.tw-map canvas');if(!c)return;const rect=c.getBoundingClientRect(),w=rect.width,h=rect.height,d=devicePixelRatio||1;if(!w||!h)return;c.width=w*d;c.height=h*d;const ctx=c.getContext('2d');ctx.scale(d,d);
 const layout=state;const points=layout.nodes.map(n=>({n,x:n.x*w,y:mapY(n)*h/100}));
 function clip(poly,p,q){const dx=q.x-p.x,dy=q.y-p.y,mx=(p.x+q.x)/2,my=(p.y+q.y)/2,v=t=>(t.x-mx)*dx+(t.y-my)*dy;let out=[];for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],av=v(a),bv=v(b);if(av<=0)out.push(a);if((av<0&&bv>0)||(av>0&&bv<0)){let t=av/(av-bv);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})}}return out}
 for(const p of points){let poly=[{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];for(const q of points)if(p!==q&&poly.length)poly=clip(poly,p,q);if(!poly.length)continue;const blue=p.n.owner==='A';ctx.beginPath();poly.forEach((v,i)=>i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y));ctx.closePath();ctx.fillStyle=blue?'rgba(17,86,154,.68)':'rgba(151,37,48,.70)';ctx.fill();ctx.strokeStyle=blue?'#76b6e6':'#efa3a8';ctx.lineWidth=1;ctx.stroke()}
for(const [a,b] of layout.edges){let x=points.find(p=>p.n.id===a),y=points.find(p=>p.n.id===b);const cross=x.n.owner!==y.n.owner;ctx.strokeStyle=cross?'#ffda9b':'#edebd480';ctx.lineWidth=cross?2.5:1.7;ctx.setLineDash(cross?[4,3]:[]);ctx.beginPath();ctx.moveTo(x.x,x.y);ctx.lineTo(y.x,y.y);ctx.stroke()}
 ctx.setLineDash([]);
 for(const [target,a] of Object.entries(layout.attacks)){const x=points.find(p=>p.n.id===a.from),y=points.find(p=>p.n.id===target);if(!x||!y)continue;const dx=y.x-x.x,dy=y.y-x.y,len=Math.hypot(dx,dy);if(len<25)continue;const ux=dx/len,uy=dy/len,endX=y.x-ux*23,endY=y.y-uy*23;ctx.strokeStyle=x.n.owner==='A'?'#bceaff':'#ffc4ba';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x.x+ux*22,x.y+uy*22);ctx.lineTo(endX,endY);ctx.lineTo(endX-ux*11-uy*6,endY-uy*11+ux*6);ctx.moveTo(endX,endY);ctx.lineTo(endX-ux*11+uy*6,endY-uy*11-ux*6);ctx.stroke()}
}
function makeDialog(){
 dialog=document.createElement('dialog');dialog.className='tw-dialog';dialog.setAttribute('aria-label','領地戦');dialog.addEventListener('click',click);dialog.addEventListener('submit',submit);dialog.addEventListener('input',e=>{if(e.target.matches('.tw-compose textarea')){chatDraft=e.target.value;updateComposer()}});
 dialog.addEventListener('compositionstart',e=>{if(e.target.matches('.tw-compose textarea')){chatComposing=true;updateComposer()}});
 dialog.addEventListener('compositionend',e=>{if(e.target.matches('.tw-compose textarea')){chatComposing=false;chatDraft=e.target.value;updateComposer()}});
 dialog.addEventListener('focusout',e=>{if(e.target.matches('.tw-compose textarea')){chatComposing=false;updateComposer()}});
 dialog.addEventListener('cancel',e=>{e.preventDefault();if(!frame)close()});document.body.append(dialog);dialog.showModal();
}

async function open(){if(dialog?.open)return;if(!scope())return giftaleDialog.notice('クラウド同期の完了後にお試しください。');remote={scope:scope(),view:null};pollFailures=0;nextPoll=0;state=null;selection=null;tab='map';notice='';chatDraft='';makeDialog();status('戦況を取得中…');await remoteOp('state',{},()=>{draw();if(active())launch()});await betaIntro()}
function close(){if(frame){frame.remove();frame=null;if(oldBridge)window.GiftaleTerritoryBattle=oldBridge;oldBridge=null;}dialog?.close();dialog?.remove();dialog=null;remote=null;state=null;battleData=null;if(typeof screen!=='undefined'&&screen==='dungeon'&&typeof endgameTab!=='undefined'&&endgameTab==='territory')void window.GiftaleChapter6Story?.refreshWaiting()}
function attach(kind,autoStart=false){if(!oldBridge)oldBridge=window.GiftaleTerritoryBattle;window.GiftaleTerritoryBattle=bridge;frame?.remove();frameKind=kind;frame=document.createElement('iframe');frame.title=kind==='ally'?'味方部隊の詳細':'領地戦';frame.src='chapter6-battle/index.html?territory=1&mode='+kind+'&opponent=1&ui=live5'+(autoStart?'&autostart=1':'');dialog.innerHTML='';dialog.append(frame);dialog.classList.remove('tw-chat-open');dialog.classList.add('tw-battle')}
function launch(){const a=active();if(!a){draw();return}const sess=remote.view.battle,n=R.node(state,a.fort);if(!sess){notice='戦闘情報を再取得してください。';draw();return}const player=decorateParty(sess.party),opponent=decorateParty(sess.opponent);if(opponent.npc)opponent.name=opponent.guild=displayName(n)+' 守備隊';battleQueue=Promise.resolve();battleFailed=false;battleData={id:sess.id,own:player,opponent,carry:sess.carry,seed:sess.seed,checkpoint:sess.started?decoratedCheckpoint(sess.checkpoint,player,opponent):null,started:sess.started,offset:sess.count,fort:displayName(n),durability:sess.durability,deadline:a.deadline};attach(a.phase==='between'?'between':'attack',a.phase==='battle'&&a.rounds>1)}
function showFriendly(index){const n=R.node(state,selection);if(allegiance(n)!=='own')return;const g=friendly(n)[index];if(!g)return;battleData={own:own(),opponent:partyFor(n,g),fort:n.name,durability:g.durability};attach('ally')}
function endFrame(){frame?.remove();frame=null;frameKind=null;if(oldBridge)window.GiftaleTerritoryBattle=oldBridge;oldBridge=null;dialog?.classList.remove('tw-battle');battleData=null;draw()}
function pauseBattle(message){battleFailed=true;notice=message||'戦闘の同期が中断されました。戦闘へ戻るから再開してください。';endFrame()}
function confirmed(id){const receipt=remote?.view?.receipt;return receipt?.id===id?receipt:null}
function settle(id){if(!battleData||id!==battleData.id)return;void(async()=>{await battleQueue;if(!battleData||id!==battleData.id||battleFailed)return;try{await request('state')}catch{pauseBattle('戦果を確認できませんでした。再読み込みしてください。');return}const receipt=confirmed(id),a=active();if(!receipt){pauseBattle('戦果が確定していません。戦闘へ戻るから再開してください。');return}if(receipt.outcome==='win'&&receipt.next&&a?.phase==='between'){notice='守備隊を撃破しました！';launch();return}notice=receipt.captured?'砦を占領しました。':receipt.outcome==='win'?'勝利！戦果を反映しました。':'戦闘終了。戦果を反映しました。';endFrame()})()}
function click(e){const el=e.target.closest('button');if(!el||el.disabled)return;const a=el.dataset.tw;if(a==='rules'){window.GiftaleTerritoryRuleGuide.open(false,R);return}if(a==='auto-guard-help'){window.GiftaleTerritoryRuleGuide.openAutoGuard(R);return}if(a==='feedback'){window.GiftaleTerritoryFeedback.open('live');return}if(operating)return;if(a==='close'){close();return}if(a==='refresh'){el.disabled=true;el.textContent='確認中…';void remoteOp('state',{},draw);return}if(!state)return;const node=el.dataset.twNode;if(node){selection=node;notice='';draw();dialog.querySelector('.tw-fort-info')?.scrollIntoView({block:'nearest'});return}if(!a)return;if(a.startsWith('tab:')){tab=a.slice(4);notice='';if(tab==='chat')nextPoll=Math.min(nextPoll,clock()+jitter(5000));draw();return}if(['resume','attack','deploy','withdraw'].includes(a)||a.startsWith('block:')||a.startsWith('report:')){el.disabled=true;el.setAttribute('aria-busy','true');el.textContent='処理中…'}if(a.startsWith('friendly:'))showFriendly(Number(a.slice(9)));else if(a==='resume')void remoteOp('state',{},()=>{if(active())launch();else draw()});else if(a==='attack')void remoteOp('attack',{fort:selection},launch);else if(a==='deploy')void remoteOp('deploy',{fort:selection});else if(a==='withdraw')void remoteOp('withdraw');else if(a.startsWith('block:'))void remoteOp('block',{target:a.slice(6)});else if(a.startsWith('report:'))void remoteOp('report',{message:a.slice(7)},()=>{notice='通報を記録しました。';draw()})}
function submit(e){if(!e.target.matches('.tw-compose'))return;e.preventDefault();void sendChat()}
const record=()=>({xp:0,gp:0,visits:{},history:[],uses:{},coreUses:{},daily:{day:'',opponents:[],count:0}});
const bridge={online:false,getRecord:record,ownParty:()=>battleData?.own,getOpponent:()=>battleData?.opponent,carry:()=>battleData?.carry,sharedBattle:()=>true,tutorialLessonSeen:()=>true,tutorialLessonPending:()=>null,tutorialLessonStart:()=>{},tutorialLessonComplete:()=>{},
 begin:()=>{if(frameKind==='attack'&&battleData&&!battleData.started){const id=battleData.id;battleData.started=true;battleQueue=battleQueue.then(()=>request('start',{id})).then(()=>true).catch(e=>{if(battleData?.id===id)pauseBattle(e.message);return false})}return frameKind==='attack'&&active()?.phase==='battle'&&battleData?.id?{id:battleData.id,party:battleData.own}:null},
 ready:async()=>await battleQueue!==false,serverCheckpoint:id=>{const sess=remote?.view?.battle;return sess?.id===id?sess.checkpoint:null},confirmedResult:confirmed,pauseBattle,
 encounter:()=>({fort:battleData?.fort,durability:battleData?.durability,deadline:battleData?.deadline,energy:getMe().energy,carry:battleData?.carry,tutorial:false}),
 chain:()=>{if(frameKind==='between')void remoteOp('chain',{},launch)},retreat:()=>{if(frameKind==='between')void remoteOp('retreat',{},endFrame)},
 action:async x=>{if(!battleData||battleFailed)return false;const id=battleData.id;battleQueue=battleQueue.then(async ok=>{if(ok===false||battleFailed||battleData?.id!==id)return false;const offset=battleData.offset;await request('action',{id,offset,actions:[x]});if(battleData?.id===id)battleData.offset=offset+1;return true}).catch(e=>{if(battleData?.id===id)pauseBattle(e.message);return false});return battleQueue},
 seed:()=>battleData?.seed,checkpoint:()=>{},savedCheckpoint:()=>battleData?.checkpoint,settleTerritory:settle,needsVisitHelp:()=>false,markVisitHelp:()=>{},setView:()=>{},close:()=>{if(frameKind==='ally'){endFrame();return}if(frameKind==='between'){bridge.retreat();return}if(!battleData?.started)return;if(confirm('途中離脱は敗北扱いになります。終了しますか？'))void remoteOp('abandon',{},endFrame)},
 visitorPortrait:(_,j)=>battleData?.opponent.chars[j]?.portrait,visitorIdentity:()=>null,roomBackground:t=>'../media/rooms/'+theme(t)+'-pixel.webp'};
for(const k of ['cardFace','battleGround','fxCell','fxOverlay','fxUnit','fxDuration','fxSound','playSound'])bridge[k]=(...args)=>window.GiftaleSparring[k](...args);
async function campaignStatus(){
 const key=scope();if(!key)throw Error('クラウド同期を確認してください。');
 const res=await giftaleCloudClient.functions.invoke('giftale-territory-campaign-dev-v2',{body:{protocol:4,op:'campaign-status'}});
 if(scope()!==key||res.error||typeof res.data?.opened!=='boolean'||typeof res.data?.eligible!=='boolean')throw Error('開戦状況を確認できませんでした。');
 return res.data;
}
window.GiftaleTerritoryLive=Object.freeze({open,campaignStatus,historyMarkup});
window.visualViewport?.addEventListener('resize',fitChat);window.visualViewport?.addEventListener('scroll',fitChat);window.addEventListener('resize',()=>{fitChat();if(dialog?.open&&!frame&&state&&tab==='map')paint()});
document.addEventListener?.('visibilitychange',()=>{if(!document.hidden&&dialog?.open){nextPoll=clock()+Math.round(Math.random()*2000);}});
setInterval(()=>{if(!dialog?.open)return;if(scope()!==remote?.scope){close();return}void poll();if(!state||frame)return;const p=getMe();R.regen(p,clock());const energy=dialog.querySelector('[data-tw-energy]'),recover=dialog.querySelector('[data-tw-recover]');if(energy)energy.textContent=p.energy+' / '+C.capacity;if(recover)recover.textContent=p.energy===C.capacity?'全回復':'次の1ポイント '+duration(p.energyAt+C.regenMs);for(const t of dialog.querySelectorAll('[data-tw-until]'))t.textContent=duration(Number(t.dataset.twUntil));for(const t of dialog.querySelectorAll('[data-tw-prep-until]'))t.textContent=prepClock(Number(t.dataset.twPrepUntil))},1000);
})();
