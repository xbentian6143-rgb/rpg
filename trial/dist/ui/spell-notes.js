// IDs are local to one owner. Do not infer unread spells from level or age:
// existing saves with no notifications start with a clean book.
function giftaleMarkNewSpells(owner,spells){
 if(giftaleReading||!owner||!spells?.length)return;
 const ids=spells.map(s=>s.id).filter(Boolean);
 if(ids.length)owner.unreadSpells=[...new Set([...(owner.unreadSpells||[]),...ids])];
}
function giftaleReadSpell(owner,id){
 if(giftaleReading||!owner?.unreadSpells?.includes(id))return;
 owner.unreadSpells=owner.unreadSpells.filter(other=>other!==id);
 if(!owner.unreadSpells.length)delete owner.unreadSpells;
 save();
}
function giftaleBookMarks(x){
 const unread=new Set(x.lend?[]:x.owner.unreadSpells);
 const matches=new Set(giftaleTalentHighlights(x.build.learning,{hero:x.owner===p}).flatMap(row=>row.spellIds));
 return {unread,matches};
}
const giftaleAffinityStar='<svg class="note-star" role="img" aria-label="才能を活かせる魔法" viewBox="0 0 13 13" shape-rendering="crispEdges"><path fill="#99662d" d="M5 0h3v3h2v1h3v3h-2v2h-1v4H7v-1H6v1H3V9H2V7H0V4h3V3h2z"/><path fill="#ffdb83" d="M6 1h1v2h1v2h4v1h-2v1H9v4H8v-1H7V9H6v1H5v1H4V7H3V6H1V5h4V3h1z"/><path fill="#fff6be" d="M5 5h3v2H5z"/></svg>';
function giftaleSpellTitle(x,s,marks,workshop){
 const label=learnIcon(s)+' '+esc(learnName(s,x.build.learning));
 if(workshop||x.lend)return '<strong>'+label+'</strong>';
 const index=x.owner===p?-1:roster().indexOf(x.owner);
 const star=marks.matches.has(s.id)?giftaleAffinityStar:'';
 const flag=marks.unread.has(s.id)?'<span class="note-new" data-unread-spell="'+esc(s.id)+'">NEW</span>':'';
 return '<button type="button" class="spell-inspect" data-spell="'+esc(s.id)+'" onclick="giftaleOpenSpellDetail('+index+',this.dataset.spell)"><strong>'+label+' '+star+flag+'</strong><span>詳細</span></button>';
}
function giftaleSpellPattern(spell,c){
 const points=learningOffsets(spell.shape,c.stage);
 if(c.includeCaster)points.push([0,0]);
 const size=Math.max(1,...points.flatMap(xy=>xy.map(Math.abs)));
 const origin=spell.form==='emission'?[size,2*size]:[size,size],n=2*size+1;
 const lit=new Set(points.map(([x,y])=>(origin[0]+x)+','+(origin[1]+y)));
 const cells=Array.from({length:n*n},(_,i)=>{
  const x=i%n,y=Math.floor(i/n);
  return '<rect x="'+(x*10+1)+'" y="'+(y*10+1)+'" width="8" height="8" rx="1" fill="'+(lit.has(x+','+y)?'#edbe75':'#40546b')+'"/>';
 }).join('');
 return '<svg viewBox="0 0 '+n*10+' '+n*10+'" role="img" aria-label="効果範囲の形">'+cells+'</svg>';
}
function giftaleOpenSpellDetail(index,id){
 if(giftaleReading||!['book','companionMagic','home','dex'].includes(screen)||renewalWorkshopRequired(p)||guideOpen)return;
 const owner=index===-1?p:roster()[index];
 if(!owner)return;
 const build=owner===p?p:companionBuild(owner.seed,p.level),state=build.learning;
 const base=state.spells.find(s=>s.id===id);
 if(!base)return;
 const spell=learningEffectiveSpell(state,id),c=learningPerformance(state,spell,build);
 const reason=giftaleTalentMatch(state,spell),equipped=build.learningDeck.includes(id);
 const allowed=owner===p||giftaleCanEquip(owner);
 const tune=!!p.records?.['grass-cave']&&(owner===p||renewalMagicManagement());
 const caption=owner===p?giftalePlayerName(p.avatarName):owner.name;
 const d=document.createElement('dialog'),title=learnName(spell,state);
 const metrics=[...(c.attack?[['威力',c.damage]]:[]),[c.hpCost?'最大HP消費':'消費MP',c.hpCost||c.mp],['射程',c.range],['範囲',c.tiles+'マス']];
 d.className='guide-dialog spell-note-dialog';d.setAttribute('aria-label',title+'の詳細');
 d.innerHTML='<small>'+esc(caption)+'　Lv.'+base.level+' で習得'+(equipped?'　装備中':'')+'</small>'+
  '<h2>'+learnIcon(spell)+esc(title)+'</h2><p>'+esc(learnMeta(spell))+'</p>'+
  '<div class="note-pattern">'+giftaleSpellPattern(spell,c)+'<dl>'+metrics.map(([key,value])=>'<div><dt>'+key+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl></div>'+
  learnRecovery(c,build)+(reason?'<div class="note-strength">'+giftaleAffinityStar+' 才能を活かせる魔法<br><strong>'+esc(reason)+'</strong></div>':'')+
  '<p>使用回数　'+Number(owner.spellUses?.[id]||0)+'回</p>'+
  (!allowed?'<p>今は仲間が自分で魔法を選びます。</p>':'')+
  '<div class="note-buttons">'+(allowed?'<button data-equip>装備を確認</button>':'')+(tune?'<button class="primary" data-tune>改良する</button>':'')+'</div><button data-close>閉じる</button>';
 const inspect=!!owner.unreadSpells?.includes(id);
 let action='';
 d.addEventListener('close',()=>{
  d.remove();
  if(action){
   p.managementMemberId=owner.memberId;
   joinedCompanionIndex=index<0?0:index;
   learnBookMode=learnBookCore='all';learnBookQuery='';
   screen=owner===p?'book':'companionMagic';
   if(action==='tune'){giftaleBookTune(id);return}
   render();
   const card=[...document.querySelectorAll('.spell-inspect')].find(el=>el.dataset.spell===id);
   if(card){card.focus({preventScroll:true});card.scrollIntoView({block:'center'})}
  }else if(inspect&&['book','companionMagic'].includes(screen)){
   if(learnBookMode==='unread')document.getElementById('learn-book-results').innerHTML=learnBookRows();
   else for(const badge of document.querySelectorAll('[data-unread-spell]'))if(badge.dataset.unreadSpell===id)badge.remove();
   const count=document.querySelector('[data-unread-count]');
   if(count)count.textContent=owner.unreadSpells?.length||0;
  }
 },{once:true});
 d.querySelector('[data-close]').onclick=()=>d.close();
 if(allowed)d.querySelector('[data-equip]').onclick=()=>{action='book';d.close()};
 if(tune)d.querySelector('[data-tune]').onclick=()=>{action='tune';d.close()};
 document.body.append(d);d.showModal();d.scrollTop=0;
 giftaleReadSpell(owner,id);
}
