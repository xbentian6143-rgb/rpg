// A reading copy of the same script and scenes. No battles, XP, inventory or account writes.
// Rebuild the cast from the bookmark on each spread so jumping back also undoes awakenings.
const giftaleReader=(()=>{
 const key='giftale-story-bookmark-1';
 const original=['light','outside','departure','cave',0,1,'guild','recruit1','meet1',2,3,4,5,'guild3','recruit3','meet3',6,'guess',7,8,'invite',9,10,'awake',11,'crystalQuest',12,13,14,'summit','end'];
 const sequence=['light','outside','battleGuide','departure','resistanceGuide','cave',0,'workshopGuide','tutorialDone','homeGuide',1,'guild','recruit1','meet1',2,'soloGuide',3,'talentGuide',4,5,'guild3','recruit3','meet3',6,'guess',7,'partyGuide',8,'invite',9,'auraGuide',10,'awake',11,'crystalQuest',12,13,14,'summit','end'];
 const position=page=>sequence.indexOf(page);
 const chapters=['light','departure',3,'guild3',9,12,'summit'];
 const atChapter=idx=>chapters.reduce((n,pg,k)=>idx>=position(pg)?k:n,0);
 const tutorialPages=['battleGuide','resistanceGuide','workshopGuide','tutorialDone','homeGuide','soloGuide','talentGuide','partyGuide','auraGuide'];
 const scenes=[...tutorialPages,'cave','guild','guild3','meet1','meet3','guess','invite','awake','crystalQuest','summit','inbox'];
 const clone=o=>JSON.parse(JSON.stringify(o));
 let book,app,rail,contents,ready=false,waiting=false;
 function load(){
  try{
   const b=JSON.parse(localStorage.getItem(key));
   if(b&&Number.isInteger(b.seed)){
    // Index-only bookmarks predate both guild scenes. Named ones survive insertions.
    const idx=b.page!==undefined?position(b.page==='lamp'?'crystalQuest':b.page):Number.isInteger(b.idx)?position(original[b.idx+(b.idx>=6?1:0)+(b.idx>=12?1:0)+(b.idx>=22?1:0)]):-1;
    if(sequence[idx]!==undefined)return {...b,idx};
   }
  }catch{}
  return {seed:p.learning.seed,idx:0,talentRules:4};
 }
 function save(){
  if(!ready)return;
  const m=p.returnMap||{};
  if(m.guess)book.guess=m.guess[0];
  if(m.answers)book.answers=m.answers;
  if(m.mailRead)book.mailRead=m.mailRead;
  book.page=sequence[book.idx];
  for(const k of ['pending','letterIndex','awakeStep','lightStep'])book[k]=m[k];
  try{localStorage.setItem(key,JSON.stringify(book))}
  catch{rail.querySelector('small').textContent='この画面でのみ有効'}
 }
 // Only the reading copy sees these records. A jump over a choice uses the first
 // candidate (or a default lamp), until the reader visits that choice themselves.
 function prepare(){
  const R=giftaleRoadStory,idx=book.idx;
  const past=page=>idx>position(page);
  const done=sequence.slice(0,idx).filter(pg=>typeof pg==='number');
  p.giftaleIntro='done';p.level=1+done.length;
  p.records=Object.fromEntries(done.map(id=>[dungeonIds[id],{read:true}]));
  p.learning=learningCreate(book.seed,false,3,book.talentRules??1,(book.talentRules??1)===4);learningAdvance(p.learning,p.level);
  p.learningDeck=p.learning.spells.slice(0,6).map(s=>s.id);
  if(idx===position(0))giftaleUnlockSecond(p);
  p.avatarAppearance=avatarData(book.seed^0x7d9a);
  delete p.companion;delete p.extraCompanions;
  delete p.companionCandidates;delete p.companionCandidates4;
  const m=p.returnMap={};
  for(const ch of [1,3]){
   const pg='recruit'+ch;
   if(idx<position(ch===1?'guild':pg))break;
   const candidates=ch===1?'companionCandidates':'companionCandidates4';
   if(!book[candidates])book[candidates]=companionCandidates();
   p[candidates]=book[candidates];
   if(!past(pg))break;
   const c=clone(p[candidates][book[pg]??0]);
   Object.assign(c,{joined:ch===1?3:7,joinedChapter:ch,journeyRole:ch===1?'apprentice':'veteran'});
   if(ch===1)p.companion=c;else p.extraCompanions=[c];
  }
  if(past('guess')||book.pending==='folded'){
   const opts=R.guesses();
   R.fold(opts.includes(book.guess)?book.guess:opts[0]);
  }
  if(past(10)){
   // Keep the 4-2 grant at the same level even after a chapter jump.
   const level=p.level;p.level=12;
   R.record(10,{});
   if(past('awake')||book.pending==='answer')delete p.companion.awakeningPending;
   if(past('awake'))delete m.pending;
   if(past(12)){p.level=14;R.record(12,{})}
   p.level=level;
  }
  if(past(14)){
   m.honors=giftaleRoadHonors();
   m.answers=book.answers||{};m.mailRead=book.mailRead||{};
  }
  for(const k of ['pending','letterIndex','awakeStep','lightStep'])if(book[k]!==undefined)m[k]=book[k];
  if(['lamp','promise'].includes(m.pending))m.pending='crystalQuest';
 }
 function pick(ch,i){
  const k='recruit'+ch;
  if(i!==(book[k]??0)){
   if(ch===1){delete book.companionCandidates4;delete book.recruit3}
   delete book.guess;
  }
  book[k]=i;advance();
 }
 function recruit(ch){
  const choices=companionCandidates().map((c,i)=>
   '<button data-pick="'+i+'"><span>'+avatarSVG(c.appearance,true)+'</span><span><b>'+esc(c.name)+'</b><span>'+esc(giftaleCandidateBlurb(c))+'</span></span></button>'
  ).join('');
  return '<article class="rd-choice"><small>冒険者ギルド</small><h2>'+(ch===1?'最初の仲間':'聖域までの案内人')+'</h2>'+
    '<p>'+(ch===1?'炎の遺跡の調査に、誰を誘おう？':'聖域への道を知る三人が名乗り出た。どの人も、二つの属性を使えるそうだ。')+'</p>'+
    '<div class="rd-options">'+choices+'</div></article>';
 }
 function stage(id){
  const ch=Math.floor(id/3)+1,R=giftaleRoadStory,ui=giftaleRoadBook;
  const lead=id>0&&id%3===0&&id!==6?ui.prose(chapterStories[ch-1]):'';
  const approach=id===0?'「'+esc(learnName(giftaleSecondSpell(p)))+'」がゴーレムの障壁を貫いた。':R.before(id);
  return '<article class="rd-stage"><div class="rd-view"><small>第'+chapterNumbers[ch-1]+'章　'+chapterTitles[ch-1]+'</small><h2>'+esc(D[id][0])+'</h2>'+ui.partyPic(ch)+'</div>'+
   '<div class="rd-words">'+lead+ui.prose(approach)+'<div class="rd-break" aria-label="戦いのあと"></div>'+ui.prose(R.after(id))+'</div></article>';
 }
 function caption(pg){
  if(typeof pg==='number')return D[pg][0]+'へ';
  return {cave:'草原の洞窟へ',guild:'ギルドに立ち寄る',guild3:'次の依頼を聞く',guess:'夜の見張りへ',invite:'峠の分かれ道へ',awake:'仲間の目覚めへ',crystalQuest:'世界樹へ向かう',summit:'結晶を都へ届ける'}[pg]||'次へ';
 }
 function footer(label){
  return '<div class="rd-controls"><button data-back>前へ</button>'+(label?'<button class="rd-go" data-next>'+esc(label)+'</button>':'')+'</div>';
 }
 function finish(){
  return '<article class="rd-finish"><small>第一部　完</small><h2>門の向こうへ</h2>'+giftaleRoadBook.partyPic(6)+
   '<div class="rd-names">'+p.returnMap.honors.map(c=>'<div><b>'+esc(c.name)+'</b><span>'+esc(c.title)+'</span></div>').join('')+
   '</div><p>戦闘の記録がないため、旅での役割に応じた二つ名です。</p>'+
   '<button class="rd-go" data-mail>三通の手紙を読む</button><button data-toc>目次から読み返す</button><a href="./?save=map">戦闘ありの試遊版へ</a></article>';
 }
 function openScene(pg){
  waiting=true;
  if(tutorialPages.includes(pg)){
   giftaleReaderTutorial(pg);
  }else if(pg==='cave'){
   giftaleUnlockSecond(p);
   queueGuide('第二属性の覚醒',{awakening:true,boss:true,reading:true});
  }else if(pg==='meet1'||pg==='meet3'){
   giftaleRecruitScene(pg==='meet1'?1:3);
  }else{
   const m=p.returnMap;
   m.pending??=pg;
   save();
   giftaleRoadStory.remember();
  }
 }
 function settled(){
  if(!waiting||guideOpen||guideQueue.length)return;
  waiting=false;
  save();
  if(sequence[book.idx]==='end')show(book.idx);
  else advance();
 }
 function advance(){show(book.idx+1)}
 function show(idx,resume=false){
  if(guideOpen||waiting||idx<0||idx>=sequence.length)return;
  ready=false;book.idx=idx;
  if(!resume)for(const k of ['pending','letterIndex','awakeStep','lightStep'])delete book[k];
  prepare();ready=true;save();
  const pg=sequence[idx],ch=atChapter(idx);
  rail.querySelector('small').textContent='物語のみ　／　'+(ch===0?'序章':ch===6?'終幕':'第'+chapterNumbers[ch-1]+'章');
  rail.style.setProperty('--read',100*idx/(sequence.length-1)+'%');
  giftaleAudio.screen('story');
  app.scrollTop=0;
  if(scenes.includes(pg)){
   app.innerHTML='<div class="rd-pause">'+giftaleRoadBook.partyPic(Math.min(6,Math.max(1,ch)))+'</div>';
   giftaleRoadBook.paint(app);openScene(pg);return;
  }
  let html='';
  if(pg==='light')html=giftaleFirstLight();
  else if(pg==='outside'||pg==='departure')html=pg==='outside'?giftaleRoadScene():giftaleFirstChapter();
  else if(pg==='recruit1'||pg==='recruit3')html=recruit(pg==='recruit1'?1:3)+footer();
  else if(pg==='end')html=finish();
  else html=stage(pg)+footer(caption(sequence[idx+1]));
  app.innerHTML='<div class="rd-page">'+html+'</div>';
  if(pg==='light'){
   giftaleFirstLightMount(true);
   app.querySelector('.fl-go').onclick=advance;
   app.querySelector('.fl-tools button[onclick]')?.remove();
  }
  if(pg==='outside'||pg==='departure'){
   giftaleRoadMount();
   app.querySelectorAll('.gt-road button').forEach(button=>button.remove());
   app.querySelector('.gt-road').insertAdjacentHTML('beforeend',footer(pg==='outside'?'スライムを退ける':'草原の洞窟へ'));
  }
  giftaleRoadBook.paint(app);
  app.querySelector('[data-next]')?.addEventListener('click',advance);
  app.querySelector('[data-back]')?.addEventListener('click',()=>{
   let prev=idx-1;
   while(scenes.includes(sequence[prev]))prev--;
   show(prev);
  });
  app.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
   if(app.inert||!b.isConnected)return;
   b.dataset.chosen='true';
   // Keep the selected card in place for one beat, including on a double tap.
   app.inert=rail.inert=true;
   setTimeout(()=>{
    app.inert=rail.inert=false;
    if(b.isConnected)pick(pg==='recruit1'?1:3,+b.dataset.pick);
   },400);
  });
  app.querySelector('[data-mail]')?.addEventListener('click',()=>openScene('inbox'));
  app.querySelector('[data-toc]')?.addEventListener('click',menu);
  app.scrollTop=0;
  app.focus({preventScroll:true});
  if(pg==='end'&&['letter','inbox'].includes(book.pending))openScene('inbox');
 }
 function menu(){
  const list=[['light','序章','はじまりの夜'],['departure','第一章',chapterTitles[0]],['battleGuide','序章','戦闘の基本操作'],['resistanceGuide','1-1','属性倍率の案内'],['cave','1-1','主人公の覚醒・あなただけの才能'],['workshopGuide','1-1後','魔法の改良・ホーム案内'],[1,'1-2','最初の仲間'],[3,'第二章',chapterTitles[1]],[5,'2-3','黒鉄の古城'],['guild3','第三章',chapterTitles[2]],['guess','3-1','属性の予想'],[9,'第四章',chapterTitles[3]],['awake','4-2','仲間の覚醒'],['crystalQuest','4-3','都にもう一度、灯りを'],[12,'第五章',chapterTitles[4]],['summit','終幕','帰還と三人の二つ名'],['end','後日談','三通の手紙']];
  contents.innerHTML='<div class="rd-menu-head"><h2>目次</h2><button data-close>物語に戻る</button></div>'+
   '<p>戦闘なしで読み進められます。読んだ位置と選択は、通常の冒険と別にこの端末に保存します。</p>'+
   '<div class="rd-index">'+list.map(([page,mark,name],i)=>{
     const current=book.idx>=position(page)&&(!list[i+1]||book.idx<position(list[i+1][0]));
     return '<button data-jump="'+position(page)+'" '+(current?'aria-current="step"':'')+'><span>'+mark+'</span>'+name+'</button>';
   }).join('')+'</div><p>先の章を開くと、まだ選んでいない仲間は仮に決まります。戻って選び直せます。</p><a href="./?save=map">戦闘ありの試遊版へ</a>';
  contents.querySelector('[data-close]').onclick=()=>contents.close();
  for(const button of contents.querySelectorAll('[data-jump]'))button.onclick=()=>{contents.close();show(+button.dataset.jump)};
  contents.showModal();contents.scrollTop=0;
 }
 function start(){
  screen='reader';document.body.dataset.screen='reader';
  document.title='門の向こうへ｜Giftale 物語のみ';
  const main=document.querySelector('main');
  app=document.getElementById('app');app.tabIndex=-1;
  rail=document.createElement('div');rail.className='rd-rail';
  rail.innerHTML='<div><strong>門の向こうへ</strong><small></small></div><button data-toc>目次</button>';
  rail.append(document.getElementById('giftale-audio-button'));
  rail.querySelector('[data-toc]').onclick=menu;
  main.replaceChildren(rail,app);
  contents=document.createElement('dialog');contents.className='rd-menu';contents.setAttribute('aria-label','物語の目次');document.body.append(contents);
  book=load();show(book.idx,true);
 }
 return {start,save,settled};
})();

// Only narration is previewed: no battle, actual equipment changes, grants or account prompts.
function giftaleReaderTutorial(page){
 if(page==='homeGuide'){queueGuide(giftaleHomeGuideTitle,{homeGuide:true});return}
 const text=(lines)=>'<div class="guide-help-list">'+lines.map(line=>'<p>'+esc(line)+'</p>').join('')+'</div>';
 const milestone={soloGuide:[2,'無限の塔・ソロ 解放！'],talentGuide:[3,'自分の才能を活かそう'],partyGuide:[7,'無限の塔・共闘 解放！']}[page];
 if(milestone){queueGuide(milestone[1],{readerGuide:true,html:giftaleStoryMilestoneMarkup(milestone[0],p.learning)});return}
 const data={
  battleGuide:['戦闘の基本操作',text(['緑色のマスを選んで敵に近づこう。最大2マス移動できるよ。','装備魔法を選び、青い射程内のマスを指定します。オレンジ色は効果範囲です。','魔法発動を押すか、指定した同じマスを素早く2回タップすると発動します。'])],
  resistanceGuide:['敵の属性倍率',text(giftaleCaveResistanceLines.slice(0,3).concat(['魔物図鑑で判明した属性倍率を確認できます。','戦闘ログで与えたダメージや魔法の効果を振り返れます。']))],
  workshopGuide:['初めての魔法の改良',text(['魔法書で覚えた魔法を装備し、「改良」を押してみよう。','威力を下げて射程を伸ばすなど、性能の配分を変えられます。','好みの改良を選んで保存しよう。いつでも変更・解除できます。'])],
  tutorialDone:['チュートリアル完了！',text(['改良した魔法を、次の冒険で試してみましょう。','通常の冒険では、ここで自分の魔法使いカードを確認・共有できます。'])],
  auraGuide:['冒険者の輝き',text(['あなたと仲間全員に、新しい輝きが宿りました。仲間の衣装や称号も選べるようになりました。','オーラは着せ替えから選べます。'])]
 }[page];
 if(data)queueGuide(data[0],{readerGuide:true,html:data[1]});
}
function giftaleReaderGuideDialog(d,title,body){
 d.className='guide-dialog journey-info-dialog';d.setAttribute('aria-label',title);
 d.innerHTML='<h2>'+esc(title)+'</h2>'+body.html.replace(/<h3>[^<]*<\/h3>/,'')+'<button class="primary" data-reader-continue>冒険を続ける</button>';
 d.querySelector('[data-reader-continue]').onclick=()=>d.close();
 document.body.append(d);guideOpen=true;
 d.addEventListener('cancel',e=>e.preventDefault());
 d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()},{once:true});
 d.showModal();d.scrollTop=0;
}
