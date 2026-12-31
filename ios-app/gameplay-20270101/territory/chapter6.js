/* Chapter 6: isolated, resumable training campaign. No real stamina or merit. */
(function(root,factory){if(typeof module==='object')module.exports=factory(require('./rules.js'));else root.GiftaleChapter6=factory(root.GiftaleTerritoryRules)})(globalThis,function(R){
'use strict';
const countries={A:'セレディア王国',B:'ヴァルグレア帝国'};
const other=side=>side==='A'?'B':'A';
const stages={
 letter:{title:'6-1　故郷からの便り',lines:['白銀の都に灯が戻ってからしばらく、旅団は冒険者ギルドの依頼をこなしていた。そんなある日、故郷{country}から指名で依頼が届いた。','北へ通じる道の先では、{enemyCountry}との緊張が高まっている。古くから両国の暮らしを支えてきた交易路と、その守りをめぐる交渉が決裂したのだ。','「魔物との戦いで養った力を、この国の人々を守るために使ってほしい」という。','仲間「行こう。この国のみんなの安心を守るために」','もう一人の仲間「三人でなら、どこへでも」']},
 briefing:{title:'6-1　将軍との面会',lines:['協力の依頼を引き受けた三人は、{country}の軍営を訪ねた。','{country}将軍「よくぞ協力しに来てくれた。白銀の都での活躍は聞いているよ。今度はその力を、{country}のためにお借りしたい。」','{country}将軍「ただ、魔物との戦いとは勝手が異なる。まずは訓練場で、領地戦の戦い方を説明させてくれ。」']},
 first:{title:'6-1　最初の砦',lines:['将軍「砦を一つずつ占領し、敵の本陣を落とせば勝利だ。攻撃できるのは、自国の砦や本陣から道でつながる隣の敵の砦だけだ。」','攻撃開始から10分以内に戦闘を終えましょう。連戦でも制限時間は引き継がれ、戦闘中に時間切れになると敗北扱いになります。連戦を選ぶ前に時間切れになると撤退します。','まずは攻撃する砦を選んで出撃しよう。']},
 'first-clear':{title:'6-1　砦の占領',lines:['防衛陣地を1つ突破し、砦を占領しました。','{country}将軍「砦には、相手の守備隊1つにつき1つの防衛陣地が築かれる。相手の防衛陣地には耐久100がある。勝利すれば100、敗北しても敵の撃破人数に応じて耐久が減る。」','「全ての防衛陣地の耐久を0にすることで、その砦を占領できる」'],guide:'耐久の減少：勝利で100減少。敗北時は撃破0人で10、1人で20、2人で40減少。強い部隊が守っていても、仲間と協力すれば突破可能です。'},
 second:{title:'6-2　見えない守備隊',lines:['{country}将軍「ご苦労様。初めての戦いなのに、なかなか慣れた感じだな。では続いて。」','「砦には最初から1部隊、本陣には3部隊のNPC守備隊が配置されている。相手がその砦にさらに何部隊の守備隊を派遣しているかは分からない。」','「守備隊1部隊ごとに一つの防衛陣地が築かれる。全ての防衛陣地の耐久を0にして初めて、砦を占領できる。」','「一回の攻撃にはスタミナを20使用する。本番ではスタミナは最大100で、10時間で全回復する。効率よく耐久を削り、スタミナを温存することも重要だ。」']},
 'second-clear':{title:'6-2　砦の占領成功',lines:['敵の守備隊を全て突破し、防衛陣地の耐久を全て0にしたため、砦の占領に成功しました。']},
 deploy:{title:'6-3　占領した砦を守れ',lines:['{country}将軍「見事だ。だが、占領した砦を足がかりに、さらに奥の砦へ出兵するには2時間の準備が必要だ。」','「その間にも敵は砦を奪い返しに来る。守備隊を派遣して、この砦を守り抜こう。」','味方の砦や本陣の左上に表示される丸い数字は、NPCを含めた守備隊の数です。自分の部隊を派遣している砦は数字が金色になります。敵の守備隊数は表示されません。'],guide:'占領直後の5分間は、敵がこの砦を攻撃できません。その間に守備隊を派遣しましょう。派遣にはスタミナ20を使用します。'},
 defend:{title:'6-3　敵の反撃',lines:['{country}将軍「守備隊の派遣が完了した。敵が攻めてきたら、守備隊が自動で戦ってくれる。まずは防衛の仕組みを覚えておこう。」','複数の部隊が同じ砦を守っている場合、最初に派遣された部隊から順に戦闘に入ります。一つの守備隊が突破されると、次の守備隊が戦います。','敵の攻撃が始まってからでも、砦が占領される前なら増援を派遣できます。今いる守備隊の後ろに加わり、順番に戦います。自分の部隊が防衛戦闘中は撤退できません。砦が交戦していないタイミングで引き上げましょう。','守備隊を派遣している間も、通常の探索やストーリーは続けられます。']},
 prepare:{title:'6-3　防衛成功',lines:['敵の攻撃を退け、街道の砦を守り抜きました！','{country}将軍「よくやった。あとは占領から2時間が経過し、次の出兵の準備が整うのを待つだけだ。」']},
 base:{title:'6-3　敵の本陣',lines:['2時間が経過し、出兵の準備が整いました。守備隊も帰還しました。','{country}将軍「では、攻撃に移ろう。敵の本陣にいる守備隊を全て突破すれば勝利だ。失敗しても、削った耐久は残る。何度でも挑戦してみよう。」'],guide:'訓練の本陣には3組のNPC守備隊（Lv.35相当）がいます。この章では訓練用スタミナが無制限。連戦するか、一度撤退してHP・MPを回復してから再攻撃するか選びましょう。'},
 done:{title:'領地戦 解放！',lines:['指揮官「本陣を落とした。これで訓練は終わりだ。次の戦場への派兵が決まるまで、仲間と共に力を蓄えておいてくれ。」','これからの領地戦では、自国にも相手国にも実際のプレイヤーの旅団が参加します。仲間と協力して砦を攻め、守り、相手の本陣を落とす複数対複数の対人戦です。'],guide:'次の出兵が決まるまで少しお待ちください（対人戦のため、両国に一定数のユーザーが集まるまで準備中です）。'}
};
function create(id,name,side,now=Date.now()){const s=R.fresh(606,now);s.tutorial=true;s.chapter='letter';s.nodes=[];s.edges=[];const enemy=other(side);const n=(id,name,row,owner,base,count)=>({id,name,row:side==='A'?row:7-row,col:0,x:.5,owner,base,important:base,occupiedUntil:0,protectedUntil:0,guards:[],npcRemaining:count,npcDurability:100,npcPolicy:2});
s.nodes=[n('home','故郷の本陣',0,side,true,3),n('first','境界の砦',2,enemy,false,1),n('second','街道の砦',4,enemy,false,2),n('base','敵の本陣',7,enemy,true,3)];s.edges=[['home','first'],['first','second'],['second','base']];R.assign(s,id,name,now);s.players[id].side=side;R.assign(s,'training-enemy','敵の演習隊',now);s.players['training-enemy'].side=enemy;s.players[id].energy=R.C.capacity;return s}
function target(s){return {first:'first',second:'second',base:'base',deploy:'second',defend:'second',prepare:'second'}[s.chapter]}
// Side forts are scenery for this drill: the actual campaign state and allowed route remain unchanged.
function visualMap(s,id){
 const side=R.player(s,id).side,enemy=other(side),nodes=s.nodes.map(n=>({...n})),edges=s.edges.map(e=>[...e]);
 const wing=(id,name,rank,x,owner)=>({id,name,row:side==='A'?rank:7-rank,x,owner,decorative:true,base:false});
 for(const [suffix,x,names] of [['west',.18,['西の守備砦','森の砦','山道の砦','西方の砦']],['east',.82,['東の守備砦','湖畔の砦','高原の砦','東方の砦']]]){
  const chain=[wing(suffix+'-1',names[0],1,x,side),wing(suffix+'-2',names[1],2.5,x,enemy),wing(suffix+'-4',names[2],4.5,x,enemy),wing(suffix+'-6',names[3],6,x,enemy)];
  nodes.push(...chain);edges.push(['home',chain[0].id],[chain[0].id,chain[1].id],[chain[1].id,chain[2].id],[chain[2].id,chain[3].id],[chain[3].id,'base'],[chain[1].id,'first'],[chain[2].id,'second']);
 }
 return {nodes,edges};
}
function advance(s,id,now=Date.now()){let p=R.player(s,id),before=s.chapter;if(s.chapter==='first'&&R.node(s,'first').owner===p.side){let n=R.node(s,'first');n.occupiedUntil=0;n.protectedUntil=0;s.chapter='first-clear'}else if(s.chapter==='second'&&R.node(s,'second').owner===p.side)s.chapter='second-clear';else if(s.chapter==='base'&&s.winner===p.side)s.chapter='done';if((before!==s.chapter&&s.chapter!=='second-clear')||s.chapter==='base'||(!R.attackOf(s,id)&&p.energy<20))p.energy=R.C.capacity;return s.chapter}
function continueAfterCapture(s,id){if(s.chapter==='first-clear')s.chapter='second';else if(s.chapter==='second-clear'){s.chapter='deploy';R.player(s,id).energy=R.C.capacity}}
function accept(s){if(s.chapter==='letter')s.chapter='briefing'}
function enterTraining(s){if(s.chapter==='briefing'){s.trainingBriefed=true;s.chapter='first'}}
// An old save that accepted the letter but has not fought can see the new scene.
function resume(s,id){if(s.chapter==='first'&&!s.trainingBriefed&&!R.attackOf(s,id)&&!(s.stats[id]?.attacks>0))s.chapter='briefing';return s}
function lessonSeen(s,key){return !!s.lessons?.[key]}
function startLesson(s,key,detail,battleId=null){if(s.chapter==='first'&&!lessonSeen(s,key)){s.pendingLesson={key,detail,battleId};return true}return false}
function completeLesson(s,key){if(s.chapter==='first'){s.lessons??={};s.lessons[key]=true;if(s.pendingLesson?.key===key)delete s.pendingLesson}}
function storyLines(s,id){const side=R.player(s,id).side;return stages[s.chapter].lines.map(line=>line.replaceAll('{country}',countries[side]).replaceAll('{enemyCountry}',countries[other(side)]))}
function deployed(s){if(s.chapter==='deploy')s.chapter='defend'}
function prepared(s,id,now=Date.now()){if(s.chapter!=='prepare')throw Error('守備の訓練を終えてください');if(R.player(s,id).deployed)R.withdraw(s,id,now);let n=R.node(s,'second');n.occupiedUntil=0;n.protectedUntil=0;s.chapter='base'}
function chainLesson(s){let a=Object.values(s.attacks).find(a=>a.actor!=='training-enemy');return s.chapter==='second'&&a?.phase==='between'}
function level(s,n,g){if(s.chapter==='second'&&n.id==='second'&&g.index===2)return 3;return R.C.npcLevel}
// Development-only reproducible scene checkpoints. Each is a fresh, isolated drill.
const reviewGroups=[
 ['6-1',[['letter','故郷からの便り'],['briefing','将軍との面会'],['first','最初の砦・マップ'],['first-battle','初戦・戦闘チュートリアル'],['first-clear','最初の砦を占領']]],
 ['6-2',[['second','見えない守備隊'],['second-battle','1組目との戦闘'],['second-chain','連戦・スタミナ説明'],['second-clear','砦の占領成功']]],
 ['6-3',[['deploy','守備隊の派遣'],['defend','敵の反撃・防衛説明'],['prepare','防衛成功・2時間経過'],['base','敵の本陣・マップ'],['base-battle','本陣との戦闘'],['done','領地戦解放']]]
];
function reviewCheckpoint(id,name,side,scene,carry=[],now=Date.now()){
 const ids=reviewGroups.flatMap(([,entries])=>entries.map(([key])=>key));
 if(!ids.includes(scene))throw Error('確認できない場面です');
 const s=create(id,name,side,now);
 if(scene==='letter')return s;accept(s);
 if(scene==='briefing')return s;enterTraining(s);
 if(scene==='first')return s;
 R.begin(s,id,'first',now);
 if(scene==='first-battle')return s;
 R.resolve(s,id,'win',3,[],now);advance(s,id,now);
 if(scene==='first-clear')return s;continueAfterCapture(s,id);
 if(scene==='second')return s;
 R.begin(s,id,'second',now);
 if(scene==='second-battle')return s;
 R.resolve(s,id,'win',3,carry,now);advance(s,id,now);
 if(scene==='second-chain')return s;
 R.chain(s,id,now);R.resolve(s,id,'win',3,[],now);advance(s,id,now);
 if(scene==='second-clear')return s;continueAfterCapture(s,id);
 if(scene==='deploy')return s;
 R.deploy(s,id,'second',now);deployed(s);
 if(scene==='defend')return s;
 const n=R.node(s,'second'),enemy='training-enemy';
 n.protectedUntil=0;R.begin(s,enemy,'second',now);R.resolve(s,enemy,'win',3,[],now);R.chain(s,enemy,now);R.resolve(s,enemy,'loss',1,[],now);s.chapter='prepare';
 if(scene==='prepare')return s;prepared(s,id,now);
 if(scene==='base')return s;
 R.begin(s,id,'base',now);
 if(scene==='base-battle')return s;
 for(let i=0;i<3;i++){if(i)R.chain(s,id,now);R.resolve(s,id,'win',3,[],now)}
 advance(s,id,now);return s;
}
return {countries,stages,reviewGroups,reviewCheckpoint,create,target,visualMap,advance,continueAfterCapture,accept,enterTraining,resume,storyLines,lessonSeen,startLesson,completeLesson,deployed,prepared,chainLesson,level};
});
