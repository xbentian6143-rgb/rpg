// Short scenes live on the existing exploration and victory screens.
// Only encounters with a decision or a change of party get a separate pause.
const giftaleRoadStory=(()=>{
 const state=()=>p.returnMap??={};
 const party=()=>[{name:giftalePlayerName(p.avatarName),appearance:playerAvatar()},...roster().slice(0,2)];
 const who=i=>i===0?giftalePlayerName(p.avatarName):roster()[i-1]?.name||'仲間';
 const passed=i=>!!p.records?.[dungeonIds[i]];
 const latent=()=>p.companion?.journeyRole==='apprentice'&&!p.companion.secondAwakened;
 const night=()=>!!p.returnMap?.awakenedHere;
 function before(i){
  const a=who(1),g=who(2);
  return [
   '街道をふさぐ魔物を退け、牧場へ続く道を取り戻そう。どんな冒険になるかは、これからの自分次第だ。',
   '木こりたちが森に入れず困っている。\n「今度は、改良した魔法を試してみよう」',
   a+'が指さす先に、折れた石柱が並んでいる。\n「奥は任せて。そっちはお願い！」',
   '「神殿に貝を拾いに行った子が、まだ戻らないんです！」\n満ち潮が迫っている。入口が海に沈む前に、助け出そう。',
   '漁師「天空の塔は、この港の灯台なんだ。魔物が住みついて、火をともしに行けなくてね」\n「暗くなると船が帰れない。魔物を追い払ってくれないか？」',
   '受付係「天空の塔の件、聞きましたよ。おふたりに、少し難しい依頼があるんです」\n黒鉄の古城から、夜ごと魔騎士が街道を襲いに来る。狙うは、その城主だ。',
   '谷の両岸と、吊り橋の真ん中。三人は手形に手を重ねた。\n'+g+'「合図で魔力を込めて。いち、にの、さん！」',
   '同じ形の通路が三本。さっき通った井戸に、また戻ってきた。\n'+g+'「ここの壁は幻を見せるんだ。目を閉じてみて」',
   '巡礼の道も、残るは聖域の石扉だけ。ここで案内の契約は終わる。\n'+g+'が、古びた絵葉書をそっとしまった。',
   '絵葉書と同じ坂の向こうに、白銀の屋根が見えた。白銀の都と呼ばれた街。百年閉ざされた門の前で、巨人が立ち上がる。',
   '回廊の壁に、魔法で水をくむ人、パンを焼く人。どの家にも、窓辺に小さな灯りが描かれていた。',
   '壁画に描かれていた灯りの源を探し、三人は王宮の奥へ向かう。',
   '都の灯りを取り戻すため、三人は世界樹へ向かう。'+(night()?'\n'+a+'「新しい魔法も、役に立つといいな！」':''),
   '世界樹へ続く古い門には、結晶を守るための封印が施されていた。魔物を退け、先へ進もう。',
   '雲を抜けた先に、光る結晶が見えた。世界樹の守護者が、三人の前に立ちはだかる。'
  ][i]||'';
 }
 function after(i){
  const a=who(1),g=who(2);
  return [
   '牧場の鈴が、洞窟の向こうへ遠ざかる。\n冒険者の記録帳に、初めての印がついた。',
   '「……今の、見た？」\n魔法がうまくいき、思わず振り返ったが、そこには誰もいない。\nふと、あの門をくぐる冒険者たちを思い出す。仲間の肩を借りて笑い合っていた。\n「……誰かと、一緒に行きたいな」\nあなたは仲間を求めてギルドに足を運ぶ。',
   who(0)+'「今の、見た？」\n'+a+'「見てたよ！　ほんとに、二つの属性を使える人っているんだね！」\n二人は笑顔でハイタッチを交わした。',
   '「手を伸ばして！」\n'+a+'が子どもを抱き上げ、あなたが石段の上からふたりを引き上げた。\n最後の一段が波に沈んだ。\n'+a+'「こういうことがしたくて、冒険者になったんだ。もっと人の役に立つ魔法を覚えたいな」\n「使える魔法も増えてきたね。一度、自分の魔法を見比べてみない？」',
   'ふたりで灯台に火をともすと、沖から一隻、また一隻と船が帰ってきた。\n'+a+'「見て。みんな、こっちに手を振ってる」\n「魔法でこんなにたくさんの人を助けられるんだね。もっといろんなことができるようになりたいな」',
   '街道に、久しぶりに荷馬車の列が戻った。\n受付係「黒鉄の城主まで倒すなんて！　おふたりの腕を見込んで、もう一つお願いがあるんです」',
   '重い門が、音を立てて開いた。\n'+a+'「はぁ、はぁ……なんとか勝てたね！」\n'+g+'「うん。でも、三人だと戦い方を合わせるのが難しいね」\n'+a+'「次はもっと息を合わせよう！」\n休憩中、'+g+'が古い絵葉書を眺めていた。\n「祖母が見た白銀の都だよ。夜になると、街じゅうの灯りがきれいだったって。いつか自分の目で見てみたいんだ」'+(latent()?'\n'+a+'「ふたつの属性を使える人が、こんな近くにふたりもいるなんて！」':''),
   a+'「右からだけ、風の音がする！」\n右の壁に手を伸ばすと、指先がすり抜けた。幻の向こうに、聖域の石扉が見える。\n'+g+'「二人とも、ありがとう。さっきの戦いも、ちゃんと息が合ってきたね！」',
   '石扉が開き、巡礼者たちの歌声が聖域に響いた。\n'+g+'「これで案内の依頼はおしまい。ここで解散だね。ふたりとも、ありがとう」',
   '坂の上まで、窓はどれも真っ暗だ。\n'+g+'「絵葉書には灯りがあったのに……。どうして、消えてしまったんだろう」',
   '灯りを抱えた人々が、絵の中を歩いている。\n壁画の中央には、巨大な樹と輝く結晶。その光が王宮から街じゅうに届いている。\n'+a+'「世界樹の力で、街の灯りがともっていたんだね」',
   '王宮の中央に、光を失った大きな魔法灯があった。古い碑文には、世界樹の結晶を納めると都に再び光が届くと記されていた。\n'+a+'「新しい結晶を取ってくれば、あの街に灯りをともせるかもしれない！」',
   '流れ星の消えた先に、古い門が立っていた。三人で顔を見合わせ、一斉に駆けだした。',
   '封印の門が開いた。奥から、暖かな光が漏れている。\n'+g+'「もう少しだね。あの街に、灯りを取り戻そう」',
   '世界樹の枝から、黄金色の結晶がそっと落ちてきた。三人は大事に受け止め、白銀の都へ帰ることにした。'
  ][i]||'';
 }
 function guesses(){
  const shown=new Set([...(p.learning.active||[]),...roster().slice(1,2).flatMap(m=>companionBuild(m.seed,p.level).learning.active)]);
  return Object.keys(giftaleAwakeStage.lines).filter(k=>k!=='space'&&!shown.has(k));
 }
 function fold(core){
  const options=guesses();if(!options.includes(core)||state().guess)return;
  const choices=options.filter(k=>k!==core);
  state().guess=[core,choices[(roster()[1]?.seed>>>0)%choices.length]];
 }
 function answer(core){
  const pair=p.returnMap?.guess;
  if(!pair)return '「こんな魔法が、ずっと私の中にあったんだ」';
  const hit=pair.indexOf(core);
  return 'あなたは'+giftaleIcons.name(pair[0])+'、'+who(2)+'は'+giftaleIcons.name(pair[1])+'。\n「'+(hit===0?'当たり！　どうしてわかったの？':hit===1?who(2)+'、大正解！':'ふたりとも、はずれ！')+'」\n'+who(1)+'は笑って、予想の紙を二枚とも、大事そうに魔法書に戻した。';
 }
 function letters(){
  return [
   {title:'灯りのその先へ',from:'白銀の都',letter:'皆さんが取り戻してくれた灯りの下で、街の修復が始まりました。まだ閉ざされた地下街もあります。もう一度、力を貸していただけませんか。'},
   {title:'海からの招待',from:'港の漁師たち',letter:'あんたたちが取り戻してくれた灯台に、毎晩、沖から光が返ってくるんだ。あの辺りに島はないはずなのに。\n一度、確かめに行かないか。船も船乗りも揃ってる。'},
   {title:'盗まれた薬',from:'差出人不明',letter:'薬商の薬を持ち出したのは私だ。追ってくる前に、川向こうの家へ寄ってくれ。玄関に青い布を結んでおく。',note:'便箋の隅に、子どもの字で「お母さんの熱がさがりません」と書き添えてあった。'}
  ];
 }
 // Only the first clear creates a checkpoint. Its main reward is already
 // part of the victory save, so reloading the conversation cannot grant it again.
 function forward(id,result){
  return ({1:result.recruit?'ギルドに立ち寄る':'',5:result.guide?'次の依頼を聞く':'',6:state().pending==='guess'?'夜の見張りへ':'',8:'峠の分かれ道へ',10:state().pending==='awake'?'仲間の目覚めへ':'',11:'世界樹へ向かう',14:'結晶を都へ届ける'})[id]||'';
 }
 function record(id,result){
  const m=state();
  if(id===6&&latent()&&!m.guess)m.pending='guess';
  if(id===8)m.pending='invite';
  if(id===10&&giftaleAllyAwaken()){m.awakenedHere=true;m.pending='awake'}
  if(id===11)m.pending='crystalQuest';
  if(id===12){
   const extra=giftaleAllyVariation();
   if(extra)result.variation={name:extra.member.name,core:extra.spell.core,spell:learnName(extra.spell,extra.build.learning)};
  }
  if(id===14){
   m.honors??=giftaleRoadHonors();
   m.pending='summit';
  }
  result.story=after(id);
  result.chapter=Math.floor(id/3)+1;
  result.guide=id===5&&pendingRecruit()===3;
  result.forward=forward(id,result);
 }
 // A paused clear screen from an earlier release can carry old dialogue.
 // Refresh only the displayed prose. Never run record() again on resume.
 function refreshResult(result){
  const id=D.slice(0,15).findIndex(d=>d[0]===result.name);
  if(id<0||!result.story)return;
  result.story=after(id);
  result.forward=forward(id,result);
 }
 function remember(){
  const m=state();
  if(['lamp','promise'].includes(m.pending)){if(p.companion?.awakeningPending){m.pending='awake';m.afterAwakeQuest=true}else m.pending='crystalQuest';save()}
  if(!m.pending)return false;
  if(m.pending==='meet1'||m.pending==='meet3'){
   const ch=m.pending==='meet1'?1:3;
   if(giftaleRecruitIndex(ch)>=0){giftaleRecruitScene(ch);return true}
   delete m.pending;return false;
  }
  if((m.pending==='guild'&&pendingRecruit()!==1)||(m.pending==='guild3'&&pendingRecruit()!==3)){delete m.pending;return false}
  if(m.pending==='awake'){
   const e=giftaleAllyAwakePending();
   if(e){giftaleNotifyAllyAwakening(e);return true}
   m.pending='answer';
  }
  queueGuide('門の向こうへ',{roadPage:m.pending});
  return true;
 }
 return {state,party,who,passed,latent,night,before,after,guesses,fold,answer,letters,record,refreshResult,remember};
})();
