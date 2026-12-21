// A single scene area for the route, the guild and the trip home.
const giftaleRoadBook=(()=>{
 const R=giftaleRoadStory;
 // Keep each light over the owner of that magic, even when the party is incomplete.
 const stageOrder=people=>people.length===3?[people[1],people[0],people[2]]:people;
 const prose=s=>s.split('\n').map(x=>'<p>'+esc(x)+'</p>').join('');
 const label=(i)=>Math.floor(i/3)+1+'-'+(1+i%3)+'　'+D[i][0];
 const partyPic=(ch,count=3,focus=-1)=>{
  const people=stageOrder(R.party().slice(0,count));
  const watchman=ch===8?'<span class="map-watchman">'+monsterArt('白銀の巨人')+'</span>':'';
  return '<div class="map-land" aria-hidden="true"><canvas width="320" height="116" data-land="'+ch+'"></canvas>'+watchman+'<div class="map-party">'+
   people.map((c,j)=>'<span class="'+(focus>=0&&focus!==(people.length===3?[1,0,2][j]:j)?'map-far':'')+'">'+avatarSVG(c.appearance,true)+'</span>').join('')+'</div></div>';
 };
 function hall(people){
  return '<div class="map-land map-hall" aria-hidden="true"><canvas width="320" height="116" data-guild></canvas><div class="map-party">'+
   people.map(c=>'<span>'+avatarSVG(c.appearance,true)+'</span>').join('')+'</div></div>';
 }
 function paint(el){
  for(const canvas of el.querySelectorAll('canvas[data-guild]'))giftaleGuildHall(canvas);
  for(const canvas of el.querySelectorAll('canvas[data-land]')){
   const place=+canvas.dataset.land;
   if(place===7){
    const party=stageOrder(p.returnMap?.honors||giftaleRoadHonors());
    giftaleCityWaking(canvas,party.map(c=>c.cores.map(k=>giftaleIcons.color(k))));
   }else giftaleRoadLandscape(canvas,place);
  }
 }
 function stage(stageId){
  return '<div class="map-station"><small>第'+chapterNumbers[Math.floor(stageId/3)]+'章　'+chapterTitles[Math.floor(stageId/3)]+'</small><h3>'+esc(label(stageId))+'</h3>'+prose(R.before(stageId))+'</div>';
 }
 function journey(){
  const m=p.returnMap;
  if(partyManagementUnlocked())return '<section class="map-trail map-guild">'+partyPic(6)+'<div class="map-note"><small>冒険者ギルド</small><h3>三人の名前で</h3><div class="map-pair"><button onclick="giftaleRoadBook.open(\'honors\')">三人の二つ名</button><button onclick="giftaleRoadBook.open(\'inbox\')">指名依頼'+(m?.mailRead?'':'　3通')+'</button></div></div></section>';
  const recruit=pendingRecruit();
  if(recruit){
   const early=recruit===1;
   return '<section class="map-trail">'+partyPic(recruit,early?1:2)+'<div class="map-note"><small>'+(early?'群れの森　帰り道':'冒険者ギルド')+'</small><h3>'+(early?'ひとりの帰り道':'ふたりへの依頼')+'</h3>'+
    prose(R.after(early?1:5))+
    '<button class="map-main" onclick="giftaleRoadBook.guild()">'+(early?'ギルドに立ち寄る':'次の依頼を聞く')+'</button></div></section>';
  }
  const next=D.slice(0,15).findIndex((d,i)=>!R.passed(i)&&chapterAvailable(i)&&roster().length>=chapterSize(i)-1);
  if(next<=0)return '';
  return '<section class="map-trail">'+partyPic(Math.floor(next/3)+1,chapterSize(next))+'<div class="map-note">'+stage(next)+
   '<button class="map-main" onclick="start('+next+')" '+(p.learningDeck.length?'':'disabled')+'>'+esc(D[next][0])+'へ</button></div></section>';
 }
 function guild(){
  const ch=pendingRecruit();if(!ch)return;
  // Both requests precede picking a companion, even when rewards are queued.
  const page=ch===1?'guild':'guild3';
  R.state().pending=page;save();
  if(guideOpen)guideQueue.unshift(['冒険者ギルド',{roadPage:page}]);
  else R.remember();
 }
 function choose(ch){
  if(ch!==pendingRecruit())return;
  storyChapter=ch;(p.storyRead??={})[ch]=true;recruitChapter=ch;
  p.guideSeen??={};p.guideSeen.dex=true;screen='dex';save();render();document.getElementById('app').scrollTop=0;
 }
 function chapter(ch){
  const i=chapterStarts[ch-1],entry=pendingRecruit()===ch;
  const history=[];
  for(let id=i;id<i+3;id++){
   if(!R.passed(id))continue;
   history.push('<section class="map-recollection"><h3>'+esc(label(id))+'</h3>'+(ch>1?prose(R.before(id)):'')+prose(R.after(id))+'</section>');
  }
  if(ch===3&&R.passed(8))history.push('<div class="map-recollection">'+prose('案内の契約を終えた'+R.who(2)+'が、旅の仲間になった。次の行き先は、絵葉書の街、白銀の都だ。')+'</div>');
  if(ch===5&&R.passed(14))history.push('<div class="map-recollection">'+prose('三人は世界樹の結晶を魔法灯に納め、魔力を重ねた。白銀の都に、再び灯りがともった。')+'</div>');
  const act=entry?'<button class="map-main" onclick="giftaleRoadBook.guild()">'+(ch===3?'依頼を確認する':'ギルドに立ち寄る')+'</button>':'';
  return '<article class="map-chapter chapter-story"><small>第'+chapterNumbers[ch-1]+'章</small><h2>'+chapterTitles[ch-1]+'</h2>'+partyPic(ch,chapterSize(i))+
   '<div class="map-note">'+prose(chapterStories[ch-1])+history.join('')+
   (ch===4&&p.companion?.secondAwakened?'<button onclick="giftaleRoadBook.recall()">仲間の目覚めを見返す</button>':'')+
   (act||'<button class="map-main" onclick="go(\'dungeon\')">探索を続ける</button>')+'</div></article>';
 }
 function recall(){
  const a=p.companion;
  if(guideOpen||!a?.secondAwakened)return;
  R.state().memory={recall:true};save();
  queueGuide('星空の下で',{awakening:true,onFinish(){delete R.state().memory;save()},ally:companionBuild(a.seed,p.level),allyName:a.name,allyAvatar:a.appearance,recallAlly:true});
 }
 function open(page){
  if(guideOpen||!partyManagementUnlocked())return;
  R.state().memory={roadPage:page,active:page};save();
  queueGuide('三人の名前で',{roadPage:page,replay:true});
 }
 function honorList(){
  const h=p.returnMap?.honors||giftaleRoadHonors();
  return '<div class="map-honors">'+h.map(c=>'<div class="map-honor"><span>'+avatarSVG(c.appearance,true)+'</span><div><small>'+esc(c.name)+'　'+c.cores.map(k=>'<span style="color:'+giftaleIcons.color(k)+'">'+esc(giftaleIcons.name(k))+'</span>').join(' × ')+'</small><h3>'+esc(c.title)+'</h3><p>「'+esc(c.line==='行きと帰り、両方の道を描いてくれるんだ。'?giftaleHarborLine:c.line)+'」</p></div></div>').join('')+'</div>';
 }
 function dialog(d,body){
  const m=R.state(),hero=R.who(0),a=R.who(1),g=R.who(2),live=!body.replay;
  const reading=typeof giftaleReading!=='undefined'&&giftaleReading;
  let active=body.active||body.roadPage,step=m.letterIndex??0,swapping=false,swapped=false,openBook=false;
  if(active==='letter'&&![0,1,2].includes(step)){step=0;active='inbox'}
  const ending=['summit','relight','caravan','gate','honors','address','inbox','letter'].includes(active);
  guideOpen=true;giftaleAudio.scene(ending?'ending':'story');
  d.className='map-dialog';d.setAttribute('aria-labelledby','map-title');
  function finish(advance=true){
   if(!d.open)return;
   if(live&&advance)delete m.pending;
   if(!live)delete m.memory;
   delete m.letterIndex;
   save();d.close();
  }
  function move(where){
   active=where;
   if(where!=='letter')delete m.letterIndex;
   if(live)m.pending=where;
   else m.memory={roadPage:body.roadPage,active:where};
   save();
   draw();
  }
  const decision=['返事を保留中','引き受けた','断った'];
  function draw(){
   let top='',title='',html='',actions=[],place=0,focus=-1;
   const button=(title,fn,main=true)=>actions.push({title,fn,main});
   const next=(title,where)=>button(title,()=>where?move(where):finish());
   let artwork='';
   switch(active){
    case 'guild3':
     top='冒険者ギルド';title='三人目を探そう';
     artwork=hall(R.party().slice(0,2));
     html='<p class="map-request">「共闘の聖域　巡礼路の魔物退治」</p>'+
      prose('受付係「魔物のせいで、巡礼の人たちが聖域へ行けずにいます」\n「この依頼は三人以上で。途中の双星の砦は、三人で同時に魔力を込めないと門が開かないんです」\n'+a+'「それなら、聖域までの道を知ってる人に案内を頼もうよ！」');
     button('案内人を探す',()=>{
      if(!d.open)return;
      if(!reading){delete m.pending;choose(3)}
      finish();
     });break;
    case 'guild':
     top='冒険者ギルド';title='掲示板の前で';
     artwork=hall(companionCandidates());
     html='<p class="map-request">「炎の遺跡　調査員２名募集」</p>'+prose('掲示板の前で、三人の旅人が同じ紙をのぞき込んでいた。')+'<p class="map-thought">「誰かに声をかけて誘ってみるか」</p>';
     button('声をかける相手を選ぶ',()=>{
      if(!d.open)return;
      if(!reading){delete m.pending;choose(1)}
      finish();
     });break;
    case 'guess':{
     top='第三章　砦の見張り台';title='二つ折りの紙';focus=1;
     html=prose('その夜、三人は砦の見張り台で魔法書を広げていた。\n'+a+'「ふたりとも、二つの属性を使えるんだよね。私もいつか、もう一つ……」\nそう言って、'+a+'は紙を二枚ちぎり、ふたりに差し出した。\n「もし私が2属性めに目覚めるとしたら、なんだと思う？　ふたりとも、紙に書いて。答え合わせはその日にしよう！」')+
       '<div class="map-guess">'+R.guesses().map(k=>'<button data-guess="'+k+'">'+giftaleIcons.icon(k)+esc(giftaleIcons.name(k))+'</button>').join('')+'</div><small>予想で属性は変わりません。</small>';
     break;
    }
    case 'folded':
     top='第三章　砦の見張り台';title='いつか、その日に';place=3;focus=1;
     html=prose('あなたは「'+giftaleIcons.name(m.guess[0])+'」と書いた。'+a+'は二枚の紙を魔法書に挟んだ。\n「何が出ても、いちばんに、ふたりに見せるね」');
     next('夜が明けるまで休む');break;
    case 'invite':
     top='第三章　峠の分かれ道';title='次は、どこへ？';place=3;focus=2;
     html=prose(g+'は荷物をまとめ、帰り支度を始めた。\n'+hero+'「……行きたいところがあるって言ってたよね？」\n'+g+'「あの絵葉書の街？　白銀の都のこと？」');
     next('うん。次は、三人でそこへ行こうよ','joined');break;
    case 'joined':
     top='第三章　峠の分かれ道';title='旅の仲間';place=3;
     html=prose(a+'「賛成！　せっかく息も合ってきたんだし、これからも一緒に冒険しようよ！」\n'+g+'「……私も、ふたりともっと旅をしたかったんだ。これからも、よろしくね」')+'<p class="map-gold">'+esc(g)+'が、正式に旅の仲間になった。</p>';
     next('これからの戦い方を話す','leader');break;
    case 'leader':
     top='第三章　峠の分かれ道';title='三人のリーダー';place=3;
     html=prose(g+'「パーティのリーダーも決めておこうか」\n'+a+'「それなら、もう決まってるよね？」\n二人は自然とあなたの方を向いた。\n'+g+'「道案内なら私に任せて。でも、三人の力をどう合わせるかは、あなたに任せたいな」\n'+a+'「うん。私たちの得意なことも、よく分かってくれてるしね！　魔法の改良も、一緒に考えてくれる？」')+'<p class="map-gold map-leader">仲間の魔法を改良できるように！</p>';
     if(p.companion)button('魔法書へ',()=>{
      if(!d.open)return;
      if(reading){move('leaderBook');return}
      // Finish the checkpoint before the book checks permission to tune.
      openBook=true;finish();
     });
     button('白銀の都を目指す',()=>finish(),!p.companion);break;
    case 'leaderBook':{
     // The story-only reader uses its temporary party. Never enter live management.
     if(!reading||!p.companion)return finish();
     top='第三章　装備中の魔法';title=a+'の魔法書';
     const build=companionBuild(p.companion.seed,p.level);
     html=prose('冒険では、魔法書の「改良」から仲間の魔法の威力や射程、消費MPなどを調整できます。')+
      '<div class="map-book-preview">'+build.learningDeck.map(id=>{
       const s=learningEffectiveSpell(build.learning,id);
       return '<div>'+giftaleIcons.icon(s.core)+esc(learnName(s,build.learning))+'</div>';
      }).join('')+'</div><small>物語と案内では、装備中の魔法を確認できます。</small>';
     next('白銀の都を目指す');break;
    }
    case 'lamp':case 'promise':case 'crystalQuest':
     top='第四章　忘れられた王宮';title='都にもう一度、灯りを';place=4;
     html=prose(a+'「……港の灯台、覚えてる？」\n「あのとき、灯りを見つけて、たくさんの船が帰ってきたよね」\n「この街にも、帰ってきたい人がいるかもしれない」\n'+hero+'「だったら、もう一度灯そう。三人で」');
     next('世界樹を目指す');break;
    case 'answer':{
     top='第四章　星空の下';title='見てたよ';place=4;focus=1;
     const member=p.companion,build=companionBuild(member.seed,p.level);
     const gift=giftaleSecondSpell(build),deck=giftaleManualDeck(member,build.learning);
     const canSwap=live&&!reading&&gift&&deck.length===6&&!deck.includes(gift.id);
     if(canSwap&&swapping){
      place=0;title='どの魔法と入れ替える？';
      html='<p class="map-gold">'+esc(learnName(gift,build.learning))+'を装備</p><small>外した魔法は、あとから魔法書で装備し直せます。</small>';
      deck.forEach((id,i)=>{
       const spell=learningEffectiveSpell(build.learning,id);
       button(esc(learnName(spell,build.learning)),()=>{
        if(!d.open||p.companion!==member||!swapping)return;
        // Only change the selected slot. Keep the answer pending across reloads.
        member.manualDeck=deck.map((old,j)=>i===j?gift.id:old);
        swapping=false;swapped=true;save();draw();
       },false);
      });
      button('入れ替えずに戻る',()=>{swapping=false;draw()},false);
      break;
     }
     html=prose(a+'「ねえ、今の見た！？」\n「うん、いちばん近くで」')+'<hr>'+prose(R.answer(gift?.core));
     if(canSwap)html+='<p class="map-gold">装備枠がいっぱいです。</p><small>「'+esc(learnName(gift,build.learning))+'」は、あとから魔法書でも装備できます。</small>';
     if(swapped&&gift)html+='<p class="map-gold">「'+esc(learnName(gift,build.learning))+'」を装備しました。</p>';
     button('三人で朝を迎える',()=>{if(m.afterAwakeQuest){delete m.afterAwakeQuest;move('crystalQuest')}else finish()});
     if(canSwap)button('今すぐ魔法を入れ替える',()=>{swapping=true;draw()},false);
     break;
    }
    case 'summit':
     top='第五章　世界樹の頂';title='世界樹の結晶';place=5;
     html=prose(a+'「すごい……。こんなに暖かい光なんだ」\n'+g+'「これで、あの街に灯りをともせる。早く帰ろう！」');
     next('白銀の都へ帰る','relight');break;
    case 'relight':
     top='第五章　白銀の都';title='よみがえる灯り';place=7;
     html=prose('三人は世界樹の結晶を魔法灯に納め、そっと手をかざした。\n色とりどりの光が結晶の中で重なる。\n一軒、また一軒。窓に灯りがともり、夕暮れの坂が黄金色に輝いていく。')+
      '<div class="map-postcard">'+prose(g+'は絵葉書を取り出し、目の前の景色と見比べた。\n「……おばあちゃんが見ていた景色だ」\n「ふたりと冒険できて、本当によかった」')+'</div>';
     next('都をあとにする','caravan');break;
    case 'caravan':
     top='第五章　白銀の都';title='帰り道';artwork=partyPic(8,0);
     html=prose('数日後。\n白銀の都へ続く坂道を、一台の荷車が上っていた。その後ろから、もう一台。\n胸に灯りを取り戻した白銀の巨人が、ゆっくりと立ち上がり、門を開けた。\n'+a+'「……ねえ、見て」\n「人が、白銀の都に帰ってきたよ」');
     next('はじまりの街へ帰る','gate');break;
    case 'gate':
     top='終幕　夕暮れの門';title='あの日の石';place=6;
     html=prose('「待って、靴に石が入った！」\nあなたが肩を貸し、'+g+'が靴を預かる。'+a+'が片足で跳ねるたびに、三人で笑った。')+'<hr>'+prose('門の脇の石に、子どもがふたり。\n「いいなあ。ぼくも、あんな仲間と冒険したいな」\n何度もあの石の上から見た景色を、今日は、こっち側から見ている。\n門番「おかえり、冒険者さん」');
     next('ただいま','honors');break;
    case 'honors':
     top='冒険者ギルド';title='三人の二つ名';
     html=prose('「今日から三人とも、一人前の冒険者です。皆さんの噂、届いていますよ」')+
      (reading?'<small>三人の属性に合わせた称号と目撃談の一例です。</small>':'')+honorList();
     if(live||body.roadPage==='summit')next('三人の名前で','address');else next('探索に戻る');break;
    case 'address':
     top='はじまりの街';title='三人の名前で';place=6;
     html=prose('掲示板のいちばん下。初めての依頼書があった場所に目をやる。\n「お待ちください。今日の依頼は、こちらに」\n受付が封筒を三通並べた。\n「……誰宛てに？」\n「あなたたち三人宛てに、です」')+
     '<p class="map-gold">第一部　完</p><small>'+(reading?'三人の物語は、次の依頼へと続きます。':'自由編成・高難度探索が解放されました。')+'</small>';
     next('三通の手紙を見る','inbox');break;
    case 'inbox':
     top='冒険者ギルド';title='指名依頼';
     html=prose('「さあ。次は、どこに行こうか」')+
      '<div class="map-lamps">'+R.letters().map((l,i)=>'<button data-letter="'+i+'"><strong>'+l.title+'</strong><span>'+l.from+'　／　'+(m.answers?.[i]!=null?decision[m.answers[i]]:m.mailRead?.[i]?'開封済み':'未開封')+'</span></button>').join('')+'</div><small>'+(reading?'選んだ返事は、この物語にだけ記録されます。':'試遊版では返事を選ぶところまで。探索からいつでも読み返せます。')+'</small>';
     next(reading?'旅の記録へ':'探索へ');break;
    case 'letter':{
     const l=R.letters()[step];top='差出人　'+l.from;title=l.title;
     html='<div class="map-paper"><small>'+esc((m.honors||giftaleRoadHonors()).map(x=>x.title).join('、'))+'へ</small>'+prose(l.letter)+'</div>'+(l.note?prose(l.note):'');
     if(m.answers?.[step]>0)html+='<p class="map-gold">'+decision[m.answers[step]]+'</p>';
     else html+='<div class="map-reply"><button data-reply="1">引き受ける</button><button data-reply="0">保留する</button><button data-reply="2">断る</button></div>';
     next('手紙の一覧へ','inbox');break;
    }
    default:return finish();
   }
   d.innerHTML='<header><small>'+esc(top)+'</small><h2 id="map-title">'+esc(title)+'</h2></header>'+
    (artwork||(place?partyPic(place,3,focus):''))+'<div class="map-note" aria-live="polite">'+html+'</div><footer>'+
    actions.map((x,i)=>'<button class="'+(x.main?'map-main':'')+'" data-action="'+i+'">'+x.title+'</button>').join('')+
    '</footer>';
   paint(d);d.scrollTop=0;
   if(d.open)d.focus({preventScroll:true});
   d.querySelectorAll('[data-action]').forEach(el=>el.onclick=()=>actions[+el.dataset.action].fn());
   d.querySelectorAll('[data-guess]').forEach(el=>el.onclick=()=>{R.fold(el.dataset.guess);move('folded')});
   d.querySelectorAll('[data-letter]').forEach(el=>el.onclick=()=>{step=m.letterIndex=+el.dataset.letter;(m.mailRead??={})[step]=true;move('letter')});
   d.querySelectorAll('[data-reply]').forEach(el=>el.onclick=()=>{(m.answers??={})[step]=+el.dataset.reply;move('inbox')});
  }
  d.addEventListener('cancel',e=>e.preventDefault());
  d.addEventListener('close',()=>{
   d.remove();guideOpen=false;giftaleAudio.scene(null);
   if(live&&m.pending==='awake')giftaleNotifyAllyAwakening(giftaleAllyAwakePending(),true);
   if(openBook&&renewalMagicManagement()){
    learnBookCore='all';learnBookQuery='';learnBookMode='deck';
    companionManageMagic(0);
   }else if(screen==='dungeon')render();
   showNextGuide();
  },{once:true});
  d.autofocus=true;draw();document.body.append(d);d.showModal();d.scrollTop=0;
 }
 return {paint,hall,journey,guild,chapter,recall,open,dialog,partyPic,prose};
})();
