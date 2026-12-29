// Beta campaign is available on the hosted development and production environments.
const pioneerID=9001;
const pioneerParts=[
 ['hat',pioneerID,'原初の旅人の帽子','hat'],['outfit',pioneerID,'原初の旅人の旅装','outfit'],
 ['legColor','#48433e','原初の旅人の脚衣','lower'],['shoeColor','#524136','原初の旅人の革靴','lower'],
 ['cape',pioneerID,'原初の旅人のマント','cape'],['held',pioneerID,'原初の旅人のランタン','held'],['aura',pioneerID,'原初の灯火','aura']
];
const pioneerRewards=['hat','outfit','lower','cape','held','aura'];
function pioneerEnabled(){return true /* isolated preview supports local campaign */}
function pioneerPart(k,v){return pioneerParts.find(x=>x[0]===k&&x[1]===v)}
function pioneerState(){if(!giftaleHosted()){const prev=typeof accountSave!=='undefined'?accountSave?.pioneerPreviewV1:null;return {uid:'renewal-local',claimed:[],...prev,days:typeof accountSave!=='undefined'&&accountSave?pioneerReviewDays():0,referrals:0,code:null}}let x=typeof accountSave!=='undefined'&&accountSave?.pioneerV1;return x&&x.uid===giftaleAccountOwner(accountSave)?x:{}}
function pioneerOwned(k,v){let x=pioneerPart(k,v);return !!x&&pioneerState().claimed?.includes(x[3])===true}
function pioneerOwnedParts(k){return pioneerParts.filter(x=>x[0]===k&&pioneerOwned(k,x[1])).map(x=>({v:x[1],name:x[2]}))}
function pioneerOutfits(items){items[pioneerID]=['原初の旅人の旅装',0,'#726d67','#69635e'];return items}
function pioneerPreview(a){return {...a,...Object.fromEntries(pioneerParts.map(x=>[x[0],x[1]])),accessory:0,topColor:undefined}}
function pioneerCapture(){if(!giftaleHosted())return;let code=new URL(location.href).searchParams.get('ref');if(code&&/^[0-9a-f-]{36}$/i.test(code))try{localStorage.setItem('giftale-pioneer-ref',code)}catch{}}
pioneerCapture();
let pioneerBusy=false,pioneerError='';
async function pioneerCall(op,arg={},sync=false){
 if(!giftaleHosted()){
  const s=pioneerState(),r=arg.reward;
  if(op==='x_visit')s.xVisited=true;
  else if(op==='mugen_visit')s.mugenVisited=true;
  else if(op==='survey'){if(!Array.isArray(arg.answers)||arg.answers.length!==5||arg.answers.some(a=>!Array.isArray(a)||!a.length))throw Error('未回答項目があります');s.surveyDone=true;s.survey={answers:arg.answers,memo:String(arg.memo||'').slice(0,500)}}
  else if(op==='claim'){let ready={hat:s.xVisited,outfit:s.days>=3,lower:s.mugenVisited,cape:s.days>=7,held:s.surveyDone,aura:pioneerRewards.slice(0,5).every(x=>s.claimed.includes(x))};if(!ready[r]||!pioneerRewards.includes(r))throw Error('条件未達成');s.claimed=[...new Set([...s.claimed,r])]}
  else if(op!=='status')throw Error('オンライン機能は未接続です');
  accountSave.pioneerPreviewV1=s;save();return s;
 }
 if(!pioneerEnabled()||!giftaleCloudReady||giftaleCloudConflict||giftaleRestorePending())throw Error('通信・アカウント同期を確認してください');
 const uid=giftaleCloudUser,owner=accountSave;
 if(sync){save();await giftaleCloudFlush();if(!giftaleCloudReady||giftaleCloudConflict||giftaleLocalFailed)throw Error('同期に失敗しました')}
 const {data,error}=await giftaleCloudClient.rpc('giftale_pioneer',{op,arg});
 if(error)throw error;
 if(uid!==giftaleCloudUser||owner!==accountSave||giftaleAccountOwner(accountSave)!==uid||giftaleCloudConflict||giftaleRestorePending())throw Error('アカウントが切り替わりました');
 const next={...data,uid};if(JSON.stringify(pioneerState())!==JSON.stringify(next)){accountSave.pioneerV1=next;save()}
 return next;
}
async function pioneerOnCloudReady(){if(!pioneerEnabled())return;try{let code=localStorage.getItem('giftale-pioneer-ref');await pioneerCall(code?'register':'status',code?{code}:{});if(code)localStorage.removeItem('giftale-pioneer-ref');if(screen==='pioneer'||screen==='home')render()}catch(e){console.warn('Pioneer campaign unavailable',e)}}
async function pioneerAction(op,arg={},sync=false){if(pioneerBusy)return false;pioneerBusy=true;pioneerError='';if(screen==='pioneer')render();try{await pioneerCall(op,arg,sync);return true}catch(e){pioneerError='通信または達成状況をご確認ください。少し待って更新してください。';console.warn('Pioneer campaign',e);return false}finally{pioneerBusy=false;if(screen==='pioneer')render()}}
function pioneerOpen(){go('pioneer');if(screen==='pioneer')pioneerAction('status',{},true)}
function pioneerVisit(){pioneerAction('x_visit')}
const pioneerMugenUrl='https://freegame-mugen.jp/browser/game_16761.html';
function pioneerMugenVisit(){if(pioneerState().mugenVisited)return;return pioneerAction('mugen_visit')}
function pioneerMugenLink(label='夢現の掲載ページを見る'){return '<a class="pioneer-link" href="'+pioneerMugenUrl+'" target="_blank" rel="noopener noreferrer" onclick="pioneerMugenVisit()">'+esc(label)+' ↗</a>'}
function pioneerMugenHome(){return pioneerEnabled()?'<section class="pioneer-banner"><div><strong>Giftaleの感想を届ける</strong><small>フリーゲーム夢現・レビューは任意です</small></div>'+pioneerMugenLink('夢現を見る')+'</section>':''}
function pioneerReviewDay(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10)}
function pioneerReviewDays(){const s=accountSave.playStats||{};return new Set([...Object.keys(s.days||{}).filter(k=>s.days[k]===true),...Object.keys(s.visitDaysV1||{}).filter(k=>s.visitDaysV1[k]===true)]).size}
function giftaleEnabledReview(){return !giftaleHosted()||giftaleCloudReady}
function pioneerReviewEligible(){
 if(!giftaleEnabledReview()||giftaleCloudConflict||giftaleResetting||giftaleRestorePending()||navigator.onLine===false||screen!=='home'||!p.records?.[dungeonIds[5]])return false;
 const r=accountSave.pioneerReviewPromptV1||{};if(r.clicked||r.count>=2)return false;
 return !r.count||(r.day!==pioneerReviewDay()&&pioneerReviewDays()>=3);
}
function pioneerReviewPromptCheck(){
 if(guideOpen||guideQueue.length||document.querySelector('dialog[open]')||!pioneerReviewEligible())return;
 queueGuide('冒険の感想を聞かせてください',{pioneerReview:true,owner:accountSave});
}
function pioneerReviewDialog(d,body){
 if(body.owner!==accountSave||!pioneerReviewEligible()){showNextGuide();return}
 d.className='guide-dialog giftale-link-reminder';
 d.innerHTML='<div class="giftale-link-emblem" aria-hidden="true">✦</div><h2>冒険の感想を聞かせてください</h2><p>ここまでGiftaleを遊んでいただき、ありがとうございます。</p><p>面白かった点や改善してほしい点を、フリーゲーム夢現で教えていただけると開発の励みになります。</p><p>登録不要でレビューできます。感想・評価は自由で、投稿は任意です。</p>'+pioneerMugenLink('夢現で感想を書く')+'<button type="button" data-review-later>今はしない</button>';
 d.querySelector('[data-review-later]').onclick=()=>d.close();
 d.querySelector('a').addEventListener('click',()=>{if(body.owner===accountSave){accountSave.pioneerReviewPromptV1.clicked=true;save()}setTimeout(()=>{if(d.open)d.close()},0)});
 d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()},{once:true});
 document.body.append(d);guideOpen=true;try{d.showModal()}catch(e){d.remove();guideOpen=false;showNextGuide();return}
 const prior=accountSave.pioneerReviewPromptV1||{};accountSave.pioneerReviewPromptV1={count:(prior.count||0)+1,day:pioneerReviewDay(),clicked:false};save();
}
async function pioneerClaim(reward){
 const before=pioneerState(),uid=before.uid;
 if(pioneerBusy||!uid||!pioneerRewards.includes(reward)||before.claimed?.includes(reward))return;
 const success=await pioneerAction('claim',{reward},true),after=pioneerState();
 if(!success||after.uid!==uid||!after.claimed?.includes(reward))return;
 const labels={hat:'頭装備',outfit:'上衣',legColor:'下衣',shoeColor:'靴',cape:'背中',held:'持ち物',aura:'限定オーラ'};
 const cards=pioneerParts.filter(x=>x[3]===reward).map(([kind,v,name])=>({
  kind:kind==='aura'?'aura':'loot',name,rare:true,color:'#c0a169',sub:labels[kind]+' / 原初の旅人シリーズ',
  description:kind==='aura'?'原初の旅人の装備をすべて集めた証。旅路を照らすささやかな灯火。':'Giftaleの黎明期を共に歩んだ旅人に贈られる、βテスト限定装備。',
  origin:'原初の旅人キャンペーン',...(kind==='aura'?{aura:v,complete:true}:{part:{kind,v}})
 }));
 giftaleCelebration(reward==='aura'?'オーラ獲得！':'衣装獲得！',cards);
}
function pioneerCount(){return pioneerRewards.filter(x=>pioneerState().claimed?.includes(x)).length}
function pioneerHomeCard(){if(!pioneerEnabled())return '';return '<section class="pioneer-banner"><div><strong>βテスター限定　原初の旅人</strong><small>開拓者の装備を集めよう　'+pioneerCount()+' / 6</small></div><button onclick="pioneerOpen()">キャンペーン ↗</button></section>'}
function pioneerPage(){
 const s=pioneerState(),n=pioneerCount(),done=r=>s.claimed?.includes(r),days=s.days||0,ready=[s.xVisited,days>=3,s.mugenVisited,days>=7||s.referrals>=1,s.surveyDone,pioneerRewards.slice(0,5).every(done)];
 const labels=['帽子','旅装','脚衣・革靴','マント','ランタン','オーラ'];
 const tasks=['公式Xを見に行く','累計3日間プレイ（'+Math.min(days,3)+' / 3日）','フリーゲーム夢現の掲載ページを見に行く（レビューは任意）','累計7日間プレイ（'+Math.min(days,7)+' / 7日）'+(giftaleHosted()?'または紹介した新規プレイヤー1人が最初の魔法の改良まで完了（'+Math.min(s.referrals||0,1)+' / 1人）':'')+'','アンケートに回答（5問・約1分）','他の5つの報酬をすべて獲得'];
 const action=['<a class="pioneer-link" href="https://x.com/giftalegames" target="_blank" rel="noopener noreferrer" onclick="pioneerVisit()">公式Xを見に行く ↗</a>','',pioneerMugenLink('夢現を見に行く'),(giftaleHosted()?'<button onclick="pioneerShare()" '+(!s.code||pioneerBusy?'disabled':'')+'>紹介リンクをコピー</button>':''),'<button onclick="pioneerSurvey()" '+(s.surveyDone||pioneerBusy||!s.uid?'disabled':'')+'>アンケートに回答する</button>',''];
 return '<section class="pioneer-page"><button onclick="go(\'home\')">← ホーム</button><h2>原初の旅人</h2>'+(!giftaleHosted()?'<p class="muted">開発版の端末内検証です。紹介・正式な報酬・アンケート送信には影響しません。</p>':'')+'<p class="muted">Giftaleの黎明期を共に歩む、旅人たちへ。βテスト参加記念の限定装備です。</p><div class="pioneer-hero">'+avatarSVG(pioneerPreview(playerAvatar()))+'<div><strong>原初の旅人シリーズ</strong><p>古道を切り開く開拓者の旅装。</p><progress value="'+n+'" max="6"></progress><p>'+n+' / 6 報酬獲得</p><small>プレビュー・能力値への影響なし</small></div></div><button onclick="pioneerAction(\'status\',{},true)" '+(pioneerBusy?'disabled':'')+'>進捗を更新</button>'+(pioneerBusy?'<p class="muted">確認中…</p>':'')+(pioneerError?'<p role="alert">'+esc(pioneerError)+'</p>':'')+pioneerRewards.map((r,i)=>'<article class="pioneer-task"><div><strong>'+labels[i]+'</strong><span class="pioneer-status">'+(done(r)?'✓ 獲得済み':ready[i]?'達成済み':'未達成')+'</span></div><p>'+tasks[i]+'</p>'+(done(r)?'':action[i]+'<button onclick="pioneerClaim(\''+r+'\')" '+(!ready[i]||pioneerBusy||!s.uid?'disabled':'')+'>報酬を受け取る</button>')+'</article>').join('')+'<p class="muted">公式Xのフォロー・夢現のレビューは任意です。これまでのプレイ日数・攻略状況も対象です。報酬は着せ替えから装備できます。キャンペーン参加状況・紹介の達成記録・任意のアンケート回答は報酬判定と品質改善に使用します。<a href="beta-info.html" target="_blank" rel="noopener">プライバシーポリシー</a></p></section>';
}
async function pioneerShare(){let code=pioneerState().code;if(!code)return;let u=new URL(location.href);u.search='';u.hash='';u.searchParams.set('ref',code);try{await navigator.clipboard.writeText(u.href);alert('紹介リンクをコピーしました。')}catch{prompt('紹介リンクをコピーしてください',u.href)}}
const pioneerQuestions=[
 ['Giftaleはどのくらい楽しめましたか？',['とても楽しめた','楽しめた','普通','あまり楽しめなかった','楽しめなかった'],false],
 ['特に魅力を感じた要素は何ですか？',['属性・才能の個性','魔法の習得・構築','戦闘の戦略性','育成・成長','仲間','世界観・ストーリー','特になし・その他'],true],
 ['遊んでいて気になった点はありますか？',['操作・UIがわかりにくい','説明がわかりにくい','難易度が高い','難易度が低い','テンポ・ロード','コンテンツ量','特になし・その他'],true],
 ['今後、追加されると嬉しい要素は何ですか？',['新属性・魔法','新ダンジョン・ボス','ストーリー','仲間・交流','衣装・見た目','育成・やり込み','特になし・その他'],true],
 ['今後もGiftaleを遊びたいと思いますか？',['ぜひ遊びたい','たぶん遊びたい','どちらともいえない','あまり遊びたくない','遊びたくない'],false]
];
function pioneerSurvey(){
 if(pioneerState().surveyDone||pioneerBusy)return;
 const d=document.createElement('dialog');d.className='pioneer-dialog';
 d.innerHTML='<form><h2>βテストアンケート</h2><p>5問・約1分。率直な感想をお聞かせください。回答内容に関わらず報酬を受け取れます。回答はこの開発版では端末にのみ保存され、運営には送信されません。</p>'+pioneerQuestions.map(([q,options,multi],i)=>'<fieldset><legend>'+esc(q)+(multi?'（複数選択可）':'')+'</legend>'+options.map((o,j)=>'<label><input name="q'+i+'" type="'+(multi?'checkbox':'radio')+'" value="'+j+'" '+(!multi?'required':'')+'> '+esc(o)+'</label>').join('')+'</fieldset>').join('')+'<label>自由記述（任意）<textarea name="memo" maxlength="500" rows="3" placeholder="その他、ご意見があれば"></textarea></label><p role="alert" class="pioneer-survey-error"></p><button type="button" class="pioneer-close">閉じる</button> <button type="submit">回答を保存</button></form>';
 document.body.append(d);d.querySelector('.pioneer-close').onclick=()=>d.close();d.onclose=()=>d.remove();
 d.querySelector('form').onsubmit=async e=>{e.preventDefault();let fd=new FormData(e.currentTarget),answers=pioneerQuestions.map((_,i)=>fd.getAll('q'+i).map(Number)),err=d.querySelector('.pioneer-survey-error');if(answers.some(a=>a.length===0)){err.textContent='すべての質問に回答してください。';return}let b=d.querySelector('[type=submit]');b.disabled=true;if(await pioneerAction('survey',{answers,memo:String(fd.get('memo')||'')})){d.close()}else{err.textContent='送信できませんでした。再試行してください。';b.disabled=false}};
 d.showModal();
}
function pioneerEquipSet(){if(!pioneerRewards.every(r=>pioneerState().claimed?.includes(r)))return;if(screen==='appearance'){let a=pioneerPreview(playerAvatar());if(!wardrobeTransfer(a,p))return;p.avatarAppearance=a;p.auraAuto=false;save();render()}else if(screen==='companionAppearance'&&companionAppearanceDraft){companionAppearanceDraft.next=pioneerPreview(companionAppearanceDraft.next);companionAppearanceDraft.auraAuto=false;render()}}
function pioneerSetRow(a){return pioneerCount()===6&&['appearance','companionAppearance'].includes(screen)?'<h3>βテスター限定</h3><div class="pioneer-hero">'+avatarSVG(pioneerPreview(a),true)+'<div><strong>原初の旅人</strong><button onclick="pioneerEquipSet()">セット装備</button></div></div>':''}
const pioneerDesign={cape:'#5c4c55',hat:'#59524b',lantern:'#8e7040',leather:'#82624a',scarf:'#957865'};
function pioneerCape(a,R,P){if(!pioneerPart("cape",a.cape))return false;
 const o='#292631',c=pioneerDesign.cape,shadow=avatarShade(c,.72),hi=avatarShade(c,1.17);
 P('12,25 36,25 43,30 47,52 43,55 40,53 37,56 33,54 25,56 19,54 15,57 11,54 6,55 1,51 5,30',o);
 P('13,27 35,27 41,31 45,51 43,53 40,51 37,54 33,52 25,54 19,52 15,55 11,52 6,53 3,50 7,31',c);
 P('8,30 13,27 16,29 10,39 7,51 4,49',hi);
 P('32,29 35,27 41,31 45,51 43,53 40,51 35,44',shadow);
 P('4,43 9,41 8,47 5,49',shadow);
 R(4,44,1,2,hi);R(6,45,1,2,hi);R(4,49,2,1,shadow);
 R(42,35,2,4,hi);R(42,36,1,1,shadow);return true;
}
function pioneerBody(a,R,P,c,t,p,s){
 if(a.outfit===pioneerID){const o='#322c29',dark=avatarShade(c,.72),light=avatarShade(c,1.18),leather=pioneerDesign.leather,scarf=pioneerDesign.scarf;
 // Replace the original tidy front detailing with a worn jacket and practical straps.
 P('14,29 34,29 36,34 33,45 26,46 24,44 21,47 14,46 12,34',c);
 P('15,32 22,30 23,39 19,43 14,41',light);
 P('25,31 32,30 34,37 31,43 26,44',dark);
 P('13,28 19,27 26,29 35,28 35,31 28,34 24,32 18,34 12,31',o);
 P('14,28 19,28 26,30 34,29 34,31 28,33 24,31 18,33 13,31',scarf);
 P('27,32 30,31 31,40 28,42 26,40',scarf);
 R(29,34,1,4,avatarShade(scarf,.72));
 // A diagonal carry strap and leather pouch.
 P('14,28 17,28 34,43 32,45 29,43 13,30',o);
 P('15,29 17,29 33,43 31,43',leather);
 R(21,35,3,3,'#756c53');R(22,36,1,1,o);
 R(13,42,21,2,o);R(14,42,19,1,leather);R(24,41,4,3,'#8d7752');R(25,42,2,1,o);
 R(12,41,7,7,o);R(13,42,5,5,leather);R(13,42,5,1,avatarShade(leather,1.3));R(15,44,1,2,'#8d7752');
 // Patched sleeves, fabric creases and mud scuffs.
 R(9,35,3,4,dark);R(9,36,3,1,light);R(35,36,3,4,dark);R(35,37,3,1,light);
 R(15,37,3,2,dark);R(16,37,1,1,light);R(31,39,2,2,light);R(32,40,1,1,dark);
 }if(pioneerPart("legColor",a.legColor)){R(17,48,3,2,avatarShade(p,1.22));R(17,49,1,1,avatarShade(p,.7));R(28,50,2,1,'#77634a');
 }if(pioneerPart('shoeColor',a.shoeColor)){R(12,52,4,1,'#847058');R(30,53,5,1,'#847058');}
}
function pioneerAura(i,R,P,v){if(i!==pioneerID)return false;
 const pts=[[4,18],[43,12],[2,38],[47,51]];
 v.push('<g opacity=".85">');
 for(const [x,y] of pts){R(x-1,y,3,1,'#c0a169');R(x,y-1,1,3,'#e7cb8b');R(x,y,1,1,'#f6e3b7')}
 v.push('</g>');return true;
}
function pioneerHeld(i,R,P,skin){if(i!==pioneerID)return false;
 const o='#292631',m=pioneerDesign.lantern;
 // Grip and carry handle, then lantern housing.
 R(37,40,3,2,o);R(39,38,5,2,o);R(38,39,2,4,o);R(43,39,2,4,o);R(39,39,4,1,m);
 P('39,42 44,42 47,45 47,52 45,54 38,54 36,52 36,45',o);
 P('40,44 43,44 45,46 45,51 44,52 39,52 38,51 38,46','#edc77c');
 R(39,46,5,5,'#ffdd84');R(40,47,3,4,'#fff1b0');R(41,48,2,3,'#fffbd9');
 R(37,44,9,1,m);R(37,52,9,1,m);R(38,45,1,7,m);R(44,45,1,7,m);R(41,45,1,7,avatarShade(m,.75));
 R(37,40,2,2,skin||'#e0ac82');return true;
}
function pioneerHat(a,R,P){if(a.hat!==pioneerID)return;
 const o='#302a2a',c=pioneerDesign.hat,t=pioneerDesign.leather,hi=avatarShade(c,1.22),dark=avatarShade(c,.73);
  P('5,12 9,7 16,4 22,1 29,2 35,5 40,10 42,13 37,15 11,14 7,15',o);
 P('8,12 12,8 17,6 22,3 28,4 34,7 38,11 39,13 37,13 10,12',c);
 P('12,9 17,6 22,3 27,4 23,6 17,7',hi);
 P('9,11 22,10 38,12 37,14 10,13',t);
 R(15,10,3,2,'#7c7058');R(16,10,1,1,c);R(27,5,3,2,dark);R(28,6,1,1,hi);
}
