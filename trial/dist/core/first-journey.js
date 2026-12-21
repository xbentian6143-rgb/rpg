// The first adventure. The save holds the reward and the checkpoint together.
// Preserve the spell IDs of the regular Lv.2 draw across the two rewards.
function giftaleJourneySwitch(){
 if(typeof giftaleJourneySlot!=='undefined'&&giftaleJourneySlot)return '<a class="aw-entry road-slot" href="./analysis.html?save=journey">この冒険の記録を見る</a>';
 if(typeof giftaleArtSlot!=='undefined'&&giftaleArtSlot)return '<a class="aw-entry road-slot" href="./arts.html">補助魔法の抽選例を見る</a><a class="aw-entry road-slot" href="./?save=map">元の冒険に戻る</a>';
 if(typeof giftaleTalentSlot!=='undefined'&&giftaleTalentSlot)return '<a class="aw-entry road-slot" href="./talents.html">新しい才能の抽選例を見る</a><a class="aw-entry road-slot" href="./?save=map">元の冒険に戻る</a>';
 if(typeof giftaleMapSlot!=='undefined'&&giftaleMapSlot)return '<a class="aw-entry road-slot" href="./">通常のセーブに戻る</a>';
 const back=giftalePreviousSlot;
 if(!back&&!localStorage.getItem('giftale-renewal-save-v1'))return '';
 return '<a class="aw-entry road-slot" href="'+(back?'./':'./?save=previous')+'">'+(back?'新序章の冒険へ':'以前のセーブで遊ぶ')+'</a>';
}
function giftaleOutsideTown(){
 if(screen!=='intro'||introStep!=='reveal')return;
 if(p.returnMap)delete p.returnMap.lightStep;
 p.giftaleIntro=introStep='outside';render();
}
function giftaleRoadArt(slime){
 return '<div class="road-art" aria-hidden="true"><canvas data-road></canvas><span class="road-hero">'+avatarSVG(playerAvatar(),true)+'</span>'+(slime?'<span class="road-slime">'+monsterArt('スライム')+'</span>':'<i class="road-star"></i>')+'</div>';
}
function giftaleRoadScene(){
 return '<section class="gt-road"><small>街はずれの草原</small>'+giftaleRoadArt(true)+
 '<p>足もとの草が、かさりと揺れた。<br>スライムだ。</p><p>「……よし。さっきの魔法、試してみよう」</p>'+
 '<button class="road-gold" onclick="startGiftaleTutorial()">スライムに向き合う</button></section>';
}
function giftaleRoadMount(){
 const c=document.querySelector('canvas[data-road]');
 if(c)giftaleHorizon(c);
}
function giftaleSlimeVictory(){
 p.giftaleIntro='done';p.roadBegun=true;
 (p.storyRead??={})[1]=true;storyChapter=1;recruitChapter=0;screen='story';
 save();render();
}
function giftaleFirstChapter(){
 return '<section class="gt-road chapter-story"><small>第一章</small><h2>'+chapterTitles[0]+'</h2>'+giftaleRoadArt(false)+
 '<p>この手で、本当に魔物を倒した。<br>子どもの頃、門の脇の石に座って、何度も冒険者を見送った。今度は、自分の番だ。</p><p>まだ知らない世界がある。まだ知らない自分がいる。どんな冒険になるかは、これからの自分次第だ。</p>'+
 '<p>朝一番の鐘が鳴る。ギルドの掲示板のいちばん下に、依頼書が一枚。</p>'+
 '<p class="map-order">牧場へ続く道は、草原の洞窟を通っています。奥にゴーレムが居座って、荷車が通れません。<br>魔物を追い払い、道を開けてください。</p>'+
 '<button class="road-gold" onclick="start(0)">草原の洞窟へ</button></section>';
}
function giftaleCaveDeck(){
 // A player may retreat, edit the book and come back without a usable attack.
 // Loan a missing required spell for this dungeon only, leaving their deck intact.
 const ids=[...p.learningDeck], second=giftaleSecondSpell(p);
 const needed=second||p.learning.spells.find(s=>s.core===p.learning.renewalPrimary&&s.form==='basic');
 if(needed&&!ids.some(id=>p.learning.spells.some(s=>s.id===id&&s.core===needed.core))){
  if(ids.length>=6)ids.pop();ids.push(needed.id);
 }
 return ids;
}
function giftaleCaveFloor(){
 if(b.tutorial||b.id!==0||b.party)return;
 const first=!p.records?.['grass-cave'];
 if(first){
  // Keep the approach readable and give the beginner a clear line to the target.
  b.pos={x:3,y:5};b.aim={x:3,y:4};
  b.walls=b.floor===1?[[0,3],[5,4]]:[[1,3],[5,3]];
  const positions=[[[3,2]],[[2,2],[4,2]],[[3,2]]][b.floor];
  b.enemies.forEach((e,i)=>{if(positions[i])[e.x,e.y]=positions[i]});
 }
 if(b.floor===2){
  const second=giftaleSecondSpell(p);
  const spell=second&&b.deck.includes(second.id)?second:p.learning.spells.find(s=>b.deck.includes(s.id)&&s.core===p.learning.renewalPrimary);
  if(spell){
   b.selected=spell.id;
   const cost=learningPerformance(p.learning,learningEffectiveSpell(p.learning,spell.id),p).mp;
   if(first&&b.mp<cost){b.mp=cost;b.log.unshift('洞窟の奥から流れ込む魔力で、MPが回復した。')}
  }
 }
}
function giftaleCaveBlock(e,core,res){
 if(!b.tutorial&&!b.party&&b.id===0&&b.floor===2&&e.id==='golem'&&res===0&&core===p.learning.renewalPrimary&&!giftaleSecondSpell(p)&&!p.records?.['grass-cave']){
  b.blockedByWard=true;
  b.fx.ward=true;
  b.log.unshift('ゴーレムの障壁に弾かれた！　'+giftaleIcons.name(core)+'属性 0%');
 }
}
function giftaleFindAim(owner,fight,spell,enemy){
 const possible=[];
 for(let y=0;y<7;y++)for(let x=0;x<7;x++){
  const aim={x,y};
  if(learningBattlePreview(owner,fight,spell.id,aim).cells.some(v=>v.x===enemy.x&&v.y===enemy.y))possible.push(aim);
 }
 return possible.sort((a,b)=>dist(a,enemy)-dist(b,enemy))[0];
}
function giftaleUnlockSecond(owner){
 const state=owner.learning,known=giftaleSecondSpell(owner);
 if(known)return known;
 // Generate the normal pair in isolation. Reserve the mana slot until victory.
 const plan=JSON.parse(JSON.stringify(state));
 learningAdvance(plan,2);
 const chosen=giftaleSecondSpell({learning:plan});
 if(!chosen)throw Error('Missing opening spell for '+state.renewalSecondary);
 state.spells.push(chosen);
 if(owner.learningDeck.length<6&&!owner.learningDeck.includes(chosen.id))owner.learningDeck.push(chosen.id);
 return chosen;
}
function giftaleCaveAwaken(){
 if(!b.blockedByWard||b.id!==0||b.floor!==2||b.tutorial||b.done||b.party)return false;
 delete b.blockedByWard;
 const spell=giftaleUnlockSecond(p),enemy=b.enemies.find(e=>e.id==='golem'&&e.hp>0);
 if(!b.deck.includes(spell.id))b.deck.push(spell.id);
 b.mp=p.mp;b.selected=spell.id;b.awakeMoment=true;b.awakeStrike=true;b.busy=false;b.fx=null;
 const aim=giftaleFindAim(p,b,spell,enemy);
 b.phase=aim?'magic':'move';b.aim=aim||{x:enemy.x,y:enemy.y};b.moveOrigin=null;
 b.log.unshift('第二属性が目覚めた。MPが全回復し、「'+learnName(spell)+'」を習得！');
 giftaleResumeCaveMoment();
 return true;
}
// An area spell can reach the golem from a neighbouring aim tile. Recheck
// after the player moves, without changing their position or casting for them.
function giftaleCaveAimAfterMove(){
 if(!b.awakeStrike||b.id!==0||b.floor!==2||b.done||b.phase!=='magic')return;
 const spell=giftaleSecondSpell(p),enemy=b.enemies.find(e=>e.id==='golem'&&e.hp>0);
 if(!enemy||!spell||b.selected!==spell.id)return;
 b.aim=giftaleFindAim(p,b,spell,enemy)||{x:enemy.x,y:enemy.y};
}
function giftaleResumeCaveMoment(){
 if(screen!=='battle'||!b?.awakeMoment||!giftaleSecondSpell(p))return;
 const battle=b;
 queueGuide('第二属性の覚醒',{awakening:true,boss:true,onFinish(){
  if(battle!==b)return;
  delete b.awakeMoment;lastTap=null;save();render();
 }});
}
function giftaleNotifyAllyAwakening(event,priority=false){
 if(!event)return;
 const {member,build}=event;
 const body={awakening:true,ally:build,allyName:member.name,allyAvatar:member.appearance,onFinish(){
  delete member.awakeningPending;
  const m=p.returnMap;
  if(m?.pending==='awake'){
   m.pending='answer';
   guideQueue.unshift(['見てたよ',{roadPage:'answer'}]);
  }
  save();render();
 }};
 if(priority)guideQueue.unshift(['仲間の覚醒',body]);
 else queueGuide('仲間の覚醒',body);
}
function giftaleJourneyResume(){
 // The result is a page of the story. Recover only its presentation, never
 // rerun the battle, draw rewards or grant another party member.
 if(b?.awakeMoment){giftaleResumeCaveMoment();return}
 const m=p.returnMap;
 // An older save may have cleared 4-2 before the event moved here.
 if(p.companion?.journeyRole==='apprentice'&&!p.companion.secondAwakened&&giftaleAllyAwaken()){
  const r=p.returnMap??={};r.awakenedHere=true;if(['lamp','promise','crystalQuest'].includes(r.pending))r.afterAwakeQuest=true;r.pending='awake';save();
 }
 if(m?.result?.dungeonResult&&m.result.story){
  giftaleRoadStory.refreshResult(m.result);
  queueGuide(m.result.workshopPrompt?giftaleWorkshopPromptTitle:m.result.equipPrompt?'仲間の魔法装備':'ダンジョンクリア！',m.result);
 }
 if(m?.invitation&&screen==='dex'&&recruitChapter===pendingRecruit()&&recruitChapter===m.invitation.ch){
  const {index,seed}=m.invitation;
  if(companionCandidates()[index]?.seed===seed){companionChoose(index);return}
  delete m.invitation;
 }
 if(p.returnMap?.pending&&giftaleRoadStory.remember())return;
 if(m?.memory?.encounter&&giftaleRecruitIndex(m.memory.encounter)>=0){giftaleRecruitScene(m.memory.encounter,true);return}
 if(m?.memory?.recall&&p.companion?.secondAwakened){giftaleRoadBook.recall();return}
 if(m?.memory?.roadPage&&partyManagementUnlocked()){
  queueGuide('三人の名前で',{...m.memory,replay:true});return;
 }
 if(p.companion?.awakeningPending)giftaleNotifyAllyAwakening(giftaleAllyAwakePending());
}
function giftaleCaveHint(){
 if(b.tutorial||b.id!==0||b.floor!==2||b.done||b.busy||p.records?.['grass-cave'])return '';
 const spell=giftaleSecondSpell(p);
 if(!spell)return '<div class="ward-tip">ゴーレムの周りで、五色の光が揺れている。</div>';
 if(!b.awakeStrike)return '';
 const e=b.enemies.find(e=>e.id==='golem'&&e.hp);
 if(!e)return '';
 const hit=b.phase==='magic'&&b.selected===spell.id&&learningBattlePreview(p,b,spell.id).cells.some(t=>t.x===e.x&&t.y===e.y);
 const call=b.phase==='move'?'ゴーレムに近づこう。':b.selected!==spell.id?'新しい魔法を選ぼう。':hit?'狙いは合った。「魔法発動」を押そう。':'ゴーレムを範囲に入れよう。';
 return '<div class="ward-tip">'+giftaleIcons.icon(spell.core)+'<b>'+esc(learnName(spell))+'</b>　'+call+'</div>';
}
