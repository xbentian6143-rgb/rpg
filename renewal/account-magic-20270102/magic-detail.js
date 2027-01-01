// Use the same effective spell and performance as the equipment screen.
// The equipment card is a button; equip, remove and improve remain separate.
function giftaleEquippedDetailCard(s,c,ch,id){
 return '<button type="button" class="battle-spell gt-card giftale-equipped-detail" style="--gt-glow:'+giftaleIcons.color(s.core)+'" aria-label="'+esc(learnName(s,ch.learning)+'の詳細')+'" onclick="'+giftaleBookAction('giftaleOpenEquippedDetail',id)+'">'+giftaleCardFace(s,c,ch,learnName(s,ch.learning))+'<span class="giftale-equipped-detail-label">詳細を見る</span></button>';
}
function giftaleOpenEquippedDetail(id){
 if(!['book','companionMagic','friendLend'].includes(screen))return;
 const x=giftaleBookContext();
 if(!x.deck.includes(id)||!x.spells.some(s=>s.id===id)||giftaleReading||renewalWorkshopRequired(p)||guideOpen)return;
 // Reuse the existing detail dialog, including its shape, talents, usage and
 // the existing unread-spell behavior. Friend support is a draft, so it is
 // read-only and must not navigate to or change the owner's actual equipment.
 if(!x.lend){const index=x.owner===p?-1:roster().indexOf(x.owner);if(x.owner===p||index>=0)giftaleOpenSpellDetail(index,id);return;}
 const n=x.build,s=learningEffectiveSpell(n.learning,id);
 if(!s)return;
 const c=learningPerformance(n.learning,s,n),d=document.createElement('dialog');
 d.className='guide-dialog spell-note-dialog giftale-equipped-spell-dialog';d.setAttribute('aria-label',learnName(s,n.learning)+'の詳細');
 const heading=document.createElement('h2');heading.textContent=learnName(s,n.learning);
 const content=document.createElement('div');content.className='giftale-equipped-spell-content';
 content.innerHTML='<p class="muted">'+esc(learnMeta(s))+'</p>'+(c?'<div class="note-pattern">'+giftaleSpellPattern(s,c)+'</div><p>'+(c.attack?'威力 '+c.damage+' / ':'')+(c.hpCost?'最大HP '+c.hpCost+' 消費 / ':'MP '+c.mp+' / ')+'射程 '+c.range+' / 範囲 '+c.tiles+'マス</p>'+learnRecovery(c,n):'<p>現在は発動不可</p>');
 const close=document.createElement('button');close.type='button';close.className='primary';close.textContent='閉じる';close.onclick=()=>d.close();
 d.append(heading,content,close);d.addEventListener('close',()=>d.remove(),{once:true});
 document.body.append(d);d.showModal();
}
