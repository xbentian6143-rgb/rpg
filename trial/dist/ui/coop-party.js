// The draft owns the selection. Rendering only reads the prepared, level-adjusted
// characters, never the lender's book or the player's saved party.
function coopPartyPage(d){
 const {options,selected}=d;
 const locked=!!d.busy,required=coopHeroRequired(d.id);
 const max=chapterSize(d.id),min=freePartyMin(d.id),full=selected.length>=max;
 const kindName={hero:'主人公',story:'仲間',guild:'ギルド冒険者',visitor:'冒険者',friend:'フレンド'};
 const local=o=>o.kind==='hero'||o.kind==='story';
 const active=i=>selected.includes(i);
 const disabled=condition=>locked||condition?' disabled':'';
 const portrait=o=>'<span class="coop-avatar" aria-hidden="true">'+(o.appearance?avatarSVG(o.appearance,true):'？')+'</span>';
 const notice=d.notice?'<p class="coop-notice" role="status">'+esc(d.notice)+'</p>':'';
 const back='<button type="button" onclick="coopLeave()"'+disabled()+'>戻る</button>';
 const heading=esc(D[d.id][0]);
 const wrap=h=>'<section class="coop-party">'+h+'</section>';
 const scene=options.filter(o=>o.kind==='guild'||o.kind==='visitor').slice(0,2);
 if(d.guide==='intro'){
  return wrap('<div class="coop-intro"><small>冒険者ギルド</small><h2>ほかの冒険者と共闘しよう！</h2>'+
   '<div class="coop-scene map-land map-hall" aria-hidden="true"><canvas width="320" height="116" data-guild></canvas><div class="map-party">'+[scene[0],options.find(o=>o.kind==='hero'),scene[1]].filter(Boolean).map(portrait).join('')+'</div></div>'+
   '<p>冒険者は一人ひとり、属性や才能、得意な魔法が異なります。</p>'+
   '<p>あなたの苦手なことを補ってくれる冒険者を探してみましょう。</p>'+
   '<p>フレンドになっていなくても、一緒に冒険できます。</p>'+
   '<div class="coop-actions">'+back+'<button type="button" class="primary" onclick="coopIntroDone()"'+disabled()+'>冒険者を選んでみる</button></div></div>');
 }
 function profile(o){
  const ch=o.character,state=ch?.learning,deck=ch?.learningDeck||[];
  // Local companions can have an unawakened affinity. A guest's book only
  // contains equipped spells, so it can't identify every awakened attribute.
  const keys=(state?.active||[]).filter(k=>!local(o)||state.spells.some(s=>s.core===k));
  const attrs=keys.map(k=>'<span>'+giftaleIcons.icon(k)+esc(giftaleIcons.name(k))+'</span>').join('');
  const matches=state?giftaleTalentHighlights(state).filter(r=>r.spellIds.some(id=>deck.includes(id))):[];
  const skills=o.specialty?[o.specialty]:matches.slice(0,2).map(r=>r.title);
  const spells=deck.map(id=>state?.spells.find(s=>s.id===id)).filter(Boolean);
  const lines=skills.length?skills:spells.slice(0,2).map(s=>learnName(s,state));
  return '<div class="coop-profile">'+portrait(o)+'<div><small>'+kindName[o.kind]+(ch?.level?'　Lv.'+esc(ch.level):'')+'</small>'+
   '<strong>'+esc(o.name)+'</strong><div class="coop-attrs">'+attrs+'</div></div></div>'+
   (lines.length?'<div class="coop-skills"><small>'+(skills.length?'得意':'装備')+'</small><span>'+lines.map(esc).join('<br>')+'</span></div>':'');
 }
 function spellRow(ch,base){
  const state=ch.learning,s=learningEffectiveSpell(state,base.id),c=learningPerformance(state,s,ch);
  const reason=giftaleTalentMatch(state,s),patch=ch.loanTuning?.[s.id]??state.tuning?.[s.id];
  const mods=learningTuneFields(s).filter(k=>patch?.delta?.[k]).map(k=>{
   const v=patch.delta[k];
   return giftaleWorkshopFieldNames[k]+(v>0?'+':'')+v;
  });
  if(s.shape!==base.shape||ch.loanTuning?.[s.id]?.shape)mods.push('形状を'+learnShapeNames[s.shape]+'に変更');
  const cost=c.hpCost?'最大HP '+c.hpCost:'MP '+c.mp;
  const sub=[c.attack?'威力 '+c.damage:'補助魔法',cost,'射程 '+c.range,'範囲 '+c.tiles+'マス'];
  return '<details class="coop-spell"><summary>'+learnIcon(s)+'<span><strong>'+esc(learnName(s,state))+'</strong>'+
   '<small>'+esc(sub.join('　'))+'</small></span>'+giftaleIcons.chip(s.core)+'</summary>'+
   '<div class="coop-effect">'+giftaleSpellPattern(s,c)+'<div>'+esc(learnMeta(s))+learnRecovery(c,ch)+
   (mods.length?'<p>改良　'+esc(mods.join(' / '))+'</p>':'')+
   (reason?'<p class="coop-gold">得意　'+esc(reason)+'</p>':'')+'</div></div></details>';
 }
 if(Number.isInteger(d.detail)&&options[d.detail]){
  const i=d.detail,o=options[i],ch=o.character;
  const guided=d.guide==='details'&&!local(o);
  const spells=(ch?.learningDeck||[]).map(id=>ch.learning.spells.find(s=>s.id===id)).filter(Boolean);
  const fixed=o.kind==='hero'&&required;
  const label=active(i)?'編成から外す':local(o)?'編成に加える':'この冒険者を誘う';
  const btn='<button type="button" onclick="coopDetailClose()"'+disabled()+'>編成に戻る</button>';
  return wrap('<div class="coop-detail">'+profile(o)+notice+
   '<section class="coop-spells'+(guided?' coop-guided':'')+'">'+
   (guided?'<h2>得意な魔法を確認しよう</h2><p>同じ属性でも、使える魔法やその性能は人それぞれ。どんな魔法を使えるのか確認してみましょう。</p>':'')+
   '<h3>装備中の魔法 <small>タップで詳細を表示</small></h3>'+spells.map(s=>spellRow(ch,s)).join('')+'</section>'+
   (o.disabled?'<p class="coop-notice">'+esc(o.disabled)+'</p>':full&&!active(i)?'<p>編成がいっぱいです。誘うには、編成に戻って一人外してください。</p>':'')+
   '<div class="coop-actions">'+btn+(fixed?'':'<button type="button" class="primary" onclick="coopToggle('+i+')"'+disabled(!active(i)&&(full||o.disabled||!spells.length))+'>'+label+'</button>')+'</div></div>');
 }
 function slot(i){
  const o=options[i],fixed=o.kind==='hero'&&required;
  return '<div class="coop-slot">'+portrait(o)+'<strong>'+esc(o.name)+'</strong>'+
   (fixed?'<small>主人公</small>':'<button type="button" aria-label="'+esc(o.name)+'を外す" onclick="coopToggle('+i+')"'+disabled()+'>外す</button>')+'</div>';
 }
 function cards(kinds){
  return options.map((o,i)=>{
   if(!kinds.includes(o.kind))return '';
   const status=o.disabled||(active(i)?'編成中':'');
   return '<article class="coop-pick" data-kind="'+o.kind+'">'+profile(o)+
    (status?'<small class="coop-gold">'+esc(status)+'</small>':'')+
    '<div class="coop-actions"><button type="button" aria-label="'+esc(o.name)+'の装備を見る" onclick="coopDetail('+i+')"'+disabled(!o.character)+'>装備を見る</button>'+
    (local(o)&&!active(i)?'<button type="button" onclick="coopToggle('+i+')"'+disabled(full||o.disabled)+'>加える</button>':'')+'</div></article>';
  }).join('');
 }
 const friends=cards(['friend']),locals=cards(['hero','story']),others=cards(['guild','visitor']);
 const count=min===max?selected.length+' / '+max+'人':selected.length+'人（'+min+'〜'+max+'人）';
 const hint=d.hint||endgameStage(d.id)?.hint;
 const prompt=full?'入れ替えるときは、先に一人外してください。':'「装備を見る」から冒険者を誘えます。';
 return wrap('<div class="coop-layout"><section class="coop-team"><small>'+heading+'</small>'+
  '<h2>パーティー編成 <span>'+count+'</span></h2>'+
  (hint?'<p class="coop-clue">'+esc(hint)+'</p>':'')+
  '<div class="coop-slots">'+selected.map(slot).join('')+
  '<div class="coop-slot coop-empty" aria-label="空き枠"><span>＋</span>空き枠</div>'.repeat(Math.max(0,max-selected.length))+'</div>'+
  '<p>'+prompt+'</p>'+notice+'<div class="coop-actions">'+back+'<button type="button" class="primary coop-start" onclick="coopPartyStart()"'+disabled(!coopPartyValid(d))+'>'+(locked?'準備中…':'出発する')+'</button></div></section>'+
  '<section class="coop-list"><h3>道中で出会った冒険者</h3>'+
  (d.loading?'<p role="status">冒険者を探しています…</p>':'')+
  '<div class="coop-grid">'+others+'</div>'+
  (friends?'<h3>フレンド</h3><div class="coop-grid">'+friends+'</div>':'')+
  '<h3>あなたと仲間</h3><div class="coop-grid">'+locals+'</div></section></div>');
}
