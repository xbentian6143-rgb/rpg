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
   '草原の洞窟を抜ければ牧場だ。道をふさぐゴーレムを退け、荷車が通れるようにしよう。',
   '木こりたちが森に入れず困っている。\n「今度は、改良した魔法を試してみよう」',
   a+'が指さす先に、折れた石柱が並んでいる。\n「奥は任せて。そっちはお願い！」',
   '「神殿に貝を拾いに行った子が、まだ戻らないんです！」\n満ち潮が迫っている。入口が海に沈む前に、助け出そう。',
   '漁師「天空の塔は、この港の灯台なんだ。魔物が住みついて、火をともしに行けなくてね」\n「暗くなると船が帰れない。魔物を追い払ってくれないか？」',
   '受付係「天空の塔の件、聞きましたよ。おふたりに、少し難しい依頼があるんです」\n黒鉄の古城から、夜ごと魔騎士が街道を襲いに来る。狙うは、その城主だ。',
   '谷の両岸と、吊り橋の真ん中。三人は手形に手を重ねた。\n'+g+'「合図で魔力を込めて。いち、にの、さん！」',
   '同じ形の通路が三本。さっき通った井戸に、また戻ってきた。\n'+g+'「ここの壁は幻を見せるんだ。目を閉じてみて」',
   '巡礼の道も、残るは聖域の石扉だけ。ここで案内の契約は終わる。\n'+g+'が、古びた絵葉書をそっとしまった。',
   '坂を上ると、白銀の都が見えた。長く閉ざされた門の脇に、古びた花瓶が置かれていた。挿してある花は、まだみずみずしい。\n門を守る白銀の巨人が、両腕を広げて行く手をふさいだ。\n'+g+'「おばあちゃんが帰ってくるたびに、門を開けてくれたんだって。でも、胸の灯りが消えてる……」\n'+who(0)+'「壊さずに、動きだけ止めよう」',
   '月明かりの差す回廊に、古い壁画が残っていた。\n'+g+'「この壁画、奥までずっと続いてる。行ってみよう」',
   '壁画に描かれていた灯りの源を探し、三人は王宮の奥へ向かう。',
   '都の灯りを取り戻すため、三人は世界樹へ向かう。'+(night()?'\n'+a+'「新しい魔法も、役に立つといいな！」':''),
   '世界樹へ続く門に、三つの手形が刻まれている。\n'+g+'「三人で魔力を込める仕掛けだ。あの砦と同じだね」\n'+a+'「今度は、きっとうまくいくよ」',
   '雲を抜けた先に、光る結晶が見えた。世界樹の守護者が、三人の前に立ちはだかる。\n「その結晶を求める者たちよ」\n「お前たちに託してよいか、見せてもらおう」'
  ][i]||'';
 }
 function after(i){
  const a=who(1),g=who(2);
  return [
   '道が開き、荷車が一台、洞窟を抜けて牧場へ向かった。\n冒険者の記録帳に、初めての印がついた。',
   '「……今の、見た？」\n魔法がうまくいき、思わず振り返ったが、そこには誰もいない。\nふと、あの門をくぐる冒険者たちを思い出す。仲間の肩を借りて笑い合っていた。\n「……誰かと、一緒に行きたいな」\nあなたは仲間を求めてギルドに足を運ぶ。',
   who(0)+'「今の、見た？」\n'+a+'「見てたよ！　すごい！　二つの属性を使うところ、初めて見た！」\n二人は笑顔でハイタッチを交わした。',
   '「手を伸ばして！」\n'+a+'が子どもを抱き上げ、あなたが石段の上からふたりを引き上げた。最後の一段が波に沈んだ。\n'+a+'「こういうことがしたくて、冒険者になったんだ。もっと人の役に立つ魔法を覚えたいな」\n「そういえば、私たちも随分いろんな魔法を覚えたよね」\n「ねえ、今度の冒険でどの魔法を持っていくか、一緒に考えてくれない？」',
   'ふたりで灯台に火をともすと、沖から一隻、また一隻と船が帰ってきた。\n'+a+'「見て。みんな、こっちに手を振ってる」\n「あの灯りがあるから、みんな帰ってこられるんだね」',
   '街道に、久しぶりに荷馬車の列が戻った。\n受付係「黒鉄の城主まで倒すなんて！　おふたりの腕を見込んで、もう一つお願いがあるんです」',
   '重い門が、音を立てて開いた。\n'+a+'「はぁ、はぁ……なんとか勝てたね！」\n'+g+'「うん。でも、三人だと戦い方を合わせるのが難しいね」\n「次は、私が持っていく魔法も一緒に考えてくれない？」',
   a+'「右からだけ、風の音がする！」\n'+who(0)+'「じゃあ、右の壁だ。三人で一緒に進もう」\n手を伸ばすと、指先がすり抜けた。幻の向こうに、聖域の石扉が見える。\n'+g+'「さっきの戦いも、今のも、息が合ってきたね！」\n吹き抜けた風に、'+g+'の手帳から古い絵葉書が一枚、舞い落ちた。\n'+a+'「きれい……。ここ、どこ？」\n'+g+'「白銀の都。おばあちゃんが昔、暮らしてた街だよ。夜になると、坂の下までずっと灯りが続くんだって。いつか、自分の目で見たいんだ」',
   '石扉が開き、巡礼者たちの歌声が聖域に響いた。\n'+g+'「これで案内の依頼はおしまい。ここで解散だね。ふたりとも、ありがとう」',
   '白銀の巨人は門の脇で静かに膝をつき、眠りについた。三人で門を押し開ける。\n'+g+'が、そっと絵葉書を取り出した。\n屋根も、石段も、絵葉書のままだった。ただ、灯りだけがなかった。\n「……おばあちゃんが見ていた景色、もう見られないのかな」',
   '魔法で水をくむ人。パンを焼く人。大きな荷物を軽々と運ぶ人。\n壁画の中央には、大きな結晶。人々の手から伸びる色とりどりの光が、そこへ集まっていた。',
   '王宮の中央で、光を失った魔法灯を見つけた。台座に古い記録が刻まれている。\n「世界樹の結晶は、都の灯りと、人々の暮らしを支える魔法の源だった。\n長い年月を経て結晶が力を失うと、灯りは消え、人々は少しずつ都を離れていった。\n新たな結晶に、異なる魔力を重ねよ。さすれば、都は再び光を取り戻す」',
   '流れ星の消えた先に、古い門が立っていた。三人で顔を見合わせ、一斉に駆けだした。',
   '三人は、手形にそっと手を重ねた。\n'+who(0)+'「いくよ。いち、にの、さん！」\n三つの手形がぴたりと同時に輝いた。封印の門が開き、奥から暖かな光がこぼれた。',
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
