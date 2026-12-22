 // The first chapter already has a departure scene. The third opens with the
 // guide contract, and the fifth shares its purpose with the approach to 5-1.
 // Keep a chapter's lead attached to its first quest until that quest is cleared.
 function approach(id){
  const text=R.before(id);
  if(id===3||id===9)return chapterStories[id/3]+'\n'+text;
  if(id===12)return [chapterStories[4],...text.split('\n').slice(1)].join('\n');
  return text;
 }
 function complete(ch){
  if(!Number.isInteger(ch)||ch<1||ch>chapterStarts.length)return false;
  const start=chapterStarts[ch-1];
  return [start,start+1,start+2].every(R.passed);
 }
 function albumEntry(ch){
  const unlocked=complete(ch);
  return panel('<div class="album-entry'+(unlocked?' ready':'')+'">'+
   '<svg viewBox="0 0 24 20" width="24" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 5Q8 1 2 3V17Q8 15 12 18Q16 15 22 17V3Q16 1 12 5V18"/><path d="M5 7L9 8M5 11L9 12M15 8L19 7M15 12L19 11"/></svg>'+
   '<strong>ストーリー回想</strong></div>'+
   (unlocked?btn('読み返す','giftaleRoadBook.albumOpen('+ch+')'):'<p class="muted">章クリアで解放</p>'));
 }
 // An old save can resume directly on the former chapter introduction screen.
 // Do not strand it or make its recruitment checkpoint depend on the archive.
 function chapter(ch){
  const recruit=pendingRecruit()===ch;
  return '<article class="map-chapter chapter-story"><small>第'+chapterNumbers[ch-1]+'章</small><h2>'+chapterTitles[ch-1]+'</h2>'+
   partyPic(ch,chapterSize(chapterStarts[ch-1]))+'<div class="map-note">'+
   (recruit?btn(ch===3?'案内人を探す':'ギルドに立ち寄る','giftaleRoadBook.guild()'):
    complete(ch)?albumEntry(ch):prose(chapterStories[ch-1]))+
   '<button class="map-main" onclick="go(\'dungeon\')">探索を続ける</button></div></article>';
 }
 const albumTitles=[
  '最初の印','ひとりの帰り道','「見てたよ！」',
  '最後の一段','帰りを照らす灯り','街道をゆく荷馬車',
  '三人の力','風に舞う絵葉書','巡礼の歌声',
  '灯りのない街','壁画に残る暮らし','消えた魔法灯',
  '流れ星の先へ','いち、にの、さん！','世界樹の結晶'
 ];
 function sceneArt(id){
  return '<div class="map-land album-scene" data-scene="'+id+'" style="--scene:'+id+'" role="img" aria-label="'+esc(albumTitles[id])+'"></div>';
 }
 // These pages are projections of completed events. No battle, reward,
 // recruitment, awakening or story-transition commands run during a replay.
 function albumPages(ch){
  if(!complete(ch))return [];
  const pages=[],hero=R.who(0),a=R.who(1),g=R.who(2),m=p.returnMap||{};
  const draw=(place,count=3)=>()=>partyPic(place,count);
  const guildPic=count=>()=>hall(R.party().slice(0,count));
  const page=(title,art,text,caption='旅の記憶')=>pages.push({title,art,caption,html:prose(text)});
  const before=id=>page(label(id),draw(ch,chapterSize(id)),approach(id),'挑戦前');
  const after=id=>page(albumTitles[id],()=>sceneArt(id),R.after(id),label(id)+'　攻略後');
  const travel=id=>{before(id);after(id)};
  const elem=key=>giftaleIcons.name(key);
  const meet=(chapter,index)=>{
   const c=roster()[index];
   if(!c)return;
   // Reconstruct what this recruit knew at the guild without updating their save.
   const recruit=JSON.parse(JSON.stringify(c));
   if(recruit.journeyRole==='apprentice')recruit.secondAwakened=false;
   const learning=giftaleCompanionBook(recruit.seed,recruit);
   giftaleCompanionProgress(recruit,learning,Math.max(2,recruit.joined||2));
   const lines=giftaleRecruitLines(index,recruit,{learning});
   const talk=lines.map(([i,line])=>R.who(i+1)+'「'+line+'」').join('\n');
   page(chapter===1?'ふたりの旅':'聖域までの約束',guildPic(index+2),talk,'冒険者ギルド');
  };
  if(ch===1){
   const first=p.learning?.renewalPrimary;
   page('街の門をくぐって',draw(6,1),chapterStories[0]+
    (first?'\n初めて使えたのは、'+elem(first)+'の魔法。草原でスライムを退けた。':'')+
    '\n朝一番の鐘が鳴る。ギルドの掲示板のいちばん下に、依頼書が一枚。','旅立ち');
   before(0);
   const second=giftaleSecondSpell(p);
   if(second)page('もう一つの才能',draw(1,1),'ゴーレムの障壁に行く手を阻まれたとき、あなたの中で'+elem(second.core)+'の魔法が目を覚ました。\n「'+learnName(second,p.learning)+'」が、障壁を突き破った。','草原の洞窟');
   after(0);travel(1);
   page('掲示板の前で',guildPic(2),'「炎の遺跡　調査員２名募集」\n掲示板の前で、三人の旅人が同じ紙をのぞき込んでいた。\n「誰かに声をかけて誘ってみるか」','冒険者ギルド');
   meet(1,0);travel(2);
  }else if(ch===2){
   travel(3);travel(4);travel(5);
  }else if(ch===3){
   page('三人目を探そう',guildPic(2),'受付係「魔物のせいで、巡礼の人たちが聖域へ行けずにいます」\n「この依頼は三人以上で。途中の双星の砦は、三人で同時に魔力を込めないと門が開かないんです」\n'+a+'「それなら、聖域までの道を知ってる人に案内を頼もうよ！」','冒険者ギルド');
   meet(3,1);travel(6);
   if(m.guess?.length===2)page('二つ折りの紙',draw(3),'その夜、三人は砦の見張り台で魔法書を広げていた。\n'+a+'「ふたりとも、二つの属性を使えるんだよね。私もいつか、もう一つ……」\n「もし私が二つ目の属性に目覚めるとしたら、なんだと思う？」\nあなたは「'+elem(m.guess[0])+'」と書いた。'+a+'は二枚の紙を魔法書に挟んだ。\n「何が出ても、いちばんに、ふたりに見せるね」','砦の見張り台');
   travel(7);travel(8);
   page('次は、どこへ？',draw(3),g+'は荷物をまとめ、帰り支度を始めた。\n'+hero+'「……行きたいところがあるって言ってたよね？」\n'+g+'「あの絵葉書の街？　白銀の都のこと？」\n'+hero+'「うん。次は、三人でそこへ行こうよ」\n'+a+'「賛成！　せっかく息も合ってきたんだし、これからも一緒に冒険しようよ！」\n'+g+'「……私も、ふたりともっと旅をしたかったんだ。これからも、よろしくね」','峠の分かれ道');
   page('三人のリーダー',draw(3),g+'が正式に旅の仲間になった。\n'+g+'「パーティのリーダーも決めておこうか」\n'+a+'「それなら、もう決まってるよね？」\n二人は自然とあなたの方を向いた。\n'+g+'「道案内なら私に任せて。でも、三人の力をどう合わせるかは、あなたに任せたいな」\n'+a+'「魔法の改良も、一緒に考えてくれる？」','峠の分かれ道');
  }else if(ch===4){
   travel(9);travel(10);
   if(p.companion?.secondAwakened&&m.awakenedHere){
    const second=p.companion.palaceSpell?.core||giftaleCompanionBook(p.companion.seed,p.companion).renewalSecondary;
    page('見てたよ',draw(4),a+'の手から、初めて'+elem(second)+'の魔法が放たれた。\n'+a+'「ねえ、今の見た！？」\n'+hero+'「うん、いちばん近くで」\n'+R.answer(second),'星空の下');
   }
   travel(11);
   page('都にもう一度、灯りを',draw(4),a+'「……港の灯台、覚えてる？」\n「あのとき、灯りを見つけて、たくさんの船が帰ってきたよね」\n「この街にも、帰ってきたい人がいるかもしれない」\n'+hero+'「だったら、もう一度灯そう。三人で」','忘れられた王宮');
  }else{
   travel(12);
   if(p.companion?.starSpell)page('新しい魔法',draw(5),a+'は、'+elem(p.companion.starSpell.core)+'の力を別の形で使えるようになった。',D[12][0]);
   travel(13);travel(14);
   page('よみがえる灯り',draw(7),a+'「すごい……。こんなに暖かい光なんだ」\n'+g+'「これで、あの街に灯りをともせる。早く帰ろう！」\n三人は世界樹の結晶を魔法灯に納め、そっと手をかざした。色とりどりの光が結晶の中で重なる。\n一軒、また一軒。窓に灯りがともり、夕暮れの坂が黄金色に輝いていく。\n'+g+'は絵葉書を取り出し、目の前の景色と見比べた。\n「……おばあちゃんが見ていた景色だ」\n「ふたりと冒険できて、本当によかった」','白銀の都');
   page('帰り道',draw(8,0),'数日後。白銀の都へ続く坂道を、一台の荷車が上っていた。その後ろから、もう一台。\n胸に灯りを取り戻した白銀の巨人が、ゆっくりと立ち上がり、門を開けた。\n'+a+'「……ねえ、見て」\n「人が、白銀の都に帰ってきたよ」','白銀の都');
   page('あの日の石',draw(6),'「待って、靴に石が入った！」\nあなたが肩を貸し、'+g+'が靴を預かる。'+a+'が片足で跳ねるたびに、三人で笑った。\n門の脇の石に、子どもがふたり。\n「いいなあ。ぼくも、あんな仲間と冒険したいな」\n何度もあの石の上から見た景色を、今日は、こっち側から見ている。\n門番「おかえり、冒険者さん」\n「ただいま」','夕暮れの門');
   page('三人の二つ名',guildPic(3),'「今日から三人とも、一人前の冒険者です。皆さんの噂、届いていますよ」','冒険者ギルド');
   if(m.honors?.length)pages.at(-1).html+=honorList();
   page('三人の名前で',draw(6),'掲示板のいちばん下。初めての依頼書があった場所に目をやる。\n「お待ちください。今日の依頼は、こちらに」\n受付が封筒を差し出した。\n「……誰宛てに？」\n「あなたたち三人宛てに、です」','はじまりの街');
   page('新たな旅の始まり',guildPic(3),'あなたの活躍は、各地で語られるようになった。\n冒険者ギルドには、あなたを指名する依頼が少しずつ届き始めている。\nこれまでの旅で見つけた、自分だけの才能。\nその才能を何のために使い、どのような人生を歩むのか。\nあなたの物語は、まだ始まったばかり。','第一部　完');
  }
  return pages;
 }
 function albumOpen(ch){
  if(!['dungeon','story'].includes(screen)||guideOpen||!complete(ch)||giftaleResetting||document.querySelector('dialog[open]'))return;
  const pages=albumPages(ch),d=document.createElement('dialog');
  if(!pages.length)return;
  const chapterName='第'+chapterNumbers[ch-1]+'章　'+chapterTitles[ch-1];
  d.className='map-dialog story-album';d.setAttribute('aria-label','ストーリー回想　'+chapterName);
  d.innerHTML='<div class="album-bar"><b>'+chapterName+'</b><button data-leave>閉じる</button></div>'+
   '<article aria-live="polite" tabindex="-1"></article>'+
   '<footer><button data-prev>前へ</button><label><span data-count></span><select aria-label="場面を選ぶ">'+
   pages.map((x,i)=>'<option value="'+i+'">'+(i+1)+'　'+esc(x.title)+'</option>').join('')+
   '</select></label><button class="map-main" data-next>次へ</button></footer>';
  const get=q=>d.querySelector(q),article=get('article'),selector=get('select');
  let index=0;
  function draw(i){
   if(!Number.isInteger(i)||!pages[i])return;
   index=i;selector.selectedIndex=i;
   const page=pages[i];
   article.innerHTML='<header><small>'+esc(page.caption)+'</small><h2>'+esc(page.title)+'</h2></header>'+
    page.art()+'<div class="map-note">'+page.html+'</div>';
   get('[data-count]').textContent=(index+1)+' / '+pages.length+'　▾';
   get('[data-prev]').disabled=!index;
   get('[data-next]').textContent=index===pages.length-1?'読み終える':'次へ';
   paint(article);
   article.scrollTop=0;
   article.focus({preventScroll:true});
  }
  get('[data-prev]').onclick=()=>draw(index-1);
  get('[data-next]').onclick=()=>index===pages.length-1?d.close():draw(index+1);
  get('[data-leave]').onclick=()=>d.close();
  selector.onchange=()=>draw(selector.selectedIndex);
  d.addEventListener('keydown',e=>{
   if(e.target===selector)return;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();draw(index+(e.key==='ArrowLeft'?-1:1))}
  });
  guideOpen=true;d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()},{once:true});
  document.body.append(d);d.showModal();draw(0);
 }
