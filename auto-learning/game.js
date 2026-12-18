const A=['火','水','風','土','雷'], S=['△','○','◇','□','☆'], F=[['高威力単体',1.25,1.4,0],['低燃費単体',1,.8,0],['安定範囲',.85,1.1,1],['安定単体',.85,1.05,0],['高威力範囲',1.35,1.8,1]], M=[[1,1],[1.4,1.5],[.9,.7],[1.2,1.1],[.6,.4],[2,2.8]];
const names={'01':'蒸気','02':'爆発','03':'溶岩','04':'光','12':'氷','13':'植物','14':'霧','23':'砂','24':'嵐','34':'磁力','012':'熱波','013':'生命','014':'プラズマ','023':'灰燼','024':'太陽','034':'金属','123':'結晶','124':'吹雪','134':'毒','234':'重力'};
const icons=['🔥','💧','🌪️','🪨','⚡'], compositeIcons={'01':'♨️','02':'💥','03':'🌋','04':'☀️','12':'❄️','13':'🌿','14':'🌫️','23':'🏜️','24':'⛈️','34':'🧲','012':'🌡️','013':'🌱','014':'🔆','023':'🌑','024':'🌞','034':'⚙️','123':'💎','124':'🌨️','134':'☠️','234':'🌀'}, iconFor=k=>compositeIcons[k]||icons[+k]||'?', name=k=>iconFor(k)+' '+(names[k]||A[+k]);
const GIFTALE_RESTORE_KEY='giftale-oauth-pending-v2',GIFTALE_SWITCH_AUTH='giftale-switch-auth-v1';
var giftaleSwitchClientInstance,giftaleAuthActionBusy;
function giftaleAuthFlow(){try{const x=JSON.parse(localStorage.getItem(GIFTALE_RESTORE_KEY)||'null');return x&&typeof x==='object'?x:null}catch{return null}}
function giftaleSetAuthFlow(flow){localStorage.setItem(GIFTALE_RESTORE_KEY,JSON.stringify(flow));sessionStorage.setItem('giftale-oauth-restore','1')}
function giftaleClearSwitchSession(){giftaleSwitchClientInstance?.auth.stopAutoRefresh?.();localStorage.removeItem(GIFTALE_SWITCH_AUTH);localStorage.removeItem(GIFTALE_SWITCH_AUTH+'-code-verifier');giftaleSwitchClientInstance=null}
function giftaleSwitchClient(){return giftaleSwitchClientInstance??=window.supabase.createClient(giftaleSupabaseUrl,giftaleSupabaseKey,{auth:{storageKey:GIFTALE_SWITCH_AUTH,autoRefreshToken:false,detectSessionInUrl:true}})}
function giftaleGoogleIdentities(user){return (Array.isArray(user?.identities)?user.identities:[]).filter(x=>x?.provider==='google'&&typeof x.id==='string'&&x.id)}
function giftaleAddedIdentity(user,flow){const ids=giftaleGoogleIdentities(user);if(user?.id!==flow?.sourceUser||!Array.isArray(flow.oldIds))return null;const added=ids.filter(x=>!flow.oldIds.includes(x.id));return added.length===1?added[0]:null}
function giftaleAuthEmail(identity){return [identity?.identity_data?.email,identity?.email].find(x=>typeof x==='string'&&x.trim())?.trim()||'メールアドレス不明'}
function giftaleRemoteAllowed(a,uid){return !!(a?.schemaVersion===1&&a.characters&&Object.values(a.characters).every(c=>validCharacter(c.progress))&&validCharacter(a.characters[a.activeCharacterId]?.progress)&&(!giftaleAccountOwner(a)||giftaleAccountOwner(a)===uid))}

function giftaleRestorePending(){return !!(localStorage.getItem(GIFTALE_RESTORE_KEY)||sessionStorage.getItem('giftale-oauth-restore'))}
function giftaleClearRestore(){localStorage.removeItem(GIFTALE_RESTORE_KEY);sessionStorage.removeItem('giftale-oauth-restore');giftaleClearSwitchSession()}
function giftaleAccountOwner(a){return typeof a?.account?.id==='string'&&a.account.id?a.account.id:null}
function giftaleCharacterBinding(a,b){const ap=a?.characters?.[a.activeCharacterId]?.progress,bp=b?.characters?.[b.activeCharacterId]?.progress;return !!ap&&!!bp&&a.activeCharacterId===b.activeCharacterId&&String(ap.learning?.seed)===String(bp.learning?.seed)}
function giftaleMarker(){try{return JSON.parse(localStorage.getItem('giftale-dev-cloud-marker')||'null')}catch{return null}}
function giftaleOwnerMatches(a,uid,marker){return !!uid&&giftaleAccountOwner(a)===uid&&marker?.user===uid}
function giftaleBindAccount(a,uid){a.account??={};a.account.id=uid;return a}
async function giftaleArchiveLocal(){
 const raw=localStorage.getItem(ACCOUNT_SAVE_KEY);if(!raw)return;
 const prefix=ACCOUNT_SAVE_KEY+'-account-recovery-',key=prefix+(giftaleMarker()?.user||'unknown')+'-'+Date.now();
 // New archives are always stored separately from the active save.
 await giftaleStoreRecoveryCopies([{key,raw}]);
}
function giftaleAuthFailureCode(e,stage){return e?.name==='QuotaExceededError'||e?.name==='NS_ERROR_DOM_QUOTA_REACHED'?'端末の保存容量（'+stage+'）':stage}
async function giftaleInstallRemote(a,uid,revision,linkComplete=false){
 if(!giftaleRemoteAllowed(a,uid))throw Error('invalid remote');
 if(giftaleAccountOwner(a)&&giftaleAccountOwner(a)!==uid)throw Error('remote owner mismatch');
 await giftaleArchiveLocal();giftaleResetting=true;giftaleCloudReady=false;giftaleCloudLastOK=false;clearTimeout(giftaleCloudTimer);clearTimeout(giftaleCloudRetryTimer);
 try{const bound=giftaleBindAccount(a,uid);try{writeAccount(localStorage,bound)}catch(e){if(e?.name!=='QuotaExceededError'&&e?.name!=='NS_ERROR_DOM_QUOTA_REACHED')throw e;/* Source is already safely archived. Preserve any existing rolling backup and replace only the current save. */giftaleEnsureMemberIdentities(bound);localStorage.setItem(ACCOUNT_SAVE_KEY,JSON.stringify(bound))}localStorage.setItem('giftale-dev-cloud-marker',JSON.stringify({user:uid,revision}));giftaleClearRestore();if(linkComplete&&!window.giftalePwa?.markLinkComplete(uid))alert('Google連携が完了しました。');location.reload()}catch(e){giftaleResetting=false;giftaleCloudConflict=true;throw e}
}
function giftaleRestoreGate(message='Google認証後の冒険データを確認しています。',actions=[]){
 if(!actions.length&&giftaleCloudConflict&&giftaleRestorePending()&&!giftaleAuthFlow())actions=[['Googleアカウントを選び直す',giftaleRecoverChoose]];
 if(!actions.length&&navigator.onLine===false)actions=[['接続を確認して再試行',giftaleRestoreOAuth]];
 giftaleCloudReady=false;giftaleCloudLastOK=false;clearTimeout(giftaleCloudTimer);clearTimeout(giftaleCloudRetryTimer);giftaleSyncPaint();
 document.body.dataset.screen='intro';const app=document.getElementById('app');app.replaceChildren();document.getElementById('nav').replaceChildren();document.getElementById('stats').replaceChildren();
 const box=document.createElement('section');box.className='giftale-panel';const title=document.createElement('h2');title.textContent=giftaleAuthFlow()?.mode==='rebind'?'Google連携先の変更':giftaleAuthFlow()?.mode==='link'?'Googleアカウント連携':'冒険データの引き継ぎ';const p=document.createElement('p');p.textContent=message;box.append(title,p);
 for(const [label,handler] of actions){const button=document.createElement('button');button.textContent=label;button.onclick=async()=>{if(giftaleAuthActionBusy)return;giftaleAuthActionBusy=true;for(const b of box.querySelectorAll('button'))b.disabled=true;try{await handler()}finally{giftaleAuthActionBusy=false;for(const b of box.querySelectorAll('button'))b.disabled=false}};box.append(button)}
 const link=document.createElement('a');link.href='./recovery.html';link.target='_blank';link.rel='noopener';link.textContent='端末のセーブを保護する';link.style.color='#e9cc8e';box.append(link);app.append(box);
}

const giftaleNewSave=localStorage.getItem(ACCOUNT_SAVE_KEY)===null&&localStorage.getItem(LEGACY_SAVE_KEY)===null;let accountSave;try{accountSave=readAccount(localStorage)}catch(error){if(typeof confirm!=='function'||!confirm('セーブデータを読み込めません。直前のバックアップから復旧しますか？'))throw error;accountSave=recoverAccount(localStorage)}let p=accountSave.characters[accountSave.activeCharacterId].progress;if(giftaleNewSave)p.giftaleIntro='concept';let screen='home', draft={attrs:[0],f:1,effect:'',mods:[0,0,0,0,0]}, count=1,result=null,b=null,filter='',target=0;
if(Object.values(accountSave.characters).some(c=>c.progress.learning&&c.progress.learning.renewalVersion!==2)){
 const prev=localStorage.getItem(ACCOUNT_SAVE_KEY),key=ACCOUNT_SAVE_KEY+'-pre-renewal-v2';
 try{if(prev&&!localStorage.getItem(key))localStorage.setItem(key,prev)}catch(e){console.warn('旧試遊データの追加バックアップを作成できませんでした',e)}
 let migrated=false;for(const c of Object.values(accountSave.characters))migrated=renewalUpgradeCharacter(c.progress)||migrated;
 if(migrated&&accountSave.resume?.screen==='battle')delete accountSave.resume;
}
for(let ch of Object.values(accountSave.characters)){migrateRecordIds(ch.progress);migrateSpellIds(ch.progress)}var giftaleResetting=false,giftaleResumeReady=false,giftaleFlowActive=false;const save=()=>{if(giftaleResetting||giftaleFlowActive||giftaleRestorePending())return;if(giftaleResumeReady){refreshLendBuild();accountSave.resume=giftaleCaptureResume();}try{writeAccount(localStorage,accountSave);giftaleLocalSaved=true;giftaleLocalFailed=false;giftaleCloudLastOK=false}catch(e){giftaleLocalFailed=true;giftaleSyncPaint();throw e}giftaleCloudSchedule()};save();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const need=()=>experienceNeeded(p);
function xp(x){if(b&&!b.tutorial&&!b.done&&Number.isFinite(x)){if(!Number.isFinite(b.resultEarnedXp)){b.resultEarnedXp=0;b.resultPartial=true}b.resultEarnedXp+=x}let initialSpells=p.learning.spells.slice(),old=p.level,stats=[p.hp,p.mp,p.power,p.defense],v=learningGrantExperience(p,x);if(p.level>old){let newCores=giftaleNewCoreCards(p,initialSpells,p.learning.spells),main=mainCompanion(),rows=[{owner:p,name:giftalePlayerName(p.avatarName),delta:[p.hp,p.mp,p.power,p.defense].map((n,i)=>n-stats[i]),spells:v.map(s=>learnName(s,p.learning))}];for(let c of roster()){let before=companionBuild(c.seed,old),after=companionBuild(c.seed,p.level),ids=new Set(before.learning.spells.map(s=>s.id));newCores.push(...giftaleNewCoreCards(c,before.learning.spells,after.learning.spells));rows.push({owner:c,name:c.name,delta:['hp','mp','power','defense'].map(k=>after[k]-before[k]),spells:after.learning.spells.filter(s=>!ids.has(s.id)).map(s=>learnName(s,after.learning))})}let hero=rows.find(r=>r.owner===(main||p))||rows[0],line=r=>r.name+'：'+(r.spells.length?'新習得 '+r.spells.join('、'):'新習得なし');queueGuide('レベルアップ！ Lv.'+old+' → '+p.level,[hero.name+'：HP +'+hero.delta[0]+' / MP +'+hero.delta[1]+' / 魔力 +'+hero.delta[2]+' / 防御 +'+hero.delta[3],line(hero),...rows.filter(r=>r!==hero).map(line),'経験値とレベルは仲間全員で共有します。']);giftaleCelebration('新たな魔法の才能が開花！',newCores)}return v}
const G=[[1.5,.6,1.1,.4,1.8],[.5,1.5,.8,1.1,.7],[.8,.9,1.6,.3,1.3],[.7,1.1,.4,1.7,.8],[1.3,.4,1.1,.3,2]], C=[[.65,.8,.7,1.3,.5],[.7,1.6,.9,.8,.6],[.8,1,1.6,.65,.7],[1,.8,.5,1.6,.6],[.7,1.1,.8,1.25,.5]], O=[[1.5,.65,.85,.3,1.25],[.65,1.5,.8,.65,.5],[.7,.8,1.7,.25,1.1],[.9,.65,.4,1.7,.7],[1.1,.5,.85,.3,1.8]];
const effectName=x=>arts.find(a=>a[0]===x)?.[1]||({pierce:'耐性貫通',gravity:'重力崩壊'}[x]||extraNames[x]||x);
if(!p.coreVersion){drawArtTalents(p);p.coreVersion=1;delete p.roles; // retain old discoveries as legacy records
for(let x of p.spells)x.legacy=true;
p.deck=[];p.bookVersion=1;save()}
p.spellUses??={};
const shapes=['単点','直線','四角','ダイヤ','十字','飛び石','放射','リング','横列'];
const extraNames={burn:'火傷',poison:'毒',freeze:'凍結',field:'魔法床',paralyze:'麻痺'};
function setGridDraft(k,v){draft[k]=v;if(directional(draft))draft.range=1;draft.f=draft.core?0:shapeOf(draft)===0?1:2;result=null;render()}
function chooseCore(k){draft={attrs:[0],core:k||'',f:k?0:1,effect:'',shape:0,range:k?0:1,mods:[0,0,0,0,0]};result=null;render()}
const coreName=k=>artFor(k)?artFor(k)[1]:name(k);
const artIcons={heal:'❤️',mana:'💧',regen:'🌿',manaregen:'💎',clean:'✨',guard:'🛡️',shield:'🔮',wall:'🧱',reflect:'🪞',nullify:'🚫',boost:'⚔️',mpbuff:'🔋',rangebuff:'🎯',movebuff:'👟',evade:'🪽',effectbuff:'🌟',weak:'📉',break:'💔',slow:'🐌',root:'⛓️',blind:'🌑',seal:'🔒',erode:'🧪',block:'🩹',dash:'🌀',push:'➡️',pull:'⬅️',swap:'🔄'};
const coreIcon=k=>artFor(k)?artIcons[artFor(k)[0]]:iconFor(k);
const shapeLevels=[1,3,3,4,8,8,9,9,7],modLevels=[1,2,4,6,7],unlockText=['','基本属性・単点・射程・効果強度','HP・MP回復・MP効率','二重属性・直線・四角','防御強化・ダイヤ・範囲拡張','回復・防御系特殊術式','支援系術式','妨害系術式・横列・持続時間','移動系術式・十字・飛び石','放射・リング','三重属性'];
function nextUnlock(){return p.level<10?'<p style="font-size:12px;color:#b9a98a">次の解放 Lv.'+(p.level+1)+'：'+unlockText[p.level+1]+'</p>':''}
const upgrades=['効果強度','MP効率','範囲拡張','旧効果強化','持続時間'],upgradeIcons=['💥','🔋','🎯','✨','⏳'];
function evaluate(s,n=1,res=1){return evaluateMagic(p,s,n,res)}
function theoryPanel(){return panel('<h2>魔法理論</h2><p>属性・攻撃・特殊術式・強化を組み合わせる。複雑すぎる魔法陣は発動しない。レベルが上がると構築力が増す。</p>'+btn('魔法書へ',"go('book')"))}
function standardCalc(s){return calc(s,s.f===2?3:1)}
function calc(s,n=1,res=1){if(s?.learned){let ch=screen==='battle'?battleChar():p,c=screen==='battle'&&b?learningBattlePreview(ch,b,s.id).c:learningPerformance(ch.learning,learningEffectiveSpell(ch.learning,s.id),ch);return {...c,d:c.damage,e:c.effect}}let x=evaluate(s,n,res);if(x.message)return null;if(screen==='battle'&&b&&!b.done){if(b.effects?.mpbuff)x.mp=Math.ceil(x.mp*(1-Math.min(.6,.25*b.effects.mpbuff.q)));if(b.effects?.effectbuff&&s.core&&x.e!=='effectbuff')x.strength*=1+.25*b.effects.effectbuff.q}return x}

function floor(){initializeBattleFloor(p,b);b.hpRests=0;b.mpRests=0;if(b.party)partyFloor();target=0;save()}
function start(id){if(id<3&&p.giftaleIntro==='done'&&!p.renewalIntroTune&&!p.records?.['grass-cave']){screen='home';render();return}if(id<3&&!roster().length){if(renewalFirstRecruit())renewalRecruitOpen();else openStory(1);return}return partyManagementUnlocked()?friendChooseParty(id):startBattleWithParty(id)}
function startBattleWithParty(id,members=null,friendRun=null,free=false){if(id<3&&!p.renewalIntroTune&&!p.records?.['grass-cave']){screen='home';render();return;}if(!friendEnabled()&&(friendRun||members?.some(m=>m.friendUid)))return;if(!partyManagementUnlocked()&&(friendRun||members?.some(m=>m.friendUid)))return;if(!D[id]||!chapterAvailable(id))return;if(free&&!partyManagementUnlocked())return;if(!free&&!p.learningDeck.length)return;let extra=endgameStage(id);if(!free&&!extra&&roster().length<chapterSize(id)-1){let ch=pendingRecruit();if(ch===1&&renewalFirstRecruit())renewalRecruitOpen();else if(ch)openStory(ch);return}if(!free&&extra&&!endgamePartyValid(id,members?members.length:Math.min(roster().length,chapterSize(id)-1)))return;if(free&&(!members?.some(m=>!m.friendUid)||members.filter(m=>m.friendUid).length>3||members.length>chapterSize(id)||members.length<(extra&&extra.type!=='raid'&&extra.mode==='solo'?1:extra?2:chapterSize(id))||members.some(m=>!m.deck.length)))return;b={deck:[...p.learningDeck],id,floor:0,hp:p.hp,mp:p.mp,hpSacrifice:0,turn:0,log:[],startLevel:p.level,resultEarnedXp:0,done:false,friendRun,...(extra?.type==='raid'?{raidLayoutVersion:extra.layoutVersion}:{})};if(free||chapterSize(id)>1){b.party=free?members:[partyMember(p,giftalePlayerName(p.avatarName),2),...(members||roster().slice(0,chapterSize(id)-1).map((c,i)=>({...partyMember(companionBuild(c.seed,p.level),c.name,i+3),companion:c})))];b.actor=0;partyLoad(0)}giftaleAnalyticsEvent('attempts',dungeonIds[id]);for(let c of battleOwners())giftaleRunCount(c,dungeonIds[id],'attempts');screen='battle';floor();render()}
function battleOwners(){return b.party?b.party.filter(m=>!m.friendUid).map(m=>m.companion||p):[p]}
function freePartyOpen(id){freePartyDraft={id,selected:Array.from({length:chapterSize(id)},(_,i)=>i)};screen='freeParty';render()}
let freePartyDraft=null;
function freePartyToggle(i){let d=freePartyDraft;if(!d)return;if(d.selected.includes(i))d.selected=d.selected.filter(x=>x!==i);else if(d.selected.length<chapterSize(d.id))d.selected.push(i);render()}
function freePartyMin(id){let e=endgameStage(id);return e?(e.mode==='solo'?1:2):chapterSize(id)}
function freePartyPage(){let d=freePartyDraft;if(!d)return panel(btn('戻る',"go('dungeon')"));return panel('<h2>パーティー編成</h2><p>'+esc(D[d.id][0])+' / '+freePartyMin(d.id)+'〜'+chapterSize(d.id)+'人</p><div class="joined-tabs">'+[{name:giftalePlayerName(p.avatarName),appearance:playerAvatar()},...roster()].map((c,i)=>'<button class="'+(d.selected.includes(i)?'current':'')+'" onclick="freePartyToggle('+i+')">'+avatarSVG(c.appearance,true)+esc(c.name)+'</button>').join('')+'</div>'+btn('探索開始','freePartyStart()',d.selected.length<freePartyMin(d.id))+(friendEnabled()?btn('フレンドと編成（主人公参加）','friendChooseParty('+d.id+')',chapterSize(d.id)===1):'')+btn('戻る',"go('dungeon')"))}
function freePartyStart(){let d=freePartyDraft;if(!partyManagementUnlocked()||!d||d.selected.length<freePartyMin(d.id))return;let members=d.selected.map((i,j)=>{if(!i)return partyMember(p,giftalePlayerName(p.avatarName),j+2);let c=roster()[i-1];return {...partyMember(companionBuild(c.seed,p.level),c.name,j+2),companion:c}});startBattleWithParty(d.id,members,null,true)}

function giftaleConfirmRetreat(){
 if(screen!=='battle'||!b||b.done||b.busy||giftaleFlowActive||guideOpen||document.querySelector('#giftale-retreat-confirm'))return;
 const origin=b,d=document.createElement('dialog');d.id='giftale-retreat-confirm';d.className='guide-dialog retreat-confirm';d.setAttribute('aria-label','撤退の確認');d.innerHTML='<h2>探索を撤退しますか？</h2><p>今回の探索は終了し、次回は最初の階層から挑戦します。獲得済みの経験値・熟練度は保持されます。</p><div class="retreat-actions"><button data-cancel autofocus>キャンセル</button><button class="retreat-danger" data-retreat>撤退する</button></div>';
 document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.querySelector('[data-cancel]').onclick=()=>d.close();d.querySelector('[data-retreat]').onclick=()=>{d.close();if(screen==='battle'&&b===origin&&!b.done&&!b.busy&&!giftaleFlowActive)end(false)};d.showModal();
}
function giftaleDungeonResult(b){
 const start=Number.isFinite(b.startLevel)?b.startLevel:p.level;
 const owners=[{name:giftalePlayerName(p.avatarName),learning:p.learning},...roster().map(c=>({name:c.name,learning:companionBuild(c.seed,p.level).learning}))];
 const learned=owners.map(o=>({name:o.name,spells:o.learning.spells.filter(s=>s.level>start&&s.level<=p.level).map(s=>({icon:learnIcon(s),name:learnName(s,o.learning)}))})).filter(o=>o.spells.length);
 return {dungeonResult:true,name:D[b.id][0],turn:b.turn,knockedOut:b.party?b.party.filter(m=>m.hp<=0).length:Number(b.hp<=0),xp:Number.isFinite(b.resultEarnedXp)?b.resultEarnedXp:null,partial:!!b.resultPartial,start,end:p.level,learned,unlock:[2,5].includes(b.id)&&pendingRecruit()?'第'+chapterNumbers[pendingRecruit()-1]+'章のストーリーが解放されました。':''};
}
function giftaleDungeonResultDialog(d,title,r){
 const metric=(label,value,accent=false)=>'<div class="dungeon-result-metric"><span>'+esc(label)+'</span><strong'+(accent?' class="dungeon-result-accent"':'')+'>'+esc(String(value))+'</strong></div>';
 const xpText=r.xp==null?'記録なし':(r.partial?'再開後 ':'')+'+'+r.xp.toLocaleString('ja-JP');
 const lvText='Lv.'+r.start+(r.end>r.start?' → '+r.end:'（変化なし）');
 const learned=r.learned.length?'<section class="dungeon-result-learned"><h3>新しく習得した魔法</h3>'+r.learned.map(o=>'<div class="dungeon-result-owner"><b>'+esc(o.name)+'</b><ul>'+o.spells.map(s=>'<li><span aria-hidden="true">'+esc(s.icon)+'</span>'+esc(s.name)+'</li>').join('')+'</ul></div>').join('')+'</section>':'';
 d.className='guide-dialog dungeon-result-dialog';
 d.innerHTML='<h2>'+esc(title)+'</h2><p class="dungeon-result-name">'+esc(r.name)+'</p><div class="dungeon-result-grid">'+metric('クリアターン',r.turn+' ターン')+metric('戦闘不能者',r.knockedOut+' 人')+metric('獲得経験値',xpText,true)+metric('レベル',lvText,r.end>r.start)+'</div>'+learned+(r.unlock?'<p class="dungeon-result-unlock">'+esc(r.unlock)+'</p>':'')+(r.name===D[0][0]&&p.renewalFirstClear?'<section class="renewal-summary"><h3>はじまりの冒険 完結</h3><p>仲間の魔法の装備変更・改良が解放されました。</p><p>'+esc(p.renewalFirstClear.title)+'</p><button class="renewal-action" onclick="renewalShareFirstClear()">冒険の記録を共有する</button></section>':'')+'<div class="spell-workshop-dialog-actions">'+(r.learned.length?'<button class="primary" data-result-book>魔法書へ</button>':'')+'<button '+(!r.learned.length?'class="primary" ':'')+'data-result-close>探索へ戻る</button></div>';
 d.querySelector('[data-result-book]')?.addEventListener('click',()=>{d.close();go('book')});
 d.querySelector('[data-result-close]').onclick=()=>d.close();document.body.append(d);guideOpen=true;d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()},{once:true});d.showModal();
}
function end(win){if(b?.done)return;if(b?.tutorial){if(b.busy)return;b.done=true;if(win){p.giftaleIntro='done';giftaleAnalyticsEvent('tutorialComplete');xp(Math.max(0,need()-p.xp));p.learningDeck=[...p.learningDeck,...p.learning.spells.filter(s=>s.level===2&&!p.learningDeck.includes(s.id)).map(s=>s.id)].slice(0,6);screen='home';save();render()}else{giftaleAnalyticsEvent('tutorialLoss');screen='intro';introStep='reveal';render()}return}storyWardrobeMigrate(false);let wasUnlocked=partyManagementUnlocked(),firstStoryClear=win&&!p.records?.[dungeonIds[b.id]],firstAdventureClear=win&&giftaleFirstAdventure(p),workshop=null;if(!finishBattle(p,b,win))return;if(win&&firstStoryClear&&b.id===0)renewalRecordFirstClear(b);if(workshop)p.spellWorkshopV1=workshop;let outcome=win?'clears':(b.party?b.party.some(m=>m.hp):b.hp>0)?'retreats':'defeats';giftaleAnalyticsEvent(outcome,dungeonIds[b.id]);for(let c of battleOwners())giftaleRunCount(c,dungeonIds[b.id],outcome);styleFinish(p,b,outcome,dungeonIds[b.id]);friendRecordOutcome(b,outcome);if(b.party){for(let m of b.party){if(m.friendUid||!m.companion)continue;let c=m.companion;c.runs=(c.runs||0)+1;if(win){c.clears??={};c.clears[dungeonIds[b.id]]=true}}}let message=win?giftaleDungeonResult(b):D[b.id][0]+'：経験値・熟練度は保持されます。探索一覧から再挑戦できます。';if(win){giftaleBondRecord();if(endgameStage(b.id)?.mode==='solo'){let c=battleOwners()[0];if(c)c.soloTowerBest=Math.max(c.soloTowerBest||0,endgameStage(b.id).last)}}let storyLoot=win?storyWardrobeGrant(p,b.id,firstStoryClear):[],rewardsFound=win?endgameReward(p,b.id):[],discoveries=giftaleDiscoverAuras(),titles=titleDiscover();save();friendDrain();if(endgameStage(b.id))endgameTab=endgameStage(b.id).type==='raid'?'raid':endgameStage(b.id).mode;screen='dungeon';render();queueGuide(win?'ダンジョンクリア！':'探索終了',message);if(win){storyWardrobeReward(storyLoot,b.id);let milestone=giftaleMilestoneCard(b.id,firstStoryClear);if(milestone)giftaleCelebration('冒険の記念', [milestone])}for(let d of discoveries)queueGuide('新しいオーラ',d);if(titles.length)giftaleCelebration('称号獲得！',titles);if(rewardsFound.length){let reward=giftaleRewardCards(rewardsFound,b.id);giftaleCelebration('希少報酬獲得！',reward.cards);if(reward.plain.length)queueGuide('攻略報酬',reward.plain)}if(!wasUnlocked&&partyManagementUnlocked()){window.giftaleGAEvent?.('story_clear');giftaleFinalScene()}if(win&&dungeonIds[b.id]==='world-tree')giftaleDawnCheck();if(firstStoryClear){const milestone=giftaleLinkMilestone(b.id);if(milestone)giftaleLinkReminder(milestone);if(b.id===2)giftaleOfficialXPromptCheck()}}
const battleColors=['#ff794b','#54bfff','#82e4ad','#d5ac70','#ffe36a'];
function monsterArt(n,variant=0){let special=endgameBossArt(n);if(special)return special;n=storyLegacyMonster(n);let kind=/スライム/.test(n)?0:/狼/.test(n)?1:/蜘蛛/.test(n)?2:/ゴーレム|騎士|兵|巨人/.test(n)?3:/竜|蜥蜴|蛇/.test(n)?4:/鳥/.test(n)?5:6;
let hash=Array.from(n).reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,0),hue=endgameMonster(n)?.hue??(hash%360+variant*37)%360,c='hsl('+hue+',42%,48%)',light='hsl('+hue+',55%,70%)',dark='hsl('+hue+',40%,27%)',o='#252331',v=[],R=(x,y,w,h,f)=>v.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+f+'"/>'),P=(pts,f)=>v.push('<polygon points="'+pts+'" fill="'+f+'"/>');
R(7,43,34,3,'#15152066');
if(kind===0){P('5,39 5,28 10,28 10,21 17,21 17,14 29,14 29,21 37,21 37,28 43,28 43,39 37,44 11,44',o);P('8,38 8,29 13,29 13,23 20,23 20,17 27,17 27,24 35,24 35,30 40,30 40,38 35,41 13,41',c);R(14,25,7,3,light);R(12,29,3,5,light);R(14,34,5,4,o);R(29,34,5,4,o);R(21,39,6,2,dark)}
else if(kind===1){P('3,29 12,24 14,9 22,15 32,10 34,21 43,27 45,35 36,39 34,44 28,44 28,36 17,36 17,44 10,44 10,34 3,34',o);P('6,29 15,26 17,14 23,19 30,14 31,24 41,29 42,34 32,36 30,41 29,33 15,33 14,41 12,31 6,32',c);R(18,21,12,5,light);R(30,27,4,3,'#ffe5a1');R(40,31,3,3,o);R(25,34,8,2,dark)}
else if(kind===2){for(let i=0;i<4;i++){let y=15+i*6;P('17,'+y+' 8,'+(y-5)+' 2,'+(y+2)+' 4,'+(y+5)+' 9,'+(y-1)+' 17,'+(y+4),o);P('31,'+y+' 40,'+(y-5)+' 46,'+(y+2)+' 44,'+(y+5)+' 39,'+(y-1)+' 31,'+(y+4),o)}R(13,15,22,24,o);R(16,17,16,19,c);R(18,19,12,5,light);R(17,32,14,10,o);R(19,33,10,6,dark);R(19,34,3,3,'#ffce78');R(26,34,3,3,'#ffce78')}
else if(kind===3){P('14,5 34,5 38,13 38,24 44,27 44,40 35,40 35,45 26,45 24,37 22,45 13,45 13,40 4,40 4,27 10,24 10,13',o);R(13,9,22,15,c);R(16,12,16,5,light);R(15,18,18,4,o);R(18,19,4,2,'#ffd77c');R(26,19,4,2,'#ffd77c');R(12,26,24,12,c);R(21,26,6,11,light);R(7,28,6,9,dark);R(35,28,6,9,dark);R(15,39,6,4,c);R(27,39,6,4,c);R(39,12,3,24,light)}
else if(kind===4||kind===5){P('2,8 19,19 24,12 29,19 46,8 43,30 34,34 34,42 27,45 24,38 21,45 14,42 14,34 5,30',o);P('5,13 19,23 24,16 29,23 43,13 40,28 31,32 31,40 27,41 24,34 21,41 17,40 17,32 8,28',c);P('7,17 18,25 10,27',light);P('41,17 30,25 38,27',light);R(19,23,10,10,dark);R(19,24,3,3,'#ffe49b');R(26,24,3,3,'#ffe49b');if(kind===4){R(21,8,6,5,light);R(32,35,9,4,c);R(40,30,4,8,c)}else P('21,29 27,29 24,35','#e9b65d')}
else{P('15,6 33,6 39,15 39,27 45,40 34,40 31,45 24,40 17,45 14,40 3,40 9,27 9,15',o);P('17,9 31,9 36,17 36,29 40,37 31,37 29,41 24,36 19,41 17,37 8,37 12,29 12,17',c);R(15,17,18,13,dark);R(18,21,4,4,'#ffe2a0');R(26,21,4,4,'#ffe2a0');R(22,30,4,8,light);R(15,10,12,3,light)}
return '<svg viewBox="0 0 48 48" shape-rendering="crispEdges" aria-hidden="true" style="width:100%;max-height:130px">'+v.join('')+'</svg>'}
function enemyNumber(e){return b.enemies.indexOf(e)+1}
function enemyLabel(e){return enemyNumber(e)+' '+e.name}
function enemyCards(){return '<div class="battle-enemies">'+b.enemies.filter(e=>e.hp).map(e=>'<div class="enemy-card"><span class="enemy-thumb">'+monsterArt(e.name,enemyNumber(e)-1)+'</span><div class="enemy-info"><strong>'+esc(enemyLabel(e))+'</strong><span>HP '+e.hp+'/'+e.max+'</span><div class="enemy-hp"><i style="width:'+100*e.hp/e.max+'%"></i></div>'+(endgameDamageFactor(e)<1?'<small class="muted">外殻軽減 '+Math.round((1-endgameDamageFactor(e))*100)+'%</small>':'')+statusLine(e.effects)+'</div></div>').join('')+'</div>'}
function battleBar(label,v,max,color){return '<div style="font-size:12px">'+label+' '+v+' / '+max+'<div style="height:7px;background:#45434b;border-radius:8px;overflow:hidden"><div style="height:100%;background:'+color+';width:'+Math.max(0,Math.min(100,100*v/max))+'%"></div></div></div>'}
const effectIcons={burn:'🔥',poison:'☠️',freeze:'❄️',paralyze:'⚡',blind:'🌑',seal:'🔇',boost:'⚔️',guard:'🛡️',evade:'🫥',shield:'🔮',weak:'📉',break:'💔',erode:'🧪',block:'⛓️',heal:'💚',regen:'🌿',mana:'💠',clean:'✨',pierce:'🔆',gravity:'🌀'};
function statusLine(o){return '<div style="display:flex;flex-wrap:wrap;gap:3px;font-size:11px">'+Object.entries(o||{}).map(([k,v])=>'<span style="border:1px solid #b9a98a;border-radius:5px;padding:2px 4px">'+(effectIcons[k]||'')+(learnEffectNames[k]||effectName(k))+' '+v.n+'ターン</span>').join('')+'</div>'}
function effectDetail(c,stats=p){if(!c?.e)return '';let q=c.strength,n=c.duration,e=c.e,desc={burn:Math.round(8*q)+'ダメージ/ターン（合計 '+Math.round(8*q)*n+'）',poison:(5*q).toFixed(1)+'% 最大HP/ターン',freeze:'行動不能 1回',paralyze:'行動不能率30%',blind:'攻撃失敗率30%',seal:'一部の固有能力を封じる',boost:'与ダメージ＋'+Math.round(25*q)+'%',guard:'被ダメージ−'+Math.min(80,Math.round(25*q))+'%',evade:'回避率30%',shield:'次の攻撃を '+Math.round(stats.hp*.15*q)+' 軽減',weak:'敵攻撃−'+Math.min(70,Math.round(25*q))+'%',break:'被ダメージ＋'+Math.round(25*q)+'%',erode:'通常威力の50%を最低保証',block:'敵の回復を阻止',heal:'HP '+Math.round(30*stats.power/100*q)+' 回復',regen:'HP '+Math.round(12*stats.power/100*q)+' 回復/ターン',mana:'MP '+Math.round(stats.mp*.15*q)+' 回復',clean:'自身の効果を解除',pierce:'耐性倍率を最低70%に',gravity:'敵の現在HPの最大30%ダメージ'}[e];desc??=({manaregen:'MP '+Math.round(stats.mp*.05*q)+' 回復/ターン',reflect:'被ダメージの '+Math.round(Math.min(.8,.25*q)*100)+'% を反射',nullify:'次の攻撃を無効化',rangebuff:'射程＋'+Math.max(1,Math.round(q))+'マス',movebuff:'移動距離＋1マス',swap:'対象と位置交換',slow:'移動距離−1マス',dash:'指定マスへ転移',field:'持続火傷床',wall:'通行を遮断・耐久 '+Math.max(1,Math.round(stats.hp*.4*q)),push:'敵を1マス押す',pull:'敵を1マス引く'}[e]||'特殊効果');let timed=!['heal','mana','clean','pierce','gravity','shield','freeze'].includes(e);return '<div style="font-size:12px;margin:5px 0">'+(effectIcons[e]||'')+' '+effectName(e)+'：'+desc+(timed?' / '+n+'ターン':'')+(c.hpCost?' / 最大HP消費 '+c.hpCost:'')+'</div>'}
const blocked=(x,y)=>battleBlocked(b,x,y);
const occupied=(x,y)=>battleOccupied(b,x,y);
function validAim(s,a){return learningBattlePreview(battleChar(),b,s.id,a).cells.length>0}
function gridCells(s,aim=b.aim){return learningBattlePreview(battleChar(),b,s.id,aim).cells}
function shapePreview(s){let a=offsets(s),h=Math.max(2,...a.flatMap(v=>v.map(Math.abs))),n=2*h+1;return '<svg viewBox="0 0 '+n*12+' '+n*12+'" style="width:140px;display:block;margin:auto">'+Array.from({length:n*n},(_,i)=>{let x=i%n-h,y=Math.floor(i/n)-h;return '<rect x="'+(x+h)*12+'" y="'+(y+h)*12+'" width="11" height="11" fill="'+(a.some(v=>v[0]===x&&v[1]===y)?'#b77a40':'#343e48')+'"/>'}).join('')+'</svg><p>効果範囲 '+a.length+'マス</p>'}
const powerRatio=m=>m<0?[1,.75,.5,.25,.1][-m]:1+.3*m;
const modCost=(s,m,e,attack)=>{let a=offsets(s).length,base=offsets({...s,mods:[0,0,0,0,0]}).length;return (attack?(m[0]<0?3:4)*m[0]:0)+3*m[1]+(shapeOf(s)===6?4*(a-base):shapeOf(s)===2?2*(a-base):shapeOf(s)===1?2*m[2]:Math.ceil((a-base)*1.5))+(e?5*m[3]+5*m[4]:0)};
function aimGrid(x,y){if(b.busy||b.done||guideOpen)return;if(b.phase==='stairs')return;if(b.phase==='move'){if(b.party){let m=battleMemberAt(x,y);if(m?.hp>0&&m.i!==b.actor){partySelect(m.i);return}}if(playerReach(b).some(v=>v.x===x&&v.y===y))moveGrid(x-b.pos.x,y-b.pos.y);return}if(b.phase!=='magic')return;let now=Date.now(),double=lastTap&&lastTap.b===b&&lastTap.floor===b.floor&&lastTap.turn===b.turn&&lastTap.id===b.selected&&lastTap.x===x&&lastTap.y===y&&now-lastTap.time<=350;b.aim={x,y};if(b.tutorial){const valid=canCastSelected();b.tutorialGuide={picked:true,aimed:valid};if(valid)giftaleFunnelMark('tutorial_aim')}lastTap=double?null:{b,floor:b.floor,turn:b.turn,id:b.selected,x,y,time:now};if(double&&canCastSelected())cast(b.selected);else render()}
function pickGrid(i){if(b.busy||b.phase!=='magic')return;lastTap=null;b.selected=b.deck[i];if(b.tutorial){b.tutorialGuide={picked:true,aimed:false};giftaleFunnelMark('tutorial_spell')}render()}
function moveGrid(dx,dy){if(resolveMove(b,dx,dy)){if(b.tutorial){b.tutorialGuide={};giftaleFunnelMark('tutorial_move')}giftaleAudio.effect('move');lastTap=null;render()}}
function skipMove(){if(b.busy||b.phase!=='move')return;b.moveOrigin={...b.pos};b.phase='magic';if(b.tutorial){b.tutorialGuide={};giftaleFunnelMark('tutorial_skip_move')}render()}
function undoMove(){if(b.busy||b.phase!=='magic')return;b.pos=b.moveOrigin||b.pos;b.phase='move';lastTap=null;render()}
function nextStairs(){if(b.busy||b.done||b.phase!=='stairs')return;b.floor++;floor();b.log.unshift('次の階層へ進んだ');render()}
function magicGenerateAmount(){if((b.mpRests||0)>=3)return 0;return Math.min(Math.max(0,battleChar().mp-b.mp),Math.round(battleChar().mp*.15))}
function magicGenerate(){if(!b||b.busy||b.done||b.phase!=='move'||b.hp<=0||b.party?.[b.actor]?.acted)return;let amount=magicGenerateAmount();if(amount<=0)return;styleAction(battleChar(),b,'mana');achievementAdd(battleChar(),'manaGenerationActions');achievementAdd(battleChar(),'naturalMpRestored',amount);b.mp+=amount;b.mpRests=(b.mpRests||0)+1;consumeActionBuffs(b.effects,actionBuffSnapshot(b.effects));b.log.unshift((b.party?b.party[b.actor].name:giftalePlayerName(p.avatarName))+'は魔力生成でMPを'+amount+'回復した');b.turn++;if(b.party)runBattleFlow(partyFinishAction());else enemyTurn()}
function restAmount(){if((b.hpRests||0)>=3||b.phase==='magic'&&b.moveOrigin&&(b.pos.x!==b.moveOrigin.x||b.pos.y!==b.moveOrigin.y))return 0;let max=battleMaxHP(battleChar(),b);return Math.max(0,Math.min(max-b.hp,Math.round(max*.1)))}
function waitAfterMove(){if(!b||b.busy||b.done||b.phase!=='magic'||b.hp<=0||b.party?.[b.actor]?.acted)return;styleAction(battleChar(),b,'wait');b.log.unshift((b.party?b.party[b.actor].name:giftalePlayerName(p.avatarName))+'は魔法を発動せず待機した');consumeActionBuffs(b.effects,actionBuffSnapshot(b.effects));b.turn++;if(b.party)runBattleFlow(partyFinishAction());else enemyTurn()}
function waitGrid(){if(!b||b.busy||b.done||b.phase!=='move'||b.hp<=0||b.party?.[b.actor]?.acted)return;let gain=restAmount();if(gain<=0)return;styleAction(battleChar(),b,'rest');achievementAdd(battleChar(),'restActions');achievementAdd(battleChar(),'naturalHpRestored',gain);giftaleAudio.effect('heal');b.hp+=gain;if(gain>0)b.hpRests=(b.hpRests||0)+1;b.log.unshift((b.party?b.party[b.actor].name:giftalePlayerName(p.avatarName))+'は休息でHPを'+gain+'回復した');consumeActionBuffs(b.effects,actionBuffSnapshot(b.effects));b.turn++;if(b.party)runBattleFlow(partyFinishAction());else enemyTurn()}
// Read-only bestiary: never reveal resistance values not observed in battle.
var giftaleDexDialog=null,giftaleCollectionKind='monster';
function giftaleKnownResistance(id,core){
 if(p.resistanceKnowledgeVersion!==resistanceVersion)return null;
 let v=p.resistanceKnowledge?.[id]?.[core];
 if(typeof v!=='number'||!Number.isFinite(v))return null;
 let revised=flameSoldierResistance(id,core);return revised===null?v:Math.round(renewalEarlyResistance({id},revised,core)*100);
}
function giftaleDexEntries(currentOnly=false){
 let current=screen==='battle'&&b&&!b.tutorial?(b.enemies||[]):[],byId=new Map(current.map(e=>[e.id,e]));
 let ids=currentOnly?[...byId.keys()]:Object.keys(p.seen||{});
 return ids.map(id=>({id,name:byId.get(id)?.name||monsterName(id),enemy:byId.get(id),seen:p.seen?.[id]||{}}));
}
function giftaleDexResistanceRows(id){
 return '<div class="bestiary-resistances">'+learningAttributes.map(a=>{
 let v=giftaleKnownResistance(id,a.id),type=v===null?'unknown':v>100?'weak':v===100?'normal':'strong';
 return '<div class="bestiary-resistance '+type+'"><span>'+esc(a.icon)+' '+esc(a.name)+'</span><strong>'+(v===null?'???':v+'%')+'</strong></div>'
 }).join('')+'</div>';
}
function giftaleDexCard(x,open=false){
 let known=learningAttributes.filter(a=>giftaleKnownResistance(x.id,a.id)!==null).length,e=x.enemy,hp=e?.max??x.seen.hp;
 return '<details class="bestiary-card"'+(open?' open':'')+'><summary><span class="bestiary-art">'+monsterArt(x.name)+'</span><span class="bestiary-name"><strong>'+esc(x.name)+'</strong><small>討伐 '+(Number(x.seen.kills)||0)+'体 · 耐性 '+known+'/'+learningAttributes.length+'</small></span><span class="bestiary-arrow" aria-hidden="true">⌄</span></summary><div class="bestiary-card-body">'+(Number.isFinite(hp)?'<div class="bestiary-stats"><span>'+(e?'最大HP':'前回遭遇時HP')+' '+hp+'</span>'+(e?'<span>攻撃力 '+e.atk+'</span><span>射程 '+e.range+'</span>':'')+'</div>':'')+giftaleDexResistanceRows(x.id)+'</div></details>';
}
function giftaleDexContents(currentOnly=false){
 let entries=giftaleDexEntries(currentOnly);
 return '<p class="muted bestiary-note">100%＝通常、100%超＝弱点、100%未満＝耐性あり。???＝未調査。一時的な弱体効果は含みません。</p>'+(entries.length?entries.map(x=>giftaleDexCard(x,currentOnly)).join(''):'<p class="muted">まだ登録された魔物はいません。</p>');
}
function giftaleDexClose(){giftaleDexDialog?.close()}
function giftaleBattleDexOpen(){
 if(screen!=='battle'||!b||b.tutorial||b.busy||giftaleFlowActive||guideOpen||giftaleDexDialog||!document.createElement)return;
 const origin=b,owner=p,guideStep=giftaleFirstCaveGuideStep(p,b,false,giftaleFlowActive);let d=document.createElement('dialog');giftaleDexDialog=d;d.className='guide-dialog bestiary-dialog';d.setAttribute('aria-label','魔物図鑑');
 d.innerHTML='<div class="bestiary-dialog-heading"><h2>魔物図鑑</h2><button type="button" aria-label="閉じる" onclick="giftaleDexClose()">×</button></div><p class="muted">この階層の魔物 '+giftaleDexEntries(true).length+'種類</p>'+giftaleDexContents(true)+'<button type="button" onclick="giftaleDexClose()">戦闘に戻る</button>';
 d.addEventListener('close',()=>{d.remove();if(giftaleDexDialog===d)giftaleDexDialog=null;if(guideStep==='dex')giftaleFirstCaveGuideClosed('dex',origin,owner)},{once:true});document.body.append(d);d.showModal();
}
function giftaleCollectionOpen(){giftaleCollectionKind='monster';wardrobeCollectionOpen(true)}
function giftaleCollectionSwitch(kind){if(!['monster','outfit'].includes(kind))return;giftaleCollectionKind=kind;render();if(kind==='outfit'&&storeEnabled())storeRefresh().then(()=>{if(screen==='collection'&&giftaleCollectionKind==='outfit')render()})}
function giftaleCollectionPage(){
 return '<div class="collection-heading"><h2>図鑑</h2>'+btn('戻る','wardrobeCollectionBack()')+'</div><div class="collection-tabs">'+[['monster','魔物図鑑'],['outfit','衣装図鑑']].map(([k,n])=>'<button class="'+(giftaleCollectionKind===k?'chosen':'')+'" aria-pressed="'+(giftaleCollectionKind===k)+'" onclick="giftaleCollectionSwitch(\''+k+'\')">'+n+'</button>').join('')+'</div>'+(giftaleCollectionKind==='monster'?'<p class="muted">遭遇済み '+giftaleDexEntries().length+'種類</p>'+giftaleDexContents():wardrobeCollectionPage(true));
}

function showBattleLog(){if(!document.createElement)return;const origin=b,owner=p,guideStep=giftaleFirstCaveGuideStep(p,b,false,giftaleFlowActive);let d=document.createElement('dialog');d.className='guide-dialog';d.innerHTML='<h2>戦闘ログ</h2><div style="max-height:55dvh;overflow:auto;white-space:pre-line">'+esc(b.log.join('\n'))+'</div><button class="primary" onclick="this.closest(\'dialog\').close()">閉じる</button>';document.body.append(d);d.addEventListener('close',()=>{d.remove();if(guideStep==='log')giftaleFirstCaveGuideClosed('log',origin,owner)},{once:true});d.showModal()}
const magicFxColors={fire:'#ff693b',water:'#45bfff',wind:'#9bf6c1',earth:'#d4a15d',thunder:'#ffe45c',blast:'#ff963c',ice:'#a4eaff',lava:'#ff472a',plant:'#79d453',light:'#fff5ad',dark:'#b483ff',poison:'#b6df45',crystal:'#9feaff',magnet:'#f58bbd',sound:'#a9baff',gravity:'#a879f5',time:'#e5cbff',space:'#b5a1ff',life:'#8bffba',void:'#c9a1ff'};
function battleCellFx(x,y){let f=b.fx;if(!f?.kind)return '';let hits=f.impacts?.filter(v=>v.x===x&&v.y===y)||[],damage=hits.filter(v=>Number.isFinite(v.damage)),heals=hits.filter(v=>v.heal>0||v.mana>0),area=f.cells?.some(v=>v.x===x&&v.y===y),source=f.source?.x===x&&f.source?.y===y,color=f.kind==='enemy'?'#ff5656':magicFxColors[f.core]||'#a4ffcf';return (area&&f.kind!=='charge'?'<span aria-hidden="true" class="cell-fx '+(f.kind==='enemy'?'enemy-fx':'magic-fx giftale-cell-art')+'" style="--fx-color:'+color+'">'+(f.kind==='magic'?giftaleFxSvg(f.core):'')+'</span>':'')+(source?'<span aria-hidden="true" class="attack-source"></span>':'')+(damage.length?'<span class="damage-fx '+(f.kind==='enemy'?'damage-enemy':'')+'">'+damage.map(h=>h.damage===0?'無効':h.damage).join(' / ')+'</span>':'')+(heals.length?'<span class="damage-fx giftale-heal-number">'+heals.map(h=>(h.heal?'HP +'+h.heal:'')+(h.mana?(h.heal?' / ':'')+'MP +'+h.mana:'')).join(' / ')+'</span>':'')}
function battleAvatar(i){let m=b.party?.[i];return !m||m.character===p?playerAvatar():m.companion?.appearance||m.character.appearance||avatarData(m.companion?.seed||m.character.learning?.seed||0)}
function battleMemberAt(x,y){if(!b.party)return b.pos.x===x&&b.pos.y===y?{i:0,hp:b.hp,acted:false}:null;let members=b.party.map((m,i)=>({...m,i,...(i===b.actor?{pos:b.pos,hp:b.hp}:{})})).filter(m=>m.pos.x===x&&m.pos.y===y);return members.find(m=>m.hp>0)||members[0]||null}
function battleAvatarMarkup(m){let active=(!b.party||m.i===b.actor)&&!b.done&&!b.busy&&['move','magic'].includes(b.phase)&&m.hp>0;return '<span class="grid-avatar '+((!b.party||b.party[m.i]?.character===p)?'hero':'ally')+(active?' active':'')+(!m.hp?' fallen':m.acted?' acted':'')+'">'+avatarSVG(battleAvatar(m.i),true)+'<span class="avatar-marker"></span>'+(!m.hp?'<span class="avatar-ko">×</span>':'')+'</span>'}
const terrainTheme=[0,1,3,4,6,5,5,7,5,6,7,5,7,7,1];
const terrainColors=['#363c38','#343a35','#393b3e','#403a37','#343d42','#39383e','#41464b','#383640'];
const terrainInk=['#778575','#70806b','#828487','#96786a','#718b96','#888391','#a1afb9','#8c82a8'];
const terrainPaths=['M5 20l-2 -4m2 4l1 -6m-1 6l4 -3M19 9l-2 -4m2 4l2 -5','M4 8q8 -7 9 1q-7 6 -9 -1M17 20q-4 -8 5 -8q4 7 -5 8M4 8l8 1M17 20l5 -8','M0 10l8 2 3 7 9 1 8 5M11 19l-4 9M20 20l3 -7 5 -3','M0 5l9 4 5 -3 4 11 10 3M18 17l-7 5 -1 6M9 9l-4 9','M2 9q6 -5 12 0t12 0M2 20q6 -5 12 0t12 0','M0 14h28M9 0v14M19 14v14','M3 7h5m-2 -2v5M17 21h7m-4 -3v6M15 5l4 4m-4 0l4 -4','M6 4v6M3 7h6M20 17v6M17 20h6'];
function terrainGround(x,y){let t=terrainTheme[b.id]??2,c=terrainColors[t];if(t===0&&(x*7+y*3)%3===0)return c;let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><path d="'+terrainPaths[t]+'" fill="none" stroke="'+terrainInk[t]+'" stroke-width="1" opacity=".65"/></svg>';return c+" url('data:image/svg+xml,"+encodeURIComponent(svg)+"') center / 100% 100% no-repeat"}
function terrainObstacle(){let id=b.id,type=[0,1,0,2,2,2,2,2,2,0,2,2,3,3,1][id]||0,shapes=['<path d="M2 13L6 5H17L22 12V20L15 23H5L2 19Z" fill="#626b66"/><path d="M6 5H17L20 10L12 13L3 12Z" fill="#a3aaa0"/>','<path d="M10 12H14V23H10Z" fill="#79583d"/><path d="M8 1H16V4H20V8H23V15H18V18H5V15H1V9H5V5H8Z" fill="#426849"/><path d="M8 3H15V6H18V10H7V13H4V9H8Z" fill="#77915c"/>','<path d="M4 4H20V21H4Z" fill="#656576"/><path d="M2 2H22V6H2ZM2 18H22V22H2Z" fill="#9293a0"/><path d="M7 6V18M12 6V18" stroke="#ffffff35" stroke-width="2"/>','<path d="M3 19L6 7L12 2L17 8L21 19L13 23Z" fill="#66618c"/><path d="M6 7L12 2L12 19L3 19Z" fill="#a49acb"/>'];return '<svg aria-label="障害物" viewBox="0 0 24 24" style="width:90%;height:90%;display:block;margin:auto" shape-rendering="crispEdges">'+shapes[type]+'</svg>'}
function giftaleBattleTrajectory(f){
 if(f?.kind!=='magic'||f.phase!=='release'||!f.source||!f.aim||!['basic','emission','area','aura','placement'].includes(f.form))return '';
 let x=f.source.x*100+50,y=f.source.y*100+50,tx=f.aim.x*100+50,ty=f.aim.y*100+50,c=magicFxColors[f.core]||'#a4ffcf',shape='';
 if(f.form==='basic'){shape='<path d="M'+x+' '+y+' L'+tx+' '+ty+'" class="release-ray"/><circle cx="'+tx+'" cy="'+ty+'" r="23" class="release-orb"/>'}
 else if(f.form==='emission'){for(let v of f.pathCells||[]){let ex=v.x*100+50,ey=v.y*100+50;shape+='<path d="M'+x+' '+y+' L'+ex+' '+ey+'" class="release-beam"/>'}}
 else if(f.form==='aura')shape='<circle cx="'+x+'" cy="'+y+'" r="96" class="release-ring"/>';
 else if(f.form==='area')shape='<circle cx="'+tx+'" cy="'+ty+'" r="62" class="release-ring"/><path d="M'+tx+' '+(ty-100)+' V'+ty+'" class="release-beam"/>';
 else shape='<circle cx="'+tx+'" cy="'+ty+'" r="49" stroke-dasharray="14 9" class="release-ring"/>';
 return '<svg aria-hidden="true" class="giftale-trajectory" viewBox="0 0 700 700" style="--trajectory:'+c+'" fill="none" stroke="currentColor">'+shape+'</svg>'
}

function giftaleFirstCaveGuideClosed(stage,origin,owner){
 if(screen!=='battle'||b!==origin||p!==owner||!giftaleFirstCaveGuideCompleteUtility(p,b,stage))return;
 save();render();
}
function giftaleInlineSpotlightPrompt(text){
 const lines=Array.isArray(text)?text:[text];
 return '<aside class="spell-spotlight-inline'+(lines.length>1?' spell-spotlight-explanation':'')+'" data-spotlight-prompt role="status">'+lines.map(line=>'<p>'+esc(line)+'</p>').join('')+'</aside>';
}
function giftaleFirstCaveGuideMarkup(s,cells,valid){
 if(!giftaleFirstCaveGuideEligible(p,b)||b.busy||giftaleFlowActive)return '';
 const target=!!(s&&valid&&calc(s)?.attack&&b.enemies.some(e=>e.hp>0&&cells.some(v=>v.x===e.x&&v.y===e.y)));
 if(giftaleFirstCaveGuideStep(p,b,target,giftaleFlowActive)!=='resistance')return '';
 return giftaleInlineSpotlightPrompt(['敵ごとに各属性への耐性が異なります。','魔法の効果範囲に敵を含めると、その属性の耐性値（攻撃倍率）が敵の頭上に表示されます。','耐性値は0%〜300%。最初は「???」で、過去にその属性で攻撃した敵は数値で表示されます。','※倍率が高いほど、その属性が弱点です。','敵を攻撃して次へ進みましょう。']);
}
function giftaleFirstCaveUtilityPrompt(){
 const step=giftaleFirstCaveGuideStep(p,b,false,giftaleFlowActive);
 if(step==='dex')return giftaleInlineSpotlightPrompt('魔物図鑑を開いてみよう！ さっきの攻撃で判明した属性倍率を確認できるよ。');
 if(step==='log')return giftaleInlineSpotlightPrompt('次は戦闘ログを開こう。与えたダメージや魔法の効果、敵の行動を振り返れるよ。');
 return '';
}
function giftaleFirstCaveSpotlightPlan(){
 if(screen!=='battle'||!giftaleFirstCaveGuideEligible(p,b)||b.busy||giftaleFlowActive)return null;
 const prompt=document.querySelector('[data-spotlight-prompt]');if(!prompt)return null;
 const badges=[...document.querySelectorAll('.battle-board [data-resistance-badge]')],step=giftaleFirstCaveGuideStep(p,b,badges.length>0,giftaleFlowActive);
 const targets=step==='resistance'?[...new Set(badges.map(el=>el.closest('button')).filter(Boolean))]:step==='dex'?[...document.querySelectorAll('.battle-utilities button[onclick="giftaleBattleDexOpen()"]')]:step==='log'?[...document.querySelectorAll('.battle-utilities button[onclick="showBattleLog()"]')]:[];
 if(step==='resistance'){const castButton=document.querySelector('.battle-actions button[onclick="cast(b.selected)"]');if(castButton&&!castButton.disabled)targets.push(castButton)}
 return targets.length?{step:'cave-'+step,targets,preferred:targets[0],key:'cave:'+step,inlinePrompt:prompt,msg:''}:null;
}
function battleStage(){let s=b.phase==='magic'?learnView(b.selected):null,cells=s?gridCells(s):[],valid=s&&validAim(s,b.aim);return '<div class="battle-stage"><div class="battle-vitals">'+battleBar('HP',b.hp,battleMaxHP(battleChar(),b),'#78bd87')+battleBar('MP',b.mp,battleChar().mp,'#78a9ef')+'</div>'+statusLine(b.effects)+'<p style="font-size:12px">'+(b.phase==='move'?'① 移動先を選択（最大 '+moveLimit(2,b.effects)+' マス）'+(b.party?'<br><span class="muted">未行動の味方をタップして操作切替</span>':''):b.phase==='stairs'?'階層クリア！':b.phase==='enemy'?(b.fx?.rangeLabel?esc(b.fx.rangeLabel)+'<br><span style="color:#ffb273">■ 射程</span>　<span style="color:#ff7777">■ 攻撃対象</span>':'敵の行動中'):'② 魔法発動')+'</p>'+(s?'<p style="font-size:12px">'+(s?esc(s.name)+' · 射程 '+rangeOf(s)+'マス':'魔法を選択')+'<br><span style="color:#83c6ff">■ 射程内</span>　<span style="color:#ffb273">■ 効果範囲</span>　<span style="color:#e5a0a0">■ 射程外の指定</span></p>':'')+'<div class="battle-board">'+Array.from({length:49},(_,i)=>{let x=i%7,y=Math.floor(i/7),e=b.enemies.find(e=>(e.hp||b.fx?.impacts?.some(v=>v.x===x&&v.y===y))&&e.x===x&&e.y===y),member=battleMemberAt(x,y),hit=cells.some(v=>v.x===x&&v.y===y),f=b.fields.find(v=>v.x===x&&v.y===y);let color=b.phase==='enemy'&&b.fx?.rangeCells?.length&&b.fx.cells?.some(v=>v.x===x&&v.y===y)?'#a83e3e':blocked(x,y)?terrainGround(x,y):b.enemies.some(e=>e.hp&&e.warning?.some(v=>v.x===x&&v.y===y))?'#a83e3e':b.phase==='enemy'&&b.fx?.rangeCells?.some(v=>v.x===x&&v.y===y)?'#996139':b.phase==='move'&&playerReach(b).some(v=>v.x===x&&v.y===y)?'#356d50':hit?(valid?'#996139':'#754444'):s&&validAim(s,{x,y})?'#285b82':terrainGround(x,y);return '<button '+(b.tutorial?'data-tutorial-cell="'+x+','+y+'" aria-label="'+(x+1)+'列 '+(y+1)+'行'+(color==='#356d50'?' 移動可能':s&&validAim(s,{x,y})?' 射程内':'')+'" ':'')+'style="min-width:0;min-height:0;aspect-ratio:1;padding:0;position:relative;background:'+color+';border:'+((b.phase==='enemy'&&b.fx?.source?.x===x&&b.fx?.source?.y===y||s&&b.aim.x===x&&b.aim.y===y)?'2px solid gold':'1px solid '+({'#356d50':'#74b18a','#285b82':'#6d9ebf','#996139':'#e1a16b','#754444':'#c17c7c','#a83e3e':'#e28181'}[color]||'#65676b'))+'" onclick="aimGrid('+x+','+y+')">'+(member&&member.hp?'<span class="giftale-unit'+giftaleImpactClass(b.fx,x,y,e,member)+'">'+battleAvatarMarkup(member)+'</span>':e?'<span class="giftale-unit'+giftaleImpactClass(b.fx,x,y,e,member)+'">'+monsterArt(e.name,enemyNumber(e)-1)+'</span>'+(s&&valid&&hit&&e.hp&&!b.busy&&learningPerformance(battleChar().learning,learningEffectiveSpell(battleChar().learning,b.selected),battleChar()).attack?resistanceBadge(e,s):'<span class="enemy-number">'+enemyNumber(e)+'</span>')+'<small style="position:absolute;bottom:0;left:0;font-size:9px;background:#26303dcc;color:white;border-radius:2px">'+e.hp+'</small>':member?'<span class="giftale-unit'+giftaleImpactClass(b.fx,x,y,e,member)+'">'+battleAvatarMarkup(member)+'</span>':f?(f.kind==='wall'?'🧱'+f.hp:'🔥'):blocked(x,y)?terrainObstacle():'')+battleCellFx(x,y)+'</button>'}).join('')+giftaleBattleTrajectory(b.fx)+'</div>'+giftaleFirstCaveGuideMarkup(s,cells,valid)+enemyCards()+(b.done?'':b.phase==='stairs'?'<button class="stairs-next" onclick="nextStairs()">次の階層へ</button>':b.phase==='move'?'<div class="battle-controls phase-actions move-phase-actions">'+btn('移動しない','skipMove()')+btn('待機（HP +'+restAmount()+' / 残'+(3-(b.hpRests||0))+'回）','waitGrid()',b.busy||restAmount()<=0)+btn('魔力生成（MP +'+magicGenerateAmount()+' / 残'+(3-(b.mpRests||0))+'回）','magicGenerate()',b.busy||magicGenerateAmount()<=0)+'</div>':b.phase==='magic'?'<div class="battle-actions phase-actions">'+btn('魔法発動','cast(b.selected)',!canCastSelected())+btn('待機','waitAfterMove()',b.busy)+btn('移動取消','undoMove()')+'</div>':'')+'</div>'}
let battleSpeed=Number(localStorage.getItem('rpg-battle-speed'))||1;
function setBattleSpeed(v){battleSpeed=v;localStorage.setItem('rpg-battle-speed',String(v));document.documentElement.style.setProperty('--battle-speed',String(v));render()}
function speedControl(){return '<select aria-label="戦闘速度" onchange="setBattleSpeed(Number(this.value))">'+[.75,1,2,3].map(v=>'<option value="'+v+'" '+(v===battleSpeed?'selected':'')+'>×'+v+'</option>').join('')+'</select>'}
function waitBattle(fn,ms){setTimeout(fn,ms/battleSpeed)}
function applyEffect(c,targets,cells=gridCells(spellById(p,b.selected))){return applyBattleEffect(p,b,c,targets,cells,()=>gridCells(spellById(p,b.selected)),blocked,occupied)}
function gainMana(amount){return gainBattleMana(p,b,amount)}
function awardBattleKill(e){giftaleAudio.effect('kill');if(b.tutorial)return;let idx=b.enemies.indexOf(e),size=b.enemies.length,base=Math.round(rewards[D[b.id][1]-1]*(D[b.id][2].length===1?1:D[b.id][2].length===2?[.4,.6][b.floor]:[.2,.3,.5][b.floor]));p.seen[e.id].kills++;achievementAdd(p,'partyKills');achievementAdd(p,'partyKills:'+e.id);xp(Math.floor(base*(idx+1)/size)-Math.floor(base*idx/size))}
function tickEffects(){return tickBattleEffects(p,b,awardBattleKill,effectName)}
function rememberEnemyResistance(e,core,res){if(b.tutorial)return;if(p.resistanceKnowledgeVersion!==resistanceVersion){p.resistanceKnowledge={};p.resistanceKnowledgeVersion=resistanceVersion}let book=p.resistanceKnowledge??={};(book[e.id]??={})[core]=Math.round(res*100);giftaleFirstCaveGuideHit(p,b)}
function resistanceBadge(e,s){let v=giftaleKnownResistance(e.id,s.core),known=Number.isFinite(v);if(known&&v<=100){let floor=e.effects?.voidWeak?.q||0;if(s.core==='void'){let c=learningPerformance(battleChar().learning,learningEffectiveSpell(battleChar().learning,s.id),battleChar());floor=Math.max(floor,c.special.floor||0)}v=Math.max(v,Math.round(floor*100))}let color=!known?'#ddd':v>100?'#ffb65b':v===100?'#fff':v===0?'#aaa':'#82c4ff';return '<span data-resistance-badge style="position:absolute;top:1px;left:1px;right:1px;z-index:3;box-sizing:border-box;max-width:100%;overflow:hidden;white-space:nowrap;text-align:center;font-size:clamp(9px,2.8vw,13px);line-height:1.15;font-weight:800;background:#141817ed;color:'+color+';border-radius:3px;pointer-events:none">'+(known?v+'%':'???')+'</span>'}
function battleApi(){return {tick:tickEffects,awardKill:awardBattleKill,end,floor,save,calc,discover,applyEffect,xp,rememberResistance:rememberEnemyResistance}}
function runBattleFlow(iterator){if(giftaleFlowActive)return;giftaleFlowActive=true;document.documentElement.style.setProperty('--battle-speed',String(battleSpeed));function step(){let r=iterator.next();if(r.done){giftaleFlowActive=false;let titles=p.giftaleIntro==='done'?titleDiscover():[];save();friendDrain();if(titles.length)giftaleCelebration('称号獲得！',titles);if(screen==='battle'&&['dex','log'].includes(giftaleFirstCaveGuideStep(p,b,false,false)))render();showNextGuide();return}render();if(r.value)waitBattle(step,r.value);else step()}step()}
function enemyTurn(){runBattleFlow(enemyPhase(p,b,battleApi()))}
function cast(i){if(!b||b.busy||b.done||b.phase!=='magic'||i!==b.selected||!canCastSelected())return;let {s,c}=learningBattlePreview(battleChar(),b,i);if(c.effect==='dash'&&s.form!=='basic'){giftaleTeleportDialog(i);return}if(b.tutorial)giftaleIntroCastMark();runBattleFlow(b.party?partyCast(i):learningPlayerCast(p,b,i,battleApi()))}


function go(s){if(friendBusy||storeBusy||giftaleResetting)return;if(!friendEnabled()&&['friends','friendLend','friendWardrobe'].includes(s))return;if(s==='debug'&&!MVP_DEBUG)return;if(s!=='lab'&&s!=='companionTune')giftaleTuneReturn='';if(b&&!b.done&&screen==='battle'){return}if(s==='book'&&partyManagementUnlocked()){let c=managementOwner();if(c!==p){companionAppearanceDraft=null;companionManageMagic(roster().indexOf(c));return}}recruitChapter=0;companionAppearanceDraft=null;if(['appearance','companionAppearance','friendWardrobe'].includes(s))wardrobeTab=9;screen=s;render()}
function selectAttr(i,v){while(draft.attrs.length<=i)draft.attrs.push(-1);draft.attrs[i]=+v;draft.effect='';if(v>=0)for(let j=1;j<draft.attrs.length;j++)if(j!==i&&draft.attrs[j]===+v)draft.attrs[j]=-1;while(draft.attrs.length>1&&draft.attrs.at(-1)<0)draft.attrs.pop();result=null;render()}
function setFrame(k,v){draft[k]=+v;result=null;render()}
function test(){result=calc(draft,count);achievementAdd(p,result?'researchSuccess':'researchFailure');if(result)discover(draft,result,count,p.level);p.history.unshift({s:JSON.parse(JSON.stringify(draft)),r:result,effect:result?effectDetail(result):'',message:result?null:evaluate(draft,count).message,n:count,level:p.level});p.history=p.history.slice(0,100);save();render();showResearchResult()}
const singleNames=[['ファイアボール','ファイアアロー','フレイムランス','ブレイズ','インフェルノ'],['ウォーターボール','アクアアロー','アクアランス','ハイドロブラスト','アビスキャノン'],['ウィンドカッター','エアスラッシュ','ゲイルランス','ストームエッジ','テンペスト'],['ストーンバレット','ロックアロー','アースランス','グランドクラッシュ','ガイアブレイカー'],['スパーク','サンダーボルト','ライトニング','プラズマレイ','ヴォルテックス']];
const areaNames=[['フレイムウェーブ','フレイムバースト','ファイアストーム','ブレイズノヴァ','ヘルフレア'],['アクアミスト','アクアウェーブ','タイダルウェーブ','メイルシュトローム','デリュージュ'],['ガスト','ウィンドバースト','サイクロン','トルネード','ハリケーン'],['ロックフォール','アースウェーブ','グランドシェイク','アースクエイク','カタストロフ'],['スタティック','サンダーバースト','サンダーレイン','ライトニングストーム','ケラウノス']];
const prefixes={'01':'スチーム','02':'ブラスト','03':'マグマ','04':'ルミナス','12':'フロスト','13':'ヴァイン','14':'ミスト','23':'サンド','24':'ストーム','34':'マグネト','012':'ヒート','013':'ライフ','014':'プラズマ','023':'アッシュ','024':'ソーラー','034':'メタル','123':'クリスタル','124':'ブリザード','134':'ヴェノム','234':'グラビティ'};
function autoName(s){if(s.core)return coreName(s.core)+'・'+shapes[shapeOf(s)];if(roleOf(s))return name(attrKey(s))+'・'+roles[roleOf(s)]+'・'+shapes[shapeOf(s)];if(s.effect)return (prefixes[attrKey(s)]||name(attrKey(s)))+'・'+effectName(s.effect)+(s.f?'撃':'');let c=calc(s),k=attrKey(s),area=(s.f===2),base=c?c.base:0,rank=[30,60,100,150].filter(x=>base>=x).length;return k.length===1?(area?areaNames:singleNames)[+k][rank]:(prefixes[k]||name(k))+(area?['ウェーブ','バースト','ストーム','ノヴァ','カタクリズム']:['ボール','アロー','ランス','ブラスト','カノン'])[rank]}
function discover(s,c,n,level,source='研究'){let id=spellKey(s),i=p.spells.findIndex(x=>!x.legacy&&spellKey(x)===id);if(i<0){i=p.spells.length;p.spells.push({...JSON.parse(JSON.stringify(s)),name:autoName(s),events:[]})}ensureSpellIds(p);let x=p.spells[i];x.events??=[];if(c)x.events.push({level,d:c.d,mp:c.mp,u:c.u,n,source,effect:effectDetail(c)});return i}
let bookAttr='all';
let bookMode='saved',bookQuery='',bookSort='new',bookShape='all',bookPage=0;
function initLibrary(p){p.library??=[...p.deck];p.favorites??=[]}
function toggleLibrary(i){let s=p.spells[i];if(!s)return;initLibrary(p);if(p.library.includes(s.id)){p.library=p.library.filter(x=>x!==s.id);p.deck=p.deck.filter(x=>x!==s.id)}else p.library.push(s.id);save();render()}
function favoriteSpell(i){let id=p.spells[i]?.id;if(!id)return;p.favorites=p.favorites.includes(id)?p.favorites.filter(x=>x!==id):[...p.favorites,id];save();render()}
function renameSpell(i){let s=p.spells[i];if(!s)return;let n=prompt('魔法の名前',s.name);if(n!==null&&n.trim()){s.name=n.trim().slice(0,60);save();render()}}
function reuseSpell(i){let s=p.spells[i];if(!s)return;draft=JSON.parse(JSON.stringify(s));for(let k of ['id','name','events','legacy'])delete draft[k];result=null;labTab='develop';labStep='core';if(directional(draft))draft.range=1;go('lab')}
function bookFilter(k,v){if(k==='mode')bookMode=v;if(k==='attr')bookAttr=v;if(k==='query')bookQuery=v;if(k==='sort')bookSort=v;if(k==='shape')bookShape=v;bookPage=0;render()}
let historyPage=0,labTab='develop',labStep='core',dungeonPage=0;
function setLabTab(v){labTab=v;render()}
function setLabStep(v){labStep=v;render()}
function showResearchResult(){if(!document.createElement)return;let d=document.createElement('dialog');d.className='guide-dialog';let i=researchIndex(draft);d.innerHTML='<h2>'+(result?'発動成功':'発動失敗')+'</h2>'+(result?circle(draft)+'<p>威力 '+result.d+' / MP '+result.mp+'</p>'+effectDetail(result)+libraryAddButton(i):'<p>'+esc(p.history[0].message)+'</p>')+'<button class="primary" onclick="this.closest(\'dialog\').close()">閉じる</button>';document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal()}

function addToLibrary(i){let s=p.spells[i];if(!s||s.legacy)return;initLibrary(p);if(!p.library.includes(s.id)){p.library.push(s.id);save()}render();if(typeof document.querySelectorAll==='function')for(let button of document.querySelectorAll('dialog button'))if(button.getAttribute('onclick')==='addToLibrary('+i+')'){button.textContent='魔法書に追加済み';button.disabled=true}}
function libraryAddButton(i){initLibrary(p);let s=p.spells[i];return s&&!s.legacy?btn(p.library.includes(s.id)?'魔法書に追加済み':'魔法書に追加','addToLibrary('+i+')',p.library.includes(s.id)):''}
function researchIndex(s){return p.spells.findIndex(x=>!x.legacy&&spellKey(x)===spellKey(s))}
function historicalEffect(s,e){if(typeof e.effect==='string')return e.effect;let h=p.history.find(h=>h.r&&h.level===e.level&&h.r.d===e.d&&h.r.mp===e.mp&&spellKey(h.s)===spellKey(s));if(h&&typeof h.effect==='string')return h.effect;if(h?.r?.e||standardCalc(s)?.e)return '<p class="muted">効果量の記録なし（再研究で記録）</p>';return ''}
function researchHistoryPanel(){let rows=p.spells.map((s,i)=>({s,i})).filter(x=>!x.s.legacy&&x.s.events?.some(e=>e.source.includes('研究'))).reverse(),pages=Math.max(1,Math.ceil(rows.length/3));historyPage=Math.max(0,Math.min(historyPage,pages-1));return panel('<h2>研究履歴</h2><p>発動成功 '+rows.length+'種類 / '+(historyPage+1)+' / '+pages+'ページ</p>'+btn('前へ','historyPage--;render()',historyPage===0)+btn('次へ','historyPage++;render()',historyPage+1>=pages)+rows.slice(historyPage*3,historyPage*3+3).map(({s,i})=>{let e=s.events.filter(e=>e.source.includes('研究')).at(-1);return '<div style="border-top:1px solid #b9a98a;padding:8px 0"><strong>'+esc(s.name)+'</strong><p>'+coreName(attrKey(s))+' / '+shapes[shapeOf(s)]+' / 射程 '+rangeOf(s)+'<br>研究時 Lv.'+e.level+' / 威力 '+e.d+' / MP '+e.mp+'</p>'+historicalEffect(s,e)+libraryAddButton(i)+btn('再研究','reuseSpell('+i+')')+'</div>'}).join('')+'<details><summary>最近の失敗記録</summary>'+p.history.filter(h=>!h.r).map(h=>'<p>'+esc(coreName(attrKey(h.s)))+' / '+esc(h.message||'発動失敗')+'</p>').join('')+'</details>')}

function libraryPanel(){initLibrary(p);let head=panel('<h2>魔法書</h2><p>登録 '+p.library.length+'種 / 発見 '+p.spells.length+'種</p>'+choices('表示',[['saved','登録魔法'],['deck','装備魔法']],bookMode,k=>"bookFilter('mode','"+k+"')"));if(bookMode==='deck')return head+panel('<h2>魔法書</h2><p>発見済み '+p.spells.length+'種</p><h3>冒険用デッキ '+p.deck.length+'/6</h3><p class="muted">威力は1体あたり。範囲は魔法陣の形状に従います。</p><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">'+Array.from({length:6},(_,j)=>{let s=spellById(p,p.deck[j]),i=p.spells.indexOf(s),c=s?standardCalc(s):null;return s?'<div style="border:1px solid #b9a98a;border-radius:8px;padding:6px;text-align:center">'+circle(s)+'<small>'+esc(s.name)+'</small><p style="font-size:12px;margin:4px 0">'+(shapes[shapeOf(s)])+'<br>'+(c?'威力 '+c.d+' / MP '+c.mp+effectDetail(c):'発動不可')+'</p><div>'+btn('解除','equip('+i+')')+'</div>'+btn('←','moveDeck('+j+',-1)',j===0)+btn('→','moveDeck('+j+',1)',j===p.deck.length-1)+'</div>':'<div style="border:1px dashed #b9a98a;padding:12px;text-align:center">空き枠</div>'}).join('')+'</div>');let tabs=[['all','すべて'],...new Set(p.spells.map(attrKey))].map(k=>Array.isArray(k)?k:[k,coreName(k)]);let q=bookQuery.toLowerCase();let rows=p.spells.map((s,i)=>({s,i,c:standardCalc(s)})).filter(({s,c})=>p.library.includes(s.id)&&(bookAttr==='all'||attrKey(s)===bookAttr)&&(bookShape==='all'||String(shapeOf(s))===bookShape)&&(!q||[s.name,coreName(attrKey(s)),shapes[shapeOf(s)],c?.e?effectName(c.e):''].join(' ').toLowerCase().includes(q))&&(bookSort!=='favorite'||p.favorites.includes(s.id)));let score=x=>bookSort==='damage'?(x.c?.d??-1):bookSort==='mp'?-(x.c?.mp??Infinity):bookSort==='efficiency'?(x.c?.d??0)/Math.max(1,x.c?.mp??1):bookSort==='uses'?(p.spellUses[spellKey(x.s)]||0):bookSort==='range'?rangeOf(x.s):x.i;rows.sort((a,b)=>score(b)-score(a));let pages=Math.max(1,Math.ceil(rows.length/20));bookPage=Math.min(bookPage,pages-1);return head+panel('<input aria-label="魔法検索" placeholder="魔法名・属性・効果" value="'+esc(bookQuery)+'" onchange="bookFilter(\'query\',this.value)">'+choices('属性・術式',tabs,bookAttr,k=>"bookFilter('attr','"+k+"')")+'<label>形状 <select onchange="bookFilter(\'shape\',this.value)">'+[['all','すべて'],...shapes.map((x,i)=>[String(i),x])].map(([k,v])=>'<option value="'+k+'" '+(bookShape===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><label>並べ替え <select onchange="bookFilter(\'sort\',this.value)">'+[['new','新しい順'],['damage','威力順'],['mp','消費MPが少ない順'],['efficiency','ダメージ/MP順'],['uses','使用回数順'],['range','射程順'],['favorite','お気に入りのみ']].map(([k,v])=>'<option value="'+k+'" '+(bookSort===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label><p>'+rows.length+'件 / '+(bookPage+1)+' / '+pages+'ページ</p>'+btn('前へ','bookPage--;render()',bookPage===0)+btn('次へ','bookPage++;render()',bookPage+1>=pages))+rows.slice(bookPage*20,bookPage*20+20).map(({s,i,c})=>{let saved=p.library.includes(s.id),eq=p.deck.includes(s.id);return panel('<strong>'+esc(s.name)+'</strong><p>'+coreName(attrKey(s))+' / '+shapes[shapeOf(s)]+' / 射程 '+rangeOf(s)+'</p><p>'+(c?'威力 '+c.d+' / MP '+c.mp+effectDetail(c):'発動不可')+'</p>'+btn(saved?'魔法書から外す':'魔法書に登録','toggleLibrary('+i+')')+btn(p.favorites.includes(s.id)?'★':'☆','favoriteSpell('+i+')')+btn('名前変更','renameSpell('+i+')')+btn('再研究','reuseSpell('+i+')')+(saved?btn(eq?'装備解除':'装備','equip('+i+')',!eq&&(!c||p.deck.length>=6)):'')+'<details><summary>発動履歴 '+(s.events||[]).length+'件</summary>'+(s.events||[]).slice().reverse().slice(0,30).map(e=>'<p>Lv.'+e.level+' / 威力 '+e.d+' / MP '+e.mp+'</p>'+historicalEffect(s,e)).join('')+'</details>')}).join('')}

function equip(i){if(screen!=='book')return;let id=p.spells[i]?.id;if(!id)return;initLibrary(p);if(!p.library.includes(id))return;if(p.deck.includes(id))p.deck=p.deck.filter(x=>x!==id);else if(p.deck.length<6&&calc(p.spells[i]))p.deck.push(id);save();render()}
function moveDeck(i,delta){if(screen!=='book')return;let j=i+delta;if(j<0||j>=p.deck.length)return;[p.deck[i],p.deck[j]]=[p.deck[j],p.deck[i]];save();render()}
function migrateBook(){if(p.bookVersion===1)return;let old=p.spells.slice();p.spells=[];for(let h of [...p.history].reverse())if(h.r)discover(h.s,h.r,h.n,h.level,'旧研究');p.deck=[];for(let x of old){let i=discover(x,null,1,p.level);if(p.deck.length<6&&!p.deck.includes(p.spells[i].id)&&calc(p.spells[i]))p.deck.push(p.spells[i].id)}p.bookVersion=1;save()}
migrateBook();
if(Object.values(accountSave.characters).some(c=>c.progress.baseGrowthVersion!==3)){const old=localStorage.getItem(ACCOUNT_SAVE_KEY);if(old&&!localStorage.getItem(ACCOUNT_SAVE_KEY+'-pre-growth-v3'))localStorage.setItem(ACCOUNT_SAVE_KEY+'-pre-growth-v3',old);for(let c of Object.values(accountSave.characters))migrateBaseStats(c.progress)}learningInitCharacter(p);for(let c of Object.values(accountSave.characters))retireEffectBuff(c.progress);save();
function frameShape(i,r){let c=180;if(i===1)return '<circle cx="180" cy="180" r="'+r+'"/>';let n=i===0?3:i===4?10:4,pts=[];for(let j=0;j<n;j++){let angle=-Math.PI/2+j*2*Math.PI/n+(i===3?Math.PI/4:0),q=i===4&&j%2?r*.65:r;pts.push((c+q*Math.cos(angle))+','+(c+q*Math.sin(angle)))}return '<polygon points="'+pts.join(' ')+'"/>'}
function circle(s){let a=attrParts(s).fusion,pos=a.length===1?[[180,180]]:a.length===2?[[150,180],[210,180]]:[[180,146],[148,207],[212,207]],m=(s.mods||[]).flatMap((v,i)=>Array(Math.abs(v)).fill((v<0?'−':'')+upgradeIcons[i]));return '<svg viewBox="0 0 360 360"><g fill="none" stroke="#89754e"><circle cx="180" cy="180" r="170"/><circle cx="180" cy="180" r="125"/><circle cx="180" cy="180" r="78"/></g><g text-anchor="middle" dominant-baseline="central">'+(s.core?'<text x="180" y="180" font-size="64">'+coreIcon(s.core)+'</text>':a.map((v,i)=>'<text x="'+pos[i][0]+'" y="'+pos[i][1]+'" font-size="42">'+icons[v]+'</text>').join(''))+'<text x="180" y="78" font-size="24">'+['','⚔️','💫'][s.f]+'</text><text x="180" y="282" font-size="18">'+esc(effectName(s.effect||''))+'</text>'+m.map((v,i)=>'<text x="'+(180+150*Math.cos(i*2*Math.PI/m.length))+'" y="'+(180+150*Math.sin(i*2*Math.PI/m.length))+'" font-size="20">'+v+'</text>').join('')+'</g></svg>'}
function changeMod(i,d){draft.mods[i]=Math.max(i===2?0:i===4?-2:-4,Math.min(4,draft.mods[i]+d));result=null;render()}
function chooseEffect(e){draft.effect=e;result=null;render()}
function labPanel(){let k=attrKey(draft),a=choices('魔法核',[['','属性'],...arts.filter(x=>p.level>=x[3]&&(guaranteed.includes(x[0])||p.arts.includes(x[0]))).map(x=>['@'+x[0],artIcons[x[0]]+' '+x[1]])],draft.core||'',v=>"chooseCore('"+v+"')");if(!draft.core){a+=choices('属性',A.map((x,i)=>[i,icons[i]+x]),draft.attrs[0],i=>'selectAttr(0,'+i+')');for(let i=1;i<=(p.level>=10?2:p.level>=3?1:0);i++)a+=choices('追加属性 '+i,[[-1,'なし'],...A.map((x,j)=>[j,icons[j]+x]).filter(([j])=>!draft.attrs.some((v,l)=>l!==i&&v===j))],draft.attrs[i]??-1,j=>'selectAttr('+i+','+j+')')}
let coreControls=a;a=choices('効果形状',shapes.map((v,i)=>[i,v]).filter(([i])=>p.level>=shapeLevels[i]),shapeOf(draft),i=>"setGridDraft('shape',"+i+")")+choices('射程',(directional(draft)?[1]:[0,1,2,3,4,5,6]).map(i=>[i,i+'マス']),rangeOf(draft),i=>"setGridDraft('range',"+i+")");let geometryControls=a;let e=draft.core?artFor(k)[0]:innate[k];a=upgrades.map((x,i)=>i===3||p.level<modLevels[i]||i===2&&shapeOf(draft)===0||i===4&&(!e||instant.includes(e))||i===0&&draft.core&&binary.includes(e)?'':'<p>'+(i===1&&draft.core&&['mana','manaregen'].includes(e)?'最大HP消費効率':x)+' '+btn('−','changeMod('+i+',-1)')+' '+draft.mods[i]+' '+btn('＋','changeMod('+i+',1)')+'</p>').join('');let modsControls=a;return panel('<div class="lab-preview">'+circle(draft)+shapePreview(draft)+'</div>'+choices('設定',[['core','魔法核'],['geometry','形状・射程'],['mods','強化・調整']],labStep,v=>"setLabStep('"+v+"')")+'<div class="lab-settings">'+(labStep==='core'?coreControls:labStep==='geometry'?geometryControls:modsControls||'<p>レベルアップで解放されます。</p>')+'</div><div class="lab-footer">'+btn('発動実験','test()')+(result?btn('実験結果','showResearchResult()'):'')+'</div>')}
function appraisal(){return panel('<h2>資質鑑定</h2><p>二重属性：'+(p.level>=3?p.active.filter(k=>k.length===2).map(name).join('、'):'Lv.3で鑑定')+'</p><p>三重属性：'+(p.level>=10?p.active.filter(k=>k.length===3).map(name).join('、')||'なし':'Lv.10で鑑定')+'</p><p>特殊術式：'+(p.level>=5?p.arts.filter(e=>p.level>=arts.find(a=>a[0]===e)[3]).map(effectName).join('、'):'Lv.5で鑑定')+'</p>')}
function choices(label,arr,v,action){return '<div style="margin:14px 0"><strong>'+label+'</strong><div class="row" style="margin-top:7px">'+arr.map(([k,t])=>'<button type="button" aria-pressed="'+(k===v)+'" class="'+(k===v?'primary':'')+'" onclick="'+action(k)+'">'+t+'</button>').join('')+'</div></div>'}
const panel=x=>'<section class="panel">'+x+'</section>', btn=(s,fn,disabled=false)=>'<button '+(disabled?'disabled ':'')+'onclick="'+fn+'">'+s+'</button>', options=(arr,v)=>arr.map(([k,s])=>'<option value="'+k+'" '+(k==v?'selected':'')+'>'+s+'</option>').join('');
// MVP only: disable this flag to remove the developer screen and its entry point.
let MVP_DEBUG=false;
async function giftaleRefreshDeveloperAccess(){
 const before=MVP_DEBUG;MVP_DEBUG=false;
 if((giftaleProduction||['develop.rpg-7gh.pages.dev','develop.giftale.games'].includes(location.hostname))&&giftaleCloudClient&&giftaleCloudUser&&!giftaleCloudConflict){
  const user=giftaleCloudUser;try{let q=await giftaleCloudClient.rpc('giftale_dev_allowed');MVP_DEBUG=!q.error&&q.data===true&&giftaleCloudUser===user&&!giftaleCloudConflict}catch{}
 }
 if(before!==MVP_DEBUG&&(screen==='home'||screen==='debug')){if(!MVP_DEBUG&&screen==='debug')screen='home';render()}
}
async function giftaleRetryDeveloperAccess(){if(!giftaleCloudReady||giftaleCloudConflict){alert('クラウド同期またはGoogle連携を確認してください。');return}await giftaleRefreshDeveloperAccess();if(!MVP_DEBUG)alert('このアカウントには開発者権限がありません。');else go('debug')}
async function resetGame(){if(!MVP_DEBUG||screen!=='debug'||giftaleResetting)return;if(!giftaleCloudReady||giftaleCloudConflict||giftaleCloudBusy){alert('クラウド同期完了後に再試行してください。');return}if(!confirm('現在の環境（'+(giftaleProduction?'本番':'開発')+'）のキャラクターと抽選結果をクラウド・端末から削除します。Google連携・フレンド関係は残ります。よろしいですか？'))return;giftaleResetting=true;clearTimeout(giftaleCloudTimer);try{let q=await giftaleCloudClient.rpc('giftale_dev_reset',{expected_revision:giftaleCloudRevision});if(q.error||q.data!==true)throw Error(q.error?.message||'初期化失敗');giftaleCloudReady=false;giftaleCloudConflict=true;for(let i=localStorage.length-1;i>=0;i--){let k=localStorage.key(i);if(k&&(k.startsWith(ACCOUNT_SAVE_KEY)||k.startsWith(LEGACY_SAVE_KEY)||k.startsWith('rpg-')||k==='giftale-dev-cloud-marker'))localStorage.removeItem(k)}sessionStorage.removeItem('giftale-oauth-restore');location.reload()}catch(e){giftaleResetting=false;giftaleCloudSchedule();alert('初期化できません：'+e.message)}}
function debugPanel(){
const table=(headers,rows)=>'<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px;text-align:center"><thead><tr>'+headers.map(x=>'<th style="padding:5px;border-bottom:1px solid #b9a98a">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td style="padding:6px 3px;border-bottom:1px solid #ddd">'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
let sum=p.g.reduce((a,b)=>a+b,0),growth=p.g.map((x,i)=>[['HP','MP','魔力','防御力'][i],(100*x/sum).toFixed(1)+'%', (12*x/sum).toFixed(2)]);
let h=panel('<h2>開発者情報（MVP専用）</h2><p>本番では非公開となる内部数値です。閲覧専用。</p>'+btn('ホームへ',"go('home')")+'<p style="color:#b65b50">初期化すると現在のセーブデータは復元できません。</p>'+btn('データ削除＆新規抽選','resetGame()')+'<p>Lv.'+p.level+' / HP '+p.hp+' / MP '+p.mp+' / 魔力 '+p.power+'</p>');
h+=panel('<h3>成長傾向</h3>'+table(['能力','配分確率','Lv毎の期待増加'],growth)+'<p class="muted">毎レベル9ポイントを確率に従って配分。</p>');
for(let tier of [1,2,3]){let ks=keys.filter(k=>k.length===tier);h+=panel('<h3>'+['','基本属性','二重属性','三重属性'][tier]+'</h3>'+table(['属性','発動','効果強度','空間展開','射程','MP効率'],ks.map(k=>[name(k),p.active.includes(k)?'○':'×',...p.t[k].map(v=>'<span style="font-weight:'+(v>=90?'bold':'normal')+';color:'+(v>=90?'#21744a':v<30?'#a34b36':'inherit')+'">'+v+'</span>')])));}
h+=panel('<h3>個別術式適性</h3><p>※MP回復・魔力再生は最大HP消費効率</p>'+table(['術式','発動','効果強度','空間展開','射程','消費効率※'],arts.map(a=>[a[1],guaranteed.includes(a[0])||p.arts.includes(a[0])?'○':'×',...p.t['@'+a[0]]])));
h+=panel('<h3>属性熟練度</h3>'+table(['属性','使用回数','倍率'],p.active.map(k=>{let u=p.uses[k]||0;return [name(k),u,(1+.5*u/(u+50)).toFixed(3)+'倍']})));
h+=panel('<h3>個別魔法熟練度</h3>'+table(['魔法','使用回数','倍率'],p.spells.map(s=>{let u=p.spellUses[spellKey(s)]||0;return [esc(s.name),u,(1+.5*u/(u+50)).toFixed(3)+'倍']})));
return h}
const helpText={
  inbox:['運営からのお知らせを確認できます。','読むと未読件数が減ります。','プレゼント付きのお知らせは、Google連携後に受け取れます。','受取済みの衣装やテーマは対応する設定画面で使用できます。'],
  shop:['衣装やテーマを商品ごとに直接入手できます。','現在は開発用のテスト購入で、決済は発生しません。','購入にはGoogle連携が必要です。','入手済みの商品は着せ替えやゲームテーマ設定で使用できます。','商品によって戦闘能力は変化しません。'],
  "home": [
    "魔法書で習得した魔法を最大6種類装備できます。",
    "探索で経験値を獲得すると、レベルアップや新たな魔法の習得につながります。",
    "着せ替え・名前から主人公の見た目や名前を変更できます。",
    ...(friendEnabled()?["フレンドはGoogle連携後に利用できます（利用可能な環境のみ）。"]:[]),
    "アカウント連携でGoogle連携やデータ引き継ぎを行えます。"
  ],
  "book": [
    "冒険に持ち込む魔法は最大6種類です。",
    "装備解除しても習得した魔法は消えません。",
    "属性・術式・魔法名で絞り込めます。",
    "改良から威力・消費効率・射程などの配分を変更できます。",
    "魔法を使用すると属性・術式と個別魔法の熟練度が上がります。"
  ],
  "lab": [
    "習得済みの魔法を選んで性能を改良できます。",
    "一つの性能を上げるには、別の性能を下げて構築予算に収めます。",
    "同じ展開方式の中で形状を変更できます。",
    friendEnabled()?"改良を保存すると冒険用・貸出用の魔法に反映されます。":"改良を保存すると冒険用の魔法に反映されます。",
    "初期性能に戻すと改良前の状態に戻ります。"
  ],
  "dungeon": [
    "章ごとにダンジョンが解放されます。",
    "草原の洞窟は2階層、その後の通常ダンジョンは3階層です。HP・MPは階層間で引き継がれます。",
    "探索終了後、HP・MPは全回復します。",
    "敗北・撤退しても経験値と熟練度は残ります。",
    "第2章以降は、ストーリーで仲間を迎えてから挑戦します。"
  ],
  "battle": [
    "緑のマスをタップして最大2マス移動します。「移動しない」でも魔法選択に進めます。",
    "魔法を選び、青い射程内のマスを指定して「魔法発動」を押します。同じマスを素早く2回タップしても発動できます。",
    "橙色は魔法の効果範囲、敵の行動時の赤色は攻撃対象です。",
    "敵の属性倍率は最初は「???」で、攻撃すると判明します。100%が通常、100%超が弱点、100%未満が耐性です。",
    "戦闘ログで攻撃結果や効果を確認できます。魔物図鑑には判明済みの属性倍率が記録されます。",
    "移動前の待機でHP、魔力生成でMPを回復できます。それぞれ1階層につき3回までで、そのターンの行動は終了します。",
    "移動後の待機では回復せず、行動を終了します。",
    "パーティーでは未行動の仲間を選択して、自分で操作します。",
    "敵を全滅させると次の階層に進めます。"
  ],
  "dex": [
    "章の進行に応じて仲間が増えます。",
    "3人の候補から選んだ仲間は、後から選び直せません。",
    "仲間の能力値は主人公のレベルに合わせて変化します。",
    "加入済みの仲間の魔法や能力値を確認でき、着せ替えもできます。"
  ],
  "story": [
    "章のストーリーを読むことができます。",
    "仲間の加入が解放されている場合は、仲間を選択してください。"
  ],
  "appearance": [
    "衣装・帽子・装飾・持ち物などを変更できます。",
    "生まれ持った髪型・髪色・顔・肌・目・性別は変更できません。",
    "衣装は男女共通で、能力は変わりません。",
    "セットが揃うと一括装着でき、セット外の衣装は外れます。入手先はシリーズ詳細から確認できます。",
    "オーラは獲得済みのものから選べます。"
  ],
  "companionAppearance": [
    "仲間の衣装や装飾を変更できます。",
    "変更を確定するまでは元の見た目が維持されます。",
    "仲間の能力や魔法には影響しません。生まれ持った外見・性別は変更できず、衣装は男女共通です。",
    "セットが揃うと一括装着できます。シリーズ詳細から入手先へ移動できます。"
  ],
  "themes": [
    "世界テーマを選ぶと画面の色彩や雰囲気が変わります。",
    "テーマによって能力や魔法の性能は変化しません。"
  ],
  "friends": [
    "Google連携済みのアカウントで利用できます。",
    "自分のフレンドIDをコピーして相手に伝えてください。相手もフレンド画面を一度開くとIDが発行されます。",
    "相手のIDを入力して「検索」を押すと名前・レベル・外見を確認できます。検索だけでは申請されません。",
    "相手を確認して「フレンド申請」を押します。相手が承認すると登録完了です。",
    "届いた申請は一覧の「承認」から登録できます。「取消・拒否」で申請を取り消せます。",
    "登録済みフレンドは最大50人です。「解除」で関係を解除できます。",
    "貸出設定を保存すると、フレンドが第2章以降の探索であなたのキャラクターを召喚できます。"
  ],
  "friendLend": [
    "貸出用の魔法を最大6種類選択してください。",
    "貸出用着せ替えで、通常の冒険とは別の衣装やオーラを設定できます。",
    "「現在の装備・外見をコピー」で冒険用の設定を取り込めます。",
    "「貸出設定を保存」を押すとフレンドが召喚できるようになります。",
    "レベル・熟練度・魔法の改良は同期された最新のデータを参照します。",
    "貸出中に経験値や熟練度は増えません。貸出・クリア実績は記録されます。"
  ],
  "friendWardrobe": [
    "貸出時の見た目だけを変更できます。",
    "通常の冒険用衣装は変更されません。衣装は男女共通で、生まれ持った外見・性別は変更できません。",
    "セットが揃うと一括装着できます。シリーズ詳細から入手先へ移動できます。",
    "貸出設定に戻り「貸出設定を保存」を押すと反映されます。"
  ],
  "friendParty": [
    friendEnabled()?"NPCの仲間と登録済みフレンドを自由に組み合わせられます。":"主人公と仲間から自由にパーティーを編成できます。",
    "主人公を含む人数上限は第2章が2人、第3章が3人、第4章以降が4人です。",
    "選択済みの仲間を外してから別の仲間を選んでください。",
    ...(friendEnabled()?["「貸出魔法を見る」で召喚時の能力と魔法を確認できます。","フレンドのレベル・能力値は主人公に合わせます。高レベルの魔法は構築コストを圧縮し、低レベルの魔法は強化しません。熟練度は維持されます。","召喚回数に制限はなく、同じフレンドを繰り返し利用できます。"]:[]),
    "探索開始後は編成を変更できません。戦闘では自分ですべてのメンバーを操作します。"
  ],
  "debug": [
    "開発環境限定のテストメニューです。",
    "初期化は開発用のキャラクター・抽選結果を削除します。Google連携とフレンド関係は残ります。",
    "レベル変更・章の解放・模擬フレンド生成を行えます。"
  ],
  "theory": [
    "属性や術式ごとに才能が異なります。",
    "レベルアップで魔法の構築余力が増えます。"
  ]
};
let guideQueue=[],guideOpen=false,lastTap=null;
let introStep='title';
function giftaleNext(){if(!giftaleBetaGate(giftaleNext))return;if(introStep==='title'){giftaleFunnelMark('title');introStep=p.giftaleIntro&&p.giftaleIntro!=='done'?p.giftaleIntro:'home'}else if(introStep==='concept'){introStep='gender';p.giftaleIntro='gender';save()}else if(introStep==='reveal'){startGiftaleTutorial();return}if(introStep==='home')screen='home';render()}
let giftaleSelectedGender=null;
// The rune lab is an optional entry path. Never apply it to an existing draw or save.
function giftaleRunePending(){try{if(p.serverDrawVersion||!['concept','gender'].includes(p.giftaleIntro)||new URLSearchParams(location.search).get('rune')!=='1')return null;const raw=sessionStorage.getItem('giftale-rune-claim-v1');return raw?JSON.parse(raw):null}catch{return null}}
function giftaleConfirmGender(g){if(giftaleStarting)return;giftaleSelectedGender=accountSave.startPending?p.avatarGender:g;introStep='genderConfirm';render()}
async function giftaleGender(g){
 if(giftaleStarting||!['男','女'].includes(g))return;
 giftaleStarting=true;p.avatarGender=g;p.avatarAppearance=rollAppearanceForGender(g);p.giftaleIntro='reveal';accountSave.startPending=false;p.serverDrawVersion=1;save();
 introStep='drawing';render();await new Promise(resolve=>setTimeout(resolve,950));introStep='reveal';giftaleStarting=false;giftalePlayTracking();render();
}
function giftaleTitleParty(){
 let knight=giftaleAtelier.find(s=>s.id==='atelier-armor-silver'),raid=endgameLootSets.find(s=>s.key==='raid-fire');
 let outfits=[[],knight.parts.map(([kind,v])=>[kind,v]),raid.parts.map(({kind,v})=>[kind,v]),storyWardrobeSeries[0].parts.map(([kind,v])=>[kind,v])];
 return [{gender:'男',hair:2,hairColor:'#765039',palette:0},{gender:'女',hair:5,hairColor:'#c4c5ce',palette:3},{gender:'男',hair:7,hairColor:'#343747',palette:4},{gender:'女',hair:9,hairColor:'#bd9250',palette:2}].map((a,i)=>avatarSVG({...storyWardrobeDefault(avatarData(18+i*31)),...a,eyeShape:i%3,mouth:1,aura:0,...Object.fromEntries(outfits[i])},true)).join('')
}
function renderGiftaleIntro(){document.body.setAttribute('data-screen','intro');document.getElementById('stats').innerHTML='';document.getElementById('giftale-help-button').hidden=true;document.getElementById('nav').innerHTML='';let h='',spell=p.learning.spells[0],a=spell&&learnDef(spell);
if(introStep==='title')h='<section class="giftale-title"><span class="giftale-monsters">'+monsterArt('スライム')+monsterArt('ドラゴン')+monsterArt('狼')+'</span><span class="giftale-kicker">才能発見型・魔法育成RPG</span><span class="giftale-logo">Giftale</span><span class="giftale-kana">ギフテイル</span><span class="giftale-scene">'+giftaleTitleParty()+'</span><span class="giftale-copy">自分の才能を見つける旅に出よう。</span><button class="giftale-main-start" onclick="giftaleNext()">'+(p.giftaleIntro&&p.giftaleIntro!=='done'?'はじめから':'つづきから')+'</button><small>独立した検証版・端末内保存</small></section>';
else if(introStep==='concept')h='<section class="giftale-panel"><span class="giftale-kicker">YOUR OWN ADVENTURE</span><h2>まだ知らない、<br>自分の可能性へ。</h2><p><span style="display:block;white-space:nowrap;font-size:min(1em,4.05vw)">生まれ持った才能も、</span><span style="display:block;white-space:nowrap;font-size:min(1em,4.05vw)">習得する魔法も、人それぞれ。</span></p><p><span style="display:block;white-space:nowrap;font-size:min(1em,4.05vw)">能力の伸び方、</span><span style="display:block;white-space:nowrap;font-size:min(1em,4.05vw)">魔法の属性・射程・範囲・特殊効果。</span><span style="display:block;white-space:nowrap;font-size:min(1em,4.05vw)">冒険を通して自分の個性を知り、</span><span style="display:block;white-space:nowrap;font-size:min(1em,4.05vw)">あなただけの戦い方を見つけよう。</span></p><button onclick="giftaleNext()">冒険へ</button></section>';
else if(introStep==='gender')h='<section class="giftale-panel"><h2>あなたの分身</h2><p>主人公の性別を選んでください。</p><div class="giftale-choices"><button onclick="giftaleConfirmGender(\'男\')">男性</button><button onclick="giftaleConfirmGender(\'女\')">女性</button></div></section>';
else if(introStep==='genderConfirm')h='<section class="giftale-panel"><h2>あなたの分身</h2><p>性別は「'+(giftaleSelectedGender==='女'?'女性':'男性')+'」でよろしいですか？</p><small>冒険開始後は性別を変更できません。</small><button onclick="giftaleGender(giftaleSelectedGender)">この姿で冒険を始める</button><button onclick="introStep=\'gender\';render()">選び直す</button></section>';
else if(introStep==='drawing')h='<section class="giftale-panel" role="status" aria-live="polite"><style>@keyframes giftaleDrawSpin{to{transform:rotate(360deg)}}@keyframes giftaleDrawGlow{50%{opacity:.45;transform:scale(.85)}}@media(prefers-reduced-motion:reduce){.giftale-draw-spin,.giftale-draw-glow{animation:none!important}}</style><svg viewBox="0 0 160 160" style="width:min(160px,45vw);margin:0 auto 24px;display:block" aria-hidden="true"><g class="giftale-draw-spin" style="transform-origin:80px 80px;animation:giftaleDrawSpin 7s linear infinite" stroke="#e8d3a0" fill="none"><circle cx="80" cy="80" r="65"/><circle cx="80" cy="80" r="55" stroke-dasharray="3 6"/><path d="M80 25L128 108H32Z M80 135L32 52H128Z"/><circle cx="80" cy="80" r="26"/></g><path class="giftale-draw-glow" style="transform-origin:80px 80px;animation:giftaleDrawGlow 1.2s ease-in-out infinite" d="M80 51Q85 75 109 80Q85 85 80 109Q75 85 51 80Q75 75 80 51Z" fill="#e8d3a0"/></svg><h2 style="font-size:min(1.2rem,4.5vw)">あなたの才能を見出しています…</h2><p>そのまま少しお待ちください。</p></section>';
else h='<section class="giftale-panel"><h2>魔法に目覚めた</h2><div class="giftale-hero">'+avatarSVG(playerAvatar())+'</div><p>'+esc(learnDef(spell).name)+'属性の魔法使い</p><div class="renewal-spells">'+p.learning.spells.filter(s=>s.level===1).map(s=>renewalSpellCard(s,p)).join('')+'</div><p>同じ属性でも、威力や射程、攻撃範囲が異なります。</p><button onclick="giftaleNext()">最初の戦闘へ</button><button onclick="giftaleInitialShare()">覚醒した魔法を共有</button></section>';
document.getElementById('app').innerHTML=h+giftaleBetaInfoLink();giftalePersistResume()}
function startGiftaleTutorial(){giftaleAnalyticsEvent('tutorialStart');b={tutorial:true,deck:[...p.learningDeck],id:0,floor:0,hp:p.hp,mp:p.mp,hpSacrifice:0,turn:0,log:[],startLevel:p.level,done:false};initializeBattleFloor(p,b);b.pos={x:3,y:5};b.aim={x:3,y:2};b.walls=[];b.enemies=[{id:'slime',name:'スライム',hp:30,max:30,atk:4,pattern:0,turn:0,range:1,x:3,y:2}];p.seen.slime??={hp:30,kills:0};screen='battle';render()}
function giftaleIntroCastMark(){
 (p.introGuideV1??={}).cast=true;
 giftaleFunnelMark('tutorial_cast');
}
function giftaleFirstAdventureCard(){return renewalOpeningCard()}

function queueGuide(title,body){guideQueue.push([title,body]);if(!giftaleFlowActive&&(!b||b.done||!b.busy))showNextGuide()}
function showNextGuide(){if(guideOpen||!guideQueue.length||!document.createElement)return;let [title,body]=guideQueue.shift(),d=document.createElement('dialog');giftaleAudio.guide(title);d.className='guide-dialog';if(body?.spellWorkshop){giftaleWorkshopClearDialog(d,title,body.message);return}if(body?.dungeonResult){giftaleDungeonResultDialog(d,title,body);return}if(body?.linkReminder){giftaleLinkReminderDialog(d,title,body.linkReminder);return}if(body?.officialXPrompt){giftaleOfficialXPromptDialog(d,body);return}if(body?.pioneerReview){pioneerReviewDialog(d,body);return}if(body?.dawnReward){giftaleDawnDialog(d,body);return}if(body?.scene){giftaleSceneDialog(d,title,body);return}if(body?.celebration){giftaleCelebrationDialog(d,title,body);return}if(body?.pwaLinked){guideOpen=true;if(window.giftalePwa?.open(true,{afterLink:true,onClose:()=>{guideOpen=false;showNextGuide()}}))return;guideOpen=false;body='Googleアカウントとの連携が完了しました。冒険データを引き継げるようになりました。'}let heading=document.createElement('h2');heading.textContent=title;let content=document.createElement(Array.isArray(body)?'ul':'p');if(Array.isArray(body)){content.className='guide-help-list';for(let item of body){let li=document.createElement('li');li.textContent=item;content.append(li)}}else content.textContent=body;let close=document.createElement('button');close.textContent='閉じる';close.className='primary';close.onclick=()=>d.close();d.append(heading,content,close);document.body.append(d);guideOpen=true;d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()});d.showModal()}
function openHelp(){if(screen==='battle'&&b?.tutorial){queueGuide('操作・仕組み',['緑色のマスをタップすると最大2マス移動できます。','装備魔法を選び、青い射程内のマスを指定します。オレンジ色は効果範囲です。','魔法発動を押すか、指定した同じマスを素早く2回タップすると発動します。移動取消や待機もできます。']);return}if(helpText[screen])queueGuide('操作・仕組み',helpText[screen])}
function firstGuide(){if(!helpText[screen]||screen==='debug')return;p.guideSeen??={};let key=screen==='battle'&&b?.tutorial?'tutorial':screen;if(!p.guideSeen[key]){p.guideSeen[key]=true;save();if(['home','lab','dex','book','dungeon'].includes(key)&&!p.records?.['grass-cave']||key==='tutorial'||key==='battle'&&b?.id===0&&giftaleFirstAdventure(p)&&p.guideSeen.tutorial||giftaleFirstAdventure(p)&&['home','dungeon'].includes(key)||giftaleSpellWorkshopState(p)&&['book','lab'].includes(key))return;openHelp()}}
function giftaleCanCastAt(aim){
 if(!b||b.done||b.busy||b.phase!=='magic'||!b.deck.includes(b.selected))return false;
 const ch=battleChar(),{s,c,cells}=learningBattlePreview(ch,b,b.selected,aim);
 return !!(s&&c&&c.mp<=b.mp&&canPayHP(ch,b,c)&&c.effect!=='space'&&cells.length&&!(c.effect==='dash'&&(s.form==='basic'?(blocked(aim.x,aim.y)||occupied(aim.x,aim.y)):!learningTeleportUnits(b,cells).length)));
}
function canCastSelected(){let s=b&&learnView(b.selected),c=s&&calc(s);return !!(b&&!b.done&&!b.busy&&b.phase==='magic'&&s&&c&&c.mp<=b.mp&&canPayHP(battleChar(),b,c)&&c.e!=='space'&&validAim(s,b.aim)&&!(c.e==='dash'&&(s.form==='basic'?(blocked(b.aim.x,b.aim.y)||occupied(b.aim.x,b.aim.y)):!learningTeleportUnits(b,gridCells(s)).length)))}

function render(){if(!friendEnabled()&&['friends','friendLend','friendWardrobe'].includes(screen))screen='home';let oldWardrobe=document.querySelector('.wardrobe-items'),oldWardrobeTab=oldWardrobe?.dataset.tab,oldWardrobeScroll=oldWardrobe?.scrollTop||0,oldWardrobeScreen=document.body?.dataset.screen;giftaleWorkshopSpotlightClear();if(giftaleRestorePending()){giftaleRestoreGate();return}giftaleAnalyticsScreen();giftaleAudio.screen(screen,b);giftaleAudio.observe(screen==='battle'?b:null);giftaleUpgradeMagic();if(screen==='intro'){renderGiftaleIntro();return}document.body?.setAttribute('data-screen',screen);document.body.dataset.world=giftaleTheme('world');document.body.dataset.magic='classic';giftaleMigrateAuraOwnership();if(screen!=='battle')storyWardrobeMigrate();autoCompanionDecorations();if(screen!=='battle'&&partyManagementUnlocked())giftalePostClearMigration();if(screen==='home'){storeStart();let n=giftalePlayerName(p.avatarName);if(p.avatarName!==n||!p.avatarAppearance){p.avatarName=n;p.avatarAppearance??=playerAvatar();save()}}let shown=screen==='battle'?battleChar():screen==='companionMagic'||screen==='companionTune'?companionBuild(roster()[joinedCompanionIndex]?.seed||0,p.level):screen==='home'&&mainCompanion()?companionBuild(mainCompanion().seed,p.level):p;document.getElementById('stats').innerHTML=['home','book','lab','companionMagic','companionTune'].includes(screen)?'<div class="compact-stats"><span>Lv.'+p.level+'</span><span>HP '+shown.hp+'</span><span>MP '+shown.mp+'</span><span>魔力 '+shown.power+'</span><span>防御 '+shown.defense+'</span>'+(screen==='home'?'<div class="compact-xp"><progress value="'+p.xp+'" max="'+need()+'"></progress><small>EXP '+p.xp+' / '+need()+'</small></div>':'')+'</div>':'';document.getElementById('giftale-help-button').hidden=!helpText[screen];document.getElementById('nav').innerHTML=[['home','ホーム'],['book','魔法書'],['dungeon','探索'],['dex','仲間']].map(([k,n])=>'<button class="nav-item '+(screen===k||k==='book'&&['companionMagic','companionTune','lab'].includes(screen)?'current':'')+'" '+(screen==='battle'&&!b.done?'disabled ':'')+'onclick="go(\''+k+'\')"><span aria-hidden="true">'+({home:'⌂',book:'▤',dungeon:'◇',dex:'♟'}[k])+'</span>'+n+'</button>').join('');let h='';
if(screen==='pioneer')h=pioneerPage();if(screen==='home')h=giftaleFirstAdventureCard()+giftaleWorkshopEntryCard()+pioneerHomeCard()+'<section class="home-hero"><div class="home-avatar-stage">'+avatarSVG(mainCompanion()?.appearance||playerAvatar())+mainCharacterPicker()+'</div>'+'<h2 class="home-name">'+giftaleTitledName(mainCompanion()||p)+' <small class="home-level">Lv.'+p.level+'</small></h2>'+titleMarkup(mainCompanion()||p,mainCompanion()?roster().indexOf(mainCompanion()):-1)+(mainCompanion()?btn('着せ替え','companionAppearanceOpen('+roster().indexOf(mainCompanion())+')'):btn('着せ替え','playerAppearanceEdit()'))+(!mainCompanion()&&!p.nameChangedOnce?btn('名前を変更','playerNameEdit()'):'')+'</section><div class="home-actions"><button class="home-primary" onclick="go(\'dungeon\')"><strong>探索へ出発</strong><small>攻略済み '+dungeonIds.slice(0,endgameStoryCount).filter(id=>p.records[id]).length+' / '+endgameStoryCount+'</small></button><button onclick="go(\'book\')"><strong>魔法書</strong><small>習得 '+p.learning.spells.length+' 種</small></button><button onclick="go(\'dex\')"><strong>仲間</strong><small>冒険の仲間 '+roster().length+' 人</small></button><button onclick="giftaleCollectionOpen()"><strong>図鑑</strong><small>魔物・衣装の収集記録</small></button>'+(friendEnabled()&&friendChapterUnlocked()?'<button class="home-notice-button" onclick="friendOpen()"><strong>フレンド</strong><small>'+ (partyManagementUnlocked()?'共闘・貸出設定':'冒険者との交流')+'</small>'+storeBadge(storeSummary?.friends||0,'giftale-friend-badge')+'</button>':'')+'<button onclick="giftaleProfileShare()"><strong>冒険者カード</strong><small>プロフィールを共有</small></button><button onclick="giftaleFeedbackOpen()"><strong>不具合報告・要望</strong><small>運営へのフィードバック</small></button><button onclick="giftaleAccountDialog()"><strong>アカウント連携</strong><small id="giftale-account-link-status">'+esc(giftaleLinkHomeLabel())+'</small></button><button onclick="go(\'themes\')"><strong>ゲームテーマ設定</strong><small>テーマ設定</small></button><button onclick="giftaleAudio.open()"><strong>音量設定</strong><small>BGM・効果音</small></button>'+(storeEnabled()?'<button class="home-notice-button" onclick="storeOpen(\'inbox\')"><strong>お知らせ</strong><small>運営情報・プレゼント</small>'+storeBadge(storeSummary?.unread||0,'giftale-mail-badge')+'</button><button onclick="storeOpen(\'shop\')"><strong>ショップ</strong><small>衣装・テーマ</small></button>':'')+'</div>';
if(screen==='inbox'&&storeEnabled())h=storeInboxPage();if(screen==='shop'&&storeEnabled())h=storeShopPage();if(screen==='friends')h=friendPage();if(screen==='friendLend')h=friendLendPage();if(screen==='friendWardrobe')h=friendWardrobePage();if(screen==='friendParty')h=friendPartyPage();if(screen==='home'&&pendingRecruit()&&!renewalFirstRecruit())h+=panel('<strong>第'+chapterNumbers[pendingRecruit()-1]+'章のストーリーが解放されました</strong>'+btn('探索へ',"go('dungeon')"));if(screen==='home'&&MVP_DEBUG)h+='<div class="home-actions"><button onclick="go(\'debug\')"><strong>開発者メニュー</strong><small>許可されたアカウント限定</small></button></div>';
if(screen==='home'&&!MVP_DEBUG&&['develop.rpg-7gh.pages.dev','develop.giftale.games'].includes(location.hostname))h+=panel(btn('開発者権限を再確認','giftaleRetryDeveloperAccess()'));if(screen==='debug'&&MVP_DEBUG)h=learningDebugPanel();
if(screen==='theory')h=theoryPanel();if(screen==='lab')h=learnLab();if(screen==='themes')h=giftaleThemePage();
if(screen==='companionMagic')h=managementPicker('magic',roster()[joinedCompanionIndex])+companionMagicPage();if(screen==='companionTune')h=companionTunePage();if(screen==='freeParty')h=freePartyPage();if(screen==='book')h=managementPicker('magic',p)+learnBook();

if(screen==='dungeon')h=giftaleWorkshopEntryCard()+explorationPage();if(screen==='story')h=chapterIntro();
if(screen==='battle'){h=panel('<h2>'+(b.tutorial?'はじまりの訓練':D[b.id][0]+' · '+(endgameStage(b.id)?.type==='tower'?endgameStage(b.id).first+b.floor:b.floor+1)+'F')+' · TURN '+b.turn+' '+speedControl()+' <button class="compact-help" aria-label="操作・仕組み" onclick="openHelp()">?</button><button class="compact-help" aria-label="音量設定" onclick="giftaleAudio.open()">♪</button></h2>'+(b.party?partyPanel():'')+battleStage());if(b.done)h+=panel('<h2>'+(b.win?'攻略成功！':'探索終了')+'</h2>'+(b.win?'':'<p>経験値と熟練度は保持されます。</p>')+btn('探索一覧へ',"b=null;go('dungeon')"));else if(b.phase==='magic'){let live=b.enemies.filter(e=>e.hp>0);h+=panel('<div class="battle-deck-title">装備魔法 '+b.deck.length+'種</div><div class="battle-deck">'+b.deck.map((id,i)=>{let s=learnView(id),c=calc(s);return '<button class="battle-spell" style="outline:'+(b.selected===id?'2px solid gold':'none')+'" '+(!c||c.mp>b.mp||b.busy||!canPayHP(battleChar(),b,c)?'disabled ':'')+'onclick="pickGrid('+i+')"><span style="color:'+battleColors[s.attrs[0]]+'">'+learnIcon(s)+'</span><strong>'+esc(s.name)+'</strong><small>'+(c?(shapes[shapeOf(s)])+' / 射程 '+rangeOf(s)+'<br>'+(c.attack?'威力 '+c.d+' / ':'')+'MP '+c.mp+learnRecovery(c,battleChar(),true):'発動不可')+'</small></button>'}).join('')+'</div>');}h+=panel(giftaleFirstCaveUtilityPrompt()+'<div class="battle-utilities">'+btn('戦闘ログ','showBattleLog()')+btn('図鑑','giftaleBattleDexOpen()',b.busy||giftaleFlowActive||b.tutorial)+(b.done?'':btn('撤退','giftaleConfirmRetreat()',b.busy||giftaleFlowActive))+'</div>')}
if(screen==='dex')h=companionPage();if(screen==='appearance')h=managementPicker('wardrobe',p)+appearancePage();if(screen==='companionAppearance')h=managementPicker('wardrobe',roster()[companionAppearanceDraft?.i])+companionAppearancePage();
if(screen==='collection')h=giftaleCollectionPage();document.getElementById('app').innerHTML=h+(screen==='home'?giftaleOfficialXHome()+pioneerMugenHome()+giftaleBetaInfoLink()+renewalPrivateFooter():'');let newWardrobe=document.querySelector('.wardrobe-items');if(newWardrobe&&oldWardrobeTab===newWardrobe.dataset.tab&&oldWardrobeScreen===screen)newWardrobe.scrollTop=oldWardrobeScroll;giftaleOfficialXWatch();giftalePersistResume();giftalePostClearGuide();firstGuide();if(screen==='home'&&!giftaleFlowActive){giftaleDawnCheck();giftaleOfficialXPromptCheck();pioneerReviewPromptCheck();}giftaleWorkshopSpotlightSchedule();giftalePwaLinkCompleteCheck();if(screen==='home'&&giftaleBetaProduction()&&!giftaleBetaAccepted()&&!giftaleBetaGate.shown){giftaleBetaGate.shown=true;giftaleBetaGate(()=>{giftaleAnalyticsScreen();save()})}}
const learnEffectNames={voidWeak:'耐性無効化',resonance:'共鳴',ccCooldown:'行動不能耐性',field:'持続ダメージ床',gravity:'重力',time:'時間',space:'空間',life:'生命',interrupt:'詠唱妨害',root:'拘束',cure:'治癒',supply:'魔力供給',teamboost:'戦意強化',teamguard:'集団防御',effectbuff:'効果強化',mpbuff:'消費軽減'};
const learnShapeNames={point:'単点',line:'直線',fan:'扇形',square:'四角',cross:'十字',diamond:'ひし形',ring:'リング'};
const learnForms={basic:'基礎',emission:'放出',area:'範囲',aura:'周囲',placement:'設置'};
function learnDef(s){return [...learningAttributes,...learningArts].find(a=>a.id===s.core)}
const learnSpecialPrefixes={blast:'ブラスト',ice:'アイス',lava:'マグマ',plant:'ヴァイン',light:'ホーリー',dark:'シャドウ',poison:'ヴェノム',crystal:'クリスタル',magnet:'マグネット',sound:'ソニック',gravity:'グラビティ',time:'クロノ',space:'アストラル',life:'ライフ',void:'ヴォイド'};
const learnArtNames={heal:'ヒール',mana:'マナチャージ',guard:'プロテクト',boost:'パワーブースト',weak:'ウィークン',cure:'キュア',supply:'マナシェア',regen:'リジェネ',manaregen:'マナリジェネ',clean:'ピュリファイ',shield:'バリア',wall:'マジックウォール',evade:'イヴェイド',movebuff:'ヘイスト',rangebuff:'レンジブースト',effectbuff:'エンハンス',break:'アーマーブレイク',slow:'スロウ',root:'バインド',blind:'ブラインド',block:'ヒールブロック',push:'フォースプッシュ',pull:'フォースプル',dash:'ブリンク',reflect:'リフレクト',nullify:'ヌリファイ',seal:'シール',erode:'レジストブレイク',swap:'ポジションスワップ',teamboost:'ブレイブオーラ',teamguard:'ガーディアンオーラ',mpbuff:'マナセーブ'};
function learnBaseName(s){let a=learnDef(s),v=s.stats,rank=Math.max(0,Math.min(4,Math.floor((v.strength+v.range+v.area)/3))),i=['fire','water','wind','earth','thunder'].indexOf(s.core);if(i>=0)return (s.form==='basic'?singleNames:areaNames)[i][rank];if(s.core.startsWith('@'))return (learnArtNames[a.effect]||a.name)+({basic:'',emission:'ウェーブ',area:'フィールド',aura:'オーラ',placement:'サークル'}[s.form]);return (learnSpecialPrefixes[s.core]||a.name)+({basic:['ボール','アロー','ランス','ブラスト','カノン'][rank],emission:'ウェーブ',area:'ストーム',aura:'オーラ',placement:'フィールド'}[s.form])}
function learnName(s,state=p.learning){let base=state.spells.find(x=>x.id===s.id)||s,n=learnBaseName(base),same=state.spells.filter(x=>learnBaseName(x)===n),i=same.findIndex(x=>x.id===s.id);return i>0?n+' '+(i+1):n}
function learnMeta(s){return learnDef(s).name+'属性'.replace('属性',s.core.startsWith('@')?'（術式）':'属性')+' / '+learnForms[s.form]+'系 / '+learnShapeNames[s.shape]}
function learnIcon(s){return learnDef(s).icon||'✨'}
function learnView(id){let ch=screen==='battle'?battleChar():p,s=learningEffectiveSpell(ch.learning,id),c=screen==='battle'&&b?learningBattlePreview(ch,b,id).c:learningPerformance(ch.learning,s,ch);return {...s,learned:true,name:learnName(s,ch.learning),attrs:[0],range:c.range,shape:['point','line','square','diamond','cross','unused','fan','ring'].indexOf(s.shape)}}
function learnEquip(id){if(p.learningDeck.includes(id)){if(p.learningDeck.length===1)return;p.learningDeck=p.learningDeck.filter(x=>x!==id);}else if(p.learningDeck.length<6){p.learningDeck.push(id);window.giftaleGAEvent?.('spell_equip')}save();render()}
let learnBookCore='all',learnBookQuery='',learnBookMode='all';
function giftaleWorkshopPlan(){
 const w=giftaleSpellWorkshopState(p);return w?giftaleWorkshopDeckPlan(p,w,s=>learningPerformance(p.learning,learningEffectiveSpell(p.learning,s.id),p)):null;
}
function giftaleWorkshopMark(key,id=null){
 const w=giftaleSpellWorkshopState(p);if(!w)return;
 if(key==='viewed'){w.viewed=true;return}
 if(key==='equipped'&&w.viewed&&w.spellIds.includes(id)){w.equipped=true;w.equippedId=id;w.tuned=false}
}
function giftaleWorkshopOpen(){
 const w=giftaleSpellWorkshopState(p);if(!w||giftaleResetting||screen==='battle'&&!b?.done)return;
 giftaleWorkshopMark('viewed');learnBookCore='all';learnBookQuery='';learnBookMode='new';p.managementMemberId=p.memberId;p.guideSeen??={};p.guideSeen.book=true;screen='book';save();render();
}
function giftaleWorkshopEntryCard(){
 const w=giftaleSpellWorkshopState(p);if(!w||w.equipped&&w.tuned)return '';
 return '<section class="panel spell-workshop-entry"><h2>魔法書を開こう</h2><p>冒険で覚えた魔法と装備魔法を入れ替え、改良を試してみよう。</p><div class="spell-workshop-dialog-actions"><button class="spell-equip" onclick="giftaleWorkshopOpen()">習得した魔法を見る</button></div></section>';
}
function giftaleWorkshopClearDialog(d,title,message){
 if(!giftaleSpellWorkshopState(p)){queueGuide(title,message);showNextGuide();return}
 d.className='guide-dialog spell-workshop-dialog';d.innerHTML='<h2>'+esc(title)+'</h2><div class="spell-workshop-callout"><h3>新しい魔法を試そう！</h3><p>魔法書で、冒険中に習得した魔法を確認しよう。初期魔法と入れ替えたり、気になる魔法を改良したりできます。</p></div><div class="spell-workshop-dialog-actions"><button class="primary" data-workshop-open>習得した魔法を見る</button></div>';
 d.querySelector('[data-workshop-open]').onclick=()=>{d.close();giftaleWorkshopOpen()};d.addEventListener('cancel',e=>e.preventDefault());document.body.append(d);guideOpen=true;d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()},{once:true});d.showModal();
}
// Spotlight follows real controls without replacing or stealing clicks from them.
let giftaleWorkshopSpotlightFrame=0,giftaleWorkshopSpotlightKey='',giftaleWorkshopSpotlightTimer=0;
function giftaleWorkshopSpotlightClear(){
 document.getElementById('giftale-workshop-spotlight')?.remove();
 document.querySelectorAll('.giftale-spotlight-target').forEach(el=>el.classList.remove('giftale-spotlight-target'));
 document.body.classList.remove('giftale-spotlight-active');
}
function giftaleWorkshopSpotlightScroll(){
 if(!document.getElementById('giftale-workshop-spotlight'))return;
 clearTimeout(giftaleWorkshopSpotlightTimer);
 giftaleWorkshopSpotlightTimer=setTimeout(giftaleWorkshopSpotlightSchedule,140);
}
function giftaleWorkshopSpotlightSchedule(){
 if(giftaleWorkshopSpotlightFrame)return;
 giftaleWorkshopSpotlightFrame=requestAnimationFrame(()=>{giftaleWorkshopSpotlightFrame=0;giftaleWorkshopSpotlightUpdate()});
}
function giftaleIntroSpotlightPlan(){
 const get=selector=>[...document.querySelectorAll(selector)].filter(el=>!el.disabled);
 const step=screen==='battle'?giftaleTutorialGuideStep(p,b,b?.tutorial&&b.phase==='magic'&&canCastSelected()):giftaleIntroEntryStep(p,screen);
 if(!step)return null;
 let targets=[],msg='',group=null,compact=false,preferred=null,variant='';
 if(step==='move'){
  group=document.querySelector('.battle-board');compact=true;
  const cells=playerReach(b),reach=new Set(cells.map(v=>v.x+','+v.y));
  targets=get('[data-tutorial-cell]').filter(el=>reach.has(el.dataset.tutorialCell));
  const example=giftaleTutorialNearestCell(b,cells);if(example)preferred=targets.find(el=>el.dataset.tutorialCell===example.x+','+example.y);
  if(!targets.length){targets=get('.move-phase-actions button[onclick="skipMove()"]');group=null;}
  msg=reach.size?'緑色のマスを選んで敵に近づこう。最大2マス移動できるよ。':'移動できるマスがない時は「移動しない」を押そう。';
 }else if(step==='spell'){
  targets=get('.battle-deck .battle-spell').slice(0,1);compact=true;preferred=targets[0];
  msg='まずは一番上の魔法をタップしてみよう。';
 }else if(step==='aim'){
  group=document.querySelector('.battle-board');compact=true;
  targets=get('[data-tutorial-cell]').filter(el=>{const [x,y]=el.dataset.tutorialCell.split(',').map(Number);return giftaleCanCastAt({x,y})});
  msg='青い射程内のマスを選ぼう。オレンジ色が効果範囲だよ。';
  if(!targets.length){targets=get('.battle-deck .battle-spell');group=document.querySelector('.battle-deck');msg='この魔法は今発動できないよ。別の魔法を選んでみよう。';variant='unusable'}
  else {
   const ch=battleChar(),attack=learningBattlePreview(ch,b,b.selected).c.attack;
   if(attack){
    preferred=targets.find(el=>{const [x,y]=el.dataset.tutorialCell.split(',').map(Number),{cells}=learningBattlePreview(ch,b,b.selected,{x,y});return b.enemies.some(e=>e.hp>0&&cells.some(v=>v.x===e.x&&v.y===e.y))});
    if(!preferred){
     targets=[...get('.battle-actions button[onclick="undoMove()"]'),...get('.battle-deck .battle-spell')];
     group=null;preferred=targets[0];variant='out-of-range';
     msg='敵まで届かないよ。移動取消で近づくか、別の魔法を選んでみよう。';
    }
   }
  }
 }else if(step==='cast'){
  targets=get('.battle-actions button[onclick="cast(b.selected)"]');
  const aimed=b.aim&&get('[data-tutorial-cell]').find(el=>el.dataset.tutorialCell===b.aim.x+','+b.aim.y);
  if(aimed){targets.push(aimed);preferred=aimed;}
  msg='効果範囲を確認して「魔法発動」を押そう。同じマスを素早く2回タップしても発動できるよ。';
 }else if(step==='explore'){
  targets=get('.home-primary');msg='訓練クリア！「探索へ出発」から冒険に出よう。';
 }else if(step==='cave'){
  targets=get('.giftale-dungeon-card button[onclick="start(0)"]');
  msg='最初のダンジョン「草原の洞窟」に挑戦してみよう。';
 }
 return targets.length?{step,targets,msg,key:'intro:'+step+':'+variant,group,compact,preferred}:null;
}
function giftaleWorkshopSpotlightUpdate(){
 if(document.querySelector('dialog[open]')){giftaleWorkshopSpotlightClear();return}
 const w=giftaleSpellWorkshopState(p);
 let config=giftaleIntroSpotlightPlan()||giftaleFirstCaveSpotlightPlan();
 if(!config&&screen==='book'&&learnBookMode==='new'&&w?.viewed&&!(w.equipped&&w.tuned)){
  const plan=giftaleWorkshopPlan();
  if(plan&&['remove','equip','tune'].includes(plan.step)){
   const targets=[...document.querySelectorAll('#app [data-workshop-action]')].filter(el=>el.dataset.workshopAction===plan.step&&plan.ids.includes(el.dataset.spellId)&&!el.disabled);
   const name=id=>{const s=p.learning.spells.find(s=>s.id===id);return s?learnName(s,p.learning):'魔法'};
   const msg=plan.step==='remove'?(plan.basic?'基礎5属性の中で威力÷MPが最も低い「'+name(plan.ids[0])+'」を装備解除してみよう。':'装備中の魔法を1つ解除して、空き枠を作ろう。'):plan.step==='equip'?'空いた枠に、冒険で覚えた好きな魔法を1つ装備してみよう。':'装備した「'+name(plan.ids[0])+'」の改良を押してみよう。';
   if(targets.length)config={step:plan.step,targets,msg,key:'workshop:'+plan.step+':'+plan.ids.join(',')};
  }
 }
 if(!config&&screen==='lab'){
  const prompt=document.querySelector('[data-spotlight-prompt]'),targets=[...document.querySelectorAll('[data-workshop-adjust],[data-workshop-summary],[data-workshop-save]')];
  if(prompt&&targets.length)config={step:'lab-adjust',targets,preferred:targets[0],key:'workshop-lab:'+learnEditId,inlinePrompt:prompt,msg:''};
 }
 if(!config){giftaleWorkshopSpotlightClear();giftaleWorkshopSpotlightKey='';return}
 const {step,targets,msg,key,group,compact,preferred,inlinePrompt}=config;
 const app=document.getElementById('app');if(!app||!targets.every(el=>app.contains(el))){giftaleWorkshopSpotlightClear();return}
 const viewport=()=>{
  const vv=window.visualViewport,ar=app.getBoundingClientRect(),nr=document.getElementById('nav')?.getBoundingClientRect();
  const top=Math.max(vv?.offsetTop||0,ar.top),bottom=Math.min((vv?.offsetTop||0)+(vv?.height||document.documentElement.clientHeight),ar.bottom,nr?.height?nr.top:Infinity);
  return {top,bottom:Math.max(top,bottom)};
 };
 if(key!==giftaleWorkshopSpotlightKey){
  giftaleWorkshopSpotlightKey=key;
  const focus=preferred||targets[0],r=focus.getBoundingClientRect(),v=viewport();
  // Do not move the board on the first aim tap: a second tap must hit the same cell.
  if(step!=='cast'&&step!=='cave-resistance'&&(r.top<v.top+3||r.bottom>v.bottom-3))(inlinePrompt||focus).scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 }
 document.body.classList.add('giftale-spotlight-active');
 document.querySelectorAll('.giftale-spotlight-target').forEach(el=>{if(!targets.includes(el))el.classList.remove('giftale-spotlight-target')});
 targets.forEach(el=>el.classList.add('giftale-spotlight-target'));
 let root=document.getElementById('giftale-workshop-spotlight');
 if(!root){root=document.createElement('aside');root.id='giftale-workshop-spotlight';root.className='spell-spotlight';root.innerHTML='<svg class="spell-spotlight-shade" aria-hidden="true" preserveAspectRatio="none"><path class="spell-spotlight-mask" fill-rule="evenodd"></path><path class="spell-spotlight-arrow"></path></svg><div class="spell-spotlight-bubble" role="status"><p></p></div>';app.append(root)}
 // One content-space overlay: both root and controls move with the actual scroll container,
 // including compositor-driven momentum scrolling on mobile. No viewport-fixed rings.
 root.style.width=app.clientWidth+'px';root.style.height='0px';
 const width=app.clientWidth,height=Math.max(app.clientHeight,app.scrollHeight);
 root.style.height=height+'px';
 const origin=root.getBoundingClientRect(),v=viewport(),top=Math.max(0,v.top-origin.top),bottom=Math.max(top,Math.min(height,v.bottom-origin.top)-3);
 const clip=(r,pad=0)=>giftaleSpotlightLocalRect(r,origin,width,height,pad);
 const all=targets.map(el=>({el,rect:clip(el.getBoundingClientRect())})).filter(x=>x.rect.r-x.rect.l>8&&x.rect.b-x.rect.t>8);
 const visible=all.filter(x=>x.rect.b>top+6&&x.rect.t<bottom-6);
 const current=visible.find(x=>x.el===preferred&&x.rect.t>=top&&x.rect.b<=bottom)||visible.find(x=>x.rect.t>=top&&x.rect.b<=bottom)||visible[0]||all.find(x=>x.el===preferred)||all[0];
 const bubble=root.querySelector('.spell-spotlight-bubble'),message=bubble.querySelector('p');
 message.textContent=msg;bubble.style.display=inlinePrompt?'none':'';
 const svg=root.querySelector('svg');svg.setAttribute('viewBox','0 0 '+width+' '+height);
 const path=root.querySelector('.spell-spotlight-mask'),arrow=root.querySelector('.spell-spotlight-arrow');
 const rectPath=r=>'M'+r.l+' '+r.t+'H'+r.r+'V'+r.b+'H'+r.l+'Z';
 const holes=[];
 const addHole=r=>{if(r.r-r.l>4&&r.b-r.t>4)holes.push(r)};
 // Keep combat context readable: the cast step includes the board and cast button.
 const board=step==='cast'?document.querySelector('.battle-board'):null;
 if(board)addHole(clip(board.getBoundingClientRect()));
 for(const {el,rect} of all){
  if(step==='equip'){
   const card=el.closest('.spell-book-card'),row=el.closest('.spell-book-actions');
   if(card&&row){const cr=card.getBoundingClientRect(),rr=row.getBoundingClientRect();addHole(clip({left:cr.left,right:cr.right,top:cr.top,bottom:Math.min(rr.top-8,cr.bottom)}))}
  }
  if(!board?.contains(el))addHole(rect);
 }
 if(step==='move'||step==='aim'){
  for(const el of app.querySelectorAll('[data-tutorial-cell]')){
   if(targets.includes(el)||!el.querySelector('.giftale-unit'))continue;
   addHole(clip(el.getBoundingClientRect()));
  }
 }
 if(inlinePrompt)addHole(clip(inlinePrompt.getBoundingClientRect()));
 path.setAttribute('d','M0 0H'+width+'V'+height+'H0Z'+holes.map(rectPath).join(''));
 if(inlinePrompt){
  arrow.setAttribute('d','');
  if(current){const a=current.rect,r=clip(inlinePrompt.getBoundingClientRect()),above=r.b<=a.t,below=r.t>=a.b,x=(a.l+a.r)/2,fromX=Math.max(r.l+10,Math.min(r.r-10,x)),fromY=above?r.b:r.t,toY=above?a.t-2:a.b+2,dir=above?1:-1;
   if((above||below)&&Math.abs(fromY-toY)>6&&Math.abs(fromY-toY)<240)arrow.setAttribute('d','M'+fromX+' '+fromY+'L'+x+' '+toY+'M'+(x-5)+' '+(toY-7*dir)+'L'+x+' '+toY+'L'+(x+5)+' '+(toY-7*dir));}
  return;
 }
 const horizontal=Math.max(10,(width-bubble.offsetWidth)/2);bubble.style.left=horizontal+'px';
 arrow.setAttribute('d','');
 const h=bubble.offsetHeight;
 let y=top+8;
 if(current){
  const a=current.rect,gr=group?clip(group.getBoundingClientRect()):null;
  const card=step==='equip'?current.el.closest('.spell-book-card'):null,cr=card?clip(card.getBoundingClientRect()):null;
  // Place the prompt outside the focused group whenever possible; keep all controls usable.
  let r=gr||cr||a;
  const nearby=visible.includes(current);
  if(nearby&&gr&&r.t-top<h+20&&bottom-r.b<h+20)r=a;
  const low=nearby?top:0,high=nearby?bottom:height;
  const spaceAbove=r.t-low,spaceBelow=high-r.b;
  let above=spaceAbove>=h+16&&(spaceBelow<h+16||!!gr||!!cr)||spaceBelow<h+16&&spaceAbove>spaceBelow;
  y=above?r.t-h-14:r.b+14;
  // If a prompt cannot fit on screen, keep it adjacent in the scrollable content
  // rather than covering the highlighted control.
  y=Math.max(3,Math.min(height-h-3,y));
  const targetX=(a.l+a.r)/2,targetY=above?a.t-2:a.b+2;
  const startX=Math.max(horizontal+12,Math.min(horizontal+bubble.offsetWidth-12,targetX)),startY=above?y+h:y,direction=above?1:-1;
  if(above?startY<targetY-5:startY>targetY+5)arrow.setAttribute('d','M'+startX+' '+startY+'L'+targetX+' '+targetY+'M'+(targetX-5)+' '+(targetY-7*direction)+'L'+targetX+' '+targetY+'L'+(targetX+5)+' '+(targetY-7*direction));
 }
 bubble.style.top=y+'px';
}
document.addEventListener('scroll',giftaleWorkshopSpotlightScroll,{capture:true,passive:true});window.addEventListener('resize',giftaleWorkshopSpotlightSchedule);window.visualViewport?.addEventListener('resize',giftaleWorkshopSpotlightSchedule);window.visualViewport?.addEventListener('scroll',giftaleWorkshopSpotlightScroll);document.addEventListener('close',giftaleWorkshopSpotlightSchedule,true);
function giftaleBookContext(){let lend=screen==='friendLend'&&friendLendDraft,owner=lend?friendLendOwner():screen==='companionMagic'?roster()[joinedCompanionIndex]:p,build=owner===p?p:companionBuild(owner.seed,p.level);return {lend:!!lend,owner,build,deck:lend?friendLendDraft.deck:build.learningDeck,spells:build.learning.spells.filter(s=>!lend||friendLendable(s))}}
function giftaleBookAction(name,id){return name+'('+esc(JSON.stringify(id))+')'}
function giftaleBookToggle(id){
 let x=giftaleBookContext();if(!x.spells.some(s=>s.id===id)||x.lend&&friendBusy)return;
 if(!x.deck.includes(id)&&x.deck.length>=6)return;
 if(x.lend){friendLendToggle(x.build.learning.spells.findIndex(s=>s.id===id));return}
 if(x.owner===p){
  const w=giftaleSpellWorkshopState(p);
  if(learnBookMode==='new'&&w?.viewed){
   if(!x.deck.includes(id))giftaleWorkshopMark('equipped',id);
   else if(w.equippedId===id&&!w.tuned){w.equipped=false;delete w.equippedId}
  }
  learnEquip(id);
 }else companionDeckToggle(roster().indexOf(x.owner),id)
}
function giftaleBookAuto(){let x=giftaleBookContext();if(x.lend&&friendBusy)return;let deck=learningAutoDeck(x.build).filter(id=>x.spells.some(s=>s.id===id));if(!deck.length)return;if(x.lend){friendLendDraft.deck=deck;render();return}if(x.owner===p){p.learningDeck=deck;save();render()}else companionDeckAuto(roster().indexOf(x.owner))}
var giftaleTuneReturn='';
function giftaleBookTune(id){let x=giftaleBookContext();if(!x.spells.some(s=>s.id===id)||x.lend&&friendBusy)return;if(x.lend&&!confirm('魔法の改良は貸出専用ではなく、本人の魔法性能にも反映されます。改良しますか？'))return;giftaleTuneReturn=x.lend?'friendLend':x.owner===p?'book':'companionMagic';if(x.owner===p){learnEditId=id;learnPatch=JSON.parse(JSON.stringify(p.learning.tuning?.[id]||{}));screen='lab';render()}else companionTuneOpen(roster().indexOf(x.owner),id)}
function giftaleBookBack(){if(giftaleTuneReturn==='friendLend'&&friendLendDraft){giftaleTuneReturn='';screen='friendLend';render();return}giftaleTuneReturn='';if(screen==='companionTune'){companionManageMagic(companionTuneDraft.i);return}p.managementMemberId=p.memberId;screen='book';render()}
function learnBookFilter(k,v){if(k==='core')learnBookCore=v;else if(k==='mode')learnBookMode=v;else learnBookQuery=v;let el=document.getElementById('learn-book-results');if(el)el.innerHTML=learnBookRows();giftalePersistResume()}
function learnRecovery(c,ch=p,compact=false){let q=c.strength,e=c.effect,parts=[];if(['heal','cure','life'].includes(e))parts.push((['light','life'].includes(c.core)?'自身＋範囲内の味方 HP回復量 ':'HP回復量 ')+Math.round((e==='cure'?40:30)*ch.power/100*q));if(['mana','supply'].includes(e))parts.push('MP回復量 '+Math.round(ch.mp*.15*q));if(e==='life')parts.push('自身＋範囲内の味方の状態異常解除');if(e==='regen')parts.push('HP継続回復 '+Math.round(12*ch.power/100*q)+' / ターン');if(e==='manaregen')parts.push('MP継続回復 '+Math.round(ch.mp*.05*q)+' / ターン');let pct=v=>Number((v*100).toFixed(1))+'%',sp=c.special||{},desc={boost:'与ダメージ＋'+pct(sp.rate||0),teamboost:'与ダメージ＋'+pct(learningArtCurve(q,1)),guard:'被ダメージ−'+pct(sp.rate||0),teamguard:'被ダメージ−'+pct(learningArtCurve(q,.8)),weak:'敵攻撃力−'+pct(sp.rate||0),break:'敵の被ダメージ＋'+pct(sp.rate||0),evade:'回避率 '+pct(sp.rate||0),shield:'次の攻撃を '+Math.round(ch.hp*.15*q)+' 軽減',reflect:'次の攻撃1回を無効化し、本来のダメージの '+pct(sp.rate||0)+' を反射',nullify:'攻撃・毒・火傷ダメージの無効化率 '+pct(sp.rate||0),rangebuff:'射程＋'+(sp.distance||1)+'マス（合計最大6）',movebuff:'移動距離＋'+(sp.distance||1)+'マス',slow:'敵の移動距離−'+(sp.distance||1)+'マス',root:'敵の移動を禁止',blind:'敵の攻撃失敗率 '+pct(sp.rate||0),block:'敵の回復を阻止',seal:'敵の通常攻撃・移動以外の特殊能力を封印',clean:'範囲内の味方の状態異常を解除',wall:'壁の耐久値 '+Math.max(1,Math.round(ch.hp*.4*q)),push:'敵を最大 '+(sp.distance||1)+'マス押す',pull:'敵を最大 '+(sp.distance||1)+'マス引く',dash:'範囲内の敵・味方を個別に範囲内の空き位置へ転移',swap:'対象と位置交換',freeze:'行動不能率 '+pct(sp.chance||0)+'（成功時 '+c.duration+'ターン）',time:'自身＋範囲内の行動済み味方の再行動率 '+pct(sp.chance||0)+'（各自1回／敵ターンまで）',interrupt:'詠唱妨害率 '+pct(sp.chance||0),poison:'毒：最大HPの '+pct(sp.rate||0)+' / ターン',burn:'火傷：最大HPの '+pct(sp.rate||0)+' / ターン',field:'持続床ダメージ '+Math.round(8*q)+' / ターン',gravity:'現在HPの '+pct(sp.rate||0)+' 割合ダメージ（耐性無視・先に発動）',pierce:'100%以下の耐性を '+pct(sp.floor||1)+' に変更（自身の攻撃にも適用）',resonance:'次の直接攻撃ダメージ＋'+pct(sp.rate||0)+'（1回のみ）',space:'転移効果は未実装',erode:'100%以下の敵耐性を '+pct(sp.floor||1)+' に変更',mpbuff:'消費軽減効果は未実装',effectbuff:'効果強化は未実装'}[e];if(desc)parts.push(desc);if(['regen','manaregen','boost','teamboost','guard','teamguard','weak','break','evade','shield','reflect','nullify','rangebuff','movebuff','slow','root','blind','block','seal','wall','poison','burn','field','pierce','erode'].includes(e))parts.push('持続 '+c.duration+'ターン');if(c.hpCost)parts.push('最大HP消費 '+c.hpCost);return parts.length?(compact?'<br>':'<p>')+parts.join(compact?'<br>':' / ')+(compact?'':'</p>'):''}
function learnBookRows(){
 let x=giftaleBookContext(),n=x.build,q=learnBookQuery.trim().toLowerCase(),w=!x.lend&&x.owner===p?giftaleSpellWorkshopState(p):null,guided=learnBookMode==='new'&&w?.viewed&&!(w.equipped&&w.tuned);
 let rows=[...x.spells].reverse().filter(s=>guided?w.spellIds.includes(s.id):(learnBookCore==='all'||s.core===learnBookCore)&&(learnBookMode!=='deck'||x.deck.includes(s.id))&&(!q||[learnName(s,n.learning),learnDef(s).name,learnMeta(learningEffectiveSpell(n.learning,s.id))].join(' ').toLowerCase().includes(q)));
 return (guided?'':'<p class="muted">'+rows.length+' / '+x.spells.length+'種類</p>')+(rows.length?rows.map(s=>{
  let v=learningEffectiveSpell(n.learning,s.id),c=learningPerformance(n.learning,v,n),equipped=x.deck.includes(s.id),disabled=equipped||x.deck.length>=6;
  return '<section class="panel spell-book-card"><div class="spell-book-card-title"><strong>'+learnIcon(s)+' '+esc(learnName(v,n.learning))+'</strong>'+(guided?'<small>Lv.'+s.level+'で習得</small>':'')+'</div><p class="muted">'+esc(learnMeta(v))+'</p><p>'+(c.attack?'威力 '+c.damage+' / ':'')+'MP '+c.mp+' / 射程 '+c.range+' / 範囲 '+c.tiles+'マス</p>'+learnRecovery(c,n)+'<div class="spell-book-actions"><button class="spell-equip" data-workshop-action="equip" data-spell-id="'+esc(s.id)+'" '+(disabled?'disabled ':'')+'onclick="'+giftaleBookAction('giftaleBookToggle',s.id)+'">'+(equipped?'✓ 装備中':'装備')+'</button><button class="spell-tune" data-workshop-action="tune" data-spell-id="'+esc(s.id)+'" onclick="'+giftaleBookAction('giftaleBookTune',s.id)+'">改良</button></div></section>';
 }).join(''):'<p>条件に一致する魔法がありません。</p>')
}
function learnBookDeck(){let x=giftaleBookContext(),n=x.build;return panel('<div class="book-deck-heading"><h2>装備中の魔法 '+x.deck.length+'/6</h2>'+btn('自動編成','giftaleBookAuto()')+'</div><div class="battle-deck">'+x.deck.map(id=>{let s=learningEffectiveSpell(n.learning,id),c=learningPerformance(n.learning,s,n);return '<div style="min-width:0;display:flex;flex-direction:column;gap:4px"><div class="battle-spell" style="height:auto;flex:1"><span>'+learnIcon(s)+'</span><strong>'+esc(learnName(s,n.learning))+'</strong><small>'+learnShapeNames[s.shape]+' / 射程 '+c.range+'<br>'+(c.attack?'威力 '+c.damage+' / ':'')+'MP '+c.mp+(c.hpCost?'<br>最大HP −'+c.hpCost:'')+'</small></div><button data-workshop-action="remove" data-spell-id="'+esc(id)+'" '+(!x.lend&&x.deck.length===1?'disabled ':'')+'onclick="'+giftaleBookAction('giftaleBookToggle',id)+'">装備解除</button></div>'}).join('')+Array.from({length:Math.max(0,6-x.deck.length)},()=>'<div class="battle-spell" style="opacity:.65;justify-content:center;text-align:center">空き枠</div>').join('')+'</div>')}
function learnBook(){let x=giftaleBookContext(),w=!x.lend&&x.owner===p?giftaleSpellWorkshopState(p):null;if(learnBookMode==='new'&&(!w?.viewed||w.equipped&&w.tuned))learnBookMode='all';if(learnBookMode==='new'&&w)return learnBookDeck()+'<h2>冒険で覚えた魔法</h2><div id="learn-book-results">'+learnBookRows()+'</div>';let defs=[...learningAttributes,...learningArts].filter(a=>x.spells.some(s=>s.core===a.id));if(learnBookCore!=='all'&&!defs.some(a=>a.id===learnBookCore))learnBookCore='all';return learnBookDeck()+panel('<h2>魔法を探す</h2>'+choices('属性・術式',[['all','すべて'],...defs.map(a=>[a.id,esc(a.name)])],learnBookCore,k=>"learnBookCore='"+k+"';render()")+choices('表示',[['all','すべて'],['deck','装備中のみ']],learnBookMode,k=>"learnBookMode='"+k+"';render()")+'<label>検索 <input id="learn-book-search" type="search" placeholder="魔法名・属性・形状" value="'+esc(learnBookQuery).replace(/"/g,'&quot;')+'" oninput="learnBookFilter(\'query\',this.value)" style="width:100%;box-sizing:border-box"></label>'+btn('絞り込み解除',"learnBookCore='all';learnBookMode='all';learnBookQuery='';render()"))+'<h2>習得済み魔法</h2><div id="learn-book-results">'+learnBookRows()+'</div>'}
let learnEditId=null,learnPatch={};
function learnEdit(id){learnEditId=id;learnPatch=JSON.parse(JSON.stringify(p.learning.tuning?.[id]||{}));go('lab')}
function giftaleWorkshopTrack(stage,repeat=false){
 if(!giftaleBetaTrackingAllowed()||giftaleResetting||giftaleCloudConflict||giftaleRestorePending())return;
 const analytics=accountSave.analyticsV1??={milestones:{},runs:{},tutorial:{},screens:{}};
 if(giftaleWorkshopRecord(analytics,stage,new Date().toISOString(),repeat))try{save()}catch(e){console.warn('Workshop telemetry save deferred')}
}
function giftaleWorkshopGuideActive(spell){
 const w=giftaleSpellWorkshopState(p),plan=w&&giftaleWorkshopPlan();
 return !!(spell&&w?.viewed&&giftaleTutorialCompleteReady()&&!giftaleTuneReturn&&plan?.step==='tune'&&plan.ids.includes(spell.id));
}
function giftaleWorkshopGuided(spell){
 return giftaleWorkshopGuideActive(spell)?giftaleWorkshopGuidedPlan(spell,p.learning.tuning?.[spell.id]||{},learnPatch):null;
}
function giftaleWorkshopGuidedAdjust(){
 const spell=p.learning.spells.find(s=>s.id===learnEditId),plan=giftaleWorkshopGuided(spell);
 if(!plan||plan.step==='review')return;
 learnPatch=plan.step==='lower'?plan.down:plan.up;
 giftaleWorkshopTrack(plan.step);render();
}
function giftaleWorkshopTrackManualError(){
 if(!giftaleTutorialCompleteReady())return;
 try{learningTunePreview(p.learning.spells.find(s=>s.id===learnEditId),learnPatch)}catch{giftaleWorkshopTrack('adjust_error',true)}
}
function learnAdjust(k,d){learnPatch.delta??={};let v=(learnPatch.delta[k]||0)+d;learnPatch.delta[k]=v;giftaleWorkshopTrackManualError();render()}
function learnShape(k){learnPatch.shape=k;giftaleWorkshopTrackManualError();render()}
function giftaleWorkshopDraftChanged(spell){
 if(!spell)return false;
 try{let before=learningEffectiveSpell(p.learning,spell.id),after=learningTunePreview(spell,learnPatch);return before.shape!==after.shape||JSON.stringify(before.stats)!==JSON.stringify(after.stats)||spell.shape!==after.shape||JSON.stringify(spell.stats)!==JSON.stringify(after.stats)}catch{return false}
}
function giftaleTutorialCompleteReady(){return p.giftaleIntro==='done'&&!!p.records?.['grass-cave']&&!p.tutorialCompleteV2&&!p.spellWorkshopV1?.tuned}
function giftaleFinishWorkshop(){
 const w=p.spellWorkshopV1;if(w){w.tuned=true;w.dismissed=true;w.equipped=true;w.equippedId=learnEditId}
 p.tutorialCompleteV2=true;learnBookMode='all';giftaleTuneReturn='';screen='book';
 titleMigrate(p);let owned=p.titleUnlocked??=[];if(!owned.includes('tutorial-original-traveler'))owned.push('tutorial-original-traveler');
}
function giftalePwaOpen(){window.giftalePwa?.open(giftaleLinkKnownUser===giftaleCloudUser&&giftaleLinkKnownState==='linked')}
function giftalePwaLinkCompleteCheck(){
 if(!giftaleCloudReady||giftaleCloudConflict||giftaleResetting||giftaleRestorePending()||giftaleFlowActive||['battle','intro'].includes(screen)||!giftaleCloudUser||giftaleLinkKnownUser!==giftaleCloudUser||giftaleLinkKnownState!=='linked')return;
 if(window.giftalePwa?.takeLinkComplete(giftaleCloudUser))queueGuide('Google連携が完了しました！',{pwaLinked:true});
}
function learnCommit(){
 const spell=p.learning.spells.find(s=>s.id===learnEditId);if(!spell||screen!=='lab')return;
 try{renewalApplyTuning(p.learning,spell,learnPatch)}catch(e){queueGuide('改良を保存できませんでした。',String(e.message));return}
 achievementAdd(p,'magicTuneSaves');const first=!p.renewalIntroTune&&p.giftaleIntro==='done';
 if(first){p.renewalIntroTune=true;p.renewalFirstTune={id:spell.id,name:learnName(spell),option:renewalOptionName(renewalOptions(p.learning,spell).find(c=>renewalPatchKey(spell,c.patch)===renewalPatchKey(spell,learnPatch)),p.learning,spell,p)};p.guideSeen??={};p.guideSeen.dex=true;p.guideSeen.lab=true;p.guideSeen.dungeon=true;screen='home';giftaleTuneReturn='';}
 save();render();if(!first)queueGuide('改良を保存しました。','戦闘外なら後からいつでも変更できます。');
}

function learnResetConfirm(){let d=document.createElement('dialog');d.className='guide-dialog';d.innerHTML='<h2>初期化しますか？</h2><p>この魔法の改良を取り消し、習得時の性能に戻します。</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><button onclick="this.closest(\'dialog\').close()">キャンセル</button><button class="primary" id="learn-reset-ok">初期化する</button></div>';document.body.append(d);d.addEventListener('close',()=>d.remove());d.querySelector('#learn-reset-ok').onclick=()=>{learningTuneReset(p.learning,learnEditId);achievementAdd(p,'magicTuneResets');learnPatch={};save();d.close();render();queueGuide('初期化しました。','習得時の性能に戻しました。')};d.showModal()}
function giftaleTuneError(e){return ({'stat out of bounds':'これ以上調整できません。','construction budget exceeded':'強化するには、同じ分だけ別の性能ポイントを下げてください。','tuning limit':'変化量が多すぎます。','invalid adjustment':'変化量が多すぎます。','shape outside form':'同じ展開方式の形状だけに変更できます。'})[e.message]||'この組み合わせでは改良できません。'}
function giftaleWorkshopExampleApply(){
 const spell=p.learning.spells.find(s=>s.id===learnEditId),w=giftaleSpellWorkshopState(p);if(!spell||!w||w.tuned||learnBookMode!=='new'||giftaleWorkshopPlan()?.step!=='tune'||!giftaleWorkshopPlan().ids.includes(learnEditId))return;
 const example=giftaleWorkshopTuneExample(spell,learnPatch);if(!example)return;learnPatch=example.patch;render();
}
const giftaleWorkshopFieldNames={strength:'効果強度',efficiency:'消費効率',range:'射程',area:'範囲',duration:'持続時間'};
function giftaleTuneComparison(before,after,ch,error=''){
 const val=v=>v===undefined||v===null?'—':esc(v);
 const row=(label,key,lowerBetter=false)=>{
  const x=before[key],y=after?.[key],changed=after&&x!==y,good=changed&&(lowerBetter?y<x:y>x);
  return '<tr><th scope="row">'+label+'</th><td class="tune-old">'+val(x)+'</td><td class="tune-arrow" aria-hidden="true">→</td><td class="tune-new'+(changed?' '+(good?'tune-gain':'tune-loss'):'')+'">'+val(y)+'</td></tr>';
 };
 const a=learnRecovery(before,ch),z=after?learnRecovery(after,ch):'';
 return '<section class="tune-comparison" data-workshop-summary aria-label="性能比較"><table><thead><tr><th scope="col">性能</th><th scope="col">改良前</th><th aria-hidden="true"></th><th scope="col">改良後</th></tr></thead><tbody>'+
 (before.attack||after?.attack?row('威力','damage'):'')+row('消費MP','mp',true)+(before.hpCost||after?.hpCost?row('最大HP消費','hpCost',true):'')+row('射程','range')+row('範囲（マス）','tiles')+row('持続（ターン）','duration')+'</tbody></table>'+
 (error?'<p class="tune-error" role="status">'+esc(error)+'</p>':'')+
 (a||z?'<div class="tune-effects">'+(a===z?z:'<div><small>追加効果・改良前</small>'+a+'</div><div><small>追加効果・改良後</small>'+(after?z:'<p>—</p>')+'</div>')+'</div>':'')+'</section>';
}
function giftaleTuneAdjustRows(spell,patch,action){
 return '<div class="tune-adjustments">'+learningTuneFields(spell).map(k=>{
  const name=giftaleWorkshopFieldNames[k],n=patch.delta?.[k]||0;
  return '<div class="tune-adjust-row" data-workshop-adjust><span class="tune-field">'+esc(name)+'</span><div class="tune-stepper"><button type="button" aria-label="'+esc(name)+'を1下げる" onclick="'+action+"('"+k+"',-1)"+'">−</button><output aria-label="'+esc(name)+'の調整値" class="'+(n?'tune-delta':'')+'">'+(n>0?'+':'')+n+'</output><button type="button" aria-label="'+esc(name)+'を1上げる" onclick="'+action+"('"+k+"',1)"+'">＋</button></div></div>';
 }).join('')+'</div>';
}
function giftaleTuneEditor(spell,patch,owner,adjust,shape,commit,reset,tip=''){
 const before=learningPerformance(owner.learning,learningEffectiveSpell(owner.learning,spell.id),owner);let after,error;
 try{after=learningPerformance(owner.learning,learningTunePreview(spell,patch),owner)}catch(e){error=giftaleTuneError(e)}
 const forms=learningShape[spell.form];
 return panel('<div class="tune-editor"><div class="tune-heading"><div><h2>'+esc(learnName(spell,owner.learning))+'</h2><p class="muted">'+esc(learnMeta(spell))+'</p></div>'+btn('魔法書に戻る','giftaleBookBack()')+'</div>'+
 tip+giftaleTuneComparison(before,after,owner,error)+'<h3 class="tune-section-heading">性能の調整</h3><p class="tune-hint">強化する分だけ、別の性能を下げてください。</p>'+giftaleTuneAdjustRows(spell,patch,adjust)+
 (forms.length>1?'<div class="tune-shapes">'+choices('形状',forms.map(k=>[k,learnShapeNames[k]]),patch.shape||spell.shape,k=>shape+"('"+k+"')")+'</div>':'')+
 '<div class="tune-actions">'+btn('初期性能に戻す',reset)+('<button type="button" class="primary" data-workshop-save '+(!after?'disabled ':'')+'onclick="'+commit+'">改良を保存</button>')+'</div></div>');
}

function giftaleWorkshopGuidedLab(spell,plan){
 const name=k=>giftaleWorkshopFieldNames[k],base=learningEffectiveSpell(p.learning,spell.id),current=learningTunePreview(spell,learnPatch);
 const a=learningPerformance(p.learning,base,p),z=learningPerformance(p.learning,current,p);
 const header='<div class="tune-heading"><div><h2>'+esc(learnName(spell))+'</h2><p class="muted">'+esc(learnMeta(spell))+'</p></div>'+btn('魔法書に戻る','giftaleBookBack()')+'</div>';
 const step=plan.step;
 if(step!=='review'){
  const field=step==='lower'?plan.from:plan.to,delta=step==='lower'?-1:1;
  const msg=step==='lower'?'強化するためのポイントを作ろう。':'空いたポイントで別の性能を強化しよう。';
  return panel('<div class="tune-editor">'+header+'<div class="spell-workshop-callout tune-guided"><h3>初めての改良 '+(step==='lower'?'1 / 3':'2 / 3')+'</h3><p>'+esc(msg)+'</p><div class="tune-adjust-row"><span class="tune-field">'+esc(name(field))+'</span><span class="tune-guided-value">'+current.stats[field]+' → '+(current.stats[field]+delta)+'</span><button type="button" class="primary" aria-label="'+esc(name(field))+(delta<0?'を1下げる':'を1上げる')+'" onclick="giftaleWorkshopGuidedAdjust()">'+(delta<0?'−1':'＋1')+'</button></div></div>'+giftaleTuneComparison(a,z,p)+'</div>');
 }
 giftaleWorkshopTrack('review');
 return panel('<div class="tune-editor">'+header+'<div class="spell-workshop-callout tune-guided"><h3>初めての改良 3 / 3</h3><p>改良前と比べてみよう。確認できたら保存しよう！</p></div>'+giftaleTuneComparison(a,z,p)+'<button type="button" class="primary tune-save" data-workshop-save onclick="learnCommit()">改良を保存</button></div>');
}
function giftaleWorkshopLabTip(spell){
 return giftaleWorkshopGuideActive(spell)?giftaleInlineSpotlightPrompt('この魔法は自由に調整できます。変更しなくてもOK！ 下の「改良を保存」を押してチュートリアルを終えよう。'):'';
}
function learnLab(){
 if(!learnEditId)return panel('<h2>改良する魔法を選択</h2>'+p.learning.spells.map(s=>btn(esc(learnName(s)),"learnEdit('"+s.id+"')")).join(''));
 const spell=p.learning.spells.find(s=>s.id===learnEditId);if(!spell)return panel(btn('魔法書に戻る','giftaleBookBack()'));
 return renewalTuneEditor(spell,learnPatch,p,false);
}

helpText.home='レベルアップで魔法を自動習得します。魔法書で装備し、魔法書で改良できます。';helpText.lab='候補から改良を選び、戦闘外で変更できます。';helpText.book='習得魔法から最大6種類を装備します。';


// Party battle adapter: each member owns its resources, position and deck.
D.push(['双星の砦',8,[[['魔騎士',380,45,0],['嵐騎士',420,50,3]],[['古代竜',850,90,1],['炎兵',220,35,3]],[['双星の守護竜',1500,105,4],['魔騎士',400,45,0]]]],['幻影の迷宮',9,[[['雷鳥',400,50,0],['魔騎士',450,55,0]],[['古代竜',1100,110,1],['嵐騎士',500,65,3]],[['幻影の番人',2100,140,4],['魔騎士',500,55,0]]]],['共闘の聖域',10,[[['古代竜',1200,110,1],['嵐騎士',550,65,3]],[['天空竜',1300,120,2],['魔騎士',600,65,0]],[['聖域の試練主',3000,165,4],['古代竜',1000,100,1]]]]);
dungeonIds.push('twin-fort','phantom-maze','union-sanctuary');
D.push(
['白銀の廃都',11,[[['骸骨兵',420,55,0],['魔導兵',380,70,3],['石像兵',650,65,1]],[['氷狼',500,65,0],['氷狼',500,65,0],['魔導兵',450,80,3],['石像兵',700,70,1]],[['白銀の巨人',2500,125,4],['骸骨兵',600,70,0],['魔導兵',500,85,3]]]],
['月影の回廊',12,[[['影蜘蛛',600,70,0],['月光鳥',550,85,0],['骸骨兵',650,75,0]],[['影蜘蛛',700,80,0],['魔導兵',600,90,3],['月光鳥',650,90,0],['石像兵',850,85,1]],[['月影の祭司',3400,155,4],['影蜘蛛',750,85,0],['月光鳥',700,95,0],['魔導兵',650,95,3]]]],
['忘却の王宮',13,[[['黒騎士',850,90,0],['魔導兵',700,100,3],['石像兵',1000,95,1]],[['黒騎士',900,100,0],['黒騎士',900,100,0],['月光鳥',800,105,0],['影蜘蛛',800,90,0]],[['忘却の王',4400,185,4],['黒騎士',1000,110,0],['魔導兵',850,110,3],['石像兵',1100,100,1]]]],
['星降る荒野',14,[[['星狼',950,105,0],['星狼',950,105,0],['星界兵',850,120,3],['月光鳥',850,110,0]],[['虚空竜',1700,130,1],['星界兵',950,130,3],['星狼',1000,110,0],['黒騎士',1100,115,0],['月光鳥',900,120,0]],[['星界の巨人',5000,200,4],['星界兵',1000,135,3],['星狼',1100,120,0],['黒騎士',1200,125,0]]]],
['古代の封印門',15,[[['虚空竜',1900,145,1],['星界兵',1100,145,3],['黒騎士',1300,135,0],['星狼',1150,125,0]],[['虚空竜',2100,155,1],['虚空竜',2100,155,1],['星界兵',1200,150,3],['月光鳥',1100,140,0],['黒騎士',1400,145,0]],[['封印門の守護竜',6500,235,4],['星界兵',1300,160,3],['黒騎士',1500,155,0],['星狼',1300,145,0],['月光鳥',1200,150,0]]]],
['世界樹の頂',16,[[['星界兵',1400,170,3],['黒騎士',1600,165,0],['虚空竜',2400,175,1],['星狼',1450,155,0]],[['虚空竜',2600,190,1],['星界兵',1500,180,3],['黒騎士',1700,175,0],['月光鳥',1400,170,0],['星狼',1500,165,0]],[['世界樹の守護者',8500,270,4],['虚空竜',2800,200,1],['星界兵',1600,190,3],['黒騎士',1800,185,0],['星狼',1600,175,0]]]]);
dungeonIds.push('silver-city','moon-corridor','forgotten-palace','star-waste','void-gate','world-tree');
rewards.push(3300,4300,5500,7000,8800,11000);
D[0]=['草原の洞窟',1,[[['ゴブリン',55,12,0],['スライム',30,6,0]],[['ゴーレム',125,24,1],['ゴブリン',35,9,0]]]];
const giftaleProduction=false;
const giftaleSupabaseUrl='';
const giftaleSupabaseKey='';
const giftaleMasterCache='giftale-dev-master-v1';
function giftaleApplyMaster(row){
 const v=row?.payload;
 if(!Number.isInteger(row?.version)||row.version<69||!Array.isArray(v?.D)||v.D.length!==15||JSON.stringify(v.dungeonIds)!==JSON.stringify(dungeonIds.slice(0,endgameStoryCount))||!Array.isArray(v.rewards)||v.rewards.length!==16||!v.rewards.every(n=>Number.isFinite(n)&&n>0)||!v.D.every(d=>Array.isArray(d)&&typeof d[0]==='string'&&Number.isInteger(d[1])&&d[1]>0&&d[1]<=v.rewards.length&&Array.isArray(d[2])&&d[2].length===3&&d[2].every(f=>Array.isArray(f)&&f.length>0&&f.every(e=>Array.isArray(e)&&typeof e[0]==='string'&&Number.isFinite(e[1])&&e[1]>0&&Number.isFinite(e[2])&&e[2]>=0&&Number.isInteger(e[3])&&e[3]>=0&&e[3]<=4))))return false;
 D.splice(0,endgameStoryCount,...v.D.map(storyDungeonDisplay));rewards.splice(0,16,...v.rewards);return true;
}
try{giftaleApplyMaster(JSON.parse(localStorage.getItem(giftaleMasterCache)))}catch(e){console.warn('Master cache ignored',e)}
async function giftaleRefreshMaster(){return; /* local scenario data only */
 try{
 const response=await fetch(giftaleSupabaseUrl+'/rest/v1/giftale_master?id=eq.dungeons&select=version,payload',{headers:{apikey:giftaleSupabaseKey},signal:AbortSignal.timeout(5000)});
 if(!response.ok)throw Error('Master HTTP '+response.status);
 const [row]=await response.json();
 if(screen==='battle'){return}
 if(giftaleApplyMaster(row)){try{localStorage.setItem(giftaleMasterCache,JSON.stringify(row))}catch(e){} if(screen==='dungeon')render();}
 }catch(e){console.warn('Using local dungeon data',e)}
}

function roster(){return [p.companion,...(p.extraCompanions||[])].filter(Boolean)}
function chapterSize(id){return endgameStage(id)?.partyMax??renewalStoryPartySize(id)}
function chapterAvailable(id){if(endgameStage(id))return endgameAvailable(id);return id===0||id===1&&!!p.records[dungeonIds[0]]||id===2&&!!p.records[dungeonIds[1]]||id>=3&&id<6&&partyUnlocked()||id>=6&&id<9&&!!p.records[dungeonIds[5]]||id>=9&&id<12&&!!p.records[dungeonIds[8]]||id>=12&&!!p.records[dungeonIds[11]]}
function pendingRecruit(){return renewalPendingRecruit(p,roster().length)}
function partyUnlocked(){return !!(p.records[dungeonIds[2]]||p.records[dungeonIds[5]])}
function learningAutoDeck(n){let pool=n.learning.spells.filter(s=>{let a=learnDef(s);return a&&!a.retired&&a.effect!=='space'&&!(a.effect==='dash'&&s.form==='basic')}),deck=[],names=new Set(),counts={},attacks=0,techniques=0;const add=s=>{deck.push(s.id);names.add(learnBaseName(s));counts[s.core]=(counts[s.core]||0)+1;if(s.core.startsWith('@'))techniques++;else attacks++};let rare=pool.filter(s=>learnDef(s).tier==='rare').sort((a,b)=>b.budget-a.budget||b.level-a.level||a.id.localeCompare(b.id))[0];if(rare)add(rare);while(deck.length<6){let options=pool.filter(s=>!deck.includes(s.id)&&!names.has(learnBaseName(s)));if(!options.length)options=pool.filter(s=>!deck.includes(s.id));if(deck.length===5&&techniques===0){let arts=pool.filter(s=>!deck.includes(s.id)&&s.core.startsWith('@'));if(arts.length)options=arts}if(!options.length)break;let score=s=>{let c=learningPerformance(n.learning,s,n),a=learnDef(s),tier=a.tier==='rare'?5:a.tier==='advanced'?3:0;return tier+(c.attack?Math.min(12,3*c.damage/Math.max(1,c.mp))+Math.min(2,(c.tiles-1)*.25)+c.range*.25:3+s.budget*.12+Math.min(3,(c.tiles-1)*.2))-(counts[s.core]||0)*4};add(options.sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id))[0])}return deck}

// Post-story management keeps the original progress object as the shared account root.
function friendChapterUnlocked(){return !!p.records?.[dungeonIds[2]]}
function partyManagementUnlocked(){return !!p.records?.[dungeonIds[endgameStoryCount-1]]&&roster().length===3}
function mainCompanion(){return partyManagementUnlocked()?roster().find(c=>c.seed===p.mainCompanionSeed):null}
function setMainCompanion(i){if(!partyManagementUnlocked())return;p.mainCompanionSeed=i<0?null:roster()[i]?.seed;p.managementMemberId=(i<0?p:roster()[i])?.memberId;save();render()}
function giftalePostClearGuide(){if(!partyManagementUnlocked())return;let k=screen==='home'?'home':screen==='book'||screen==='companionMagic'?'book':screen==='friendLend'?'lend':null;if(!k)return;p.postClearGuideSeen??={};if(p.postClearGuideSeen[k])return;p.postClearGuideSeen[k]=true;save();let messages={home:['仲間の個別管理が解放されました','右側の仲間のアイコンをタップすると表示キャラクターを切り替えられます。仲間の着せ替え・称号の変更も可能になりました。'],book:['仲間の魔法書が解放されました','上のキャラクターを選択すると仲間の魔法を管理できます。装備魔法は固定され、自動編成を押すか手動で変更するまで変わりません。仲間の着せ替え・称号もホームから変更できます。'],lend:['仲間も貸出可能になりました','主人公だけでなく仲間も1人選んでフレンドに貸し出せます。貸出専用の装備魔法・外見を設定し、保存すると公開されます。']};queueGuide(...messages[k])}
function mainCharacterPicker(){if(!partyManagementUnlocked())return '';let active=mainCompanion()||p;return '<div class="home-companion-picker" aria-label="表示するキャラクター">'+[p,...roster()].map((c,i)=>c===active?'':'<button aria-label="'+esc(c===p?giftalePlayerName(p.avatarName):c.name)+'に切り替え" onclick="setMainCompanion('+(i-1)+')">'+avatarSVG(c===p?playerAvatar():c.appearance,true)+'<small>'+esc(c===p?giftalePlayerName(p.avatarName):c.name)+'</small></button>').join('')+'</div>'}
function companionDeckToggle(i,id){if(!renewalMagicManagement())return;let c=roster()[i];if(!c)return;let n=companionBuild(c.seed,p.level),d=[...n.learningDeck];if(!n.learning.spells.some(s=>s.id===id))return;if(d.includes(id)){if(d.length===1)return;d=d.filter(x=>x!==id)}else if(d.length<6)d.push(id);c.manualDeck=d;save();render()}
function companionDeckAuto(i){if(!renewalMagicManagement()||!roster()[i])return;let c=roster()[i],n=companionBuild(c.seed,p.level);c.manualDeck=learningAutoDeck(n);save();render()}
function companionManageMagic(i){if(!renewalMagicManagement()||!roster()[i])return;joinedCompanionIndex=i;p.managementMemberId=roster()[i].memberId;screen='companionMagic';save();render()}
function companionMagicPage(){let c=roster()[joinedCompanionIndex];if(!renewalMagicManagement()||!c)return panel(btn('戻る',"go('dex')"));return '<h2>'+esc(c.name)+'の魔法書</h2>'+learnBook()}
let companionTuneDraft=null;
function companionTuneOpen(i,id){if(!renewalMagicManagement()||!roster()[i])return;let c=roster()[i],n=companionBuild(c.seed,p.level);if(!n.learning.spells.some(s=>s.id===id))return;companionTuneDraft={i,id,patch:JSON.parse(JSON.stringify(n.learning.tuning?.[id]||{}))};screen='companionTune';render()}
function companionTuneAdjust(k,d){let t=companionTuneDraft;if(!t)return;t.patch.delta??={};t.patch.delta[k]=(t.patch.delta[k]||0)+d;render()}
function companionTuneShape(k){if(companionTuneDraft){companionTuneDraft.patch.shape=k;render()}}
function companionTuneCommit(reset=false){let t=companionTuneDraft,c=t&&roster()[t.i];if(!renewalMagicManagement()||!c)return;let n=companionBuild(c.seed,p.level);try{if(reset)learningTuneReset(n.learning,t.id);else renewalApplyTuning(n.learning,n.learning.spells.find(s=>s.id===t.id),t.patch);c.magicTuning=JSON.parse(JSON.stringify(n.learning.tuning||{}));if(reset)t.patch={};save();render();queueGuide(reset?'改良を初期化しました。':'改良を保存しました。',reset?'習得時の性能に戻しました。':'仲間の魔法の性能に反映されました。')}catch(e){alert(e.message)}}
function companionTunePage(){let t=companionTuneDraft,owner=t&&roster()[t.i];if(!renewalMagicManagement()||!owner)return panel(btn('戻る',"go('dex')"));let n=companionBuild(owner.seed,p.level),s=n.learning.spells.find(s=>s.id===t.id);if(!s)return panel(btn('魔法書に戻る','giftaleBookBack()'));return renewalTuneEditor(s,t.patch,n,true)}
function giftaleCompanionResetConfirm(){if(confirm('この魔法の改良を取り消し、習得時の性能に戻しますか？'))companionTuneCommit(true)}

function companionBuild(seed,level,isolated=false){let owner=isolated?null:roster().find(c=>c.seed===seed),n={level,achievementStats:owner?(owner.achievementStats??={}):{},uses:owner?(owner.uses??={}):{},spellUses:owner?(owner.spellUses??={}):{},learning:learningCreate(seed,!!owner?.renewalLegacyOpening,owner&&owner.renewalCandidateVersion!==3?2:3)};rebuildBaseStats(n,learningRandom(seed^0x63c52b8e));learningAdvance(n.learning,level);retireEffectBuff(n);if(owner&&renewalMagicManagement()&&owner.magicTuning){n.learning.tuning={};for(const [id,patch] of Object.entries(owner.magicTuning)){let s=n.learning.spells.find(x=>x.id===id);if(s&&renewalValidPatch(n.learning,s,patch))n.learning.tuning[id]=JSON.parse(JSON.stringify(patch))}}if(owner&&renewalMagicManagement()&&Array.isArray(owner.manualDeck)){let d=[...new Set(owner.manualDeck)].filter(id=>n.learning.spells.some(s=>s.id===id)).slice(0,6);if(d.length){n.learningDeck=d;return n}}n.learningDeck=learningAutoDeck(n);return n}
function partyNPC(){return companionBuild(p.companion.seed,p.level)}
const avatarPalettes=[['#344c78','#e1d4b5','#454550','#79543b'],['#45634c','#b6b28a','#594a39','#362d25'],['#783c50','#d4b36c','#35323c','#493237'],['#ded9cb','#7896b3','#a8a5a1','#655749'],['#35313f','#79628e','#24252c','#49434e'],['#b58b53','#e7d5b3','#71624b','#644533'],['#476e77','#d9b47a','#394953','#473b34'],['#755b89','#e4c6a0','#464052','#594438']];
function avatarData(seed){let r=learningRandom(seed^0x5ab1c9),pick=a=>a[Math.floor(r()*a.length)];let gender=pick(['男','女']);return {gender,hair:pick(gender==='男'?[0,1,2,6,7,8]:[3,4,5,9,10,11]),hairColor:pick(['#382b28','#765039','#bd9250','#c4c5ce','#8d4938','#343747']),skin:pick(['#f2c9a5','#e0ac82','#bc855e','#895b43']),palette:Math.floor(r()*avatarPalettes.length),style:Math.floor(r()*4),eyes:pick(['#393239','#425c66','#67513d']),face:Math.floor(r()*4),eyeShape:Math.floor(r()*4),brow:Math.floor(r()*3),mouth:Math.floor(r()*4),freckles:r()<.18,outfit:0,legColor:'#344c78',shoeColor:'#344c78',hat:0,cape:0,accessory:0,held:0}}
function avatarShade(c,f){return '#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(c.slice(i,i+2),16)*f))).toString(16).padStart(2,'0')).join('')}
function avatarSVG(a,small=false){let [c,t,p,s]=avatarPalettes[a.palette]||avatarPalettes[0];if(a.topColor)c=a.topColor;if(a.outfit===0){a={...a,style:0}}else if(a.outfit!=null){let item=wardrobeOutfitItems()[a.outfit];if(item){a={...a,style:item[1]};c=item[2];t=item[3]}}if(a.legColor&&a.legColor!=='#344c78')p=endgameEquipmentColor('legColor',a.legColor);if(a.shoeColor&&a.shoeColor!=='#344c78')s=endgameEquipmentColor('shoeColor',a.shoeColor);let h=a.hairColor,k=a.skin,o='#292631',v=[];let R=(x,y,w,z,f)=>v.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+z+'" fill="'+f+'"/>');let P=(pts,f)=>v.push('<polygon points="'+pts+'" fill="'+f+'"/>');if(a.aura)avatarAura(a.aura,R,P,v);R(10,53,28,3,'#29263144');if(a.cape&&!pioneerCape(a,R,P)&&!giftaleAtelierCape(a,R,P)&&!giftaleRecolorCape(a,R,P)&&!endgameCape(a,R,P)){P('13,25 35,25 42,51 6,51',o);P('14,26 34,26 40,49 8,49',a.cape===10?'#4b405d':a.cape===3?'#c14336':a.cape===1?'#943f50':'#395b91')}if((!a.hat||giftaleAtelierOpenHair(a.hat))&&[3,5,8,9,11].includes(a.hair)){R(9,8,30,a.hair===5?31:25,o);R(10,9,28,a.hair===5?29:23,h)}P('14,25 34,25 40,33 37,48 11,48 8,33',o);P('15,26 33,26 38,33 35,46 13,46 10,33',c);R(12,44,10,9,o);R(26,44,10,9,o);R(14,44,7,8,p);R(27,44,7,8,p);R(10,51,13,4,o);R(25,51,13,4,o);R(11,51,11,3,s);R(26,51,11,3,s);R(8,34,6,10,o);R(34,34,6,10,o);R(9,34,4,7,c);R(35,34,4,7,c);R(9,41,4,3,k);R(35,41,4,3,k);if(a.style===1||a.style===3){P('14,29 34,29 38,49 10,49',o);P('15,30 33,30 36,48 12,48',c);R(15,46,18,2,t)}else{R(14,40,20,3,o);R(22,40,4,3,t)}if(a.style===2){P('12,28 36,28 34,34 24,31 14,34',t)}else{R(22,29,4,12,t);R(15,29,3,3,t);R(30,29,3,3,t)}if(!small){R(11,34,2,6,avatarShade(c,.75));R(35,34,2,6,avatarShade(c,.75));R(15,35,2,5,avatarShade(c,1.25));R(32,35,2,5,avatarShade(c,.72));R(17,49,3,2,avatarShade(p,.8));R(29,49,3,2,avatarShade(p,.8));R(12,51,8,1,avatarShade(s,1.3));R(27,51,8,1,avatarShade(s,1.3));if(a.style===0){R(16,36,4,3,t);R(28,36,4,3,t)}if(a.style===1){R(16,43,2,4,t);R(30,43,2,4,t)}if(a.style===2){R(31,34,3,8,t)}if(a.style===3){R(17,35,2,10,t);R(29,35,2,10,t)}}pioneerBody(a,R,P,c,t,p,s);R(21,23,6,5,k);let face=a.face??0,eye=a.eyeShape??0,brow=a.brow??0,mouth=a.mouth??0;let outlines=['15,7 33,7 38,13 38,22 32,27 16,27 10,22 10,13','14,8 34,8 38,14 37,23 30,27 18,27 11,23 10,14','16,7 32,7 36,13 36,22 28,28 20,28 12,22 12,13','13,8 35,8 38,13 38,23 34,27 14,27 10,23 10,13'];let skins=['16,9 32,9 36,14 36,21 31,25 17,25 12,21 12,14','15,10 33,10 36,15 35,22 29,25 19,25 13,22 12,15','17,9 31,9 34,14 34,21 27,26 21,26 14,21 14,14','14,10 34,10 36,14 36,22 33,25 15,25 12,22 12,14'];P(outlines[face],o);P(skins[face],k);let hairShapes=['11,14 12,7 19,4 32,5 37,10 36,15 28,11 20,15 16,11','11,15 11,8 17,4 31,4 37,9 37,16 30,12 25,16 19,11 15,16','11,15 14,7 20,3 25,7 31,3 37,9 37,14 29,11 21,13 15,11','10,18 10,8 17,4 32,4 38,9 38,19 32,12 22,11 15,16','11,15 11,8 18,3 31,3 37,8 37,15 28,9 20,13 15,16','10,17 10,8 17,4 33,4 38,9 38,17 30,13 24,16 18,13 14,17','12,14 12,8 17,5 32,5 36,9 36,13 29,10 20,10 15,13','10,16 10,9 16,5 24,3 34,6 38,12 34,15 26,9 20,13 14,18','10,17 10,9 15,4 23,4 24,9 25,4 33,4 38,9 38,17 31,13 25,10 18,13 14,17','10,16 11,7 18,4 33,5 38,10 37,17 30,12 23,10 15,16','11,16 11,8 18,4 31,4 37,8 37,16 30,11 24,14 18,11 14,16','10,17 10,9 17,5 31,5 38,9 38,17 32,12 24,13 16,12'];if(!a.hat||giftaleAtelierOpenHair(a.hat)){P(hairShapes[a.hair]||hairShapes[0],h);if([3,5,8,9,11].includes(a.hair)){R(10,15,4,a.hair===5?20:12,h);R(34,15,4,a.hair===5?20:12,h)}if(a.hair===4||a.hair===10){R(34,18,5,13,h);R(34,22,5,2,t)}if(a.hair===9){R(5,13,6,15,h);R(37,13,6,15,h);R(7,12,4,2,t);R(37,12,4,2,t)}if(a.hair===11){R(19,1,10,5,h);R(20,5,8,2,t)}if(a.hair===7){R(11,13,3,8,h);R(34,13,3,5,h)}}else if(a.hat!==15&&!giftaleRecolorHood(a.hat)){R(11,13,3,6,h);R(34,13,3,6,h)}let ew=[4,4,4,4][eye],eh=[4,3,4,3][eye];for(let x of [16,28]){R(x-1,17,6,eh,'#fff0dc');R(x,16,4,eh+1,o);R(x,17,4,eh,a.eyes);R(x+1,18,2,Math.max(1,eh-1),avatarShade(a.eyes,.65));R(x,17,1,1,'#fff9ed');if(a.gender==='女')R(x-1,16,5,1,o);if(brow===1){R(x,14,3,1,avatarShade(h,.65));R(x===17?x:x+2,15,1,1,avatarShade(h,.65))}else if(brow===2){R(x,15,4,1,avatarShade(h,.65))}else if(!small)R(x+1,14,2,1,avatarShade(h,.8))}let lip=avatarShade(k,.62);R(23,23,2,1,lip);if(mouth===1||mouth===3){R(22,22,1,1,lip);R(25,22,1,1,lip)}if(!small){if(!a.hat||giftaleAtelierOpenHair(a.hat)){R(16,9,5,2,avatarShade(h,1.3));R(26,7,5,2,avatarShade(h,1.2));}if(a.gender==='女'){R(15,22,2,1,avatarShade(k,.78));R(31,22,2,1,avatarShade(k,.78))}if(a.freckles){for(let x of [15,17,30,32])R(x,21,1,1,avatarShade(k,.65))}}if(a.held)avatarHeld(a.held,R,P,a.skin);if(a.accessory===1){for(let x of [14,26]){R(x,16,8,1,o);R(x,21,8,1,o);R(x,17,1,4,o);R(x+7,17,1,4,o)}R(22,18,4,1,o)}if(a.accessory===2){R(11,23,2,3,'#e5bd59');R(35,23,2,3,'#e5bd59')}if(a.hat===1){P('8,12 16,9 19,1 27,-1 32,9 40,12 36,15 12,15',o);P('11,12 18,10 21,2 27,1 30,10 37,12 34,13 14,13','#526a9a');R(18,9,13,2,'#d8c9a1')}if(a.hat===2){R(13,5,22,7,o);R(15,6,18,5,c);R(10,11,28,3,o);R(12,11,24,1,t)}if(a.accessory===3){R(10,22,3,5,'#b8e5a1');R(35,22,3,5,'#b8e5a1');R(11,24,1,2,'#3c9768');R(36,24,1,2,'#3c9768')}if(a.hat===4){P('5,12 14,8 18,-1 27,-3 35,8 43,12 37,15 11,15',o);P('8,12 16,8 20,0 27,-1 33,9 40,12 36,13 12,13','#e7e8ed');R(16,8,17,3,'#849bc2');R(23,7,4,4,'#f6dd9b')}if(a.hat===5){P('7,12 16,3 30,1 40,11 36,15 12,15',o);P('10,11 17,5 29,3 37,11 34,13 14,13','#476c47');P('27,9 36,0 39,3 32,12','#c7d991');R(14,10,20,2,'#b7d39b')}if(a.hat===3){P('10,13 10,3 18,7 24,1 30,7 38,3 38,13',o);P('12,11 12,6 18,9 24,4 30,9 36,6 36,11','#e5bd59');R(12,11,24,2,'#e5bd59')}storyWardrobeArt(a,R,P);giftaleShopGearArt(a,R,P);giftaleAtelierArt(a,R,P);giftaleRecolorArt(a,R,P);endgameAvatarGear(a,R,P);pioneerHat(a,R,P);return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-5 -5 58 66" shape-rendering="crispEdges" style="width:'+(small?'100%':'180px')+';max-width:100%;height:auto;display:block;margin:auto">'+v.join('')+'</svg>'}
const companionTraits=['穏やかで思慮深く、困っている人を放っておけない','明るく行動的で、初対面の相手にも気軽に話しかける','口数は少ないが、周囲の小さな変化によく気づく','几帳面で責任感が強く、約束を大切にする','おおらかで、失敗しても気持ちを切り替えるのが早い','好奇心旺盛で、知らないことには夢中になる'];
const companionOrigins=['鍛冶屋の家で育ち、幼い頃から道具の手入れを任されていた','神殿で古い記録を整理する仕事をしていた','旅商人の一行と各地を巡りながら育った','山間の農村で季節ごとの収穫を手伝っていた','港町の図書館で見習いとして働いていた','街道沿いの宿屋で旅人を迎える仕事をしていた'];
const companionHobbies=['星空を眺めるのが好き','珍しい石を集めるのが趣味','地図を描くことが得意','料理の工夫を楽しんでいる','古い歌を覚えるのが得意','小さな動物の世話が好き'];
const companionMotives=['失われた魔法の秘密を解き明かしたいと思っている','故郷に新しい知識を持ち帰ることを目指している','まだ誰も見たことのない景色を探している','自分の力で誰かを守れるようになりたいと願っている','遠い土地に残る伝承の真相を確かめたいと考えている','新しい仲間と忘れられない旅をしたいと思っている'];
function avatarProfile(seed){let a=avatarData(seed),r=learningRandom(seed^0x19873),pick=x=>x[Math.floor(r()*x.length)];return {appearance:a,name:pick(giftaleCompanionNames(a.gender)),personality:pick(companionTraits),past:pick(companionOrigins),hobby:pick(companionHobbies),motive:pick(companionMotives)}}
function avatarGallery(){return '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">'+Array.from({length:12},(_,i)=>{let a=avatarProfile((avatarGallerySeed+i*7919)>>>0);return '<div style="text-align:center">'+avatarSVG(a.appearance)+'<strong>'+a.name+'</strong><p>'+a.personality+'</p></div>'}).join('')+'</div>'}
let avatarGallerySeed=123456;
function rerollGallery(){avatarGallerySeed=Math.floor(Math.random()*4294967296);render()}
function playerAvatar(){return p.avatarAppearance||avatarData(p.learning.seed^0x7d9a)}
function playerAppearanceEdit(){wardrobeTab=9;screen='appearance';render()}
function playerAppearanceRoll(){return}
function playerGender(g){return}
function giftalePlayerName(n){return Array.from(String(n??'').trim()).slice(0,6).join('')||'あなた'}
function playerNameEdit(){if(p.nameChangedOnce){alert('名前は一度だけ変更できます。');return}let n=prompt('主人公の名前（6文字まで）',giftalePlayerName(p.avatarName));if(n===null)return;n=n.trim();if(Array.from(n).length>6){alert('名前は6文字以内にしてください。');return}if(giftalePlayerName(n)===giftalePlayerName(p.avatarName))return;if(!confirm('名前の変更は一度だけです。確定しますか？'))return;p.avatarName=giftalePlayerName(n);p.nameChangedOnce=true;save();render()}
const wardrobeColors=['#344c78','#45634c','#783c50','#ded9cb','#35313f','#b58b53','#476e77','#755b89'];
function wardrobeChange(k,v){if(!['hat','outfit','legColor','shoeColor','cape','accessory','held','aura'].includes(k)||!cosmeticAllowed(k,v))return;if(k==='outfit'&&!storeOutfitAllowed(v))return;if(k==='aura'&&!giftaleAuraIds(giftaleWardrobeOwner()).includes(v))return;if(!['hat','outfit','legColor','shoeColor','cape','accessory','held','aura'].includes(k))return;if(screen==='friendWardrobe'&&friendLendDraft){friendLendDraft.appearance={...friendLendDraft.appearance,[k]:v};render();return}if(screen==='companionAppearance'&&companionAppearanceDraft){companionAppearanceDraft.next={...companionAppearanceDraft.next,[k]:v};if(k==='aura')companionAppearanceDraft.auraAuto=false;render();return}if(screen!=='appearance')return;let a={...playerAvatar()};a[k]=v;if(!wardrobeTransfer(a,p))return;p.avatarAppearance=a;if(k==='aura')p.auraAuto=false;save();render()}
function randomDecorations(a){return {...a}}
function wardrobePartSVG(base,kind,value){
 if(value===0&&kind!=='outfit')return '<span class="wardrobe-none" aria-hidden="true">−</span>';
 let a={[kind]:value},[c,t,p,s]=avatarPalettes[base.palette]||avatarPalettes[0],o='#292631',v=[],bounds=[];
 let R=(x,y,w,z,f)=>{bounds.push([x,y],[x+w,y+z]);v.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+z+'" fill="'+f+'"/>')};
 let P=(pts,f)=>{bounds.push(...pts.split(' ').filter(Boolean).map(q=>q.split(',').map(Number)));v.push('<polygon points="'+pts+'" fill="'+f+'"/>')};
 if(kind==='outfit'){let item=wardrobeOutfitItems()[value];if(value===0)a.style=0;else if(item){a.style=item[1];c=item[2];t=item[3]}
 P('14,25 34,25 40,33 37,48 11,48 8,33',o);P('15,26 33,26 38,33 35,46 13,46 10,33',c);
 R(8,34,6,10,o);R(34,34,6,10,o);R(9,34,4,7,c);R(35,34,4,7,c);
 if(a.style===1||a.style===3){P('14,29 34,29 38,49 10,49',o);P('15,30 33,30 36,48 12,48',c);R(15,46,18,2,t)}else{R(14,40,20,3,o);R(22,40,4,3,t)}if(a.style===2){P('12,28 36,28 34,34 24,31 14,34',t)}else{R(22,29,4,12,t);R(15,29,3,3,t);R(30,29,3,3,t)}
 }else if(kind==='legColor'){if(value!=='#344c78')p=endgameEquipmentColor(kind,value);R(12,44,10,9,o);R(26,44,10,9,o);R(14,44,7,8,p);R(27,44,7,8,p);}
 else if(kind==='shoeColor'){if(value!=='#344c78')s=endgameEquipmentColor(kind,value);R(10,51,13,4,o);R(25,51,13,4,o);R(11,51,11,3,s);R(26,51,11,3,s);}
 else if(kind==='cape'){if(a.cape&&!pioneerCape(a,R,P)&&!giftaleAtelierCape(a,R,P)&&!giftaleRecolorCape(a,R,P)&&!endgameCape(a,R,P)){P('13,25 35,25 42,51 6,51',o);P('14,26 34,26 40,49 8,49',a.cape===10?'#4b405d':a.cape===3?'#c14336':a.cape===1?'#943f50':'#395b91')}}
 else if(kind==='held'){avatarHeld(value,R,P,base.skin)}
 else if(kind==='hat'||kind==='accessory'){if(a.accessory===1){for(let x of [14,26]){R(x,16,8,1,o);R(x,21,8,1,o);R(x,17,1,4,o);R(x+7,17,1,4,o)}R(22,18,4,1,o)}if(a.accessory===2){R(11,23,2,3,'#e5bd59');R(35,23,2,3,'#e5bd59')}if(a.hat===1){P('8,12 16,9 19,1 27,-1 32,9 40,12 36,15 12,15',o);P('11,12 18,10 21,2 27,1 30,10 37,12 34,13 14,13','#526a9a');R(18,9,13,2,'#d8c9a1')}if(a.hat===2){R(13,5,22,7,o);R(15,6,18,5,c);R(10,11,28,3,o);R(12,11,24,1,t)}if(a.accessory===3){R(10,22,3,5,'#b8e5a1');R(35,22,3,5,'#b8e5a1');R(11,24,1,2,'#3c9768');R(36,24,1,2,'#3c9768')}if(a.hat===4){P('5,12 14,8 18,-1 27,-3 35,8 43,12 37,15 11,15',o);P('8,12 16,8 20,0 27,-1 33,9 40,12 36,13 12,13','#e7e8ed');R(16,8,17,3,'#849bc2');R(23,7,4,4,'#f6dd9b')}if(a.hat===5){P('7,12 16,3 30,1 40,11 36,15 12,15',o);P('10,11 17,5 29,3 37,11 34,13 14,13','#476c47');P('27,9 36,0 39,3 32,12','#c7d991');R(14,10,20,2,'#b7d39b')}if(a.hat===3){P('10,13 10,3 18,7 24,1 30,7 38,3 38,13',o);P('12,11 12,6 18,9 24,4 30,9 36,6 36,11','#e5bd59');R(12,11,24,2,'#e5bd59')}}
 else if(kind==='aura'){avatarAura(value,R,P,v)}
 pioneerBody(a,R,P,c,t,p,s);storyWardrobeArt(a,R,P);giftaleShopGearArt(a,R,P);giftaleAtelierArt(a,R,P);giftaleRecolorArt(a,R,P);endgameAvatarGear(a,R,P);pioneerHat(a,R,P);
 let pts=bounds.filter(q=>q.length===2&&q.every(Number.isFinite));let box='-5 -5 58 66';
 if(kind!=='aura'&&pts.length){let xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]),x=Math.min(...xs)-2,y=Math.min(...ys)-2;box=[x,y,Math.max(...xs)-x+2,Math.max(...ys)-y+2].join(' ')}
 return v.length?'<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'" shape-rendering="crispEdges" aria-hidden="true">'+v.join('')+'</svg>':'<span class="wardrobe-none" aria-hidden="true">−</span>'
}
function wardrobeRow(label,k,values,names){let a=screen==='friendWardrobe'&&friendLendDraft?friendLendDraft.appearance:screen==='companionAppearance'&&companionAppearanceDraft?companionAppearanceDraft.next:playerAvatar(),seen=new Set();
return '<div class="wardrobe-row"><div class="wardrobe-part-list">'+values.map((v,i)=>{if(seen.has(v))return '';seen.add(v);let chosen=(a[k]??0)===v,other=screen!=='friendWardrobe'&&wardrobeOtherOwner(k,v),name=names?names[i]:String(v);return '<div class="wardrobe-part-card '+(chosen?'equipped':'')+'"><div class="wardrobe-part-art">'+wardrobePartSVG(a,k,v)+'</div><div class="wardrobe-part-name"><strong>'+esc(name)+'</strong>'+storyWardrobeStockLabel(k,v)+(other?'<small>装備中：'+esc(other===p?giftalePlayerName(p.avatarName):other.name)+'</small>':'')+'</div><button '+(chosen?'class="chosen" aria-pressed="true"':'aria-pressed="false"')+' onclick="wardrobeChange('+esc(JSON.stringify(k))+','+esc(JSON.stringify(v))+')">'+(chosen?'装着中':'装着')+'</button></div>'}).join('')+'</div></div>'}

var wardrobeTab=9;
function wardrobePreviewHeader(a,name){return '<div class="wardrobe-preview wardrobe-head"><div class="wardrobe-avatar">'+avatarSVG(a)+'</div></div>'}
function wardrobeMayLeave(){return screen!=='companionAppearance'||!companionAppearanceDraft||JSON.stringify(companionAppearanceDraft.original)===JSON.stringify(companionAppearanceDraft.next)||confirm('未保存の着せ替えを破棄しますか？')}
function wardrobeOpenShop(){if(wardrobeMayLeave())storeOpen('shop')}
async function wardrobeShopSeries(id){if(!wardrobeMayLeave())return;await storeOpen('shop');if(screen!=='shop')return;let i=storeCatalog.findIndex(x=>x.id==='set-'+id&&x.kind==='bundle');if(i>=0)storeDetailOpen(i)}
function wardrobeAdventureSeries(key){if(!wardrobeMayLeave())return;let mode=key.startsWith('story-')?'story':key==='tower-solo'?'solo':key==='tower-party'?'party':'raid';endgameTab=mode;go('dungeon');if(screen!=='dungeon')return;requestAnimationFrame(()=>{let el;if(mode==='story')el=document.querySelectorAll('.chapter-section')[Number(key.slice(6))];else if(mode==='raid'){let stage=[...endgameStages.values()].find(m=>m.key===key);if(stage)el=[...document.querySelectorAll('button')].find(x=>x.getAttribute('onclick')==='start('+stage.id+')')?.closest('.panel')}else{let set=endgameLootSets.find(x=>x.key===key),part=set?.parts.find(x=>!endgameLootOwned(p,x)),group=document.querySelectorAll('.tower-group')[Math.max(0,Math.ceil((part?.floor||10)/10)-1)];if(group){group.open=true;el=group}}el?.scrollIntoView({block:'start',behavior:'smooth'})})}
function setWardrobeTab(i){wardrobeTab=i;render()}
function wardrobeControls(a){let tabs=['','頭','上衣','下衣','靴','背中','装飾','持ち物','オーラ','セット'],i=wardrobeTab||9;let content=[()=>'',()=>storyWardrobeRow('帽子','hat'),()=>storeOutfitChoices(),()=>storyWardrobeRow('下衣','legColor'),()=>storyWardrobeRow('靴','shoeColor'),()=>storyWardrobeRow('マント','cape'),()=>storyWardrobeRow('装飾','accessory'),()=>storyWardrobeRow('持ち物','held'),()=>giftaleAuraWardrobe(),()=>((pioneerEnabled()||pioneerCount()>0)?'<h3>限定・その他</h3>'+wardrobeCollectionRows('limited',a,true):'')+'<h3>冒険で入手</h3>'+wardrobeCollectionRows('adventure',a,true)+'<h3>ショップで入手</h3>'+wardrobeCollectionRows('shop',a,true)];return '<div class="wardrobe-tabs">'+[9,1,2,3,4,5,6,7,8].map(j=>'<button class="'+(i===j?'chosen':'')+'" onclick="setWardrobeTab('+j+')">'+tabs[j]+'</button>').join('')+'<button class="wardrobe-collection-jump" onclick="wardrobeOpenShop()">ショップへ</button></div><div class="wardrobe-items" data-tab="'+i+'" tabindex="0" aria-label="'+tabs[i]+'の選択">'+content[i]()+'</div>'}
function avatarHeld(i,R,P,skin){if(pioneerHeld(i,R,P,skin))return;let o='#292631',m='#dce4ee',g='#d7ad58';if(i===8){R(41,13,3,42,o);R(42,13,1,40,'#d4dff0');P('42,3 49,10 42,18 35,10',o);P('42,5 46,10 42,15 38,10','#a9d9f4');R(41,8,2,4,'#f0fdff')}if(i===9){P('42,6 48,12 43,39 37,39 37,13',o);P('42,9 45,13 41,36 39,36 39,14','#e67e65');R(40,14,2,20,'#f6d39b');R(34,37,13,4,'#d7ad58');R(39,41,3,9,o)}if(i===1){R(41,13,3,42,o);R(42,14,1,40,g);P('42,5 48,10 42,17 36,10',o);P('42,7 46,10 42,14 38,10','#80cde9')}if(i===2){P('42,8 46,15 42,40 38,40 38,15',o);P('42,11 44,16 41,37 39,37 40,16',m);R(35,38,11,3,g);R(39,41,3,8,o)}if(i===3){P('39,12 46,20 48,33 46,46 39,53 37,50 43,44 45,33 43,22 37,15','#825238');R(39,15,1,35,m)}if(i===4){R(42,13,2,44,'#805a39');P('43,0 48,12 43,18 38,12',o);P('43,3 46,12 43,15 40,12',m)}if(i===5){P('0,31 14,31 14,44 7,52 0,44',o);P('2,33 12,33 12,43 7,49 2,43','#577a9e');R(6,34,2,12,g);R(3,38,8,2,g)}if(i===6){for(let j=0;j<8;j++){let q=j*Math.PI/4;R(Math.round(42+5*Math.cos(q)),Math.round(44+7*Math.sin(q)),3,3,j%2?g:'#8c5540')}}if(i===7){P('35,34 48,31 49,45 36,48',o);P('37,35 46,33 47,43 38,46','#694d91');R(41,36,2,7,g);R(39,38,6,2,g)}}
const giftaleAuraElements=[["fire","火",[1,14,19],"#ff7041"],["water","水",[2,15,20],"#53c5ef"],["wind","風",[3,16,21],"#a0e8c5"],["earth","土",[4,17,22],"#ba9357"],["thunder","雷",[5,18,23],"#ffe45a"],["ice","氷",[6,25,26],"#a8e8ff"],["light","光",[7,27,28],"#ffe8a1"],["dark","闇",[8,29,30],"#a07be3"],["blast","爆発",[31,32,33],"#ff9c42"],["lava","溶岩",[34,35,36],"#f04b27"],["plant","植物",[37,38,39],"#71d35d"],["poison","毒",[40,41,42],"#a6d744"],["crystal","結晶",[43,44,45],"#e19cf9"],["magnet","磁力",[46,47,48],"#ec759a"],["sound","音",[49,50,51],"#64d9dd"],["gravity","重力",[52,53,54],"#8461c9"],["time","時間",[55,56,57],"#d9b96c"],["space","空間",[58,59,60],"#779bff"],["life","生命",[61,62,63],"#77f0b3"],["void","虚無",[64,65,66],"#bb80ef"]];
function giftaleAuraMeta(id){if(id===pioneerID)return {key:'pioneer',name:'原初の灯火',tier:1,color:'#e7cb8b'};if(id===100)return {key:'dawn',name:'始まりの星光',tier:4,color:'#ffe0a0'};for(let [key,name,ids,color] of giftaleAuraElements){let j=ids.indexOf(id);if(j>=0)return {key,name,tier:j+1,color}}return null}
function avatarExtendedAura(m,R,P,v){let {key,tier,color:c}=m,cls=tier===1?'':tier===2?'aura-float':'aura-grand';v.push('<g class="'+cls+'">');let pts=[[3,15],[43,18],[0,30],[46,34],[5,46],[41,49],[11,5],[35,7],[1,55],[47,9],[16,56],[30,54]];for(let [x,y] of pts.slice(0,tier*4)){let z=tier+2;switch(key){
case 'crystal':P(x+','+(y-z)+' '+(x+z)+','+y+' '+x+','+(y+z)+' '+(x-z)+','+y,c);R(x,y-z+1,1,z,'#fff');break;
case 'ice':{let arms=[];for(let j=0;j<6;j++){let a=j*Math.PI/3,dx=Math.cos(a),dy=Math.sin(a),ex=x+dx*z,ey=y+dy*z;arms.push('M'+x+' '+y+' L'+ex+' '+ey);for(let sign of [-1,1]){let q=a+Math.PI+sign*Math.PI/3;arms.push('M'+ex+' '+ey+' l'+Math.cos(q)*z*.48+' '+Math.sin(q)*z*.48)}}v.push('<path d="'+arms.join(' ')+'" stroke="#bdeeff" stroke-width="1" fill="none"/>');R(x,y,1,1,'#fff');break}
case 'light':P(x+','+(y-z-2)+' '+(x+1)+','+(y-1)+' '+(x+z+2)+','+y+' '+(x+1)+','+(y+1)+' '+x+','+(y+z+2)+' '+(x-1)+','+(y+1)+' '+(x-z-2)+','+y+' '+(x-1)+','+(y-1),'#ffe6a0');R(x-1,y-1,2,2,'#fffdf0');break;
case 'life':v.push('<circle cx="'+x+'" cy="'+y+'" r="'+(z*.55)+'" fill="#38a88a" stroke="#aaffd6" stroke-width="1"/>');R(x-1,y-1,2,2,'#eaffce');break;
case 'dark':P((x-z)+','+(y+z)+' '+(x-z-1)+','+y+' '+(x+1)+','+(y-z-3)+' '+x+','+(y-1)+' '+(x+z)+','+(y-3)+' '+(x+z-1)+','+(y+z),'#38234e');P((x-2)+','+(y+z)+' '+x+','+(y-z)+' '+(x+2)+','+(y+1)+' '+(x+3)+','+(y+z),c);break;
case 'void':R(x-z,y-2,z*2,4,'#090910');R(x-1,y-z,3,z*2,'#090910');R(x-z-1,y-3,z,1,'#e4d7ff');R(x+1,y+2,z,1,'#8d70c4');if(tier>=2){R(x+z+1,y-1,2,1,'#cbb9ff');R(x-z-2,y+3,2,2,'#080810')}break;
case 'blast':P(x+','+(y-z-2)+' '+(x+1)+','+(y-1)+' '+(x+z+2)+','+y+' '+(x+1)+','+(y+1)+' '+x+','+(y+z+2)+' '+(x-1)+','+(y+1)+' '+(x-z-2)+','+y+' '+(x-1)+','+(y-1),c);R(x-1,y-1,2,2,'#fff0b1');break;
case 'lava':P((x-z)+','+(y+z)+' '+(x-z)+','+y+' '+x+','+(y-z)+' '+(x+z)+','+y+' '+(x+z)+','+(y+z), '#59302b');R(x-1,y-1,3,z+1,c);break;
case 'plant':P(x+','+(y+z)+' '+(x-z)+','+y+' '+(x+z)+','+(y-z)+' '+(x+z)+','+y,c);R(x,y,1,z,'#d9f5a5');break;
case 'poison':v.push('<circle cx="'+x+'" cy="'+y+'" r="'+z/1.5+'" fill="'+c+'" opacity=".75" stroke="#657d34"/>');R(x-1,y-1,1,1,'#e8ffae');break;
case 'magnet':R(x-z,y-z,2,z*2,c);R(x+z-2,y-z,2,z*2,'#78b9fa');R(x-z,y+z-2,z*2,2,'#b9bdc9');break;
case 'sound':{let d='M'+(x-z)+' '+y+' l2 -2 l2 4 l2 -6 l2 6 l2 -2';v.push('<path d="'+d+'" stroke="#8df4ed" stroke-width="1.3" fill="none"/>');break}
case 'gravity':P((x-z)+','+(y-1)+' '+(x-1)+','+(y-z)+' '+(x+z)+','+(y-2)+' '+(x+z-1)+','+(y+z)+' '+(x-z+1)+','+(y+z-1),'#40374e');R(x-1,y-z+1,2,2,'#a49abb');if(tier>=2)v.push('<path d="M'+x+' '+y+' L'+(x+(24-x)*.22)+' '+(y+(31-y)*.22)+'" stroke="#b8a1ef" stroke-width="1" opacity=".8"/>');break;
case 'space':P(x+','+(y-z-2)+' '+(x+z)+','+y+' '+x+','+(y+z+2)+' '+(x-z)+','+y,'#8cbaff');P(x+','+(y-z)+' '+(x+z-1)+','+y+' '+x+','+(y+z)+' '+(x-z+1)+','+y,'#171d49');R(x,y-1,1,2,'#e9e5ff');break;
case 'time':P((x-z)+','+(y-z)+' '+(x+z)+','+(y-z)+' '+(x-z)+','+(y+z)+' '+(x+z)+','+(y+z),c);R(x-1,y-1,2,2,'#fff1b0');break;
}}
if(key==='sound'){if(tier>=2){for(let side of [-1,1]){let x=24+side*15;for(let j=0;j<tier;j++){let q=side*(5+j*4);v.push('<path d="M'+x+' '+(15-j*3)+' Q'+(x+q*2)+' 30 '+x+' '+(45+j*3)+'" stroke="'+(j%2?'#d6fff9':'#53c9dc')+'" stroke-width="'+(j===0?2:1)+'" fill="none" opacity="'+(1-j*.18)+'"/>')}}}if(tier===3){for(let [x,y] of [[4,7],[34,49]]){for(let j=0;j<7;j++){let h=[3,7,12,17,10,6,3][j];R(x+j*2,y+17-h,1.5,h,j%2?'#d6fff9':'#59cfe0')}}v.push('<g class="aura-ring"><ellipse cx="24" cy="52" rx="26" ry="7" stroke="#7de9e6" stroke-width="2" fill="none"/><ellipse cx="24" cy="52" rx="19" ry="4" stroke="#d6fff9" stroke-width="1" fill="none"/></g>')}v.push('</g>');return}
if(key==='light'){if(tier>=2){v.push('<ellipse cx="24" cy="4" rx="15" ry="4" fill="none" stroke="#ffe7a0" stroke-width="2"/><ellipse cx="24" cy="4" rx="12" ry="2" fill="none" stroke="#fffdf0" stroke-width="1"/>');}if(tier===3){for(let j=0;j<12;j++){let a=j*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a);v.push('<path d="M'+(24+dx*19)+' '+(25+dy*21)+' L'+(24+dx*28)+' '+(25+dy*29)+'" stroke="'+(j%2?'#fff8d4':'#efc15c')+'" stroke-width="'+(j%2?1:3)+'" opacity=".9"/>')}v.push('<ellipse cx="24" cy="26" rx="23" ry="25" stroke="#e9bd61" stroke-width="1.5" fill="none" opacity=".8"/>');P('0,50 4,30 8,46 12,54','#ffe5a1');P('48,50 44,30 40,46 36,54','#ffe5a1')}v.push('</g>');return}
if(key==='life'){if(tier>=2){for(let side of [-1,1]){let x=side===-1?5:43;v.push('<path d="M'+x+' 5 Q'+(x+side*9)+' 12 '+x+' 19 T'+x+' 33 T'+x+' 47 T'+x+' 57" stroke="#79f0b4" stroke-width="2" fill="none"/><path d="M'+x+' 5 Q'+(x-side*9)+' 12 '+x+' 19 T'+x+' 33 T'+x+' 47 T'+x+' 57" stroke="#37a992" stroke-width="2" fill="none"/>');for(let y of [12,26,40,52])R(x-3,y,6,1,'#b7ffcf')}}if(tier===3){for(let [x,y] of [[5,16],[43,39]]){v.push('<circle cx="'+x+'" cy="'+y+'" r="7" fill="#267f69" stroke="#9fffd0" stroke-width="2"/><path d="M'+(x-5)+' '+y+' h3 l2 -4 l2 8 l2 -4 h2" stroke="#eaffce" stroke-width="1.5" fill="none"/>')}v.push('<path d="M0 52 Q12 63 24 53 T48 52" stroke="#a5ffd2" stroke-width="2" fill="none"/>')}v.push('</g>');return}
if(key==='ice'){if(tier>=2){P('0,56 2,42 6,48 9,34 13,56 24,53 35,56 39,34 42,48 46,42 48,56','#65b8e1');P('2,56 9,36 10,54 15,56 33,56 38,54 39,36 46,56','#d6f7ff')}if(tier===3){for(let [x,y,h] of [[1,44,24],[7,55,20],[47,44,24],[41,55,20]]){P((x-4)+','+y+' '+(x-2)+','+(y-h+6)+' '+x+','+(y-h)+' '+(x+4)+','+(y-h+9)+' '+(x+5)+','+y,'#438bbf');P(x+','+(y-h)+' '+(x+3)+','+(y-h+9)+' '+(x+3)+','+y+' '+x+','+y,'#e1faff')}v.push('<ellipse cx="24" cy="56" rx="26" ry="3" fill="#bcefff" opacity=".75"/>')}v.push('</g>');return}
if(key==='dark'){if(tier>=2){P('0,55 1,37 6,43 5,26 12,37 10,49 17,56','#30203f');P('48,55 47,37 42,43 43,26 36,37 38,49 31,56','#30203f');}if(tier===3){P('0,48 -2,23 5,29 3,12 13,25 9,34 16,48 8,56','#62428a');P('48,48 50,23 43,29 45,12 35,25 39,34 32,48 40,56','#62428a');P('0,57 5,44 12,52 24,48 36,52 43,44 48,57','#20152f')}v.push('</g>');return}
if(key==='void'){if(tier>=2){for(let [x,y] of [[0,21],[39,37],[9,51]]){R(x,y,9,5,'#080810');R(x+3,y-3,7,4,'#080810');R(x-1,y-1,5,1,'#e1d4ff');R(x+6,y+5,5,1,'#8d70c4')}}if(tier===3){for(let [x,y] of [[-3,8],[37,44]]){R(x,y,12,14,'#080810');R(x+4,y-4,8,7,'#080810');R(x-1,y+4,5,1,'#e1d4ff');R(x+8,y+14,5,1,'#bba1f1');R(x+14,y+2,3,2,'#080810');R(x+2,y+17,4,2,'#080810')}v.push('<path d="M-3 35 H5 V32 H10 M38 17 H44 V20 H51 M8 57 H17 V54 H22" fill="none" stroke="#e4d7ff" stroke-width="1.5" stroke-dasharray="4 2"/>')}v.push('</g>');return}
if(key==='gravity'){if(tier>=2){v.push('<g transform="rotate(-18 24 32)"><ellipse cx="24" cy="32" rx="25" ry="12" fill="none" stroke="#7357ac" stroke-width="3" opacity=".65"/><ellipse cx="24" cy="32" rx="22" ry="8" fill="none" stroke="#c3a8ff" stroke-width="1" stroke-dasharray="9 5"/></g>');}if(tier===3){for(let [x,y] of [[5,10],[43,44]]){v.push('<circle cx="'+x+'" cy="'+y+'" r="6" fill="#171321" stroke="#9576d8" stroke-width="2"/><ellipse cx="'+x+'" cy="'+y+'" rx="10" ry="4" transform="rotate(-35 '+x+' '+y+')" fill="none" stroke="#c6a8ff" stroke-width="1.5"/>')}}v.push('</g>');return}
if(key==='space'){if(tier>=2){P('1,9 9,17 4,25 10,32 1,27 5,18','#a7d6ff');P('47,19 39,28 44,37 38,46 47,40 43,29','#a7d6ff');}if(tier===3){for(let [x,y] of [[5,38],[43,10]]){P(x+','+(y-11)+' '+(x+6)+','+(y-4)+' '+(x+4)+','+(y+5)+' '+x+','+(y+11)+' '+(x-6)+','+(y+3)+' '+(x-4)+','+(y-5),'#a5d7ff');P(x+','+(y-8)+' '+(x+4)+','+(y-3)+' '+(x+2)+','+(y+4)+' '+x+','+(y+8)+' '+(x-4)+','+(y+2)+' '+(x-2)+','+(y-4),'#171b4a');R(x-1,y-2,2,2,'#fff');R(x+1,y+3,1,1,'#9dc9ff')}}v.push('</g>');return}
if(tier>=2)v.push('<ellipse cx="24" cy="49" rx="'+(tier===3?26:22)+'" ry="7" stroke="'+c+'" stroke-width="'+(tier===3?2:1)+'" fill="none" opacity=".8" stroke-dasharray="'+(key==='time'?'2 4':key==='sound'?'8 3':'12 5')+'"/>');
if(tier===3){if(['gravity','space','time','sound','magnet','void'].includes(key))v.push('<ellipse cx="24" cy="29" rx="25" ry="22" stroke="'+c+'" stroke-width="1.5" fill="none" stroke-dasharray="5 4" opacity=".8"/>');else{P('0,53 3,37 8,48 11,57',c);P('48,53 45,37 40,48 37,57',c)}}v.push('</g>')}
function avatarAura(i,R,P,v){if(pioneerAura(i,R,P,v))return;if(i===100){giftaleDawnAuraArt(R,P,v);return}if(endgameAuraArt(i,R,P,v))return;let meta=giftaleAuraMeta(i);if(meta&&!['fire','water','wind','earth','thunder'].includes(meta.key)){avatarExtendedAura(meta,R,P,v);return}let tier=i>=19?3:i>=14?2:i>=6?2:1,element=i>=19?i-18:i>=14?i-13:i; if(i===24){v.push('<g class="aura-sparkle">');for(let [x,y] of [[2,14],[45,23],[4,43],[43,48],[24,0]]){R(x,y-3,2,8,'#fff1bd');R(x-3,y,8,2,'#e9c66b');R(x,y,2,2,'#ffffff')}v.push('</g>');return}let colors=['','#ff7041','#53c5ef','#a0e8c5','#ba9357','#ffe45a','#a8e8ff','#ffe8a1','#a07be3'],c=colors[element];if(!c)return;let cls=tier===1?'':tier===2?['','aura-rise','aura-orbit','aura-wind','aura-float','aura-flash'][element]||'avatar-aura':'aura-grand';v.push('<g class="'+cls+'">');let count=tier===1?4:tier===2?8:12;for(let j=0;j<count;j++){let x=[3,43,0,46,5,41,11,35,1,47,16,30][j],y=[15,18,30,34,46,49,5,7,55,9,56,54][j];if(element===1){let h=tier===3?11:5;P(x+','+(y+5)+' '+(x-2)+','+y+' '+(x+2)+','+(y-h)+' '+(x+4)+','+(y+4),c);if(tier===3)R(x,y,2,4,'#ffe071')}else if(element===5){P(x+','+y+' '+(x+5)+','+(y-5)+' '+(x+2)+','+y+' '+(x+6)+','+y+' '+x+','+(y+7),c)}else if(element===4){let z=tier===3?6:3;P(x+','+y+' '+(x+z)+','+(y-2)+' '+(x+z+1)+','+(y+z)+' '+x+','+(y+z),c);R(x+1,y,2,2,'#e5c18a')}else if(element===2){P(x+','+(y-3)+' '+(x+3)+','+(y+2)+' '+x+','+(y+5)+' '+(x-3)+','+(y+2),c)}else if(element===3){R(x-2,y,7,1,c);R(x,y-2,4,1,c);if(tier===3)P(x+','+(y+3)+' '+(x+4)+','+(y+1)+' '+(x+2)+','+(y+6),'#68b878')}else{R(x,y-2,2,6,c);R(x-2,y,6,2,c)}}if(tier===3){if(element===2||element===3)v.push('<ellipse class="aura-ring" cx="24" cy="39" rx="27" ry="12" fill="none" stroke="'+c+'" stroke-width="2" stroke-dasharray="15 7" opacity=".85"/>');if(element===5){P('0,10 8,23 2,32 10,47 3,58 6,45 -1,33 4,23',c);P('47,5 40,18 49,28 41,43 48,56 45,43 52,28 44,18',c)}if(element===1){P('0,56 0,36 5,44 8,29 12,55 24,51 36,55 40,29 44,44 48,36 48,56','#ff883d')}}v.push('</g>')}

function appearancePage(){let a=playerAvatar();return panel('<h2>主人公の着せ替え</h2>'+wardrobePreviewHeader(a,giftalePlayerName(p.avatarName))+wardrobeControls(a)+btn('完了',"go('home')"))}
const chapterTitles=['旅立ちの修練','仲間との冒険','共闘の試練','失われた王国','冒険者の証'];
const chapterNumbers=['一','二','三','四','五'];
const chapterStarts=[0,3,6,9,12];
const chapterStories=[
"魔法が人々の暮らしに根づく世界。生まれ持った才能は一人ひとり異なる。あなたは駆け出しの魔法使い。初めて出会った仲間と洞窟や森、炎の遺跡で腕を磨こう。二人の異なる才能を活かすことが、冒険を切り開く鍵となる。",
"修練を終えた二人に、新たな仲間が加わる。深海神殿や天空の塔を巡り、街道を脅かす魔物が巣食う黒鉄の古城に挑もう。三人の異なる才能を活かし、冒険を切り開こう。",
"古城の探索を終えた三人は、四人目の仲間を迎える。双星の砦、幻影の迷宮、共闘の聖域は、互いを信じて戦う者にこそ道を開く古い試練の地だ。四人それぞれの力で、難関を乗り越えよう。",
"四人は、一つの冒険者の一団として経験を重ねてきた。かつて栄え、今は忘れられた小王国の廃都へ足を踏み入れる。遺跡に残された魔法と王宮の守り手を調べ、その歴史の一端に触れよう。",
"王宮に残された記録には、古代の封印門を越えた先にある世界樹の頂への道が記されていた。そこは一人前の冒険者を目指す者が挑む伝承の地。四人で最後の試練を越え、自分たちの力で次の道を選べるようになろう。"];
let storyChapter=1,recruitChapter=0;
function storyRead(ch){return !!p.storyRead?.[ch]||!!p.records?.[dungeonIds[chapterStarts[ch-1]]]}
function openStory(ch){if(!chapterAvailable(chapterStarts[ch-1]))return;storyChapter=ch;recruitChapter=0;(p.storyRead??={})[ch]=true;save();go('story')}
function openRecruit(ch){if(screen!=='story'||storyChapter!==ch||pendingRecruit()!==ch)return;recruitChapter=ch;screen='dex';render()}
function chapterIntro(){let ch=storyChapter;return panel('<div class="chapter-story"><p class="muted">'+(ch===5?'終章':'第'+chapterNumbers[ch-1]+'章')+'</p><h2>'+chapterTitles[ch-1]+'</h2><p>'+chapterStories[ch-1]+'</p>'+ (pendingRecruit()===ch?btn('仲間を選択する','openRecruit('+ch+')')+btn('戻る',"go('dungeon')"):btn('閉じる',"go('dungeon')"))+'</div>')}
// Display rank is independent of D[i][1], which indexes XP rewards.
function dungeonDisplayStars(i){return i+1}
function giftaleDungeonCard(record,available,body,legacy=false){
 let state=legacy?'legacy':record?'cleared':available?'unbeaten':'locked',label=legacy?'✓ 旧版クリア':record?'✓ クリア済み':available?'◇ 未クリア':'🔒 未解放';
 return '<section class="panel giftale-dungeon-card '+state+'"><div class="dungeon-status-mark">'+label+'</div>'+body+'</section>';
}
function explorationPage(){if(endgameTab!=='story')return endgameNav()+endgameExploration();return '<h2>探索</h2>'+endgameNav()+chapterStarts.map((start,j)=>{let ch=j+1,available=chapterAvailable(start),joined=roster().length>=renewalStoryCompanions(ch),stop=chapterStarts[j+1]??endgameStoryCount;return '<section class="chapter-section"><h3>'+(ch===5?'終章':'第'+chapterNumbers[j]+'章')+'：'+chapterTitles[j]+'</h3><div class="dungeon-grid">'+panel('<strong>ストーリー</strong><p class="muted">'+(!available?'未解放':storyRead(ch)?'閲覧済み':'未読')+(available&&!joined?' / 仲間加入':'')+'</p>'+btn(storyRead(ch)?'読み返す':'読む','openStory('+ch+')',!available)+giftaleStoryReplayButtons(ch))+D.slice(start,stop).map((d,k)=>{let i=start+k,r=p.records[dungeonIds[i]];let stageAvailable=chapterAvailable(i);return giftaleDungeonCard(r,stageAvailable&&joined,'<strong>'+d[0]+'　★'+dungeonDisplayStars(i)+'</strong>'+(i===0&&giftaleFirstAdventure(p)?'<p class="muted">最初の冒険におすすめ</p>':'')+'<p class="muted">'+(r?'最低Lv.'+r.level+' / 最短'+r.turn+'ターン':!stageAvailable?'未解放':!joined?'仲間加入後に解放':'初回攻略に挑戦')+'</p>'+btn(r?'再挑戦':'挑戦','start('+i+')',!p.learningDeck.length||!stageAvailable||!joined)+storyWardrobePreview(i))}).join('')+'</div></section>'}).join('')+(!p.learningDeck.length?'<p>魔法書で冒険用魔法を装備してください。</p>':'')}

function companionCandidates(){let ch=pendingRecruit()||1,key=ch===1?'companionCandidates':'companionCandidates'+(ch+1);
 if(Array.isArray(p[key])&&p[key].length===3&&p[key].some(c=>c.renewalCandidateVersion!==3)){
  let out=[];for(const [i,c] of p[key].entries()){const seed=renewalCandidateCompatible(c.seed)?c.seed:renewalCompanionSeed(i,out);out.push({...c,seed,renewalCandidateVersion:3})}p[key]=out;save();
 }
 if(!p[key]||p[key].some(c=>!c.profileV2||c.appearance.face===undefined)){let old=p[key]||[],out=[],used={name:roster().map(c=>c.name)};let pick=(key,values)=>{let pool=values.filter(v=>!(used[key]||[]).includes(v));let v=pool[Math.floor(Math.random()*pool.length)];(used[key]??=[]).push(v);return v};let genders=Math.random()<.5?['男','女','男']:['女','男','女'];for(let i=0;i<3;i++){let seed=old[i]?.seed??renewalCompanionSeed(i,out),c=avatarProfile(seed),gender=genders[i];if(old.length===3&&new Set(old.map(x=>x.appearance?.gender)).size===2)gender=old[i].appearance.gender;c.appearance.gender=gender;c.appearance.hair=pick('hair',gender==='男'?[0,1,2,6,7,8]:[3,4,5,9,10,11]);c.appearance.face=pick('face',[0,1,2,3]);c.appearance.eyeShape=pick('eyeShape',[0,1,2,3]);c.appearance.mouth=pick('mouth',[0,1,2,3]);c.appearance.palette=pick('palette',[0,1,2,3,4,5,6,7]);c.appearance.style=pick('style',[0,1,2,3]);let names=giftaleCompanionNames(gender);c.name=pick('name',old[i]&&typeof old[i].name==='string'&&old[i].name.trim()&&!(used.name||[]).includes(old[i].name)?[old[i].name]:names);c.personality=pick('personality',companionTraits);c.past=pick('past',companionOrigins);c.hobby=pick('hobby',companionHobbies);c.motive=pick('motive',companionMotives);c.description=[c.personality+'。'+c.past+'。'+c.hobby+'で、'+c.motive+'。',c.past+'。'+c.personality+'。'+c.hobby+'。'+c.motive+'。',c.hobby+'。'+c.past+'。'+c.personality+'。'+c.motive+'。'][i];out.push({...c,seed,profileV2:true,renewalCandidateVersion:3})}p[key]=out;save()}return p[key]}
function companionChoose(i){let ch=pendingRecruit();if(!ch||recruitChapter!==ch)return;let c=companionCandidates()[i];if(!c||!confirm(c.name+'を永続的な仲間にしますか？ 選び直しはできません。'))return;let early=renewalFirstRecruit(),member={...c,joined:p.level,joinedChapter:ch,runs:0,clears:{}};if(ch===1)p.companion=member;else (p.extraCompanions??=[]).push(member);recruitChapter=0;storyChapter=ch;screen=early?'home':'story';save();render();giftaleRecruitScene(ch)}
let companionAppearanceDraft=null;
function rollAppearanceForGender(g){let a=avatarData(Math.floor(Math.random()*4294967296));a.gender=g;let pool=g==='男'?[0,1,2,6,7,8]:[3,4,5,9,10,11];a.hair=pool[Math.floor(Math.random()*pool.length)];return a}
function companionAppearanceOpen(i){if(!partyManagementUnlocked())return;if(!roster()[i])return;let c=roster()[i];p.managementMemberId=c.memberId;let original=c.appearance||avatarData(c.seed);companionAppearanceDraft={i,seed:c.seed,original:{...original},next:{...original}};wardrobeTab=9;screen='companionAppearance';render()}
function companionAppearanceRoll(){return}
function companionAppearanceConfirm(){let d=companionAppearanceDraft;if(screen!=='companionAppearance'||!d)return;let c=roster()[d.i];if(!c||c.seed!==d.seed)return;let next=storyWardrobeFixedIdentity(storyWardrobeNormalize(d.next),c.appearance||d.original);if(!wardrobeTransfer(next,c))return;c.appearance=next;if(d.auraAuto!==undefined)c.auraAuto=d.auraAuto;if(!giftaleAuraIds(c).includes(c.appearance.aura??0))c.appearance.aura=0;companionAppearanceDraft=null;save();go('dex')}
function companionAppearancePage(){let d=companionAppearanceDraft,c=d&&roster()[d.i];if(!c)return panel(btn('戻る',"go('dex')"));return panel('<h2>'+esc(c.name)+'の着せ替え</h2>'+wardrobePreviewHeader(d.next,c.name)+wardrobeControls(d.next)+'<div class="wardrobe-footer">'+btn('確定','companionAppearanceConfirm()')+btn('キャンセル',"go('dex')")+'</div>')}
function companionCard(c,i){if(i!==undefined)return renewalCandidateCard(c,i);let n=companionBuild(c.seed,p.level),spells=n.learningDeck.map(id=>n.learning.spells.find(s=>s.id===id));return panel(avatarSVG(c.appearance||avatarData(c.seed))+'<h3>'+esc(c.name)+'　Lv.'+n.level+'</h3><p>HP '+n.hp+' / MP '+n.mp+' / 魔力 '+n.power+' / 防御 '+n.defense+'</p><h4>装備魔法</h4>'+spells.map(s=>{let v=learningPerformance(n.learning,s,n);return '<p>'+esc(learnName(s,n.learning))+' / '+(v.attack?'威力 '+v.damage+' / ':'')+'MP '+v.mp+'</p>'+learnRecovery(v,n)}).join('')+(i===undefined?'<p>加入 Lv.'+c.joined+' / 共闘 '+(c.runs||0)+'回 / 攻略 '+Object.keys(c.clears||{}).length+'箇所 / 孤高の塔 '+(c.soloTowerBest||0)+'階</p><details><summary>習得済み魔法（'+n.learning.spells.length+'）</summary>'+n.learning.spells.slice().reverse().map(s=>'<p>'+esc(learnName(s,n.learning))+'</p>').join('')+'</details>'+btn('外見を再生成','companionAppearanceOpen('+roster().indexOf(c)+')'):btn('仲間にする','companionChoose('+i+')')))}
function companionPage(){let ch=pendingRecruit(),selecting=ch&&recruitChapter===ch;return '<h2>仲間</h2>'+(selecting?'<section class="recruit-section"><div class="companion-heading"><h3>'+(renewalFirstRecruit()?'最初の仲間を選ぶ':'第'+chapterNumbers[ch-1]+'章・新たな仲間を選ぶ')+'</h3><p>3人の旅人から1人を選びましょう。魔法は加入後に分かります。選択後の変更はできません。</p></div>'+companionCandidates().map((c,i)=>companionCard(c,i)).join('')+(renewalFirstRecruit()?btn('冒険準備に戻る',"go('home')"):btn('ストーリーに戻る','openStory('+ch+')'))+'</section>':ch?panel('<p>新たな仲間は章のストーリーから選択できます。</p>'+btn('ストーリーを読む','openStory('+ch+')')):'')+(roster().length?'<section class="joined-section"><div class="companion-heading"><h3>加入済みの仲間（'+roster().length+'人）</h3><p>現在、あなたと共に旅している仲間。ダンジョン開始時にあなたのレベルに同期します。</p></div>'+joinedCompanionView()+'</section>':!ch?panel('<p>第一章の最終ダンジョンをクリアすると解放されます。</p>'):'')}
function battleChar(){return b?.party?.[b.actor]?.character||p}
const partyKeys=['hp','mp','hpSacrifice','pos','effects','deck','selected','aim','moveOrigin','hpRests','mpRests'];
function partyStore(){if(!b.party)return;let m=b.party[b.actor];for(let k of partyKeys)m[k]=b[k]}
function partyLoad(i){b.actor=i;let m=b.party[i];for(let k of partyKeys)b[k]=m[k];lastTap=null}
function partyMember(c,name,x){return {character:c,name,hp:c.hp,mp:c.mp,hpSacrifice:0,pos:{x,y:6},effects:{},deck:[...c.learningDeck],selected:c.learningDeck[0],aim:{x,y:5},moveOrigin:null,acted:false}}
function partyFloor(){partyStore();for(let [i,m] of b.party.entries()){m.pos={...b.spawnAllies[i]};m.aim={x:m.pos.x,y:m.pos.y-1};m.effects={};m.acted=false;learningResetAcceleration(m);m.moveOrigin=null;m.hpRests=0;m.mpRests=0}partyLoad(b.party.findIndex(m=>m.hp>0))}
function partySelect(i){if(!b.party||b.busy||b.done||b.phase!=='move'||b.party[i].acted||!b.party[i].hp)return;partyStore();partyLoad(i);render()}
function* partyFinishAction(){partyStore();learningFinishMemberAction(b.party[b.actor]);b.busy=false;if(b.enemies.every(e=>!e.hp)){clearFloor(b,battleApi());yield 0;return}let next=b.party.findIndex(m=>m.hp&&!m.acted);if(next>=0){partyLoad(next);b.phase='move';yield 0;return}decayAttackDebuffs(b.enemies);b.phase='enemy';b.busy=true;let api=battleApi();for(let i=0;i<b.party.length;i++){partyLoad(i);yield* enemyPlayerStatus(battleChar(),b);for(let k of ['poison','burn'])if(b.effects?.[k]&&--b.effects[k].n<=0)delete b.effects[k];partyStore()}beginEnemyPhase(b,()=>{tickBattleEffects(battleChar(),b,awardBattleKill,effectName);partyStore();for(let m of b.party)if(m!==b.party[b.actor]&&m.hp){let c=m.character;if(m.effects.regen)m.hp=Math.min(c.hp-m.hpSacrifice,m.hp+(m.effects.regen.amount??Math.round(12*c.power/100*m.effects.regen.q)));if(m.effects.manaregen)m.mp=Math.min(c.mp,m.mp+(m.effects.manaregen.amount??Math.round(c.mp*.05*m.effects.manaregen.q)))}});for(let e of b.enemies){if(!e.hp)continue;let live=b.party.map((m,i)=>({m,i})).filter(x=>x.m.hp).sort((a,c)=>dist(e,a.m.pos)-dist(e,c.m.pos));if(!live.length)break;partyLoad(live.find(x=>x.i===e.chargeTarget)?.i??live[0].i);yield* enemyActionFlow(battleChar(),b,e,awardBattleKill);partyStore()}b.busy=false;b.fx=null;if(!b.party.some(m=>m.hp)){end(false);return}if(b.enemies.every(e=>!e.hp)){clearFloor(b,api);yield 0;return}for(let m of b.party){m.acted=false;learningResetAcceleration(m);for(let k of ['poison','burn','paralyze'])if(m.effects?.[k])m.effects[k].n++;decayEnemyPhaseEffects(m.effects);if(m.effects?.paralyze){m.acted=true;delete m.effects.paralyze;b.log.unshift(m.name+' は麻痺で行動不能')}}if(!b.party.some(m=>m.hp&&!m.acted))for(let m of b.party)m.acted=false;for(let e of b.enemies)decayEnemyPhaseEffects(e.effects);partyLoad(b.party.findIndex(m=>m.hp&&!m.acted));b.phase='move';save();yield 0}
function* partyCast(id){yield* magicPrelude(battleChar(),b,id);if(!(yield* learningResolveCast(battleChar(),b,id,battleApi())))return;partyStore();save();yield 650;b.fx=null;yield* partyFinishAction()}
function partyPanel(){partyStore();return '<div class="battle-deck">'+b.party.map((m,i)=>'<button class="battle-spell" '+(b.busy||b.phase!=='move'||m.acted||!m.hp?'disabled ':'')+'onclick="partySelect('+i+')" style="outline:'+(i===b.actor?'2px solid gold':'none')+'"><strong>'+esc(m.name)+(m.friendUid?'（フレンド）':'')+' Lv.'+m.character.level+'</strong><small>HP '+m.hp+' / MP '+m.mp+'<br>'+(!m.hp?'戦闘不能':m.acted?'行動済み':i===b.actor?'操作中':'未行動')+'</small></button>').join('')+'</div>'}


// Development cloud backup: optimistic revision check, never overwrite an unknown remote save.
var giftaleStarting,giftaleCloudLastOK,giftaleTrackingStarted,giftaleCloudClient,giftaleCloudRevision,giftaleCloudUser,giftaleCloudTimer,giftaleCloudBusy,giftaleCloudConflict,giftaleCloudReady;
var giftaleLocalSaved,giftaleLocalFailed,giftaleCloudInitTask,giftaleCloudRetryAt,giftaleCloudFailures,giftaleCloudConnecting,giftaleCloudRetryTimer;
function giftaleSyncState(x){
 if(x.failed)return ['error','端末保存失敗'];
 if(x.conflict)return ['error','同期停止'];
 if(!x.online)return ['local',x.local?'端末保存済み':'オフライン'];
 if(x.busy||x.connecting)return ['pending','同期中'];
 if(x.ready&&x.ok)return ['ok','同期済み'];
 return ['local',x.local?'端末保存済み':'未同期'];
}
function giftaleSyncPaint(){
 const el=document.getElementById('giftale-sync-status');if(!el)return;
 const [state,label]=giftaleSyncState({failed:giftaleLocalFailed,conflict:giftaleCloudConflict,online:navigator.onLine!==false,local:giftaleLocalSaved,busy:giftaleCloudBusy,connecting:giftaleCloudConnecting,ready:giftaleCloudReady,ok:giftaleCloudLastOK});
 if(el.dataset.state!==state)el.dataset.state=state;if(el.textContent!==label)el.textContent=label;
}
// The initial draw endpoint refuses any existing cloud save without a draw.
// Keep onboarding and referral metadata local until the server draw has succeeded.
function giftaleDrawPending(){return !p.serverDrawVersion&&(accountSave.startPending===true||['concept','gender'].includes(p.giftaleIntro))}
function giftaleCloudSchedule(){giftaleSyncPaint();return;
 giftaleSyncPaint();clearTimeout(giftaleCloudTimer);
 if(giftaleDrawPending()||giftaleResetting||giftaleRestorePending()||!giftaleCloudReady||giftaleCloudConflict||giftaleLocalFailed||navigator.onLine===false)return;
 giftaleCloudTimer=setTimeout(giftaleCloudFlush,Math.max(1500,(giftaleCloudRetryAt||0)-Date.now()));
}
function giftaleCloudBackoff(){
 giftaleCloudFailures=(giftaleCloudFailures||0)+1;
 giftaleCloudRetryAt=Date.now()+Math.min(60000,3000*2**Math.min(5,giftaleCloudFailures-1));
}
function giftaleCloudRecovered(){giftaleCloudFailures=0;giftaleCloudRetryAt=0;clearTimeout(giftaleCloudRetryTimer)}
function giftaleCloudReconnect(force=false){return;
 giftaleSyncPaint();
 if(giftaleResetting||giftaleCloudConflict||navigator.onLine===false||giftaleRestorePending())return;
 if(!giftaleCloudReady&&['concept','gender'].includes(p.giftaleIntro)&&!accountSave.startPending)return;
 if(force)giftaleCloudRecovered();
 if(giftaleCloudReady){giftaleCloudSchedule();return}
 if(giftaleCloudInitTask)return;
 clearTimeout(giftaleCloudRetryTimer);
 if(!force&&(giftaleCloudRetryAt||0)>Date.now()){giftaleCloudRetryTimer=setTimeout(()=>giftaleCloudReconnect(),giftaleCloudRetryAt-Date.now());return}
 void giftaleCloudInit().then(()=>{if(giftaleCloudReady)giftaleReloadResumePage()});
}
async function giftaleCloudInit(force=false){return; /* isolated prototype */
 if(navigator.onLine===false)return;
 if(giftaleCloudInitTask){await giftaleCloudInitTask;if(!force||giftaleCloudReady||giftaleCloudConflict)return}
 if(giftaleCloudConflict||giftaleResetting)return;
 giftaleCloudConnecting=true;giftaleSyncPaint();
 const task=giftaleCloudInitOnce(force);giftaleCloudInitTask=task;
 try{await task}finally{if(giftaleCloudInitTask===task)giftaleCloudInitTask=null;giftaleCloudConnecting=false;giftaleSyncPaint();if(!giftaleCloudReady&&!giftaleCloudConflict&&giftaleCloudRetryAt)giftaleCloudReconnect()}
}
async function giftaleCloudInitOnce(force=false){
 try{
 if(location.hostname==='xbentian6143-rgb.github.io'||!window.supabase)return;if(giftaleRestorePending()){await giftaleRestoreOAuth();return}if(!force&&!giftaleNewSave&&['concept','gender'].includes(p.giftaleIntro))return;if(!force&&giftaleNewSave&&!localStorage.getItem('giftale-dev-auth-v1'))return;
 giftaleCloudClient??=window.supabase.createClient(giftaleSupabaseUrl,giftaleSupabaseKey,{auth:{storageKey:'giftale-dev-auth-v1'}});
 if(giftaleFunnelAuthPending)await giftaleFunnelAuthPending.catch(()=>{});
 let {data,error}=await giftaleCloudClient.auth.getSession();if(error)throw error;
 if(!data.session){if(!force&&['concept','gender'].includes(p.giftaleIntro)&&!accountSave.startPending)return;let result=await giftaleCloudClient.auth.signInAnonymously();if(result.error)throw result.error;data=result.data}
 giftaleCloudUser=data.session.user.id;giftaleLinkRememberUser(data.session.user);
 let q=await giftaleCloudClient.from('giftale_saves').select('revision,payload').eq('user_id',giftaleCloudUser).maybeSingle();if(q.error)throw q.error;
 let marker=JSON.parse(localStorage.getItem('giftale-dev-cloud-marker')||'null');
 if(q.data&&giftaleNewSave&&!force){await giftaleInstallRemote(q.data.payload,giftaleCloudUser,q.data.revision);return}
 if(q.data&&(!marker||marker.user!==giftaleCloudUser||giftaleAccountOwner(accountSave)&&giftaleAccountOwner(accountSave)!==giftaleCloudUser)){
  giftaleCloudConflict=true;localStorage.setItem(GIFTALE_RESTORE_KEY,'1');giftaleRestoreGate('認証先と端末の冒険が異なります。安全のため保存を停止しました。Googleアカウントを選び直してください。');return
 }
 if(q.data&&!giftaleCharacterBinding(accountSave,q.data.payload)){giftaleCloudConflict=true;localStorage.setItem(GIFTALE_RESTORE_KEY,'1');giftaleRestoreGate('端末とクラウドのキャラクターが一致しません。端末のデータを保護してから運営にご連絡ください。');return}
 if(q.data&&marker.revision!==q.data.revision){await giftaleClaimPlay(data.session);giftalePausePlay('別の端末の最新データがあります。');return}
 if(!q.data&&(giftaleAccountOwner(accountSave)&&giftaleAccountOwner(accountSave)!==giftaleCloudUser||marker?.user&&marker.user!==giftaleCloudUser||p.giftaleIntro==='done')){giftaleCloudConflict=true;localStorage.setItem(GIFTALE_RESTORE_KEY,'1');giftaleRestoreGate('現在の認証先に対応するクラウドデータが見つかりません。端末の冒険は保持しています。');return}
 await giftaleClaimPlay(data.session);giftaleBindAccount(accountSave,giftaleCloudUser);writeAccount(localStorage,accountSave);localStorage.setItem('giftale-dev-cloud-marker',JSON.stringify({user:giftaleCloudUser,revision:q.data?.revision??0}));
 giftaleCloudRevision=q.data?.revision??0;if(!force&&!q.data&&['concept','gender'].includes(p.giftaleIntro))return;giftaleCloudReady=true;giftaleCloudRecovered();giftaleSyncPaint();giftaleFunnelObserve();await giftaleRefreshDeveloperAccess();storeStart();await pioneerOnCloudReady();giftalePwaLinkCompleteCheck();if(!force)giftaleCloudSchedule();
 }catch(e){if(navigator.onLine!==false){giftaleReleaseError('cloud');giftaleCloudBackoff();console.warn('Cloud backup unavailable; local save retained',e)}}
}
async function giftaleCloudFlush(){
 if(giftaleDrawPending()||giftaleResetting||giftaleRestorePending()||!giftaleCloudReady||giftaleCloudConflict||giftaleLocalFailed||navigator.onLine===false){giftaleSyncPaint();return}if(giftaleCloudBusy){giftaleCloudSchedule();return;}
 giftaleCloudBusy=true;giftaleCloudLastOK=false;giftaleSyncPaint();
 try{
 let payload=JSON.parse(localStorage.getItem(ACCOUNT_SAVE_KEY));if(!payload)return;let auth=await giftaleCloudClient.auth.getSession();if(auth.error)throw auth.error;if(giftaleRestorePending()||!giftaleCloudReady||!giftaleOwnerMatches(payload,auth.data.session?.user?.id,giftaleMarker())||auth.data.session?.user?.id!==giftaleCloudUser){giftaleCloudConflict=true;localStorage.setItem(GIFTALE_RESTORE_KEY,'1');giftaleRestoreGate('認証先が変わったため保存を停止しました。Googleアカウントを選び直してください。');return}
 let revision=giftaleCloudRevision+1, row={payload,revision,updated_at:new Date().toISOString()};
 let table=giftaleCloudClient.from('giftale_saves');
 let q=giftaleCloudRevision===0?await table.insert({...row,user_id:giftaleCloudUser}).select('revision').single():await table.update(row).eq('user_id',giftaleCloudUser).eq('revision',giftaleCloudRevision).select('revision').maybeSingle();
 if(q.error)throw q.error;
 if(!q.data){giftalePausePlay();return}
 giftaleCloudRevision=q.data.revision;localStorage.setItem('giftale-dev-cloud-marker',JSON.stringify({user:giftaleCloudUser,revision:giftaleCloudRevision}));giftaleCloudRecovered();giftaleCloudLastOK=JSON.stringify(payload)===localStorage.getItem(ACCOUNT_SAVE_KEY);friendDrain();
 if(!giftaleCloudLastOK)giftaleCloudSchedule();
 }catch(e){if(navigator.onLine!==false){giftaleReleaseError('cloud');console.warn('Cloud backup pending',e);if(e.code==='23514'){giftaleCloudConflict=true;localStorage.setItem(GIFTALE_RESTORE_KEY,'1');giftaleRestoreGate('キャラクターとアカウントの一致を確認できません。端末のセーブを保護してください。')}else if(e.code==='42501')giftalePausePlay();else{giftaleCloudBackoff();giftaleCloudSchedule()}}}finally{giftaleCloudBusy=false;giftaleSyncPaint()}
}
var giftalePlaySession,giftalePlayPoll,giftalePlayPaused=false;
async function giftaleClaimPlay(session){let token=session.access_token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');let sid=JSON.parse(atob(token)).session_id;if(!sid)throw Error('session missing');let q=await giftaleCloudClient.from('giftale_play_sessions').upsert({user_id:session.user.id,session_id:sid});if(q.error)throw q.error;giftalePlaySession=sid;if(!giftalePlayPoll){giftalePlayPoll=setInterval(giftaleCheckPlay,5000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')giftaleCheckPlay()})}}
async function giftaleCheckPlay(){if(navigator.onLine===false||!giftalePlaySession||giftalePlayPaused||!giftaleCloudReady)return;try{let q=await giftaleCloudClient.from('giftale_play_sessions').select('session_id').eq('user_id',giftaleCloudUser).maybeSingle();if(q.error)throw q.error;if(q.data?.session_id!==giftalePlaySession)giftalePausePlay()}catch(e){console.warn('play session check failed',e)}}
function giftalePausePlay(message='別の端末でプレイが開始されました。'){if(giftalePlayPaused)return;giftalePlayPaused=true;giftaleCloudConflict=true;giftaleCloudReady=false;giftaleSyncPaint();MVP_DEBUG=false;clearTimeout(giftaleCloudTimer);let d=document.createElement('dialog');d.className='guide-dialog';let h=document.createElement('h2');h.textContent=message;let t=document.createElement('p');t.textContent='この端末のプレイを停止しました。再開するとクラウドの最新データを読み込みます。未同期の進捗は反映されない場合があります。';let a=document.createElement('button');a.textContent='この端末でプレイを再開';a.onclick=async()=>{a.disabled=true;try{let {data,error}=await giftaleCloudClient.auth.getSession();if(error||!data.session)throw Error('session');await giftaleClaimPlay(data.session);let q=await giftaleCloudClient.from('giftale_saves').select('revision,payload').eq('user_id',data.session.user.id).single();if(q.error||!validCharacter(q.data?.payload?.characters?.[q.data.payload.activeCharacterId]?.progress))throw Error('save');if(data.session.user.id!==giftaleCloudUser||!giftaleCharacterBinding(accountSave,q.data.payload))throw Error('account mismatch');await giftaleInstallRemote(q.data.payload,data.session.user.id,q.data.revision)}catch(e){alert('再開できません。通信を確認してください。');a.disabled=false}};d.append(h,t,a);d.addEventListener('cancel',e=>e.preventDefault());document.body.append(d);d.showModal()}
function giftaleAuthClient(){return giftaleCloudClient??=window.supabase.createClient(giftaleSupabaseUrl,giftaleSupabaseKey,{auth:{storageKey:'giftale-dev-auth-v1',detectSessionInUrl:giftaleAuthFlow()?.mode!=='switch'}})}
// Account protection reminders: once per selected milestone, account-wide.
var giftaleLinkKnownUser,giftaleLinkKnownState;
function giftaleLinkMilestone(id){return ({5:'chapter2',8:'chapter3',14:'final'})[id]||null}
function giftaleLinkUserState(user){
 if(!user?.id||!Array.isArray(user.identities))return 'unknown';
 return user.identities.some(x=>x.provider==='google')?'linked':'guest';
}
function giftaleLinkHomeLabel(){if(!giftaleHosted())return '端末保存・クラウド未接続';return giftaleLinkKnownUser===giftaleCloudUser&&giftaleLinkKnownState==='guest'?'未連携・冒険データを守る':giftaleLinkKnownUser===giftaleCloudUser&&giftaleLinkKnownState==='linked'?'Google連携済み':'連携状況を確認'}
function giftaleLinkRememberUser(user){
 giftaleLinkKnownUser=user?.id;giftaleLinkKnownState=giftaleLinkUserState(user);
 const label=document.getElementById('giftale-account-link-status');if(label)label.textContent=giftaleLinkHomeLabel();
}
function giftaleLinkShouldOffer(milestone,seen,state){return ['chapter2','chapter3','final'].includes(milestone)&&state==='guest'&&!seen?.[milestone]&&!(milestone==='firstDungeon'&&seen?.tutorial)}
function giftaleLinkEligible(milestone){return giftaleCloudReady&&!giftaleCloudConflict&&!giftaleResetting&&navigator.onLine!==false&&giftaleLinkKnownUser===giftaleCloudUser&&giftaleLinkShouldOffer(milestone,accountSave.linkReminderSeenV1,giftaleLinkKnownState)}
function giftaleLinkReminder(milestone){
 if(!giftaleLinkEligible(milestone)||guideQueue.some(x=>x[1]?.linkReminder===milestone))return;
 queueGuide('大切な冒険を守ろう',{linkReminder:milestone});
}
function giftaleLinkReminderDialog(d,title,milestone){
 if(!giftaleLinkEligible(milestone)){showNextGuide();return}
 d.className='guide-dialog giftale-link-reminder';
 d.innerHTML='<div class="giftale-link-emblem" aria-hidden="true">✦</div><h2>大切な冒険を守ろう</h2><p>ここまで育てた魔法や仲間たち。</p><p>Googleアカウントと連携すると、機種変更やブラウザデータの消失時にも、保存済みの冒険を引き継げます。</p><button class="primary" data-link>Googleアカウントと連携</button><button data-later>今は連携しない</button><small>連携しなくても無料で遊び続けられます。</small>';
 const a=d.querySelector('[data-link]'),later=d.querySelector('[data-later]');
 a.onclick=()=>giftaleLinkGoogle(a,later);
 later.onclick=()=>d.close();
 d.addEventListener('cancel',e=>{if(a.disabled)e.preventDefault()});
 d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()});
 document.body.append(d);guideOpen=true;
 try{d.showModal()}catch(e){d.remove();guideOpen=false;showNextGuide();return}
 (accountSave.linkReminderSeenV1??={})[milestone]=true;
 try{save()}catch(e){console.warn('Link reminder receipt could not be saved')}
}
async function giftaleLinkGoogle(button,other=null){button.disabled=true;if(other)other.disabled=true;try{await giftaleBeginLink('link')}finally{button.disabled=false;if(other)other.disabled=false}}
async function giftalePrepareAuthSource(){
 const client=giftaleAuthClient(),{data,error}=await client.auth.getUser();if(error||!data.user||data.user.id!==giftaleCloudUser)throw Error('認証先が一致しません');
 if(!giftaleCloudReady||giftaleCloudConflict||giftaleCloudBusy||giftaleRestorePending())throw Error('同期を確認してください');
 save();clearTimeout(giftaleCloudTimer);await giftaleCloudFlush();
 if(!giftaleCloudLastOK||!giftaleOwnerMatches(accountSave,data.user.id,giftaleMarker()))throw Error('保存できません');
 const q=await client.from('giftale_saves').select('revision,payload').eq('user_id',data.user.id).maybeSingle();if(q.error||!q.data||!giftaleRemoteAllowed(q.data.payload,data.user.id)||!giftaleCharacterBinding(accountSave,q.data.payload))throw Error('元の冒険を確認できません');
 return {client,user:data.user,revision:q.data.revision};
}
async function giftaleStartAuthFlow(flow){await giftaleArchiveLocal();giftaleSetAuthFlow(flow);giftaleRestoreGate();guideQueue.length=0;for(const d of document.querySelectorAll('dialog[open]'))d.close()}
async function giftaleBeginLink(mode){
 if(!giftaleBetaGate(()=>giftaleBeginLink(mode)))return;
 try{
  const {client,user,revision}=await giftalePrepareAuthSource(),ids=giftaleGoogleIdentities(user);
  if(mode==='link'&&ids.length||mode==='rebind'&&!ids.length)throw Error('連携状況が変わりました');
  if(mode==='rebind'&&!confirm('現在の冒険を維持したまま、未使用のGoogleアカウントに連携先を変更します。新しい連携の確認ができるまで古い連携は解除しません。続けますか？'))return;
  await giftaleStartAuthFlow({mode,sourceUser:user.id,sourceCharacter:accountSave.activeCharacterId,sourceRevision:revision,oldIds:ids.map(x=>x.id)});
  const q=await client.auth.linkIdentity({provider:'google',options:{redirectTo:location.origin+'/',queryParams:{prompt:'select_account'}}});
  if(q.error)throw q.error;
 }catch(e){if(giftaleRestorePending())giftaleAuthFailure('連携を開始できませんでした。既に別の冒険に使われているGoogleアカウントは連携できません。');else alert('連携を開始できません。同期状況を確認してください。')}
}

function giftaleGoogleEmails(user){
 if(!Array.isArray(user?.identities))return [];
 return [...new Set(user.identities.filter(x=>x?.provider==='google').map(x=>[x.identity_data?.email,x.email].find(v=>typeof v==='string'&&v.trim())?.trim()).filter(Boolean))];
}
async function giftaleAccountDialog(){
 if(!giftaleHosted()){let d=document.createElement('dialog');d.className='guide-dialog giftale-account-dialog';d.innerHTML='<h2>アカウント連携</h2><p>この開発版は端末内で保存しています。旧版のアカウントを保護するため、Google連携・クラウド同期はまだ接続していません。</p><p><a href="recovery.html" target="_blank" rel="noopener">セーブの控えを保存</a></p><button>閉じる</button>';d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);d.showModal();return}
 try{
  const client=giftaleAuthClient(),{data,error}=await client.auth.getUser();if(error||!data.user)throw error||Error('user missing');if(data.user.id!==giftaleCloudUser||!giftaleOwnerMatches(accountSave,data.user.id,giftaleMarker()))throw Error('owner mismatch');
  giftaleLinkRememberUser(data.user);const linked=giftaleLinkUserState(data.user)==='linked',d=document.createElement('dialog');d.className='guide-dialog giftale-account-dialog';
  const h=document.createElement('h2');h.textContent='アカウント連携';const t=document.createElement('p');t.textContent=linked?'Google連携済み':'未連携のゲストアカウントです。';d.append(h,t);
  if(linked){const info=document.createElement('div');info.className='giftale-linked-email';const label=document.createElement('small');label.textContent='連携中のGoogleアカウント';info.append(label);for(const email of giftaleGoogleEmails(data.user)){const line=document.createElement('div');line.textContent=email;info.append(line)}if(!giftaleGoogleEmails(data.user).length)info.append(document.createTextNode('メールアドレスを取得できませんでした'));d.append(info)}
  function option(label,desc,handler){const a=document.createElement('button');a.textContent=label;const s=document.createElement('small');s.textContent=desc;a.append(s);a.onclick=async()=>{if(giftaleAuthActionBusy)return;giftaleAuthActionBusy=true;for(const b of d.querySelectorAll('button'))b.disabled=true;try{await handler()}finally{giftaleAuthActionBusy=false;for(const b of d.querySelectorAll('button'))b.disabled=false}};d.append(a)}
  option(linked?'連携先メールアドレスを変更':'今の冒険をGoogleに連携',linked?'現在の冒険はそのまま。未使用のGoogleアカウントに付け替えます。':'現在の冒険はそのまま。新しいGoogleアカウントに紐づけます。',()=>giftaleBeginLink(linked?'rebind':'link'));
  option('別の冒険データに切り替え','別のGoogleアカウントに保存されている冒険を読み込みます。元のクラウドデータは残ります。',()=>giftaleGoogleRestore());
  const c=document.createElement('button');c.textContent='閉じる';c.onclick=()=>d.close();d.append(c);d.addEventListener('cancel',e=>{if(giftaleAuthActionBusy)e.preventDefault()});d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
 }catch(e){alert('アカウント情報を取得できません。同期状況を確認してください。')}
}
async function giftaleGoogleRestore(retry=false){
 if(!giftaleBetaGate(()=>giftaleGoogleRestore(retry)))return;
 try{
  let flow=giftaleAuthFlow();
  if(!retry||flow?.mode!=='switch'){
   const hasAdventure=!['concept','gender'].includes(p.giftaleIntro)||accountSave.startPending;
   let sourceUser=null,sourceRevision=null,sourceCharacter=null,guest=false;
   if(hasAdventure){
    const prepared=await giftalePrepareAuthSource();sourceUser=prepared.user.id;sourceRevision=prepared.revision;sourceCharacter=accountSave.activeCharacterId;guest=giftaleGoogleIdentities(prepared.user).length===0;
    if(!confirm(guest?'別のGoogleアカウントの冒険を読み込みます。現在のゲスト冒険はサーバーに残りますが、Google未連携のまま切り替えると後から戻れなくなる場合があります。先に連携することをおすすめします。続けますか？':'別のGoogleアカウントの冒険を読み込みます。現在の冒険はサーバーに保持されます。続けますか？'))return;
   }
   flow={mode:'switch',sourceUser,sourceRevision,sourceCharacter,guest};
  }
  giftaleClearSwitchSession();if(retry&&giftaleAuthFlow()?.mode==='switch'){giftaleRestoreGate()}else await giftaleStartAuthFlow(flow);
  const q=await giftaleSwitchClient().auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/',queryParams:{prompt:'select_account'}}});if(q.error)throw q.error;
 }catch(e){if(giftaleRestorePending())giftaleAuthFailure('Googleログインを開始できませんでした。（'+giftaleAuthFailureCode(e,'ログイン準備')+'）');else alert('切り替えを開始できません。同期状況と端末の保存容量を確認してください。')}
}
async function giftaleReadAuthSave(client,uid){const q=await client.from('giftale_saves').select('revision,payload').eq('user_id',uid).maybeSingle();if(q.error)throw q.error;if(!q.data||!giftaleRemoteAllowed(q.data.payload,uid))throw Error('保存済みの冒険がありません');return q.data}
function giftaleVerifySource(flow,user,row){return !!flow?.sourceUser&&user?.id===flow.sourceUser&&accountSave.activeCharacterId===flow.sourceCharacter&&giftaleCharacterBinding(accountSave,row.payload)&&(!giftaleAccountOwner(accountSave)||giftaleAccountOwner(accountSave)===user.id)}
async function giftaleReturnOriginal(){
 try{
  const flow=giftaleAuthFlow();if(!flow)throw Error('no flow');
  if(!flow.sourceUser&&flow.mode==='switch'){giftaleClearRestore();location.reload();return}
  const client=giftaleAuthClient(),{data,error}=await client.auth.getUser();if(error||data.user?.id!==flow.sourceUser)throw Error('source authentication mismatch');
  const row=await giftaleReadAuthSave(client,data.user.id);if(!giftaleVerifySource(flow,data.user,row))throw Error('source mismatch');
  await giftaleInstallRemote(row.payload,data.user.id,row.revision);
 }catch(e){giftaleAuthFailure('元の冒険を安全に確認できません。端末のデータを保護して運営にご連絡ください。',false)}
}
function giftaleAuthFailure(message,allowReturn=true){
 const flow=giftaleAuthFlow(),actions=[];
 if(flow?.mode==='switch')actions.push(['別のGoogleアカウントを選ぶ',()=>giftaleGoogleRestore(true)]);
 if(flow&&allowReturn&&!flow.recovery)actions.push(['元の冒険に戻る',giftaleReturnOriginal]);
 if(!flow)actions.push(['Googleアカウントを選び直す',giftaleRecoverChoose]);
 giftaleRestoreGate(message+' サーバーの冒険データは変更していません。',actions);
}
async function giftaleRecoverChoose(){
 try{
  if(!confirm('認証先と端末の冒険が一致しないため、現在の端末データを保護した上で、Googleに保存された冒険を選び直します。クラウドには書き込みません。続けますか？'))return;
  giftaleClearSwitchSession();await giftaleStartAuthFlow({mode:'switch',sourceUser:null,sourceCharacter:null,recovery:true});
  const q=await giftaleSwitchClient().auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/',queryParams:{prompt:'select_account'}}});if(q.error)throw q.error;
 }catch(e){giftaleAuthFailure('Googleログインを開始できませんでした。')}
}
async function giftaleCommitSwitch(flow,temp,uid){
 // The destination is fetched again immediately before changing the main authentication session.
 const {data:u,error:ue}=await temp.auth.getUser();if(ue||u.user?.id!==uid||u.user.is_anonymous)throw Error('destination changed');
 const row=await giftaleReadAuthSave(temp,uid),same=giftaleCharacterBinding(accountSave,row.payload);
 if(flow.sourceUser&&((flow.sourceUser===uid&&!same)||(flow.sourceUser!==uid&&same)))throw Error('character ownership mismatch');
 const {data,error}=await temp.auth.getSession();if(error||data.session?.user?.id!==uid)throw Error('destination session mismatch');
 await giftaleArchiveLocal();
 const main=giftaleAuthClient(),s=await main.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
 if(s.error||s.data.user?.id!==uid)throw Error('main session mismatch');
 const verified=await main.auth.getUser();if(verified.error||verified.data.user?.id!==uid)throw Error('main verification failed');
 try{await giftaleInstallRemote(row.payload,uid,row.revision)}catch(e){const err=Error('local install failed');err.name=e?.name||'Error';err.giftaleStage='端末への保存';throw err}
}
async function giftaleFinishRebind(flow,addedId){
 try{
  const client=giftaleAuthClient();let result=await client.auth.getUser();if(result.error||result.data.user?.id!==flow.sourceUser)throw Error('identity owner changed');
  let row=await giftaleReadAuthSave(client,flow.sourceUser);if(!giftaleVerifySource(flow,result.data.user,row))throw Error('source save mismatch');
  let added=giftaleAddedIdentity(result.data.user,flow);if(!added||added.id!==addedId)throw Error('new identity missing');
  // Keep the verified replacement identity on every unlink operation.
  for(const oldId of flow.oldIds){result=await client.auth.getUser();if(result.error||result.data.user?.id!==flow.sourceUser||!giftaleGoogleIdentities(result.data.user).some(x=>x.id===addedId))throw Error('replacement not verified');const old=giftaleGoogleIdentities(result.data.user).find(x=>x.id===oldId);if(!old)continue;const q=await client.auth.unlinkIdentity(old);if(q.error)throw q.error}
  result=await client.auth.getUser();if(result.error||result.data.user?.id!==flow.sourceUser||!giftaleGoogleIdentities(result.data.user).some(x=>x.id===addedId)||giftaleGoogleIdentities(result.data.user).some(x=>flow.oldIds.includes(x.id)))throw Error('unlink incomplete');
  row=await giftaleReadAuthSave(client,flow.sourceUser);if(!giftaleVerifySource(flow,result.data.user,row))throw Error('source save changed');
  alert('連携先を変更しました。冒険データはそのままです。');await giftaleInstallRemote(row.payload,flow.sourceUser,row.revision);
 }catch(e){giftaleAuthFailure('連携先変更を完了できませんでした。新しい連携が追加されている場合があります。残っている連携は削除せず確認してください。');}
}
async function giftaleRestoreOAuth(){
 giftaleRestoreGate();
 const flow=giftaleAuthFlow();
 try{
  if(flow?.mode==='switch'){
   const temp=giftaleSwitchClient(),{data,error}=await temp.auth.getUser();if(error||!data.user||data.user.is_anonymous||!giftaleGoogleIdentities(data.user).length)throw Error('destination authentication failed');
   const uid=data.user.id,row=await giftaleReadAuthSave(temp,uid),same=giftaleCharacterBinding(accountSave,row.payload);
   if(flow.sourceUser&&((flow.sourceUser===uid&&!same)||(flow.sourceUser!==uid&&same)))throw Error('character ownership mismatch');
   const level=row.payload.characters[row.payload.activeCharacterId].progress.level;
   giftaleRestoreGate('切り替え先：'+giftaleGoogleEmails(data.user).join('、')+' ／ Lv.'+level+'。この冒険を端末に読み込みますか？ 元のクラウドデータには上書きしません。',[['この冒険に切り替える',async()=>{try{await giftaleCommitSwitch(flow,temp,uid)}catch(e){giftaleAuthFailure('切り替えを完了できませんでした。（'+giftaleAuthFailureCode(e,e?.giftaleStage||'認証・切り替え確認')+'）')}}],...(flow.recovery?[['別のGoogleアカウントを選ぶ',()=>giftaleGoogleRestore(true)]]:[['元の冒険に戻る',giftaleReturnOriginal]])]);return;
  }
  const client=giftaleAuthClient(),{data,error}=await client.auth.getUser();if(error||!data.user)throw Error('認証失敗');
  const uid=data.user.id,row=await giftaleReadAuthSave(client,uid);
  if(flow?.mode==='link'||flow?.mode==='rebind'){
   if(!giftaleVerifySource(flow,data.user,row))throw Error('source owner mismatch');
   const added=giftaleAddedIdentity(data.user,flow);if(!added)throw Error('new identity missing');
   if(flow.mode==='link'){await giftaleInstallRemote(row.payload,uid,row.revision,true);return}
   giftaleRestoreGate('現在の冒険（Lv.'+row.payload.characters[row.payload.activeCharacterId].progress.level+'）に '+giftaleAuthEmail(added)+' を新しく連携しました。現在は以前のGoogleアカウントからもログインできます。新しいGoogleアカウントだけを連携先として残しますか？ 冒険データはどちらを選んでも変わりません。',[['新しいGoogleアカウントだけを残す',()=>giftaleFinishRebind(flow,added.id)],['すべてのGoogle連携を残す',giftaleReturnOriginal]]);return;
  }
  if(data.user.is_anonymous)throw Error('legacy restore requires Google');
  const marker=giftaleMarker(),same=giftaleCharacterBinding(accountSave,row.payload);
  if(marker?.user&&((marker.user!==uid&&same)||(marker.user===uid&&!same)))throw Error('キャラクター所有者不一致');
  giftaleRestoreGate('復元する冒険：Lv.'+row.payload.characters[row.payload.activeCharacterId].progress.level,[['この冒険を読み込む',async()=>{try{await giftaleInstallRemote(row.payload,uid,row.revision)}catch(e){giftaleAuthFailure('端末への読み込みを完了できませんでした。')}}]]);
 }catch(e){giftaleCloudConflict=true;giftaleAuthFailure(flow?.mode==='switch'?'切り替え先の保存済み冒険を確認できませんでした。未登録のGoogleアカウントには移行しません。':flow?'新しい連携を確認できませんでした。既に別の冒険に使われているGoogleアカウントには付け替えできません。':'冒険データを安全に復元できませんでした。')}
}

function achievementAdd(c,key,n=1){if(!c||!Number.isFinite(n)||n<0)return;c.achievementStats??={};let a=c.achievementStats.counters??={};a[key]=(a[key]||0)+n}
function achievementMax(c,key,n){if(!c||!Number.isFinite(n)||n<0)return;c.achievementStats??={};let a=c.achievementStats.maxima??={};a[key]=Math.max(a[key]||0,n)}
function giftaleRunCount(c,id,key){c.achievementStats??={};let a=c.achievementStats;a.dungeons??={};let d=a.dungeons[id]??={};d[key]=(d[key]||0)+1}

// Account-level release telemetry. Existing character counters remain unchanged.
function giftaleAnalyticsEvent(kind,id){
 if(!giftaleBetaTrackingAllowed())return;
 const a=accountSave.analyticsV1??={milestones:{},runs:{},tutorial:{},screens:{}};
 const gaName=({draw:'initial_draw',tutorialComplete:'tutorial_complete',tutorialLoss:'tutorial_loss',attempts:'dungeon_attempt',clears:'dungeon_clear',defeats:'dungeon_defeat',retreats:'dungeon_retreat'})[kind];
 if(gaName&&(id===undefined||dungeonIds.includes(id)))window.giftaleGAEvent?.(gaName,id);
 if(kind==='draw'||kind==='tutorialComplete'){a.milestones[kind]??=new Date().toISOString();giftaleFunnelMark(kind==='draw'?'draw':'tutorial_complete');return}
 if(kind==='tutorialStart'||kind==='tutorialLoss'){a.tutorial[kind]=(a.tutorial[kind]||0)+1;return}
 if(['attempts','clears','defeats','retreats'].includes(kind)&&typeof id==='string'&&dungeonIds.includes(id)){let d=a.runs[id]??={};d[kind]=(d[kind]||0)+1;if(kind==='attempts'||kind==='clears')giftaleFunnelMark(kind==='attempts'?'dungeon_attempt':'dungeon_clear')}
}
function giftaleAnalyticsScreen(){
 if(!giftaleBetaTrackingAllowed())return;
 giftaleFunnelObserve();
 if(['concept','gender'].includes(p.giftaleIntro))return;
 const key=screen==='intro'?'intro:'+introStep:screen;
 const a=accountSave.analyticsV1??={milestones:{},runs:{},tutorial:{},screens:{}};
 if(giftaleAnalyticsScreen.lastAccount===accountSave&&giftaleAnalyticsScreen.last===key)return;
 giftaleAnalyticsScreen.lastAccount=accountSave;giftaleAnalyticsScreen.last=key;
 a.screens[key]=(a.screens[key]||0)+1;
}

function giftalePlayTracking(){if(giftaleTrackingStarted||['concept','gender'].includes(p.giftaleIntro))return;giftaleTrackingStarted=true;
 const stats=accountSave.playStats??={firstPlayedAt:new Date().toISOString(),activeSeconds:0,days:{}};
 stats.days??={};let last=performance.now(),pending=0;
 function day(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10)}
 let visible=document.visibilityState==='visible';
 // Revisit days record page entry or return to the visible page, not idle midnight ticks.
 function visit(){if(giftaleHosted()&&!giftaleBetaTrackingAllowed())return;const jstDay=new Date(Date.now()+9*3600000).toISOString().slice(0,10);(stats.visitDaysV1??={})[jstDay]=true}
 if(visible)visit();
 function tick(force=false){let now=performance.now(),elapsed=Math.min(30,Math.max(0,(now-last)/1000));last=now;if(visible){stats.activeSeconds=(stats.activeSeconds||0)+elapsed;pending+=elapsed;stats.days[day()]=true;}if(force||pending>=15){pending=0;save()}}
 if(visible)stats.days[day()]=true;save();
 setInterval(()=>tick(),5000);
 document.addEventListener('visibilitychange',()=>{tick(true);visible=document.visibilityState==='visible';if(visible){stats.days[day()]=true;visit();save();pioneerReviewPromptCheck()}});
 window.addEventListener('pagehide',()=>{tick(true);visible=false});
 window.addEventListener('pageshow',e=>{last=performance.now();visible=document.visibilityState==='visible';if(e.persisted&&visible){visit();save()}});
}
if(giftaleRestorePending()){giftaleRestoreGate();giftaleCloudInit()}else{giftaleReleaseInstall();if(giftaleBetaProduction()&&p.giftaleIntro==='done'&&p.learning?.magicRevision!==2){giftaleUpgradeMagic();if(p.learning?.magicRevision===2){delete accountSave.resume;save();if(!p.betaMagicMigrationNotified){p.betaMagicMigrationNotified=true;save();queueGuide('魔法システムが更新されました','レベル・才能・攻略実績は維持しています。習得魔法と装備は新仕様に合わせて再構成され、個別の魔法熟練度・改良は初期化されます。')}}}giftaleRestoreResume();giftaleResumeReady=true;render();if(p.giftaleIntro==='done'){let titles=titleDiscover();save();if(titles.length)giftaleCelebration('称号獲得！',titles)}giftaleRefreshMaster();giftaleCloudInit().then(giftaleReloadResumePage);giftalePlayTracking();window.addEventListener('online',()=>giftaleCloudReconnect(true));window.addEventListener('offline',()=>{clearTimeout(giftaleCloudTimer);clearTimeout(giftaleCloudRetryTimer);giftaleSyncPaint()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')giftaleCloudReconnect()});window.addEventListener('pageshow',()=>giftaleCloudReconnect());giftaleSyncPaint();}
function learningDebugPanel(){
if(!MVP_DEBUG)return '';
let l=p.learning;
const table=(headers,rows)=>'<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12px;text-align:center"><thead><tr>'+headers.map(x=>'<th style="padding:5px;border-bottom:1px solid #b9a98a">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td style="padding:6px 3px;border-bottom:1px solid #ddd">'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
let sum=p.g.reduce((a,b)=>a+b,0),growth=p.g.map((x,i)=>[['HP','MP','魔力','防御力'][i],(100*x/sum).toFixed(1)+'%',(12*x/sum).toFixed(2)]);
let h=panel('<h2>開発者情報（MVP専用）</h2><p>本番では非公開の内部数値です。</p>'+btn('ホームへ',"go('home')")+'<p>初期化すると現在の環境のキャラクターと抽選結果が削除されます。Google連携・フレンド関係は維持されます。</p>'+btn('クラウド含む初期化・新規抽選','resetGame()')+'<p>抽選シード：'+l.seed+'</p>');
h+=panel('<h3>βテスト募集・広報</h3><p class="muted">スクリーンショットを選んで、X向けの募集投稿を作成します。投稿は手動です。</p>'+btn('β募集投稿を作る','giftaleBetaRecruitOpen()'));h+=devMarketingPanel();if(giftaleDawnDev())h+=panel('<h3>公式Xのご案内</h3>'+btn('第1章クリア・フォロー案内プレビュー','giftaleOfficialXPromptPreview()'));if(giftaleDawnDev())h+=panel('<h3>β限定クリア報酬</h3><p class="muted">報酬や装備を変更せずに演出を確認できます。</p>'+btn('黎明の開拓者・演出プレビュー','giftaleDawnPreview()'));h+=devToolsPanel();let forecast=JSON.parse(JSON.stringify(l)),limit=Math.max(100,p.level+50);learningAdvance(forecast,limit);
h+=panel('<h3>魔法習得予定</h3><p>Lv.'+limit+'までの習得予定。現在の抽選シードと習得ルールに基づきます。習得のないレベルは省略しています。</p>'+table(['習得Lv.','魔法名','属性・展開方式','予算','状態'],forecast.spells.map(s=>[s.level,esc(learnName(s,forecast)),esc(learnDef(s).name)+' / '+learnForms[s.form]+'系',s.budget,s.level<=p.level?'習得済み':'予定'])));
const growthType=c=>{let names=['バランス型','個性型','特化型','極端型'],sum=c.g.reduce((a,b)=>a+b,0),max=Math.max(...c.g),ratio=max/sum,known=Number.isInteger(c.growthTier),tier=known?c.growthTier:ratio>=.65?3:ratio>=.45?2:c.g.every(v=>v>=.8&&v<=1.2)?0:1;return '<p>成長タイプ：<strong>'+names[tier]+'</strong>'+(known?'':'（成長配分からの推定）')+' / 最も高い適性：'+['HP','MP','魔力','防御力'][c.g.indexOf(max)]+'（'+(ratio*100).toFixed(1)+'%）</p>'};
const growthRows=c=>{let total=c.g.reduce((a,b)=>a+b,0);return baseStatKeys.map((k,i)=>[['HP','MP','魔力','防御力'][i],c[k],c.g[i].toFixed(3),(100*c.g[i]/total).toFixed(1)+'%',(12*c.g[i]/total).toFixed(2)])};
h+=panel('<h3>基礎能力・成長傾向：主人公 Lv.'+p.level+'</h3><p>毎レベル合計12ポイントを配分。期待増加は平均値です。</p>'+growthType(p)+table(['能力','現在値','成長適性','配分確率','Lv毎の期待増加'],growthRows(p)));
for(let c of roster()){let n=companionBuild(c.seed,p.level);h+=panel('<h3>基礎能力・成長傾向：'+esc(c.name)+' Lv.'+n.level+'</h3>'+growthType(n)+table(['能力','現在値','成長適性','配分確率','Lv毎の期待増加'],growthRows(n)))}

const talent=v=>'<span style="color:'+(v>=90?'#21744a':v<30?'#a34b36':'inherit')+';font-weight:'+(v>=90?'bold':'normal')+'">'+v+'</span>';
for(let tier of ['basic','advanced','rare'])for(let [defs,active,label] of [[learningAttributes,l.active,'属性'],[learningArts,l.arts,'術式']]){let rows=defs.filter(a=>a.tier===tier&&a.id!=='@effectbuff'&&Array.isArray(l.talents[a.id])).map(a=>[esc(a.name),active.includes(a.id)?'○':'×',...l.talents[a.id].map(talent)]);h+=panel('<h3>'+({basic:'基本',advanced:'上位',rare:'希少'}[tier])+label+'</h3>'+table(['名称','適性','強度','空間','射程','効率'],rows))}
h+=panel('<h3>属性・術式熟練度</h3>'+table(['名称','使用回数','倍率'],[...learningAttributes,...learningArts].filter(a=>l.active.includes(a.id)||l.arts.includes(a.id)).map(a=>{let u=p.uses[a.id]||0;return [esc(a.name),u,(1+.5*u/(u+50)).toFixed(3)+'倍']})));
h+=panel('<h3>個別魔法熟練度・構築予算</h3>'+table(['魔法','予算','使用回数','倍率'],l.spells.map(s=>{let u=p.spellUses[s.id]||0;return [esc(learnName(s)),s.budget,u,(1+.5*u/(u+50)).toFixed(3)+'倍']})));
h+=panel('<h3>キャラクター生成テスト</h3>'+btn('再抽選','rerollGallery()')+avatarGallery());return h}

function wardrobeOutfitItems(){return pioneerOutfits(giftaleRecolorOutfits(giftaleAtelierOutfits(storyWardrobeOutfits([['冒険者服',0,'#344c78','#e1d4b5'],['白魔道士のローブ',1,'#ded9cb','#d7ad58'],['黒魔道士のローブ',1,'#35313f','#79628e'],['森の旅装',2,'#45634c','#b6b28a'],['赤の長衣',3,'#783c50','#d4b36c'],['砂漠の旅装',0,'#b58b53','#e7d5b3'],['星詠みのローブ',1,'#273b79','#e7c477'],['薔薇の魔道士服',1,'#923449','#efd7a7'],['月影の旅装',2,'#566178','#dce6ee'],['白銀の法衣',1,'#e7e8ed','#a5b8d5'],['紅蓮の鎧',0,'#873e43','#e3b56f'],['精霊の旅装',2,'#527d53','#b8d79d'],...endgameOutfits()])))) }

function giftaleTheme(k){let v=localStorage.getItem('rpg-theme-'+k);return k==='world'&&storeThemeAllowed(v)?v:'classic'}
function giftaleSetTheme(k,v){if(!['world','magic'].includes(k)||!storeThemeAllowed(v)||v==='aurora'&&k!=='world')return;localStorage.setItem('rpg-theme-'+k,v);accountSave.settings[k]=v;save();render()}
function giftaleThemePage(){return '<h2>ゲームテーマ設定</h2><div class="theme-grid">'+giftaleWorldThemes.map(([v,n])=>{let allowed=storeThemeAllowed(v),current=giftaleTheme('world')===v;return '<button class="theme-option '+(current?'current':'')+(!allowed?' theme-locked':'')+'" aria-pressed="'+current+'" onclick="'+(allowed?"giftaleSetTheme('world','"+v+"')":"storeOpen('shop','theme')")+'"><span class="theme-swatch" data-swatch="'+v+'">◇</span>'+esc(n)+'<small>'+(current?'使用中':allowed?(['classic','abyss'].includes(v)?'無料':'入手済み'):'🔒 ショップへ')+'</small></button>'}).join('')+'</div><p class="muted">テーマは見た目だけを変更します。魔法の性能や戦闘の識別色は変わりません。</p>'+btn('戻る',"go('home')")}

var joinedCompanionIndex;
function selectJoinedCompanion(i){joinedCompanionIndex=i;render()}
function joinedCompanionView(){let list=roster(),i=Math.min(joinedCompanionIndex||0,list.length-1),c=list[i],n=companionBuild(c.seed,p.level),spells=n.learningDeck.map(id=>n.learning.spells.find(s=>s.id===id)).filter(Boolean);return '<div class="joined-tabs">'+list.map((m,j)=>'<button class="'+(i===j?'current':'')+'" onclick="selectJoinedCompanion('+j+')">'+avatarSVG(m.appearance||avatarData(m.seed),true)+esc(m.name)+'</button>').join('')+'</div>'+panel('<div class="joined-profile"><div>'+avatarSVG(c.appearance||avatarData(c.seed))+'</div><div><h3>'+giftaleTitledName(c)+' <small class="home-level">Lv.'+n.level+'</small></h3>'+titleMarkup(c,i)+'<div class="joined-stats">'+[['HP',n.hp],['MP',n.mp],['魔力',n.power],['防御',n.defense]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div>'+(partyManagementUnlocked()?btn('着せ替え','companionAppearanceOpen('+i+')'):'')+(renewalMagicManagement()?btn('魔法管理','companionManageMagic('+i+')'):'<p class="muted">装備変更・改良は草原の洞窟クリア後に解放</p>')+'</div></div><h3>装備魔法</h3><div class="joined-spells">'+spells.map(s=>{let v=learningPerformance(n.learning,s,n);return '<div><strong>'+esc(learnName(s,n.learning))+'</strong><small>'+(v.attack?'威力 '+v.damage+' / ':'')+'MP '+v.mp+'</small>'+learnRecovery(v,n)+'</div>'}).join('')+'</div><p class="muted">加入 Lv.'+c.joined+' / 共闘 '+(c.runs||0)+'回 / 攻略 '+Object.keys(c.clears||{}).length+'箇所</p><details><summary>習得済み魔法（'+n.learning.spells.length+'）</summary>'+n.learning.spells.slice().reverse().map(s=>'<p>'+esc(learnName(s,n.learning))+'</p>').join('')+'</details>')}

function giftaleAuraCatalog(){let old={1:'火の加護',14:'紅蓮の加護',19:'炎帝の加護',2:'水の加護',15:'蒼流の加護',20:'海皇の加護',3:'風の加護',16:'疾風の加護',21:'嵐王の加護',4:'土の加護',17:'岩壁の加護',22:'大地の覇者',5:'雷の加護',18:'迅雷の加護',23:'雷帝の加護',6:'氷',7:'光',8:'闇'};return [[0,'なし'],...giftaleAuraElements.flatMap(([k,n,ids])=>ids.map((id,j)=>[id,old[id]||n+'のオーラ'+['Ⅰ','Ⅱ','Ⅲ'][j]])),[24,'冒険者の輝き'],...endgameAuraData.map(a=>[a.id,a.name]),[100,'始まりの星光'],[pioneerID,'原初の灯火']]}
// Solo-tower auras are earned by the individual who actually cleared the tower.
// Account-wide party-tower rewards and shareable wardrobe items are unchanged.
function giftaleSoloAuraEligible(c,a){
 if(a.mode!=='solo')return true;
 return Number(c.soloTowerBest||0)>=a.floor||!!c.clears?.['tower-solo-'+String(a.floor).padStart(3,'0')];
}
function giftaleAuraPersonalAllowed(c,id){if(id===pioneerID)return pioneerOwned('aura',id);
 if(id===100)return c===p&&c.dawnRewardV1?.earned===true;
 let a=endgameAuraData.find(v=>v.id===id);
 return !a||giftaleSoloAuraEligible(c,a);
}

function giftaleAuraIds(c){let valid=new Set(giftaleAuraCatalog().map(x=>x[0])),ids=new Set([0,...(c.auraOwnershipVersion===2?c.auraUnlocked||[]:[]).filter(i=>valid.has(i)&&giftaleAuraPersonalAllowed(c,i))]),u=c.uses||{};if(pioneerOwned('aura',pioneerID))ids.add(pioneerID);if(c===p&&c.dawnRewardV1?.earned===true)ids.add(100);for(let [k,n,levels] of giftaleAuraElements)[100,1000,5000].forEach((v,j)=>{if((u[k]||0)>=v)ids.add(levels[j])});if(c===p&&(p.records?.[dungeonIds[2]]||p.records?.[dungeonIds[5]]))ids.add(24);if(c!==p&&Object.keys(c.clears||{}).length)ids.add(24);for(let id of endgameAuraUnlocked(p))if(giftaleAuraPersonalAllowed(c,id))ids.add(id);for(let a of endgameAuraData)if(a.mode==='solo'&&giftaleSoloAuraEligible(c,a))ids.add(a.id);return [...ids]}
function giftaleDiscoverAuras(){let messages=[];for(let c of [p,...roster()]){let old=c.auraUnlocked||[],ids=giftaleAuraIds(c).filter(i=>i!==0);for(let i of ids)if(!old.includes(i))messages.push((c===p?giftalePlayerName(p.avatarName):c.name)+'に「'+giftaleAuraCatalog().find(v=>v[0]===i)?.[1]+'」が宿りました。');c.auraUnlocked=ids;c.auraOwnershipVersion=2}return messages}
function giftaleWardrobeOwner(){if(screen==='friendWardrobe'&&friendLendDraft)return friendLendOwner();if(screen==='companionAppearance'&&companionAppearanceDraft){let c=roster()[companionAppearanceDraft.i];if(c&&c.seed===companionAppearanceDraft.seed)return c;return {uses:{}}}return p}
function giftaleAuraWardrobe(){let ids=giftaleAuraIds(giftaleWardrobeOwner()),items=giftaleAuraCatalog().filter(v=>ids.includes(v[0]));return (partyManagementUnlocked()&&screen!=='friendWardrobe'?btn('最高ランクを自動装備','giftaleAuraAuto()'):'')+wardrobeRow('オーラ','aura',items.map(v=>v[0]),items.map(v=>v[1]))}

function giftaleMigrateAuraOwnership(){let changed=false;for(let c of [p,...roster()]){let a=c===p?p.avatarAppearance:c.appearance;if(c.auraOwnershipVersion!==2){let valid=giftaleAuraIds(c);if(a?.aura&&!valid.includes(a.aura))a.aura=0;c.auraUnlocked=(c.auraUnlocked||[]).filter(i=>valid.includes(i)&&i!==0);c.auraOwnershipVersion=2;changed=true}
 // Repair incorrectly granted solo auras even for saves already migrated to version 2.
 let old=c.auraUnlocked||[],next=old.filter(i=>giftaleAuraPersonalAllowed(c,i));if(next.length!==old.length){c.auraUnlocked=next;changed=true}
 if(a?.aura&&!giftaleAuraPersonalAllowed(c,a.aura)){a.aura=0;changed=true}
 }if(changed)save()}

/* Resume checkpoints: the account and battle are committed together, only at
   input boundaries. Never serialize an in-flight animation/generator. */
function giftaleCaptureResume(){
 const r={version:1,characterId:accountSave.activeCharacterId,screen,context:{}},c=r.context;
 if(screen==='battle'){
  if(!b||b.done){r.screen='dungeon';return r}
  if(b.busy||!['move','magic','stairs'].includes(b.phase))return accountSave.resume||null;
  if(b.party)partyStore();
  const {party,styleRun,fx,...state}=b;
  r.battle={...state,busy:false,fx:null};
  r.dungeonId=dungeonIds[b.id];r.resistanceVersion=resistanceVersion;
  if(party)r.battle.party=party.map((m,i)=>{
   const {character,companion,...rest}=m;
   if(character===p)return {...rest,owner:'player'};
   if(m.friendUid)return {...rest,owner:'friend',character,companion};
   const {achievementStats,uses,spellUses,...build}=character;
   return {...rest,owner:'npc',memberId:companion.memberId,seed:companion.seed,character:build};
  });
  r.battle.styleRows=(party?party.map(m=>m.character):[p]).map(ch=>styleRun?.get(ch)||null);
 }else if(screen==='dungeon'){c.endgameTab=endgameTab}else if(screen==='intro'){c.introStep=introStep}
 else if(screen==='book'){Object.assign(c,{learnBookCore,learnBookQuery,learnBookMode})}
 else if(screen==='lab'){Object.assign(c,{learnEditId,learnPatch,learnBookCore,learnBookQuery,learnBookMode,giftaleTuneReturn,friendLendDraft})}
 else if(screen==='story'||screen==='dex'){Object.assign(c,{storyChapter,recruitChapter,joinedCompanionIndex})}
 else if(screen==='companionMagic'||screen==='companionTune'){Object.assign(c,{joinedCompanionIndex,companionTuneDraft,learnBookCore,learnBookQuery,learnBookMode,giftaleTuneReturn,friendLendDraft})}else if(screen==='companionAppearance'){c.companionAppearanceDraft=companionAppearanceDraft;c.wardrobeTab=wardrobeTab}
 else if(screen==='appearance'){c.wardrobeTab=wardrobeTab}
 else if(screen==='friendLend'||screen==='friendWardrobe'){Object.assign(c,{friendLendDraft,wardrobeTab,learnBookCore,learnBookQuery,learnBookMode})}
 else if(screen==='friendParty'&&friendParty){c.endgameTab=endgameTab;c.partyId=friendParty.id;c.selected=friendParty.resumeSelection??friendParty.selected.map(i=>{const m=friendParty.options[i];return m?.uid||('npc:'+m?.npc)});}
 else if(screen==='shop'){Object.assign(c,{storeFilter,storeSub})}
 return JSON.parse(JSON.stringify(r));
}
function giftalePersistResume(){
 if(!giftaleResumeReady||giftaleFlowActive||giftaleResetting)return;
 const r=giftaleCaptureResume();
 if(JSON.stringify(r)!==JSON.stringify(accountSave.resume))save();
}
function giftaleRestoreResume(){
 screen=p.giftaleIntro==='done'?'home':'intro';
 if(giftaleRestorePending()){screen='intro';return}
 const r=accountSave.resume;
 if(!r||r.version!==1||r.characterId!==accountSave.activeCharacterId)return;
 const c=r.context||{};
 try{
  if(['book','companionMagic','companionTune','friendLend','lab'].includes(r.screen)){learnBookCore=c.learnBookCore||'all';learnBookQuery=String(c.learnBookQuery||'');learnBookMode=c.learnBookMode==='deck'?'deck':c.learnBookMode==='new'&&giftaleSpellWorkshopState(p)&&['book','lab'].includes(r.screen)?'new':'all';if(friendEnabled()&&c.giftaleTuneReturn==='friendLend'&&c.friendLendDraft?.deck&&c.friendLendDraft.appearance){giftaleTuneReturn='friendLend';friendLendDraft=c.friendLendDraft}}
  if(r.screen==='battle'){
   const state=JSON.parse(JSON.stringify(r.battle));
   if(!state||state.done||!['move','magic','stairs'].includes(state.phase)||!Number.isInteger(state.id)||dungeonIds[state.id]!==r.dungeonId||!Number.isInteger(state.floor)||state.floor<0||state.floor>=(D[state.id]?.[2]?.length||3)||!Array.isArray(state.enemies)||!Array.isArray(state.walls)||!Array.isArray(state.fields)||!Array.isArray(state.deck))throw Error('invalid battle checkpoint');
   if(!state.tutorial&&p.giftaleIntro!=='done')throw Error('invalid intro checkpoint');
   if(endgameStage(state.id)?.type==='raid'&&state.raidLayoutVersion!==endgameStage(state.id).layoutVersion)throw Error('raid layout updated');
   if(state.party){
    if(!Array.isArray(state.party)||!state.party.length||!state.party[state.actor])throw Error('invalid party checkpoint');
    state.party=state.party.map((m,i)=>{
     const {owner,seed,...rest}=m;
     if(owner==='player')return {...rest,character:p};
     if(owner==='friend'&&m.friendUid&&m.character?.learning&&m.companion)return rest;
     if(owner!=='npc')throw Error('unknown member');
     const npc=roster().find(x=>m.memberId?x.memberId===m.memberId:x.seed===seed);
     if(!npc||!m.character?.learning)throw Error('companion missing');
     const character={...m.character,achievementStats:npc.achievementStats??={},uses:npc.uses??={},spellUses:npc.spellUses??={}};
     return {...rest,character,companion:npc};
    });
   }
   const chars=state.party?state.party.map(m=>m.character):[p];
   state.styleRun=new Map(chars.flatMap((ch,i)=>state.styleRows?.[i]?[[ch,state.styleRows[i]]]:[]));
   delete state.styleRows;
   state.busy=false;state.fx=null;
   for(const m of state.party||[{character:p,deck:state.deck}]){if(!m.deck?.length||!m.deck.every(id=>m.character.learning.spells.some(s=>s.id===id)))throw Error('spell unavailable')}
   for(const e of state.enemies)e.name=storyMonsterName(e.name);if(Array.isArray(state.log))state.log=state.log.map(line=>typeof line==='string'?Object.entries(storyMonsterNames).sort((a,b)=>b[0].length-a[0].length).reduce((t,[oldName,newName])=>t.split(oldName).join(newName),line):line);
   b=state;if(endgameStage(b.id))endgameTab=endgameStage(b.id).type==='raid'?'raid':endgameStage(b.id).mode;if(b.party)partyLoad(b.actor);screen='battle';return;
  }
  if(r.screen==='intro'){
   introStep=['title','concept','gender','reveal'].includes(c.introStep)?c.introStep:'title';
   if(p.giftaleIntro==='done')introStep='title';
   else if(introStep!=='title')introStep=p.giftaleIntro||'concept';
   screen='intro';return;
  }
  if(p.giftaleIntro!=='done')return;
  if(['home','book','lab','dungeon','dex','appearance','collection','themes','theory','story','companionAppearance','companionMagic','companionTune'].includes(r.screen)||r.screen==='debug'&&MVP_DEBUG||r.screen==='friendParty'&&partyManagementUnlocked()||['friends','friendLend','friendWardrobe'].includes(r.screen)&&friendEnabled()||['shop','inbox'].includes(r.screen)&&storeEnabled())screen=r.screen;
  if(['dungeon','friendParty'].includes(screen)&&['story','solo','party','raid'].includes(c.endgameTab))endgameTab=c.endgameTab;
  if(screen==='book'){learnBookCore=c.learnBookCore||'all';learnBookQuery=String(c.learnBookQuery||'');learnBookMode=['all','deck'].includes(c.learnBookMode)||c.learnBookMode==='new'&&giftaleSpellWorkshopState(p)?c.learnBookMode:'all'}
  if(screen==='lab'&&p.learning.spells.some(s=>s.id===c.learnEditId)){learnEditId=c.learnEditId;learnPatch=c.learnPatch||{}}
  if(screen==='story'||screen==='dex'){storyChapter=Number.isInteger(c.storyChapter)&&c.storyChapter>=1&&c.storyChapter<=5?c.storyChapter:1;recruitChapter=c.recruitChapter===pendingRecruit()?c.recruitChapter:0;joinedCompanionIndex=Number.isInteger(c.joinedCompanionIndex)?Math.max(0,c.joinedCompanionIndex):0}
  if(['appearance','companionAppearance','friendLend','friendWardrobe'].includes(screen))wardrobeTab=c.wardrobeTab;
  if(screen==='companionAppearance'){const d=c.companionAppearanceDraft;if(d&&roster()[d.i]?.seed===d.seed)companionAppearanceDraft=d;else screen='dex'}
  if(screen==='friendLend'||screen==='friendWardrobe'){if(partyManagementUnlocked()&&c.friendLendDraft?.deck&&c.friendLendDraft.appearance)friendLendDraft=c.friendLendDraft;else screen='friends'}
  if(screen==='companionMagic'||screen==='companionTune'){if(!renewalMagicManagement()||!roster()[c.joinedCompanionIndex])screen='dex';else{joinedCompanionIndex=c.joinedCompanionIndex;companionTuneDraft=c.companionTuneDraft;if(screen==='companionTune'&&(!companionTuneDraft||companionTuneDraft.i!==joinedCompanionIndex||!companionBuild(roster()[joinedCompanionIndex].seed,p.level).learning.spells.some(s=>s.id===companionTuneDraft.id)))screen='companionMagic'}}
  if(screen==='friendParty'){if(partyManagementUnlocked()&&Number.isInteger(c.partyId)&&chapterAvailable(c.partyId)){friendParty={id:c.partyId,options:[],selected:[],loading:true,resumeSelection:c.selected||[]}}else screen='dungeon'}
  if(screen==='shop'){storeFilter=['outfit','theme','owned'].includes(c.storeFilter)?c.storeFilter:'outfit';storeSub=c.storeSub in storePartLabels?c.storeSub:'bundle'}
 }catch(e){console.warn('Resume checkpoint unavailable',e);b=null;screen=p.giftaleIntro==='done'?'dungeon':'intro';delete accountSave.resume;setTimeout(()=>queueGuide('再開データを読み込めませんでした','保存済みの成長・魔法・攻略記録は保持されています。探索一覧から再挑戦してください。'),0)}
}
function giftaleReloadResumePage(){
 if(screen==='friends'){if(friendChapterUnlocked())friendOpen();else go('home')}
 else if(screen==='shop'||screen==='inbox')storeOpen(screen);
 else if(screen==='friendParty'&&friendParty?.loading){let d=friendParty;friendChooseParty(d.id,d.resumeSelection)}
}

function giftaleTeleportDialog(id){let ch=battleChar(),{s,c,cells}=learningBattlePreview(ch,b,id),units=learningTeleportUnits(b,cells),originBattle=b,plan=Object.fromEntries(units.map(u=>[u.key,{x:u.x,y:u.y}])),selected=0;if(!units.length)return;let d=document.createElement('dialog');d.className='guide-dialog';d.style.maxWidth='min(94vw,460px)';let h=document.createElement('h2');h.textContent='転移先を指定';let hint=document.createElement('p');hint.style.fontSize='13px';let names=document.createElement('div'),grid=document.createElement('div'),actions=document.createElement('div');names.style.cssText='display:flex;flex-wrap:wrap;gap:4px';grid.style.cssText='display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;margin:8px 0';actions.style.cssText='display:flex;gap:8px';let cancel=document.createElement('button'),ok=document.createElement('button');cancel.textContent='取消';ok.textContent='転移を発動';ok.className='primary';cancel.onclick=()=>d.close();ok.onclick=()=>{if(b!==originBattle||b.busy||b.phase!=='magic'||b.selected!==id||!canCastSelected()||!learningValidateTeleport(b,cells,plan,blocked))return;b.teleportPlan=JSON.parse(JSON.stringify(plan));d.close();if(b.tutorial)giftaleIntroCastMark();runBattleFlow(b.party?partyCast(id):learningPlayerCast(p,b,id,battleApi()))};actions.append(cancel,ok);d.append(h,hint,names,grid,actions);document.body.append(d);d.addEventListener('close',()=>d.remove());function draw(){hint.textContent=units[selected].name+' の転移先をタップ。全員の位置を自由に指定できます（同じマスには重ねられません）。';names.replaceChildren();for(let [i,u] of units.entries()){let a=document.createElement('button');a.textContent=(i+1)+' '+u.name;a.style.cssText='font-size:12px;'+(i===selected?'outline:2px solid gold;':'');a.onclick=()=>{selected=i;draw()};names.append(a)}grid.replaceChildren();for(let i=0;i<49;i++){let x=i%7,y=Math.floor(i/7),a=document.createElement('button'),inside=cells.some(v=>v.x===x&&v.y===y)&&!blocked(x,y),dest=units.map((u,j)=>({...u,j})).filter(u=>plan[u.key].x===x&&plan[u.key].y===y),at=units.findIndex(u=>u.x===x&&u.y===y);a.style.cssText='aspect-ratio:1;min-width:0;padding:0;font-size:12px;'+(inside?'background:#315b78;':'opacity:.45;')+(dest.some(u=>u.j===selected)?'outline:2px solid gold;':'');a.disabled=!inside;a.textContent=dest.map(u=>(u.ally?'味':'敵')+(u.j+1)).join('/')|| (at>=0?'·':'');a.onclick=()=>{plan[units[selected].key]={x,y};selected=(selected+1)%units.length;draw()};grid.append(a)}ok.disabled=!learningValidateTeleport(b,cells,plan,blocked)}draw();d.showModal()}
function giftaleUpgradeMagic(){if(!giftaleHosted()||screen==='battle'||p.giftaleIntro!=='done'||!p.learning||p.learning.magicRevision===2||giftaleResetting)return;try{let raw=localStorage.getItem(ACCOUNT_SAVE_KEY),backup=ACCOUNT_SAVE_KEY+'-pre-magic-v116';if(raw&&!localStorage.getItem(backup))localStorage.setItem(backup,raw);let next=learningRebuildMagic(p.learning,p.level),test={...p,learning:next,spellUses:{}},deck=learningAutoDeck(test);if(!deck.length||!deck.every(id=>next.spells.some(s=>s.id===id)))throw Error('invalid rebuilt deck');p.learning=next;p.learningDeck=deck;p.spellUses={};for(let m of roster())m.spellUses={};if(screen==='lab'){screen='book';learnEditId=null;learnPatch={}}if(screen==='book'){learnBookCore='all';learnBookQuery=''}if(screen==='friendLend'||screen==='friendWardrobe'){screen='friends';friendLendDraft=null}save()}catch(e){console.error('Magic migration deferred',e)}}

function autoCompanionDecorations(){let unlocked=partyManagementUnlocked(),changed=false;for(let c of [p,...roster()]){if(c===p&&!unlocked)continue;if(!unlocked&&c!==p){if(c.titleAuto!==true){c.titleAuto=true;changed=true}if(c.auraAuto!==true){c.auraAuto=true;changed=true}}let t=(c.titleUnlocked||[]).map(id=>titleLookup().get(id)).filter(Boolean).sort((a,b)=>b.min-a.min)[0]?.id||'';let a=c===p?p.avatarAppearance:c.appearance;if((!unlocked&&c!==p||c.titleAuto===true)&&c.titleEquipped!==t){c.titleEquipped=t;changed=true}let ids=giftaleAuraIds(c).filter(Boolean),rank=id=>giftaleAuraMeta(id)?.tier??(endgameAuraData.find(x=>x.id===id)?.tier||0),best=ids.sort((a,b)=>rank(b)-rank(a)||b-a)[0]||0;if((!unlocked&&c!==p||c.auraAuto===true)&&a&&a.aura!==best){a.aura=best;changed=true}}if(changed)save()}

function wardrobeExclusive(k,v){if(pioneerPart(k,v))return true;if(v==null||v===0||storyWardrobeItem(k,v))return false;return !!endgamePart(k,v)||cosmeticParts(k).some(x=>x.v===v)||k==='outfit'&&v>=6}
function wardrobeTarget(){return screen==='companionAppearance'?roster()[companionAppearanceDraft?.i]:p}
function wardrobeOtherOwner(k,v,target=wardrobeTarget()){if(!wardrobeExclusive(k,v))return null;return [p,...roster()].find(c=>c!==target&&(c===p?playerAvatar():c.appearance)?.[k]===v)}
function wardrobeTransfer(a,target){let moves=[];for(let k of ['hat','outfit','legColor','shoeColor','cape','accessory','held']){let v=a[k],ordinary=storyWardrobeItem(k,v);if(ordinary&&ordinary.stage>=0){let count=storyWardrobeCount(ordinary);if(count<1)return false;let users=storyWardrobeUsers(k,v,target);for(let c of users.slice(0,Math.max(0,users.length+1-count)))moves.push({c,k});continue}if(!wardrobeExclusive(k,v))continue;for(let c of [p,...roster()])if(c!==target&&(c===p?playerAvatar():c.appearance)?.[k]===v)moves.push({c,k})}if(!moves.length)return true;if(!confirm('装備を '+[...new Set(moves.map(x=>x.c===p?giftalePlayerName(p.avatarName):x.c.name))].join('・')+' から移しますか？'))return false;for(let {c,k} of moves){let old={...(c===p?playerAvatar():c.appearance)};old[k]=k==='legColor'||k==='shoeColor'?wardrobeColors[0]:0;if(c===p)p.avatarAppearance=old;else c.appearance=old}return true}

function giftalePersonality(c){let t=c.personality||'';return /明るく|好奇心/.test(t)?0:/口数/.test(t)?3:/几帳面/.test(t)?2:1}
function giftaleRecruitScene(ch,replay=false){let lines=[
['これからよろしく！ 一緒にいろんな場所へ行こう！','これからよろしくね。どんな冒険になるか楽しみだな。','お互いの得意な魔法を活かしていこう。','どこまで力になれるか分からないけど……よろしくね。'],
['これで3人だね！ もっと強い敵にも挑戦できそう！','3人なら、今まで見られなかった景色も見られそうだね。','それぞれ違う才能がある。面白いパーティになりそうだ。','二人と一緒なら、少し自信が持てそうな気がする。'],
['ついに4人だね！ 目指せ、世界樹の頂！','この4人で、世界樹の頂までたどり着けたらいいね。','これで全員そろった。世界樹の頂を目指そう。','この4人なら……きっと、あの頂まで行けると思う。']];
let i=ch-1,c=roster()[i];if(!Number.isInteger(ch)||ch<1||ch>3||!c)return;let rows=roster().slice(0,i).map((m,j)=>[j,['よろしく！ 一緒に頑張ろう！','仲間が増えるのはうれしいね。','これから力を合わせていこう。','……よろしくね。'][giftalePersonality(m)]]);rows.push([i,lines[i][giftalePersonality(c)]]);queueGuide('新たな仲間',{scene:true,rows,memberCount:i+1,replay})}
// Beta dawn campaign: development only. Do not enable production until the
// server-side developer-account exclusion and campaign eligibility are verified.
function giftaleDawnDev(){return !giftaleHosted()||['develop.rpg-7gh.pages.dev','develop.giftale.games'].includes(location.hostname)}
function giftaleDawnEligible(c){return (giftaleDawnDev()||giftaleBetaProduction())&&!!c?.records?.['world-tree']}
function giftaleDawnGrant(c){
 if(!giftaleDawnEligible(c))return false;
 let changed=false;
 if(c.dawnRewardV1?.earned!==true){c.dawnRewardV1={earned:true,presented:false};changed=true}
 titleMigrate(c);
 c.titleUnlocked??=[];if(!c.titleUnlocked.includes('beta-dawn-pioneer')){c.titleUnlocked.push('beta-dawn-pioneer');changed=true}
 // Preserve previously earned auras even on a legacy save.
 if(c.auraOwnershipVersion!==2){c.auraUnlocked=giftaleAuraIds(c).filter(Boolean);c.auraOwnershipVersion=2;changed=true}
 c.auraUnlocked??=[];if(!c.auraUnlocked.includes(100)){c.auraUnlocked.push(100);changed=true}
 return changed
}
function giftaleDawnCheck(){
 if(!giftaleDawnEligible(p))return;
 if(giftaleDawnGrant(p))save();
 if(p.dawnRewardV1.presented||giftaleDawnCheck.queued===p)return;
 giftaleDawnCheck.queued=p;queueGuide('黎明の開拓者',{dawnReward:true,owner:p})
}
function giftaleDawnPreview(){if(!MVP_DEBUG||!giftaleDawnDev())return;queueGuide('黎明の開拓者',{dawnReward:true,preview:true,owner:p})}
function giftaleDawnAuraArt(R,P,v){
 v.push('<g class="dawn-aura"><ellipse cx="24" cy="53" rx="23" ry="6" fill="#f9bd5b" opacity=".27"/><ellipse cx="24" cy="53" rx="22" ry="5" fill="none" stroke="#fff1b8" stroke-width="1.5"/><path d="M2 51 Q-1 20 13 6 M46 51 Q49 20 35 6" fill="none" stroke="#ffca69" stroke-width="2" opacity=".8"/><path d="M8 48 L3 32 L6 15 M40 48 L45 32 L42 15" fill="none" stroke="#ffedb6" stroke-width="1" opacity=".68"/><g class="aura-sparkle">');
 for(let [x,y,z] of [[3,12,4],[44,17,3],[24,-1,4],[0,36,3],[47,40,4],[8,48,2],[39,6,2],[14,1,2]]){P(x+','+(y-z)+' '+(x+1)+','+(y-1)+' '+(x+z)+','+y+' '+(x+1)+','+(y+1)+' '+x+','+(y+z)+' '+(x-1)+','+(y+1)+' '+(x-z)+','+y+' '+(x-1)+','+(y-1),'#ffe6a3');R(x,y,1,1,'#fffdf4')}
 v.push('</g></g>');
}
function giftaleDawnPartyArt(){
 let chars=[{name:giftalePlayerName(p.avatarName),appearance:{...playerAvatar(),aura:100}},...roster().slice(0,3)];
 return chars.map((c,i)=>'<div class="dawn-character '+(i===0?'dawn-hero':'')+'">'+avatarSVG(c.appearance,true)+'<small>'+esc(c.name)+'</small></div>').join('')
}
function giftaleDawnDialog(d,body){
 if(body.owner!==p){if(giftaleDawnCheck.queued===body.owner)giftaleDawnCheck.queued=null;showNextGuide();return}
 let preview=!!body.preview;d.className='guide-dialog giftale-dawn-dialog';giftaleAudio.scene('ending');
 const stars=Array.from({length:22},(_,i)=>'<i style="--x:'+((i*37+7)%97)+'%;--y:'+((i*19+9)%84)+'%;--delay:'+((i%7)*.35)+'s">✦</i>').join('');
 d.innerHTML='<div class="dawn-banner"><div class="dawn-stars" aria-hidden="true">'+stars+'</div><div class="dawn-sun" aria-hidden="true"></div><div class="dawn-kicker">'+(preview?'演出プレビュー':'βテスト限定・物語クリア')+'</div><h2>黎明の開拓者</h2><p>まだ誰も知らない世界へ、<br>あなたは最初の一歩を刻んだ。</p><div class="dawn-party">'+giftaleDawnPartyArt()+'</div></div><div class="dawn-rewards"><div><span aria-hidden="true">♛</span><small>限定称号</small><strong>黎明の開拓者</strong></div><div><span class="dawn-reward-aura" aria-hidden="true">✦</span><small>限定オーラ</small><strong>始まりの星光</strong></div></div><p class="dawn-thanks">この世界の始まりに立ち会い、<br>共に冒険してくれてありがとう。</p>'+(preview?'':'<button class="primary" data-equip>称号とオーラを装備する</button><button data-share>達成をSNSで共有</button>')+'<div class="giftale-dawn-x">'+giftaleOfficialXLink('story','公式Xで今後の冒険情報を見る',preview)+'</div><button data-close>'+(preview?'プレビューを閉じる':'冒険へ戻る')+'</button>';
 let equip=d.querySelector('[data-equip]');if(equip)equip.onclick=()=>{if(body.owner!==p||!p.dawnRewardV1?.earned)return;p.titleEquipped='beta-dawn-pioneer';p.titleAuto=false;p.avatarAppearance={...playerAvatar(),aura:100};p.auraAuto=false;save();equip.textContent='装備しました';equip.disabled=true};
 let share=d.querySelector('[data-share]');if(share)share.onclick=()=>{giftaleShareOpen(giftaleSharePayload('βテスト限定・物語クリア',{name:'黎明の開拓者',sub:'限定オーラ「始まりの星光」獲得',description:'この世界の始まりに立ち会った冒険者の証。',owner:giftalePlayerName(p.avatarName)},avatarSVG({...playerAvatar(),aura:100})))};
 d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('cancel',e=>e.preventDefault());d.addEventListener('close',()=>{giftaleAudio.scene(null);d.remove();guideOpen=false;if(!preview){if(giftaleDawnCheck.queued===body.owner)giftaleDawnCheck.queued=null;if(body.owner===p&&p.dawnRewardV1?.earned){p.dawnRewardV1.presented=true;save();render()}}showNextGuide()});document.body.append(d);guideOpen=true;d.showModal();giftaleOfficialXWatch()
}

function giftaleFinalScene(replay=false){if(!partyManagementUnlocked())return;queueGuide('世界樹の頂 — 新たな旅立ち',{scene:true,replay,memberCount:3,rows:[[0,'ずいぶん遠くまで来たね。あの小さな洞窟から、ここまで。'],[1,'この四人だから、乗り越えられた試練だと思う。'],[2,'でも、僕たちが知った世界はまだほんの一部なんだろうね。'],[0,'街を守るのも、知らない土地へ旅するのも、これからは自分たち次第だね。'],[1,'どんな道を選んでも、また四人で歩けるといいな。'],[2,'ここからが、僕たち自身の物語の始まりだね。']],ending:'世界樹の試練を越え、一人前の冒険者となりました。自由編成・仲間育成・'+(friendEnabled()?'フレンド共闘・':'')+'共鳴の塔・高難度探索が解放されました。'})}
function giftaleSceneDialog(d,title,body){giftaleAudio.scene(body.ending?'ending':'story');let i=0;d.style.width='min(92vw,480px)';d.style.background='linear-gradient(160deg,#263c4b,#17232e)';d.style.color='#fff';let chars=[{name:giftalePlayerName(p.avatarName),appearance:playerAvatar()},...roster().slice(0,body.memberCount??3)];function draw(){let row=body.rows[i];d.innerHTML='<h2>'+esc(title)+'</h2><div style="display:flex;align-items:end;justify-content:center;gap:4px;padding:18px 4px;background:linear-gradient(#46677a,#779078);border-radius:12px">'+chars.map((c,j)=>'<div style="flex:1;min-width:0;text-align:center;opacity:'+(row&&j!==row[0]+1?.65:1)+'"><div style="width:100%;max-width:100px;margin:auto">'+avatarSVG(c.appearance,true)+'</div><small>'+esc(c.name)+'</small></div>').join('')+'</div><div style="margin:12px 0;padding:14px;border:1px solid #a9b7c2;border-radius:12px;background:#202c39;min-height:100px">'+(row?'<strong>'+esc(chars[row[0]+1]?.name||'仲間')+'</strong><p>'+esc(row[1])+'</p>':'<p>'+esc(body.ending||'新たな仲間と冒険を始めよう。')+'</p>')+'</div><button class="primary" data-next>'+ (row?'次へ':body.replay?'探索に戻る':'冒険へ')+'</button>'+(body.replay?'<div style="display:flex;gap:8px;margin-top:8px"><button data-prev '+(i===0?'disabled':'')+'>前へ</button><button data-exit>回想を閉じる</button></div>':'');d.querySelector('[data-next]').onclick=()=>{if(i<body.rows.length){i++;draw()}else d.close()};if(body.replay){d.querySelector('[data-prev]').onclick=()=>{if(i>0){i--;draw()}};d.querySelector('[data-exit]').onclick=()=>d.close()}}draw();document.body.append(d);guideOpen=true;d.addEventListener('cancel',e=>e.preventDefault());d.addEventListener('close',()=>{giftaleAudio.scene(null);d.remove();guideOpen=false;showNextGuide()});d.showModal()}
function giftaleBondRecord(){let owners=battleOwners(),full=owners.length===4&&[p,...roster()].every(c=>owners.includes(c))&&!b.party?.some(m=>m.friendUid);let e=endgameStage(b.id);if(full){for(let c of owners){let a=c.bondAchievements??={};if(b.id===endgameStoryCount-1)a.story=true;if(e?.mode==='party')a.tower=Math.max(a.tower||0,e.last);if(e?.type==='raid'){a.raids??=[];if(!a.raids.includes(dungeonIds[b.id]))a.raids.push(dungeonIds[b.id])}}}for(let c of owners){let a=c.bondAchievements??={},friends=a.friends??={};for(let m of b.party||[])if(m.friendUid&&!String(m.friendUid).startsWith('dev-fixture-'))friends[m.friendUid]=(friends[m.friendUid]||0)+1}}

function openMainCompanion(){let c=mainCompanion();if(!c)return;joinedCompanionIndex=roster().indexOf(c);go('dex')}
function managementPicker(mode,owner){if(!(mode==='magic'?renewalMagicManagement():partyManagementUnlocked()))return '';return '<div class="joined-tabs">'+[p,...roster()].map((c,i)=>'<button class="'+(c===owner?'current':'')+'" onclick="managementSelect(\''+mode+'\','+i+')">'+avatarSVG(c===p?playerAvatar():c.appearance,true)+esc(c===p?giftalePlayerName(p.avatarName):c.name)+'</button>').join('')+'</div>'}
function managementOwner(){return [p,...roster()].find(c=>c.memberId===p.managementMemberId)||mainCompanion()||p}
function managementSelect(mode,i){if(!(mode==='magic'?renewalMagicManagement():partyManagementUnlocked())||![p,...roster()][i])return;if(mode==='lend'){friendLendSelect(i);return}if(mode==='magic'){if(i===0){p.managementMemberId=p.memberId;screen='book';save();render()}else companionManageMagic(i-1);return}if(mode==='wardrobe'){if(screen==='companionAppearance'&&companionAppearanceDraft&&JSON.stringify(companionAppearanceDraft.original)!==JSON.stringify(companionAppearanceDraft.next)&&!confirm('未保存の着せ替えを破棄しますか？'))return;if(i===0){p.managementMemberId=p.memberId;companionAppearanceDraft=null;wardrobeTab=9;screen='appearance';save();render()}else companionAppearanceOpen(i-1)}}
function refreshLendBuild(){if(!p.lendMemberId||!partyManagementUnlocked())return;let c=roster().find(x=>x.memberId===p.lendMemberId);if(!c){delete p.lendCompanionBuild;return}let stamp=JSON.stringify([c.memberId,p.level,c.magicTuning,c.manualDeck,c.uses,c.spellUses,c.appearance]);if(p.lendCompanionBuild?.stamp===stamp)return;let n=companionBuild(c.seed,p.level);p.lendCompanionBuild={memberId:c.memberId,stamp,level:p.level,hp:n.hp,mp:n.mp,power:n.power,defense:n.defense,g:n.g,learning:n.learning,uses:n.uses,spellUses:n.spellUses,avatarName:c.name,avatarAppearance:c.appearance}}

function giftaleAuraAuto(){let c=giftaleWardrobeOwner(),ids=giftaleAuraIds(c).filter(Boolean),rank=id=>giftaleAuraMeta(id)?.tier??(endgameAuraData.find(x=>x.id===id)?.tier||0),best=ids.sort((a,b)=>rank(b)-rank(a)||b-a)[0]||0;if(screen==='companionAppearance'&&companionAppearanceDraft){companionAppearanceDraft.auraAuto=true;companionAppearanceDraft.next.aura=best;render()}else if(screen==='appearance'){p.auraAuto=true;p.avatarAppearance={...playerAvatar(),aura:best};save();render()}}

function giftalePostClearMigration(){
 if(p.fixedCompanionDeckVersion!==1){
  for(let c of roster()){let n=companionBuild(c.seed,p.level);c.manualDeck=[...n.learningDeck]}
  p.fixedCompanionDeckVersion=1;save();
 }
 if(p.postClearManagementVersion===1)return;
 if(!p.learningDeck.length)p.learningDeck=learningAutoDeck(p);
 let owners=[p,...roster()],seen=new Set(),keys=['hat','outfit','legColor','shoeColor','cape','accessory','held'];
 for(let c of owners){let a={...(c===p?playerAvatar():c.appearance)};for(let k of keys){let v=a[k];if(!wardrobeExclusive(k,v))continue;let key=JSON.stringify([k,v]);if(seen.has(key))a[k]=k==='legColor'||k==='shoeColor'?wardrobeColors[0]:0;else seen.add(key)}if(c===p)p.avatarAppearance=a;else c.appearance=a}
 // A single account clear plus all three companions' clear flags proves the original four cleared together.
 for(let id of dungeonIds){if(p.records?.[id]?.count!==1||!roster().every(c=>c.clears?.[id]))continue;let i=dungeonIds.indexOf(id),e=endgameStage(i);for(let c of owners){let a=c.bondAchievements??={};if(i===endgameStoryCount-1)a.story=true;if(e?.mode==='party')a.tower=Math.max(a.tower||0,e.last);if(e?.type==='raid'){a.raids??=[];if(!a.raids.includes(id))a.raids.push(id)}}}
 p.postClearManagementVersion=1;save();
}

// Replays are presentation-only; no progression, recruit or reward mutation.
function giftaleStoryReplayButtons(ch){
 let h='';
 if(ch>=1&&ch<=3&&roster().length>=ch)h+=btn('仲間加入の会話を見返す','giftaleReplayStory('+ch+')');
 if(ch===5&&partyManagementUnlocked())h+=btn('クリア時の会話を見返す','giftaleReplayStory(5)');
 return h;
}
function giftaleReplayStory(ch){
 if(screen!=='dungeon'||endgameTab!=='story'||guideOpen)return;
 if(ch===5){if(partyManagementUnlocked())giftaleFinalScene(true);return}
 if(Number.isInteger(ch)&&ch>=1&&ch<=3&&roster().length>=ch)giftaleRecruitScene(ch,true);
}


// Developer marketing previews: no unlocks, rewards or progression changes.
function devMarketingAllowed(){return MVP_DEBUG&&screen==='debug'&&!giftaleResetting&&!giftaleCloudConflict&&!guideOpen&&!guideQueue.length}
function devMarketingOptions(list){return list.map(([id,label])=>'<option value="'+esc(String(id))+'">'+esc(String(label))+'</option>').join('')}
function devMarketingMagicDefs(){return [...learningAttributes,...learningArts].filter(a=>!a.retired&&a.id!=='@effectbuff')}
function devMarketingMilestones(){return D.map((_,i)=>[i,giftaleMilestoneCard(i,true)]).filter(x=>x[1])}
function devMarketingPanel(){
 const magic=devMarketingMagicDefs(),titles=[...titleLookup().values()],milestones=devMarketingMilestones();
 const sel=(id,items)=>'<select id="'+id+'" style="width:100%">'+devMarketingOptions(items)+'</select>';
 return panel('<h3>広報・素材撮影スタジオ</h3><p class="muted">演出をその場で再生。プレビューで才能・習得・称号・攻略実績は変更されません。撮影・共有は手動です。</p>'+
 '<label>魔法・術式 '+sel('dev-marketing-magic',magic.map(a=>[a.id,a.name+' / '+({basic:'基本',advanced:'上位',rare:'希少'}[a.tier]||'')]))+'</label>'+btn('魔法習得ポップアップ',"devMarketingShow('magic')")+btn('エフェクト再生',"devMarketingShow('fx')")+
 '<label>称号 '+sel('dev-marketing-title',titles.map(t=>[t.id,t.name]))+'</label>'+btn('称号獲得ポップアップ',"devMarketingShow('title')")+
 '<label>クリア記念 '+sel('dev-marketing-milestone',milestones.map(([id,c])=>[id,c.name+' / '+D[id][0]]))+'</label>'+btn('クリア演出',"devMarketingShow('milestone')")+
 '<label>ストーリー '+sel('dev-marketing-chapter',chapterTitles.map((n,i)=>[i+1,n]))+'</label>'+btn('章のストーリー',"devMarketingShow('chapter')")+
 '<div class="row">'+[1,2,3].map(ch=>btn('仲間加入 '+ch+'章','devMarketingStory('+ch+')',roster().length<ch)).join('')+btn('終章の会話','devMarketingStory(5)',!partyManagementUnlocked())+'</div>'+
 '<label>実際のゲーム画面 '+sel('dev-marketing-screen',[['home','ホーム'],['book','魔法書'],['dungeon','探索'],['dex','仲間']])+'</label>'+btn('画面を開く','devMarketingScreen()')+btn('PCでゲーム画面を録画','devMarketingRecord()',!devMarketingRecordSupported())+
 '<p class="muted">iPhone/iPadではコントロールセンターの画面収録を開始してから演出を再生してください。PCの対応ブラウザではゲームのタブを選んで録画（最長2分）。ブラウザの共有停止、または Alt+Shift+R で終了し、動画を保存できます。実際のプレイは通常のセーブ・実績に反映されます。</p>'+
 '<label>戦闘撮影（解放済みのストーリー探索） '+sel('dev-marketing-dungeon',D.slice(0,endgameStoryCount).map((d,i)=>[i,d[0]]).filter(([i])=>chapterAvailable(i)&&roster().length>=chapterSize(i)-1))+'</label>'+btn('戦闘を開始（開発環境）','devMarketingBattle()',!['develop.rpg-7gh.pages.dev','develop.giftale.games'].includes(location.hostname)));
}
function devMarketingCleanPreview(open){
 if(!devMarketingAllowed())return;
 let style=document.getElementById('dev-marketing-clean-style');
 if(!style){style=document.createElement('style');style.id='dev-marketing-clean-style';style.textContent='body.dev-marketing-clean main,body.dev-marketing-clean #nav{visibility:hidden}body.dev-marketing-clean dialog::backdrop{background:rgba(15,23,42,.25)}';document.head.append(style)}
 document.body.classList.add('dev-marketing-clean');
 const cleanup=()=>document.body.classList.remove('dev-marketing-clean');
 try{open();let d=[...document.querySelectorAll('dialog[open]')].at(-1);if(d)d.addEventListener('close',cleanup,{once:true});else cleanup()}catch(e){cleanup();alert('プレビューを表示できませんでした。');console.error(e)}
}
function devMarketingDialog(title,html){
 const d=document.createElement('dialog');d.className='guide-dialog';d.style.width='min(92vw,480px)';
 d.innerHTML='<h2>'+esc(title)+'</h2>'+html+'<button class="primary" data-dev-close>閉じる</button>';
 d.querySelector('[data-dev-close]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();return d;
}
function devMarketingShow(kind){
 if(!devMarketingAllowed())return;
 const get=id=>document.getElementById('dev-marketing-'+id)?.value;
 if(kind==='magic'||kind==='fx'){
  const a=devMarketingMagicDefs().find(v=>v.id===get('magic'));if(!a)return;
  if(kind==='fx'){devMarketingCleanPreview(()=>{
   const d=devMarketingDialog(a.name+'の魔法','<div data-dev-fx style="display:grid;place-items:center;height:240px;background:radial-gradient(ellipse,#405064,#202936);border-radius:12px"></div><div class="row"><button data-replay>もう一度再生</button><button data-loop>連続再生：OFF</button></div>');
   const box=d.querySelector('[data-dev-fx]');let timer=null;const play=()=>{box.innerHTML=giftaleFxSvg(a.id);const svg=box.querySelector('svg');if(svg){svg.style.width='180px';svg.style.height='180px';svg.style.animation='giftaleSymbolPulse .65s ease-out both'}};
   d.querySelector('[data-replay]').onclick=play;d.querySelector('[data-loop]').onclick=e=>{if(timer){clearInterval(timer);timer=null}else{play();timer=setInterval(play,1000)}e.currentTarget.textContent='連続再生：'+(timer?'ON':'OFF')};d.addEventListener('close',()=>{if(timer)clearInterval(timer)},{once:true});play();
  });return}
  const spell=p.learning.spells.find(s=>s.core===a.id),card={kind:'magic',name:a.name+(a.id.startsWith('@')?'術式':'属性'),sub:spell?learnName(spell,p.learning):'',core:a.id,rare:a.tier==='rare',owner:giftalePlayerName(p.avatarName),description:giftaleMagicDescription(a)};
  devMarketingCleanPreview(()=>giftaleCelebration('新たな魔法の才能が開花！',[card]));return;
 }
 if(kind==='title'){
  const t=titleLookup().get(get('title'));if(!t)return;
  const card={kind:'title',titleId:t.id,name:t.name,owner:giftalePlayerName(p.avatarName),rare:t.min>=300||t.id.startsWith('bond-'),description:giftaleTitleDescription(t),sub:t.id.startsWith('bond-')?'冒険の証':'戦い方の証'};
  devMarketingCleanPreview(()=>giftaleCelebration('称号獲得！',[card]));return;
 }
 if(kind==='milestone'){const id=Number(get('milestone')),card=devMarketingMilestones().find(x=>x[0]===id)?.[1];if(card)devMarketingCleanPreview(()=>giftaleCelebration('冒険の記念',[card]));return}
 if(kind==='chapter'){const ch=Number(get('chapter'));if(ch>=1&&ch<=chapterTitles.length)devMarketingCleanPreview(()=>devMarketingDialog(ch===5?'終章':'第'+chapterNumbers[ch-1]+'章','<div class="chapter-story"><h2>'+esc(chapterTitles[ch-1])+'</h2><p>'+esc(chapterStories[ch-1])+'</p></div>'))}
}
function devMarketingStory(ch){if(!devMarketingAllowed())return;if(ch===5){if(partyManagementUnlocked())devMarketingCleanPreview(()=>giftaleFinalScene(true));return}if(ch>=1&&ch<=3&&roster().length>=ch)devMarketingCleanPreview(()=>giftaleRecruitScene(ch,true))}
function devMarketingScreen(){if(!devMarketingAllowed())return;const s=document.getElementById('dev-marketing-screen')?.value;if(['home','book','dungeon','dex'].includes(s))go(s)}
function devMarketingBattle(){
 if(!devMarketingAllowed()||!['develop.rpg-7gh.pages.dev','develop.giftale.games'].includes(location.hostname))return;
 const raw=document.getElementById('dev-marketing-dungeon')?.value;if(raw==null||raw==='')return;const id=Number(raw);
 if(!Number.isInteger(id)||id<0||id>=endgameStoryCount||!chapterAvailable(id)||roster().length<chapterSize(id)-1||!p.learningDeck.length)return;
 if(confirm('通常の開発用戦闘を開始します。プレイ状況は開発用セーブに反映されます。'))startBattleWithParty(id);
}


// Local-only browser tab recording. The user chooses the capture source; no upload.
function devMarketingRecordSupported(){
 return typeof MediaRecorder!=='undefined'&&typeof navigator.mediaDevices?.getDisplayMedia==='function';
}
var devMarketingRecording=false;
async function devMarketingRecord(){
 if(!devMarketingAllowed()||!devMarketingRecordSupported()||devMarketingRecording)return;
 const target=document.getElementById('dev-marketing-screen')?.value;
 if(!['home','book','dungeon','dex'].includes(target))return;
 devMarketingRecording=true;
 let stream,recorder,timer,stopKey;
 const cleanup=()=>{clearTimeout(timer);if(stopKey)document.removeEventListener('keydown',stopKey);if(stream)for(const track of stream.getTracks())track.stop();devMarketingRecording=false};
 try{
  go(target);
  stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});
  if(!MVP_DEBUG){cleanup();return}
  const supported=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(v=>MediaRecorder.isTypeSupported(v));
  recorder=supported?new MediaRecorder(stream,{mimeType:supported}):new MediaRecorder(stream);
  const chunks=[];
  const stop=()=>{if(recorder.state!=='inactive')recorder.stop()};
  recorder.addEventListener('dataavailable',e=>{if(e.data.size)chunks.push(e.data)});
  recorder.addEventListener('stop',()=>{
   cleanup();if(!chunks.length)return;
   const type=recorder.mimeType||chunks[0].type||'video/webm',blob=new Blob(chunks,{type}),url=URL.createObjectURL(blob),ext=type.includes('mp4')?'mp4':'webm';
   const d=devMarketingDialog('録画した動画','<p>動画は端末内で生成されました。アップロードは行っていません。</p><video controls playsinline style="width:100%;max-height:50dvh"></video><p><a data-download>動画を保存</a></p>');
   d.querySelector('video').src=url;const link=d.querySelector('[data-download]');link.href=url;link.download='giftale-gameplay-'+Date.now()+'.'+ext;d.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
  },{once:true});
  recorder.addEventListener('error',()=>{cleanup();alert('録画中にエラーが発生しました。OS標準の画面収録をご利用ください。')},{once:true});
  for(const track of stream.getVideoTracks())track.addEventListener('ended',stop,{once:true});
  stopKey=e=>{if(e.altKey&&e.shiftKey&&e.code==='KeyR'){e.preventDefault();stop()}};
  document.addEventListener('keydown',stopKey);recorder.start(1000);timer=setTimeout(stop,120000);
 }catch(e){cleanup();if(e.name!=='NotAllowedError'&&e.name!=='AbortError')alert('録画を開始できませんでした。OS標準の画面収録をご利用ください。')}
}

// New opening, using the original Giftale renderer, guides, battle engine and save structure.
function renewalSpellCard(s,ch){
 const v=learningEffectiveSpell(ch.learning,s.id),c=learningPerformance(ch.learning,v,ch);
 return '<div class="renewal-spell">'+giftaleFxSvg(s.core)+'<strong>'+esc(learnName(s,ch.learning))+'</strong><small>'+esc(learnMeta(v))+'</small><small>'+(c.attack?'威力 '+c.damage+'　':'')+'MP '+c.mp+'　射程 '+c.range+'　範囲 '+c.tiles+'マス</small>'+learnRecovery(c,ch,true)+'</div>';
}
function renewalFirstRecruit(){return p.giftaleIntro==='done'&&!!p.renewalIntroTune&&!roster().length&&!p.records?.['grass-cave']}
function renewalMagicManagement(){return roster().length>0&&!!p.records?.['grass-cave']}
function renewalOpenFirstTune(){
 if(p.giftaleIntro!=='done'||p.renewalIntroTune)return;
 learnEditId=p.learning.spells[0].id;learnPatch=JSON.parse(JSON.stringify(p.learning.tuning?.[learnEditId]||{}));giftaleTuneReturn='';learnBookMode='all';screen='lab';save();render();
}
function renewalRecruitOpen(){
 if(!renewalFirstRecruit()){screen='home';render();return}
 recruitChapter=1;screen='dex';p.guideSeen??={};p.guideSeen.dex=true;save();render();
}
function renewalCandidateCompatible(seed){
 const player=new Set(p.learning.active);
 return learningCreate(seed).active.every(a=>!player.has(a));
}
function renewalCompanionSeed(i,out){
 const player=new Set(p.learning.active),used=new Set([...player,...roster().flatMap(c=>learningCreate(c.seed,!!c.renewalLegacyOpening,c.renewalCandidateVersion===3?3:2).active)]),prior=new Set(out.map(c=>learningCreate(c.seed).renewalPrimary));
 const rnd=learningRandom((p.learning.seed^0x638c735d^Math.imul(i+1,0x9e3779b9)^Math.imul(roster().length+1,0x3c6ef372))>>>0);
 let best=null,bestScore=-Infinity;
 for(let k=0;k<180;k++){
  const seed=Math.floor(rnd()*4294967296),c=learningCreate(seed);
  if(c.active.some(a=>player.has(a))||prior.has(c.renewalPrimary))continue;
  const score=c.active.filter(a=>!used.has(a)).length;
  if(score>bestScore){best=seed;bestScore=score}
  if(score===2)return seed;
 }
 if(best!==null)return best;
 // Finite deterministic fallback, never return an incompatible candidate.
 for(let k=0;k<2048;k++){const seed=Math.floor(rnd()*4294967296);if(renewalCandidateCompatible(seed))return seed}
 throw Error('相性の良い仲間を生成できませんでした');
}
function renewalCandidateCard(c,i){
 return panel('<div class="renewal-candidate"><div class="portrait">'+avatarSVG(c.appearance)+'</div><div><h3>'+esc(c.name)+'</h3><p>'+esc(c.description||c.personality)+'</p></div></div>'+btn('仲間にする','companionChoose('+i+')'));
}
function renewalOpeningCard(){
 if(p.giftaleIntro!=='done')return '';
 if(p.renewalFirstClear){
  if(p.records?.['pack-forest'])return '';
  const a=p.renewalFirstClear;
  return '<section class="renewal-step"><h2>はじまりの冒険 完結</h2><strong>'+esc(a.title)+'</strong><p>'+esc(a.ally)+'と草原の洞窟を攻略した。仲間の魔法の装備変更・改良が解放されました。</p>'+btn('二人の魔法書を見る',"go('book')")+btn('次の冒険・群れの森','start(1)')+btn('冒険の記録を共有','renewalShareFirstClear()')+'</section>';
 }
 if(!p.renewalIntroTune&&!p.records?.['grass-cave']){
  let newSpells=p.learning.spells.filter(s=>s.level===2).sort((a,b)=>Number(a.core.startsWith('@'))-Number(b.core.startsWith('@'))),awakening=newSpells.find(s=>!s.core.startsWith('@')),special=awakening&&learningAttributes.find(a=>a.id===awakening.core)?.tier!=='basic';
  let message=special?'新たに'+esc(learnDef(awakening).name)+'属性の魔法に目覚めました。攻撃に加えて特殊な効果を持つ魔法です。マナチャージも覚えました。':'新しい属性の魔法とマナチャージを覚えました。';
  return '<section class="renewal-step"><h2>初めての戦闘をクリア！</h2><p>Lv.'+p.level+'。'+message+'</p><div class="renewal-spells">'+newSpells.map(s=>renewalSpellCard(s,p)).join('')+'</div><h3>魔法の改良</h3><p>別の性能を犠牲にして、あなたの魔法を戦い方に合わせて変えましょう。候補は戦闘外で自由に変更できます。</p>'+btn('初めての改良を選ぶ','renewalOpenFirstTune()')+'</section>';
 }
 if(p.records?.['grass-cave'])return '';
 if(!roster().length)return '<section class="renewal-step"><h2>旅の仲間を探そう</h2><p>村に滞在する魔法使いたちが、草原の洞窟の探索仲間を募集しています。あなたとは異なる魔法の使い手です。</p>'+btn('3人の魔法使いに会う','renewalRecruitOpen()')+'</section>';
 let c=roster()[0],n=companionBuild(c.seed,p.level),core=n.learning.renewalPrimary;
 return '<section class="renewal-step"><h2>'+esc(c.name)+'が仲間になった</h2><div class="renewal-candidate"><div class="portrait">'+avatarSVG(c.appearance)+'</div><div><strong>仲間の魔法が判明！</strong><p>'+esc(n.learning.active.map(id=>learningAttributes.find(a=>a.id===id)?.name).join('・'))+'属性</p></div></div><p>二人の魔法を使い分け、草原の洞窟へ。戦闘では二人とも自分で操作します。</p><div class="renewal-resistance">序盤の敵は属性を完全無効化しません。初めて攻撃した属性の倍率が図鑑に記録されます。</div>'+btn('草原の洞窟に挑戦','start(0)')+btn('仲間の装備魔法を見る',"go('dex')")+'</section>';
}
function renewalTuneContext(){
 if(screen==='companionTune'){
  const t=companionTuneDraft,c=t&&roster()[t.i];if(!c)return null;const n=companionBuild(c.seed,p.level),spell=n.learning.spells.find(s=>s.id===t.id);return spell?{spell,ch:n,patch:t.patch,companion:true}:null;
 }
 if(screen==='lab'){const spell=p.learning.spells.find(s=>s.id===learnEditId);return spell?{spell,ch:p,patch:learnPatch,companion:false}:null}
 return null;
}
function renewalTunePick(i){
 const ctx=renewalTuneContext();if(!ctx)return;let choice=renewalOptions(ctx.ch.learning,ctx.spell)[i];if(!choice)return;
 const patch=JSON.parse(JSON.stringify(choice.patch));if(ctx.companion)companionTuneDraft.patch=patch;else learnPatch=patch;render();
}
function renewalTuneEditor(spell,patch,ch,isCompanion){
 const state=ch.learning,base=learningPerformance(state,spell,ch),before=learningPerformance(state,learningEffectiveSpell(state,spell.id),ch),options=renewalOptions(state,spell);
 let draftKey;try{draftKey=renewalPatchKey(spell,patch)}catch{draftKey=renewalPatchKey(spell,{})}
 const selected=options.findIndex(o=>renewalPatchKey(spell,o.patch)===draftKey),current=options.findIndex(o=>renewalPatchKey(spell,o.patch)===renewalPatchKey(spell,state.tuning?.[spell.id]||{})),chosen=options[selected<0?0:selected],after=learningPerformance(state,learningTunePreview(spell,chosen.patch),ch);
 const metrics=[['威力','damage',false],['消費MP','mp',true],['最大HP消費','hpCost',true],['射程','range',false],['範囲','tiles',false],['持続','duration',false]];
 const rows=options.map((o,i)=>{let v=learningPerformance(state,learningTunePreview(spell,o.patch),ch),changes=metrics.filter(([label,k])=>v[k]!==base[k]).map(([label,k,low])=>{let plus=low?v[k]<base[k]:v[k]>base[k];return '<span class="'+(plus?'renewal-plus':'renewal-minus')+'">'+(plus?'＋ ':'− ')+label+' '+base[k]+' → '+v[k]+'</span>'});if(Math.abs(v.strength-base.strength)>.01&&!base.attack)changes.push('<span>効果 '+Math.round(base.strength*100)+' → '+Math.round(v.strength*100)+'</span>');return '<button type="button" class="renewal-option '+(i===(selected<0?0:selected)?'selected':'')+'" aria-pressed="'+(i===(selected<0?0:selected))+'" onclick="renewalTunePick('+i+')"><strong>'+esc(renewalOptionName(o,state,spell,ch))+(i===current?'　✓ 適用中':'')+'</strong><p>'+(changes.length?changes.join('　'):'習得時の性能')+'</p></button>'}).join('');
 return panel('<div class="tune-editor"><div class="tune-heading"><div><h2>'+esc(learnName(spell,state))+'</h2><p class="muted">'+esc(learnMeta(spell))+'</p></div>'+btn('戻る','giftaleBookBack()')+'</div><p>改良は性能の交換です。純粋な強化はできません。選択は後から変更できます。</p><h3>改良候補</h3>'+rows+(options.length===1?'<p>この魔法には交換可能な性能がありません。</p>':'')+'<h3>適用中の性能と比較</h3>'+giftaleTuneComparison(before,after,ch)+'<button type="button" class="primary tune-save" onclick="'+(isCompanion?'companionTuneCommit()':'learnCommit()')+'">'+(!isCompanion&&!p.renewalIntroTune?'この改良で冒険を続ける':'この改良を適用')+'</button></div>');
}
function renewalRecordFirstClear(b){
 if(p.renewalFirstClear)return;
 const core=p.learning.renewalPrimary,a=learningAttributes.find(a=>a.id===core),tal=p.learning.talents[core],idx=tal.indexOf(Math.max(...tal)),c=roster()[0],n=companionBuild(c.seed,p.level);
 p.renewalFirstClear={title:(a?.name||'魔法')+'属性・'+['一撃を極める者','戦場を操る戦術家','間合いを操る者','魔力を使いこなす者'][idx],core,ally:c.name,allyCore:n.learning.renewalPrimary,tune:p.renewalFirstTune?.option||'未改良',turn:b.turn,level:p.level,spell:learnName(p.learning.spells[0]),firstAt:Date.now()};
}
function renewalShareFirstClear(){
 const a=p.renewalFirstClear;if(!a)return;let def=learningAttributes.find(x=>x.id===a.core),allyDef=learningAttributes.find(x=>x.id===a.allyCore);
 let data=giftaleSharePayload('はじまりの冒険', {name:a.title,sub:(def?.name||'')+'属性・Lv.'+a.level+' / '+a.turn+'ターン',description:a.ally+'（'+(allyDef?.name||'')+'属性）と草原の洞窟を攻略。'+a.spell+'を'+a.tune+'に改良。',owner:'最初の仲間：'+a.ally},giftaleFxSvg(a.core));
 data.text=['【Giftale｜はじまりの冒険】',a.title,(def?.name||'')+'属性・Lv.'+a.level,'最初の仲間：'+a.ally+'（'+(allyDef?.name||'')+'属性）','改良：'+a.tune,'草原の洞窟 '+a.turn+'ターンでクリア','#Giftale #ギフテイル','新序章・検証版'].join('\n');giftaleShareOpen(data);
}
function renewalPrivateFooter(){return '<div class="renewal-private"><p>新序章 検証版・セーブはこの端末のみ。本番・既存開発環境と接続しません。</p><button type="button" onclick="renewalResetPreview()">別の才能で検証する（検証版のセーブのみ初期化）</button></div>'}
function renewalResetPreview(){if(!confirm('この検証版の冒険を初期化します。本番のデータは変更されません。よろしいですか？'))return;giftaleResetting=true;for(const k of Object.keys(localStorage))if(k.startsWith(ACCOUNT_SAVE_KEY)||k===LEGACY_SAVE_KEY)localStorage.removeItem(k);location.reload()}
