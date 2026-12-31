/* Read-only guild leaderboard. A server-built, sanitized snapshot is refreshed only when opened. */
const giftaleGuildRanking=(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=n=>Math.max(0,Number(n)||0).toLocaleString('ja-JP');
 const storyKeys=['grass-cave','pack-forest','flame-ruins','deep-sea-temple','sky-tower','demon-castle','twin-fort','phantom-maze','union-sanctuary','silver-city','moon-corridor','forgotten-palace','star-waste','void-gate','world-tree'];
 const raidKeys=['raid-fire','raid-water','raid-wind','raid-earth','raid-thunder'].flatMap(k=>[k,k+'-lv2',k+'-lv3']);
 const towerFloors=Array.from({length:10},(_,i)=>[3,6,9,10].map(f=>i*10+f)).flat();
 const count=r=>r===true?1:typeof r?.count==='number'&&Number.isFinite(r.count)?Math.min(1000000,Math.max(0,Math.trunc(r.count))):0;
 const validRecord=r=>count(r)>0;
 const towerKey=(mode,f)=>'tower-'+mode+'-'+String(f).padStart(3,'0');
 function score(owner){
  const r=owner?.records||{},story=storyKeys.filter(k=>validRecord(r[k])).length,raid=raidKeys.filter(k=>validRecord(r[k])).length;
  const tower=mode=>Math.max(0,...towerFloors.filter(f=>validRecord(r[towerKey(mode,f)])));
  const repeats=keys=>keys.reduce((sum,k)=>sum+Math.max(0,count(r[k])-1),0);
  const solo=tower('solo'),party=tower('party'),level=Math.max(0,Math.min(100000,Math.trunc(Number(owner?.level)||0)));
  const repeatStory=repeats(storyKeys),repeatSolo=repeats(towerFloors.map(f=>towerKey('solo',f))),repeatParty=repeats(towerFloors.map(f=>towerKey('party',f))),repeatRaid=repeats(raidKeys);
  const repeatPoints=(repeatStory+repeatSolo+repeatParty)*10+repeatRaid*50,sparringPoints=Math.max(0,Number(window.GiftaleSparring?.localGP())||0);
  return {story,raid,solo,party,level,repeatStory,repeatSolo,repeatParty,repeatRaid,repeatPoints,sparringPoints,points:story*100+raid*500+(solo+party)*30+level*20+repeatPoints+sparringPoints};
 }
 const canRank=r=>r.story+r.raid+r.solo+r.party>0;
 const preview=()=>typeof giftaleProduction!=='undefined'&&giftaleProduction===false;
 const available=()=>typeof giftaleProduction!=='undefined'&&typeof giftaleReading!=='undefined'&&!giftaleReading;
 const cleanGuildName=n=>Array.from(String(n??'').replace(/[\u0000-\u001f\u007f]/g,'').trim()).slice(0,16).join('');
 const guildName=(name,hero)=>cleanGuildName(name)||cleanGuildName(String(hero||'冒険者')+'の旅団');
 function member(name,a,title,level){return {name:String(name||'冒険者'),appearance:a||{},title:String(title||''),level:Math.max(1,Math.trunc(Number(level)||1))}}
 function own(){return {...score(p),name:giftalePlayerName(p.avatarName),guildName:guildName(p.guildName,giftalePlayerName(p.avatarName)),members:[member(giftalePlayerName(p.avatarName),playerAvatar(),p.titleEquipped,p.level),...roster().slice(0,2).map(c=>member(c.name,c.appearance,c.titleEquipped,p.level))]}}
 const titleOf=id=>{try{return titleEntry(id)?.name||''}catch{return ''}};
 const avatars=(members,level,large=false)=>'<div class="gr-avatars'+(large?' gr-avatars-large':'')+'">'+(Array.isArray(members)?members.slice(0,3):[]).map(m=>'<div class="gr-member">'+avatarSVG(friendSafeAvatar(m.appearance),true)+'<strong>'+esc(m.name)+'</strong><span class="gr-member-level">Lv.'+fmt(m.level||level)+'</span>'+(titleOf(m.title)?'<small class="gr-member-title">'+esc(titleOf(m.title))+'</small>':'')+'</div>').join('')+'</div>';
 const progress=r=>'<div class="gr-progress"><span>物語 <b>'+fmt(r.story)+'/15</b></span><span>ソロ <b>'+fmt(r.solo)+'F</b></span><span>共闘 <b>'+fmt(r.party)+'F</b></span><span>高難度 <b>'+fmt(r.raid)+'/'+raidKeys.length+'</b></span></div>';
 const rankText=(rank,total)=>fmt(total)+'パーティ中 '+fmt(rank)+'位';
 const breakdown=r=>'<div class="gr-breakdown">'+[['ストーリー初回クリア',r.story*100],['ソロの塔',r.solo*30],['共闘の塔',r.party*30],['高難度初回クリア',r.raid*500],['レベル',r.level*20],['ストーリー周回（'+fmt(r.repeatStory)+'回）',(r.repeatStory||0)*10],['ソロの塔周回（'+fmt(r.repeatSolo)+'回）',(r.repeatSolo||0)*10],['共闘の塔周回（'+fmt(r.repeatParty)+'回）',(r.repeatParty||0)*10],['高難度周回（'+fmt(r.repeatRaid)+'回）',(r.repeatRaid||0)*50],['模擬戦',r.sparringPoints??0]].map(([n,v])=>'<div><span>'+n+'</span><b>'+fmt(v)+' pt</b></div>').join('')+'</div>';
 function listRow(r,i){return '<section class="gr-row'+(r.rank===1?' gr-first':'')+(r.isSelf?' gr-self':'')+'"><div class="gr-row-top"><span class="gr-rank">'+fmt(r.rank)+'<small>位</small></span><div class="gr-name"><strong>'+esc(guildName(r.guildName,r.name))+(r.isSelf?' <small>あなた</small>':'')+'</strong></div><div class="gr-points"><strong>'+fmt(r.points)+'</strong><small>pt</small></div></div>'+avatars(r.members,r.level)+progress(r)+'<div class="gr-row-actions"><button type="button" data-gr-row="'+i+'" aria-label="'+esc(guildName(r.guildName,r.name))+'の内訳を見る">内訳を見る</button>'+(!r.isSelf&&window.GiftaleSparring?window.GiftaleSparring.visitButton(r):'')+'</div></section>'}
 function sampleRows(){return [[31,15,50,40,3,123,'蒼の旅団'],[27,12,40,30,1,410,'月影の旅団'],[20,9,20,10,0,74,'星の旅団']].map(([level,story,solo,party,raid,seed,name],i)=>({rank:i+1,level,story,solo,party,raid,repeatStory:[14,8,3][i],repeatSolo:[6,2,0][i],repeatParty:[9,5,1][i],repeatRaid:[2,1,0][i],repeatPoints:[390,200,40][i],points:level*20+story*100+(solo+party)*30+raid*500+[390,200,40][i],name:['レヴィン','ルシア','セリス'][i],guildName:name,members:[0,1,2].map((_,j)=>{const a=avatarData(seed+j*51),set=['atelier-armor-silver','atelier-librarian-violet','atelier-cleric-ivory'][i];try{return member([['レヴィン','ミレア','ロイド'],['ルシア','カイル','ノエル'],['セリス','アレン','フィオナ']][i][j],(cosmeticSets.find(x=>x.id===set)?cosmeticSetAppearance(a,cosmeticSets.find(x=>x.id===set)):a),'',level)}catch{return member([['レヴィン','ミレア','ロイド'],['ルシア','カイル','ノエル'],['セリス','アレン','フィオナ']][i][j],a,'',level)}})}))}
 let cached=null,cacheAt=0,cacheUser=null,request=null;
 async function load(force=false){
  if(!giftaleCloudReady||giftaleCloudConflict||giftaleResetting||!giftaleCloudUser||typeof giftaleCloudClient?.rpc!=='function')throw Error('sync');
  const uid=giftaleCloudUser,client=giftaleCloudClient;
  if(!force&&cached&&cacheUser===uid&&Date.now()-cacheAt<60000)return cached;
  if(request?.uid===uid)return request.promise;
  const promise=(async()=>{const q=await client.rpc('giftale_spar_live_ranking');if(q.error||!q.data||!Array.isArray(q.data.rows))throw Error('rpc');if(uid!==giftaleCloudUser||client!==giftaleCloudClient)throw Error('account');cached=q.data;cacheAt=Date.now();cacheUser=uid;return cached})();
  request={uid,promise};try{return await promise}finally{if(request?.promise===promise)request=null}
 }
 function entry(place='home'){return available()?'<button type="button" class="'+(place==='home'?'home-guild-ranking':'gr-explore-entry')+'" onclick="giftaleGuildRanking.open()"><strong>ギルドランキング</strong><small>冒険者たちの踏破記録・パーティ</small></button>':''}
 function open(sampleOnly=false,guide=''){
  sampleOnly=preview()&&sampleOnly;
  if(!available()||document.querySelector('.gr-dialog')||!['home','dungeon'].includes(screen))return;
  const d=document.createElement('dialog');d.className='gr-dialog';d.setAttribute('aria-label','ギルドランキング');
  d.innerHTML='<header class="gr-header"><div><h2>ギルドランキング</h2><small>冒険者たちの踏破実績</small></div><div class="gr-header-actions"><button type="button" data-gr-help aria-label="ギルドランキングの説明">?</button><button data-gr-close aria-label="閉じる">×</button></div></header><div class="gr-loading" data-gr-loading role="status" aria-live="polite" hidden><span class="gr-spinner" aria-hidden="true"></span><div><strong>ランキングを読み込み中です</strong><small>最新の踏破実績を取得しています。少々お待ちください。</small></div></div><div class="gr-body" data-gr-body aria-busy="false"></div>';
  let result=null,mode=sampleOnly?'sample':'live',notice='',loading=false,selected=-1,sampleName='';const owner=p;
  const paint=()=>{
   if(!d.open||p!==owner)return;const sample=mode==='sample',self=own();
   if(sample&&sampleName)self.guildName=sampleName;
   const list=sample?[...sampleRows(),{...self,isSelf:true}].sort((a,b)=>b.points-a.points):result?.rows||[];
   if(sample)list.forEach((r,i)=>{r.rank=i&&r.points===list[i-1].points?list[i-1].rank:i+1});
   const mine=sample?list.find(r=>r.isSelf):result?.self,total=sample?list.length:result?.total;if(mine&&!sample){self.points=self.points-self.sparringPoints+(mine.sparringPoints||0);self.sparringPoints=mine.sparringPoints||0;}
   const controls=sampleOnly?'':'<div class="gr-controls">'+(window.GiftaleSparring?(window.GiftaleSparring.unlocked()?'<button data-spar-record>模擬戦の記録</button>':'<button type="button" data-spar-locked>模擬戦の記録 🔒</button>'):'')+'<button data-gr-refresh '+(loading?'disabled':'')+'>再読み込み</button>'+(preview()?'<button data-gr-sample>'+(sample?'実際のランキング':'表示例を見る')+'</button>':'')+'</div>';
   if(selected>=0&&list[selected]){const r=list[selected];d.querySelector('[data-gr-body]').innerHTML='<button data-gr-back>ランキングへ戻る</button><section class="gr-profile"><div class="gr-rank-heading">'+fmt(r.rank)+'位</div><h3>'+esc(guildName(r.guildName,r.name))+'</h3><p>'+fmt(r.points)+' pt</p>'+avatars(r.members,r.level,true)+progress(r)+breakdown(r)+(!r.isSelf&&window.GiftaleSparring?window.GiftaleSparring.visitButton(r):'')+'</section>';return}
   d.querySelector('[data-gr-body]').innerHTML='<section class="gr-own"><div><small>あなたのパーティ</small><div class="gr-own-name"><b>'+esc(self.guildName)+'</b><button data-gr-rename type="button">パーティ名変更</button></div><strong>'+fmt(self.points)+' <span>pt</span></strong></div><div class="gr-own-rank">'+(mine?' <strong>'+rankText(mine.rank,total)+'</strong><small>'+(sample?'表示例':'集計時 '+fmt(mine.points)+' pt')+'</small>':canRank(self)?'<small>順位は同期後に反映</small>':'<small>最初の踏破で参加'+(total!=null?'（'+fmt(total)+'パーティ参加中）':'')+'</small>')+'</div>'+avatars(self.members,self.level)+progress(self)+'<details><summary>ポイントの計算方法</summary><p>物語初回 100pt／ステージ、ソロ・共闘の塔は最高踏破階×30pt、高難度初回 500pt／ダンジョン、レベル×20pt。2回目以降は物語・塔の各区間が1回10pt、高難度が1回50pt。模擬戦は勝敗・相手とのレベル差に応じ、1日最大3旅団との対戦で獲得した累計ポイントを加算します。課金による加点はありません。</p>'+breakdown(self)+'</details></section>'+controls+
    (sample?'<p class="gr-demo">開発用の表示例（架空のデータ）</p>':notice?'<p class="gr-status" role="status">'+esc(notice)+'</p>':result?'<p class="gr-status">'+fmt(result.total)+'パーティ参加中 · 最大50位まで表示'+(result.refreshed_at?' · 10分を目安に更新':'')+'</p>':'')+
    (list.length?'<div class="gr-list">'+list.map(listRow).join('')+'</div>':!loading&&!notice?'<p class="gr-status">まだランキングに参加した冒険者はいません。</p>':'')+
    (mine&&mine.rank>50?'<p class="gr-status">あなたの順位：'+rankText(mine.rank,total)+'（上位50位圏外）</p>':'')+'<p class="gr-foot">ランキングにはパーティ名、メンバー名、レベル、装備中の外見、称号、踏破実績を表示します。</p>';
   window.GiftaleGuildOnboarding?.rankingPaint(d);
  };
  async function refresh(force=false){if(loading)return;mode='live';selected=-1;loading=true;notice='';const banner=d.querySelector('[data-gr-loading]'),body=d.querySelector('[data-gr-body]');banner.hidden=false;body.setAttribute('aria-busy','true');d.scrollTop=0;if(!result)paint();else{const button=body.querySelector('[data-gr-refresh]');if(button)button.disabled=true}try{result=await load(force);notice=''}catch(e){result=null;notice=e.message==='sync'?'クラウド同期完了後に再読み込みしてください。':window.GiftaleSparring?.online?(e.message||'模擬戦サーバーに接続できません。'):'ランキングを取得できません。通信状況を確認してください。'}finally{loading=false;if(d.open&&p===owner){banner.hidden=true;body.setAttribute('aria-busy','false');paint()}}}
  d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-gr-rename')){
   const shown=mode==='sample'&&sampleName?sampleName:own().guildName;
   const panel=document.createElement('form');panel.className='gr-edit';panel.innerHTML='<label>パーティ名（16文字まで）<input data-gr-name maxlength="32" required value="'+esc(shown)+'"></label><p>ランキングに公開される名前です。本名や個人情報は入力しないでください。</p><div><button type="submit">保存</button><button type="button" data-gr-cancel>キャンセル</button></div>';
   const current=d.querySelector('.gr-edit');if(current){current.querySelector('input').focus();return}d.querySelector('.gr-own').after(panel);panel.querySelector('[data-gr-cancel]').onclick=()=>panel.remove();panel.querySelector('input').focus();
   panel.addEventListener('submit',ev=>{ev.preventDefault();if(!d.open||p!==owner)return;const val=cleanGuildName(panel.querySelector('input').value);if(!val)return;
    if(mode==='sample'){sampleName=val;paint();return}
    if(giftaleCloudConflict||giftaleResetting||giftaleFlowActive||giftalePlayPaused||giftaleRestorePending()||!v2DeviceCurrent()){notice='同期状態を確認してから名前を変更してください。';paint();return}
    const old=p.guildName;p.guildName=val;try{save();notice='パーティ名を保存しました。ランキングへの反映には通常10分ほどかかります。';paint()}catch{if(old===undefined)delete p.guildName;else p.guildName=old;notice='名前を保存できませんでした。';paint()}
   });return
   }else if(b.hasAttribute('data-gr-help'))window.GiftaleGuildOnboarding?.rankingHelp(d,true);else if(b.hasAttribute('data-spar-locked'))window.GiftaleGuildOnboarding?.locked();else if(b.hasAttribute('data-gr-close'))d.close();else if(b.hasAttribute('data-gr-refresh'))void refresh(true);else if(b.hasAttribute('data-gr-sample')&&!loading){if(mode==='sample')void refresh();else{mode='sample';selected=-1;paint()}}else if(b.dataset.grRow!==undefined&&!loading){selected=Number(b.dataset.grRow);if(mode==='live'&&result?.rows?.[selected]&&!result.rows[selected].isSelf)window.giftaleMonetization?.otherParty();paint();d.scrollTop=0}else if(b.hasAttribute('data-spar-record')){window.GiftaleSparring.record()}else if(b.hasAttribute('data-spar-visit')){window.GiftaleSparring.open(b.dataset.sparVisit)}else if(b.hasAttribute('data-gr-back')){selected=-1;paint()}});
  d.addEventListener('giftale-sparring-return',()=>{if(window.GiftaleSparring&&mode==='live'){void refresh(true)}});d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();window.GiftaleGuildOnboarding?.rankingOpen(d,guide==='sparring');if(sampleOnly)paint();else{window.giftaleMonetization?.rankView();void refresh()};
 }
 return {score,entry,open,canRank,guildName,cleanGuildName,avatars,rankText};
})();
