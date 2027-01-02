/* Read-only rulebook; no save, membership, or server requests. */
(function(root,factory){
 if(typeof module==='object')module.exports=factory;
 else root.GiftaleTerritoryRuleGuide=factory(root.GiftaleTerritoryRules,document);
})(globalThis,function(R,doc){
 'use strict';
 const C=R.C,minutes=ms=>ms/60000,hours=ms=>ms/3600000;
 let dialog=null;
 function autoGuardExplanation(C){return '<ul><li>参加資格を持ち、攻撃も防衛派遣もしていない旅団は、自動で本陣を守備します。ログインやスタミナ消費は不要です。</li><li>本陣の交戦中は移動できません。交戦していなければ、攻撃・他砦への派遣で自動守備を離れます。削られた耐久は引き継がれます。</li><li><strong>自動守備隊が撃破されると、今戦では本陣の自動守備に復帰しません。</strong></li><li>その後もスタミナ'+C.deploy+'を消費し、手動で本陣へ防衛派遣できます。本陣を選んで防衛派遣してください。</li><li>次の領地戦では、条件を満たせば再び自動守備に入ります。</li></ul>'}
 function markup(legacyPreview=false,activeRules){
  const entrance=activeRules===undefined;activeRules??=R;
  const rules=activeRules,C=rules.C;
  return '<header class="tw-rules-head"><h2 id="tw-rules-title">領地戦のルール</h2><button type="button" data-tw-rule-close autofocus>閉じる</button></header><div class="tw-rules-scroll">'+
  (legacyPreview?'<p class="tw-rules-preview">現在のβ開戦用ルールです。旧共有検証戦場の数値とは異なる場合があります。</p>':'')+
  '<section><h3>勝利条件・進軍</h3><ul><li>自国の砦や本陣と道でつながる隣の敵砦を攻撃できます。敵の本陣を占領した陣営が勝利します。</li><li>占領直後の'+minutes(C.protectionMs)+'分間は敵の攻撃を受けません。'+hours(C.occupationMs)+'時間の出兵準備が終わると、その砦を起点に次の砦へ進軍できます。</li><li>金枠は攻撃可能、剣は交戦中、トンカチは出兵準備中の砦です。同じ砦に同時攻撃はできません。</li></ul></section>'+
  '<section><h3>スタミナ</h3><div class="tw-rules-energy"><strong>最大 '+C.capacity+'</strong><span>'+hours(C.capacity*C.regenMs)+'時間で全回復 ・ '+minutes(C.regenMs)+'分で1回復</span></div><dl class="tw-rules-values"><div><dt>攻撃</dt><dd>'+C.attack+'</dd></div><div><dt>連戦</dt><dd>'+C.chain+'</dd></div><div><dt>防衛派遣</dt><dd>'+C.deploy+'</dd></div></dl></section>'+
  '<section><h3>戦闘・連戦</h3><ul><li>相手が先行し、1人ずつ交互に行動します。最初の戦闘を始めた後、自由に撤退することはできません。</li><li><strong>攻撃開始から'+minutes(C.lockMs)+'分以内</strong>に戦闘を終えましょう。連戦しても制限時間はリセットされません。</li><li>戦闘中に時間切れ・途中離脱した場合は敗北扱い（耐久10減少）。連戦を選ぶ前に時間切れになると撤退します。ルールを確認している間も時間は進みます。</li><li>勝利後に連戦する場合、味方の残りHP・MPは引き継がれます。一度撤退して、新たに攻撃し直すこともできます。</li></ul></section>'+
  '<section><h3>防衛陣地の耐久</h3><p>守備隊1部隊につき防衛陣地を1つ（耐久'+C.durability+'）持ちます。砦内の全ての防衛陣地の耐久を0にすると占領できます。</p><dl class="tw-rules-damage"><div><dt>勝利</dt><dd>'+C.durability+'減少</dd></div><div><dt>敗北・撃破0人</dt><dd>'+rules.lossDamage(0)+'減少</dd></div><div><dt>敗北・撃破1人</dt><dd>'+rules.lossDamage(1)+'減少</dd></div><div><dt>敗北・撃破2人</dt><dd>'+rules.lossDamage(2)+'減少</dd></div></dl><p>強い部隊が守っていても、仲間と協力すれば突破可能です。削った耐久は次の攻撃にも引き継がれます。</p></section>'+
  '<section><h3>守備隊・防衛派遣</h3><div class="tw-rules-markers"><span><i class="tw-rules-count">3</i> 味方の守備隊数</span><span><i class="tw-rules-count tw-rules-count-mine">3</i> 自分の部隊を派遣中</span></div><ul><li>味方の砦の左上の数字はNPCを含む守備隊数です。自分の部隊を派遣している砦は数字が金色になります。敵の守備隊数は非公開です。</li><li>NPCの配置数や強さは開催ごとに異なります。NPCが先に戦い、以降は派遣順に防衛します。</li><li>敵の攻撃が始まってからでも、占領される前なら増援を派遣できます。現在の守備隊の最後尾に加わり、順番に戦います。</li><li>派遣した部隊は自動で防衛します。防衛中も通常の探索・ストーリーは続けられますが、領地戦への攻撃はできません。交戦していない砦からは撤退できます。</li></ul></section>'+
  (C.autoGuard===1||entrance?'<section><h3>本陣の自動守備</h3>'+(entrance?'<p>自動守備が有効な領地戦で適用されるルールです。</p>':'')+autoGuardExplanation(C)+'</section>':'')+
  '<section><h3>仲間との連携・戦績</h3><p>陣営チャットは同じ国の旅団だけが閲覧できます。戦況を共有して協力しましょう。戦果に応じて武勲が溜まります。プレイヤーとの戦闘ではNPC戦より多くの武勲を獲得できます。β期間中の武勲達成報酬はありません。</p></section>'+
  '</div>';
 }
 function show(content){
  if(dialog?.open)return;
  const d=doc.createElement('dialog');dialog=d;d.className='tw-rules-dialog';d.setAttribute('aria-labelledby','tw-rules-title');d.innerHTML=content;
  d.addEventListener('click',e=>{if(e.target.closest('[data-tw-rule-close]'))d.close()});
  d.addEventListener('close',()=>{if(dialog===d)dialog=null;d.remove()},{once:true});
  doc.body.append(d);d.showModal();
 }
 function open(legacyPreview=false,activeRules){show(markup(legacyPreview,activeRules))}
 function openAutoGuard(activeRules=R){show('<header class="tw-rules-head"><h2 id="tw-rules-title">本陣の自動守備</h2><button type="button" data-tw-rule-close autofocus>閉じる</button></header><div class="tw-rules-scroll"><section>'+autoGuardExplanation(activeRules.C)+'</section></div>')}
 return Object.freeze({open,markup,openAutoGuard});
});
