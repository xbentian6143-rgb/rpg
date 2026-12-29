/* Guild feature introductions and on-demand help. No progression or reward writes. */
window.GiftaleGuildOnboarding=(()=>{
'use strict';
const keys=['ranking','sparring'];
const recorded=r=>r===true||!!(r&&typeof r==='object'&&Number(r.count)>0);
const reached=(c,k)=>recorded(c?.records?.[k==='ranking'?'phantom-maze':'union-sanctuary']);
const seen=(c,group,key)=>c?.guildOnboardingV2?.[group]?.[key]===true||
 (group==='intro'&&key==='ranking'&&c?.featureAnnouncementsV1?.seen?.ranking===true);
const canIntro=(c,companions,place)=>companions>=2&&['home','dungeon'].includes(place)
 ?keys.find(k=>reached(c,k)&&!seen(c,'intro',k))||null:null;
function mark(character,group,key){
 if(character!==p||seen(character,group,key))return;
 const state=character.guildOnboardingV2??={};
 (state[group]??={})[key]=true;
 try{save()}catch(e){console.warn('Guild guide metadata could not be saved',e)}
}
let timer=null,coach=null;
const text={
 ranking:{
  title:'三人の冒険の足跡',icon:'🏆',intro:'三人での冒険も、ここまで進みました。ギルドランキングで、自分たちの旅団の活躍を見てみましょう！',action:'ギルドランキングを見にいく',
  helpTitle:'ギルドランキングとは？',help:'<ul class="guild-help-list"><li>冒険の実績がギルドポイントになります。</li><li>ストーリーや塔の踏破、レベルなどに応じてポイントを獲得し、合計で旅団の順位が決まります。</li><li>他の旅団の実績やポイントの内訳も確認できます。</li></ul>'
 },
 sparring:{
  title:'他の旅団と腕を磨こう！',icon:'⚔️',intro:'三人での戦いにも慣れてきましたね。他の旅団の拠点を訪れ、模擬戦を通じて魔法や戦い方を学びましょう！',action:'他の旅団の拠点を見にいく'
 }
};
function modal({title,icon,body,action='閉じる',secondary=false,onAction=()=>{},onClose=()=>{}}){
 const d=document.createElement('dialog');d.className='engagement-dialog feature-dialog guild-onboarding-dialog';d.setAttribute('aria-label',title);
 d.innerHTML=(icon?'<span class="feature-symbol" aria-hidden="true">'+icon+'</span>':'')+'<h2>'+title+'</h2><div class="engagement-copy">'+body+'</div><div class="engagement-actions"><button type="button" class="engagement-primary" data-go>'+action+'</button>'+(secondary?'<button type="button" class="engagement-dismiss" data-later>あとで見る</button>':'')+'</div>';
 d.querySelector('[data-go]').onclick=()=>{d.close();d.remove();onAction()};
 d.querySelector('[data-later]')?.addEventListener('click',()=>d.close());
 d.addEventListener('close',()=>{d.remove();onClose();schedule()},{once:true});
 document.body.append(d);try{d.showModal()}catch{d.remove();return null}return d;
}
function introModal(key,onAction){
 const o=text[key];if(!o)return null;
 return modal({title:o.title,icon:o.icon,body:'<p>'+o.intro+'</p>',action:o.action,secondary:true,onAction});
}
function clearCoach(){
 if(!coach)return;const c=coach;coach=null;c.target.classList.remove('guild-guide-highlight');c.bubble.remove();
 document.removeEventListener('click',c.click,true);window.removeEventListener('resize',c.position);window.removeEventListener('scroll',c.position,true);
}
function makeCoach(root,target,copy){
 clearCoach();if(!target||!target.isConnected||target.disabled)return false;
 target.scrollIntoView({block:'center',inline:'nearest'});
 const bubble=document.createElement('aside');bubble.className='guild-guide-bubble';bubble.setAttribute('role','status');
 bubble.innerHTML='<p>'+copy+'</p><button type="button" data-guide-close>閉じる</button>';root.append(bubble);
 target.classList.add('guild-guide-highlight');
 function position(){
  if(!target.isConnected||!bubble.isConnected){clearCoach();return}
  const r=target.getBoundingClientRect(),w=window.innerWidth,h=window.innerHeight;
  const left=Math.max(8,Math.min(w-bubble.offsetWidth-8,r.left+r.width/2-bubble.offsetWidth/2));
  const top=r.top>bubble.offsetHeight+12?r.top-bubble.offsetHeight-8:r.bottom+8;
  bubble.style.left=left+'px';bubble.style.top=Math.max(8,Math.min(h-bubble.offsetHeight-8,top))+'px';
 }
 function click(e){const b=e.target.closest('button');if(b&&!bubble.contains(b)){clearCoach();schedule()}}
 bubble.querySelector('[data-guide-close]').onclick=()=>{clearCoach();schedule()};
 coach={root,target,bubble,position,click};document.addEventListener('click',click,true);window.addEventListener('resize',position);window.addEventListener('scroll',position,true);position();return true;
}
function schedule(){clearTimeout(timer);timer=setTimeout(check,350)}
function safe(){
 return !!p&&p.giftaleIntro==='done'&&!giftaleReading&&!giftaleRestorePending()&&!giftaleResetting&&!giftalePlayPaused&&!giftaleCloudConflict&&!giftaleFlowActive&&!guideOpen&&!guideQueue.length&&!storeBusy&&!friendBusy&&!p.returnMap?.pending&&!p.returnMap?.result&&!p.returnMap?.memory&&document.visibilityState==='visible'&&!document.querySelector('dialog[open]');
}
function check(){
 timer=null;
 if(coach){if(coach.target.isConnected&&coach.bubble.isConnected)return false;clearCoach()}
 if(!safe())return false;
 const character=p,key=canIntro(character,roster().length,screen);if(!key)return false;
 if(key==='sparring'&&!window.GiftaleSparring?.unlocked())return false;
 const d=introModal(key,async()=>{
  if(p!==character)return;
  if(key==='ranking'){
   if(screen!=='home')await go('home');
   if(p===character&&screen==='home')makeCoach(document.body,document.querySelector('.home-guild-ranking'),'「ギルド」を押してギルドランキングを見てみましょう。');
  }else if(['home','dungeon'].includes(screen))giftaleGuildRanking.open(false,'sparring');
 });
 if(!d)return false;mark(character,'intro',key);return true;
}
function rankingHelp(rankingDialog,force=false){
 if(!rankingDialog?.open||(!force&&seen(p,'help','ranking')))return false;
 if(document.querySelector('.guild-onboarding-dialog[open]'))return false;
 const character=p,o=text.ranking;
 const d=modal({title:o.helpTitle,icon:o.icon,body:o.help,onClose:()=>{if(p===character)rankingPaint(rankingDialog)}});
 if(!d)return false;mark(character,'help','ranking');return true;
}
function rankingOpen(d,visitGuide=false){
 clearCoach();if(visitGuide)d.dataset.guildVisitGuide='pending';
 if(!rankingHelp(d))rankingPaint(d);
 d.addEventListener('close',()=>{if(coach?.root===d)clearCoach()},{once:true});
}
function rankingPaint(d){
 if(!d?.open||d.dataset.guildVisitGuide!=='pending'||document.querySelector('.guild-onboarding-dialog[open]'))return;
 const target=d.querySelector('.gr-list [data-spar-visit]');
 if(!target)return;
 if(makeCoach(d,target,'拠点訪問・模擬戦はギルドランキング画面から行えます。'))delete d.dataset.guildVisitGuide;
}
function locked(){modal({title:'拠点訪問・模擬戦',icon:'🔒',body:'<p>ストーリー2-3をクリアし、3人目の仲間が加わると解放されます。</p>'})}
function needsVisitHelp(){return !seen(p,'help','sparring')}
function markVisitHelp(){mark(p,'help','sparring')}
document.addEventListener('close',schedule,true);document.addEventListener('visibilitychange',schedule);window.addEventListener('load',schedule,{once:true});
return {recorded,reached,seen,canIntro,schedule,rankingHelp,rankingOpen,rankingPaint,locked,needsVisitHelp,markVisitHelp};
})();
