// A stage number is present only on a first-clear story result. Match
// endgameAvailable: the first chapter finale, then the harbor lighthouse.
function giftaleTowerUnlockMode(stage){
 return stage===2?'solo':stage===4?'party':null;
}
function giftaleTowerUnlockMarkup(mode,reading=false){
 const party=mode==='party',name=party?'共闘':'ソロ';
 const art=party?'港の灯台を背に、三人の冒険者が塔を見上げる。':'夕暮れの街を抜け、一人の冒険者が塔を見上げる。';
 const route='探索の「塔・'+name+'」から、';
 const intro=party?route+'主人公を含む三人で挑めます。':route+'主人公一人で挑めます。';
 const invite=party?
  '<p>いつもの仲間やギルドの冒険者（NPC）に加え、<strong>ほかのプレイヤーが育てた冒険者</strong>も誘えます。</p>'+
  '<p>属性や得意な魔法の違いを活かして、新しい戦い方を見つけましょう！</p>'+
  '<p class="tower-note">Google連携でフレンドも、フレンド登録していない冒険者も誘えます。相手がログインしていなくても遊べます。</p>':
  '<p>頼りになるのは、自分の才能と魔法。どこまで登れるか、腕を試してみましょう！</p>';
 return '<canvas class="tower-art" width="320" height="116" role="img" aria-label="'+art+'"></canvas>'+
  '<div class="tower-content"><div class="tower-kicker">新コンテンツ解放</div>'+
  '<h2 id="tower-unlock-heading" tabindex="-1">無限の塔・'+name+'</h2>'+
  '<p>'+intro+'</p>'+invite+
  '<div class="tower-floors"><b>全100階</b><b>10階ごとにボス</b></div>'+
  '<p class="tower-loot">一部のボスを初めて倒すと、装備やオーラを獲得できます。</p>'+
  (reading?'<p class="tower-note">塔にはあとから挑めます。今は物語を進めましょう。</p>':'')+'</div>'+
  '<div class="tower-actions"><button class="primary" data-result-close>'+(reading?'冒険を続ける':'探索に戻る')+'</button></div>';
}
function giftaleTowerUnlockDialog(d,mode,finish,readerHTML){
 d.className='guide-dialog tower-unlock';
 d.setAttribute('aria-labelledby','tower-unlock-heading');
 d.innerHTML=readerHTML||giftaleTowerUnlockMarkup(mode);
 d.querySelector('[data-result-close]').addEventListener('click',()=>{if(d.open)finish()});
 const canvas=d.querySelector('.tower-art');
 if(canvas?.getContext)giftaleTowerUnlockArt(canvas,mode);
 if(d.open){
  d.querySelector('#tower-unlock-heading')?.focus({preventScroll:true});
  d.scrollTop=0;
 }
}
