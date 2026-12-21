// Short scenes live on the existing exploration and victory screens.
// Only encounters with a decision or a change of party get a separate pause.
const giftaleRoadStory=(()=>{
 const state=()=>p.returnMap??={};
 const party=()=>[{name:giftalePlayerName(p.avatarName),appearance:playerAvatar()},...roster().slice(0,2)];
 const who=i=>i===0?giftalePlayerName(p.avatarName):roster()[i-1]?.name||'仲間';
 const passed=i=>!!p.records?.[dungeonIds[i]];
 const latent=()=>p.companion?.journeyRole==='apprentice'&&!p.companion.secondAwakened;
 const night=()=>!!p.returnMap?.awakenedHere;
 const lights=[
  {choice:'騎士に託す',why:'吹雪の峠で、道に迷った人を探す。',now:'峠の先を、ぽつり、ぽつりと光が登っていく。\n「見て。星が歩いてる！」と子どもが笑った。',dawn:'雪の峠から、灯りを手にした騎士が手を振ってくれた。',from:'街道警備隊',title:'歩いてくる星',letter:'「星が歩いてる」と言った子が、峠に目印を立てる絵を描きました。雪が積もる前に、一緒に道を歩いてくれませんか。'},
  {choice:'研究者に預ける',why:'灯りを増やす方法を探してもらう。',now:'「手が震えるな。……押さえてもらえますか」\nねじを外すと、百年眠っていた歯車が、ひとつ動いた。',dawn:'窓辺に灯りがふたつ。徹夜明けの研究者が両手で丸を作った。',from:'王立魔法研究所',title:'三つ目の灯り',letter:'三つ目の灯りだけが、夕方になると、ひとりでに海を照らすのです。港の灯台に火がともるのと同じ時刻に。調査にお付き合い願えませんか。'},
  {choice:'パン屋の娘に返す',why:'夜明け前のパン作りを照らす。',now:'「おばあちゃんが言ってたとおりだ」\n天井の鉤に灯りがぴたりと収まった。娘はその下に、小さな木靴を揃えた。',dawn:'「最初の三つ、取っておいたよ」\nあの灯りの下で焼いたパンは、まだ温かい。',from:'坂のパン屋',title:'朝一番の荷車',letter:'北の町から初めてパンの注文が来た。焼きたてを届けたいんだ。一度だけ、夜明け前の峠を一緒に越えてくれないかい。朝ごはんは任せて。'}
 ];
 function before(i){
  const a=who(1),g=who(2),light=lights[p.returnMap?.lamp];
  return [
   '街道をふさぐ魔物を退け、牧場へ続く道を取り戻そう。',
   '木こりたちが森に入れず困っている。\n「今度は、改良した魔法を試してみよう」',
   a+'が指さす先に、折れた石柱が並んでいる。\n「奥は任せて。そっちはお願い！」',
   '「神殿に貝を拾いに行った子が、まだ戻らないんです！」\n満ち潮が迫っている。入口が海に沈む前に、助け出そう。',
   '漁師「天空の塔は、この港の灯台なんだ。魔物が住みついて、火をともしに行けなくてね」\n「暗くなると船が帰れない。魔物を追い払ってくれないか？」',
   '受付係「天空の塔の件、聞きましたよ。おふたりに、少し難しい依頼があるんです」\n黒鉄の古城から、夜ごと魔騎士が街道を襲いに来る。狙うは、その城主だ。',
   '谷の両岸と、吊り橋の真ん中。三人は手形に手を重ねた。\n'+g+'「合図で魔力を込めて。いち、にの、さん！」',
   '同じ形の通路が三本。さっき通った井戸に、また戻ってきた。\n'+g+'「ここの壁は幻を見せるんだ。目を閉じてみて」',
   '巡礼の道も、残るは聖域の石扉だけ。ここで案内の契約は終わる。\n'+g+'が、古びた絵葉書をそっとしまった。',
   '絵葉書と同じ坂の向こうに、白銀の屋根が見えた。百年閉ざされた門の前で、巨人が立ち上がる。',
   '回廊の壁に、魔法で水をくむ人、パンを焼く人。どの家にも、窓辺に小さな灯りが描かれていた。',
   '街じゅうの灯りがここから配られていた。王の手に、最後のひとつが残っている。',
   (light?light.dawn+'\n':'')+(night()?a+'「ねえ、早くあの魔法を試したい！」':'北へ抜ける道を探し、三人は星の降る荒野を渡る。'),
   '門に刻まれた文字は、灯守イオの筆跡だった。\n「道は見つからず。いったん、仲間の待つ宿へ帰る」',
   '頂からなら、雪に埋もれた街道の代わりが見つかるはず。雲を抜けた先で、最後の枝がきしんだ。'
  ][i]||'';
 }
 function after(i){
  const a=who(1),g=who(2);
  return [
   '牧場の鈴が、洞窟の向こうへ遠ざかる。\n冒険者の記録帳に、初めての印がついた。',
   '「……今の、見た？」\n魔法がうまくいき、思わず振り返ったが、そこには誰もいない。\nふと、あの門をくぐる冒険者たちを思い出す。仲間の肩を借りて笑い合っていた。\n「……誰かと、一緒に行きたいな」\nあなたは仲間を求めてギルドに足を運ぶ。',
   who(0)+'「今の、見た？」\n'+a+'「見てたよ！　ほんとに、二つの属性を使える人っているんだね！」\n二人は笑顔でハイタッチを交わした。',
   '「手を伸ばして！」\n'+a+'が子どもを抱き上げ、あなたが石段の上からふたりを引き上げた。\n最後の一段が波に沈んだ。\n'+a+'「使える魔法も増えてきたね。一度、自分の魔法を見比べてみない？」',
   'ふたりで灯台に火をともすと、沖から一隻、また一隻と船が帰ってきた。\n'+a+'「見て。みんな、こっちに手を振ってる」\n「……こういうの、なんかいいね」',
   '街道に、久しぶりに荷馬車の列が戻った。\n受付係「黒鉄の城主まで倒すなんて！　おふたりの腕を見込んで、もう一つお願いがあるんです」',
   '重い門が、音を立てて開いた。\n'+a+'「はぁ、はぁ……なんとか勝てたね！」\n'+g+'「うん。でも、三人だと戦い方を合わせるのが難しいね」\n'+a+'「次はもっと息を合わせよう！」'+(latent()?'\n'+a+'「ふたつの属性を使える人が、こんな近くにふたりもいるなんて！」':''),
   a+'「右からだけ、風の音がする！」\n右の壁に手を伸ばすと、指先がすり抜けた。幻の向こうに、聖域の石扉が見える。',
   '石扉が開き、巡礼者たちの歌声が聖域に響いた。\n'+g+'「これで依頼はおしまい。……ふたりは、次はどこへ行くの？」',
   '坂の上まで、窓はどれも真っ暗だ。\n「絵葉書には灯りがあったんだ。こんなにたくさん」',
   '灯りを抱えた人々が、絵の中を歩いている。\n「王宮に入っていくのかと思った。……逆だ。家に帰ってる！」',
   '王が手を開いた。小さな灯りが、あなたの両手に落ちる。\n傍らに灯守イオの手紙があった。\n「北の道は雪にのまれた。世界樹の頂から、別の道を探してきます」',
   '流れ星の消えた先に、古い門が立っていた。三人で顔を見合わせ、一斉に駆けだした。',
   '「ここ、続きがあるよ」\n小さな文字で、ひとこと。\n「あれから三十年。孫と、またここへ来た」',
   '葉ずれだけが聞こえる。雲の切れ目から、遠く北の町が見えた。'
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
  const light=lights[p.returnMap?.lamp];
  return [
   light||{title:'ふたたび北へ',from:'北の町の御者',letter:'あの峠に、初めての乗合馬車が通ります。一番乗りはあなたたちにお願いできませんか。'},
   {title:'海からの招待',from:'港の漁師たち',letter:'あんたたちが取り戻してくれた灯台に、毎晩、沖から光が返ってくるんだ。あの辺りに島はないはずなのに。\n一度、確かめに行かないか。船も船乗りも揃ってる。'},
   {title:'盗まれた薬',from:'差出人不明',letter:'薬商の薬を持ち出したのは私だ。追ってくる前に、川向こうの家へ寄ってくれ。玄関に青い布を結んでおく。',note:'便箋の隅に、子どもの字で「お母さんの熱がさがりません」と書き添えてあった。'}
  ];
 }
 // Only the first clear creates a checkpoint. Its main reward is already
 // part of the victory save, so reloading the conversation cannot grant it again.
 function forward(id,result){
  return ({1:result.recruit?'ギルドに立ち寄る':'',5:result.guide?'次の依頼を聞く':'',6:state().pending==='guess'?'夜の見張りへ':'',8:'峠の分かれ道へ',11:'灯りを届ける',14:'北の町を見渡す'})[id]||'';
 }
 function record(id,result){
  const m=state();
  if(id===6&&latent()&&!m.guess)m.pending='guess';
  if(id===8)m.pending='invite';
  if(id===11){
   if(giftaleAllyAwaken())m.awakenedHere=true;
   m.pending='lamp';
  }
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
 return {state,party,who,passed,latent,night,lights,before,after,guesses,fold,answer,letters,record,refreshResult,remember};
})();
