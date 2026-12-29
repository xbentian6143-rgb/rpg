// Standalone trial and V2 share only the guest projection. No connection is
// created by this file. V2 explicitly supplies its own linked-account client.
const coopOnline=(()=>{
 const invalid=()=>{throw Error('貸出用の魔法や冒険者の情報を確認できません。')};
 function allocate(weights,total){
  const sum=weights.reduce((a,b)=>a+b,0);
  if(!sum)return weights.map(()=>0);
  const raw=weights.map(w=>w*total/sum),out=raw.map(Math.floor);
  const order=raw.map((_,i)=>i).sort((a,b)=>(raw[b]-out[b])-(raw[a]-out[a])||a-b);
  const left=total-out.reduce((a,b)=>a+b,0);
  for(let i=0;i<left;i++)out[order[i%order.length]]++;
  return out;
 }
 function avatar(a){
  if(typeof friendSafeAvatar==='function')return friendSafeAvatar(a);
  // Standalone trials may run without the friends or wardrobe scripts.
  const out=avatarData(12345);
  if(!a||typeof a!=='object'||Array.isArray(a))return out;
  for(const k of ['hairColor','skin','eyes','topColor','footwear','legColor','shoeColor']){
   if(typeof a[k]==='string'&&/^#[0-9a-f]{6}$/i.test(a[k]))out[k]=a[k];
  }
  for(const [k,max] of Object.entries({hair:11,palette:7,style:3,face:3,eyeShape:3,brow:2,mouth:3,hat:5,outfit:11,cape:3,accessory:1,held:9,aura:66})){
   if(Number.isInteger(a[k])&&a[k]>=0&&a[k]<=max)out[k]=a[k];
  }
  if(['男','女'].includes(a.gender))out.gender=a.gender;
  const slots=typeof wardrobeSlots==='undefined'?null:wardrobeSlots;
  const earring=id=>Number.isInteger(id)&&(slots?slots.isEarring(id):[2,3,104,246,247,248].includes(id));
  for(const k of ['hat','outfit','cape','accessory','held','aura']){
   if(!Number.isInteger(a[k])||a[k]<0||k==='accessory'&&earring(a[k]))continue;
   if((typeof endgamePart==='function'&&endgamePart(k,a[k]))||
      (typeof storyWardrobeItem==='function'&&storyWardrobeItem(k,a[k]))||
      (typeof pioneerPart==='function'&&pioneerPart(k,a[k]))||
      (typeof cosmeticParts==='function'&&cosmeticParts(k).some(x=>x.v===a[k])))out[k]=a[k];
  }
  if(typeof endgameAuraData!=='undefined'&&endgameAuraData.some(x=>x.id===a.aura))out.aura=a.aura;
  out.freckles=a.freckles===true;
  out.earring=earring(a.earring)?a.earring:earring(a.accessory)?a.accessory:0;
  if(slots)return slots.upgrade(out);
  out.footwear=(out.footwear===a.footwear&&out.footwear)||out.shoeColor||'#344c78';
  delete out.legColor;
  delete out.shoeColor;
  return out;
 }
 function deckOK(deck){
  return Array.isArray(deck)&&deck.length>=1&&deck.length<=6&&new Set(deck).size===deck.length&&
   deck.every(id=>typeof id==='string'&&/^[a-z0-9][a-z0-9_-]{0,99}$/i.test(id));
 }
 // Keep the old largest-remainder allocation and construction-cost curve.
 // Fold each selected spell's tuning into the copy exactly once, before scaling.
 function normalize(src,level){
  const source=src.level,keys=['hp','mp','power','defense'];
  if(![level,source].every(l=>Number.isSafeInteger(l)&&l>=1&&l<=100000)||
    !deckOK(src.learningDeck)||!Array.isArray(src.learning?.spells)||!Array.isArray(src.learning.active))invalid();
  let weights=keys.map(k=>Math.max(0,src[k]-100));
  if(!weights.every(Number.isSafeInteger))invalid();
  if(!weights.some(Boolean))weights=Array.isArray(src.g)&&src.g.length===4&&
   src.g.every(x=>Number.isFinite(x)&&x>=0)&&src.g.some(Boolean)?src.g:[1,1,1,1];
  const stats=allocate(weights,12*(level-1));
  const c={level,name:src.name,appearance:avatar(src.appearance),friendGuest:true,achievementStats:{},
   loanTuning:{},learningDeck:[...src.learningDeck],...JSON.parse(JSON.stringify({
    learning:src.learning,uses:src.uses||{},spellUses:src.spellUses||{}
   }))};
  keys.forEach((k,i)=>c[k]=100+stats[i]);
  const ratio=Math.min(1,(10+2.3*Math.sqrt(level-1))/(10+2.3*Math.sqrt(source-1)));
  const fields=Object.keys(learningTuneCaps);
  c.learning.spells=c.learningDeck.map(id=>{
   const s=learningEffectiveSpell(c.learning,id),def=learnDef(s);
   if(!def||def.retired||!Object.hasOwn(learningShape,s.form)||!learningShape[s.form].includes(s.shape)||
     !Number.isSafeInteger(s.budget)||s.budget<1||s.budget>10000||
     !fields.every(k=>Number.isInteger(s.stats[k])&&s.stats[k]>=-2&&s.stats[k]<=s.budget+10)||
     !Array.isArray(c.learning.talents?.[s.core]))invalid();
   // Show the original adjustment separately from level normalization. The
   // combat engine reads only learning.tuning, which is cleared below.
   const patch=c.learning.tuning?.[id];
   if(patch){
    const base=learningVariantForPatch(c.learning.spells.find(v=>v.id===id),patch);
    c.loanTuning[id]={delta:patch.delta||{}};
    if(s.shape!==base.shape)c.loanTuning[id].shape=s.shape;
   }
   if(ratio<1){
    const base=(def.tier==='basic'?3:def.tier==='advanced'?5:7)+learningFormCost(def,s.form);
    const budget=Math.max(base,Math.round(s.budget*ratio));
    const positive=fields.map(k=>Math.max(0,s.stats[k])),neg=fields.map(k=>Math.min(0,s.stats[k]));
    const total=Math.min(positive.reduce((a,b)=>a+b,0),Math.max(0,budget-base-neg.reduce((a,b)=>a+b,0)));
    const scaled=allocate(positive,total);
    s.stats=Object.fromEntries(fields.map((k,i)=>[k,neg[i]||scaled[i]]));
    s.budget=budget;
    delete s.tuningCost;
   }
   delete s.artVariants;
   return s;
  });
  c.learning.tuning={};
  return c;
 }

 function enabled(){
  return typeof friendListEnabled==='function' && friendListEnabled() && giftaleHosted() &&
   !(typeof giftaleReading!=='undefined'&&giftaleReading) &&
   (typeof navigator==='undefined'||navigator.onLine!==false) &&
   !!giftaleCloudUser && giftaleCloudReady && !giftaleCloudConflict && !giftaleResetting &&
   giftaleLinkKnownUser===giftaleCloudUser && giftaleLinkKnownState==='linked' &&
   typeof giftaleCloudClient?.rpc==='function';
 }
 const messages={
  stage_locked:'参加条件を確認してください。',invalid_encounter:'この共闘からはもう申請できません。',
  request_expired:'この共闘からの申請は終了しました。',
  invalid_deck:'貸し出す魔法を選び直してください。',invalid_spell:'貸し出せない魔法が含まれています。',
  expired:'候補の期限が切れました。もう一度、仲間を選んでください。',
  unavailable:'貸出内容が変わりました。もう一度、仲間を選んでください。',
  list_full:'フレンドと申請は合わせて50人までです。',
  friend_limit:'フレンドと申請は合わせて50人までです。',link_required:'アカウントの連携が必要です。'
 };
 async function rpc(op,payload={}){
  if(!enabled())throw Error('アカウントと通信状況を確認してください。');
  const user=giftaleCloudUser,owner=p,client=giftaleCloudClient;
  let result;
  try{result=await client.rpc('giftale_v2_coop',{op,payload})}
  catch{throw Error('通信状況を確認して、もう一度お試しください。')}
  if(!enabled()||giftaleCloudUser!==user||client!==giftaleCloudClient||p!==owner)throw Error('アカウントが変わりました。');
  if(result?.error||!result?.data){
   const code=result?.error?.message;
   const expired=op==='borrow'&&/^candidate_expired_[12]$/.test(code);
   const error=Error(expired?'貸出内容が変わりました。別の冒険者を選んでください。':
    Object.hasOwn(messages,code)?messages[code]:'共闘の情報を取得できませんでした。もう一度お試しください。');
   if(expired)error.expiredUid=payload.guests[Number(code.slice(-1))-1];
   if(result?.error?.code==='P0001'||expired||Object.hasOwn(messages,code))error.code=code;
   throw error;
  }
  return result.data;
 }
 async function sync(){
  if(!enabled())throw Error('通信状況を確認してください。');
  const owner=p,user=giftaleCloudUser;
  if(typeof giftaleCloudFlush==='function'&&!giftaleCloudLastOK){
   // Joining immediately after a clear can overlap its autosave.
   for(let n=0;n<20&&giftaleCloudBusy;n++)await new Promise(resolve=>setTimeout(resolve,100));
   if(enabled()&&owner===p&&user===giftaleCloudUser&&!giftaleCloudBusy&&!giftaleCloudLastOK)await giftaleCloudFlush();
  }
  if(!enabled()||owner!==p||user!==giftaleCloudUser||
   (typeof giftaleCloudLastOK!=='undefined'&&!giftaleCloudLastOK))throw Error('クラウドへの保存完了後に、もう一度お試しください。');
 }
 function option(row){
  if(!row||typeof row.uid!=='string'||!row.uid||!['friend','visitor'].includes(row.kind))invalid();
  const base={kind:row.kind,uid:row.uid,name:String(row.name||row.character?.name||'冒険者').slice(0,20)};
  if(['sent','incoming'].includes(row.pending))base.pending=row.pending;
  if(row.disabled)return {...base,disabled:String(row.disabled)};
  const character=normalize(row.character,p.level);
  character.name=base.name;
  return {...base,character,appearance:character.appearance};
 }
 function stageKey(i){
  if(!Number.isInteger(i)||!dungeonIds[i])throw Error('探索先を確認してください。');
  return dungeonIds[i];
 }
 async function list(i){
  if(!enabled())return [];
  const stage=stageKey(i);
  await sync();
  const data=await rpc('list',{stage}),seen=new Set(),options=[];
  for(const row of data.guests){
   try{
    const item=option(row);
    if(!seen.has(item.uid)){options.push(item);seen.add(item.uid)}
   }catch{ /* One obsolete loan must not hide other visitors. */ }
  }
  return options;
 }
 // Keep retry IDs only while the same candidate is alive in this party.
 const departures=new WeakMap();
 async function borrow(i,guests){
  const ids=guests.map(g=>g.uid);
  if(!ids.length||ids.length>2||new Set(ids).size!==ids.length||
    guests.some(g=>g.disabled||!g.uid||!['friend','visitor'].includes(g.kind)))invalid();
  const stage=stageKey(i),key=guests[0],prior=departures.get(key);
  const run=prior&&prior.stage===stage&&JSON.stringify(prior.guests)===JSON.stringify(ids)?prior.run:crypto.randomUUID();
  const payload={stage,guests:ids,run};
  departures.set(key,payload);
  let result;
  try{result=await rpc('borrow',payload)}
  catch(error){if(error.code)departures.delete(key);throw error}
  if(result.run!==run||result.guests?.length!==ids.length)invalid();
  const confirmed=ids.map((uid,j)=>{
   const row=result.guests.find(g=>g.uid===uid),item=option(row);
   if(item.disabled||item.kind!==guests[j].kind)invalid();
   if(item.kind==='friend'&&typeof row.bondKey==='string'&&/^[A-F0-9]{16}$/.test(row.bondKey))item.bondKey=row.bondKey;
   return item;
  });
  departures.delete(key);
  return {run,guests:confirmed};
 }
 async function finish(run,outcome){
  if(!run||!['clears','retreats','defeats'].includes(outcome))invalid();
  const data=await rpc('finish',{run,outcome});
  if(data.ok!==true)invalid();
  return data;
 }
 async function request(run,uid){
  if(!run||!uid)invalid();
  const data=await rpc('request_from_run',{run,uid});
  if(data.ok!==true||!['incoming','sent','friends'].includes(data.state))invalid();
  return data;
 }

 const scopeNames={off:'非公開',friends:'フレンドのみ',public:'ほかの冒険者にも公開'};
 function settings(){
  return enabled()&&p.records?.['sky-tower']
   ?'<button type="button" onclick="coopOnline.open()">共闘の貸出設定</button>':'';
 }
 function describe(s,c){
  const perf=learningPerformance(c.learning,s,c);
  return '<strong>'+esc(learnName(s,c.learning))+'</strong><br><small>'+esc(learnMeta(s))+
   '<br>射程 '+perf.range+' ・ '+(perf.attack?'威力 '+perf.damage+' ・ ':'')+
   (perf.hpCost?'消費HP '+perf.hpCost:'消費MP '+perf.mp)+'</small>';
 }
 function preview(c){
  return c.learningDeck.map(id=>'<p>'+describe(learningEffectiveSpell(c.learning,id),c)+'</p>').join('');
 }
 async function publish(visibility,deck){
  if(!Object.hasOwn(scopeNames,visibility))invalid();
  if(visibility!=='off'){
   if(!p.records?.['sky-tower'])invalid();
   normalize({...p,learningDeck:deck},p.level);
   await sync();
  }
  return rpc('publish',{visibility,deck:visibility==='off'?[]:deck});
 }
 async function open(){
  if(!settings()||document.getElementById('coop-lending'))return;
  const user=giftaleCloudUser,owner=p,dialog=document.createElement('dialog');
  dialog.id='coop-lending';
  dialog.className='guide-dialog';
  dialog.style.cssText='max-height:85dvh;overflow:auto;overscroll-behavior:contain';
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  document.body.append(dialog);
  dialog.showModal();
  const spells=p.learning.spells.filter(s=>{const def=learnDef(s);return def&&!def.retired});
  const allowed=id=>spells.some(s=>s.id===id);
  const current=()=>p.learningDeck.filter(allowed).slice(0,6);
  const valid=()=>dialog.open&&enabled()&&p===owner&&user===giftaleCloudUser;
  const close='<button type="button" data-act="close">閉じる</button>';
  const head='<h2>共闘の貸出設定</h2>';
  const button=(act,label)=>'<button type="button" data-act="'+act+'">'+label+'</button>';
  let data,scope,deck=[],busy=false;
  function paint(notice=''){
   if(!data){
    dialog.innerHTML=head+'<p role="status">'+esc(notice)+'</p>'+button('status','再読み込み')+close;
    return;
   }
   let published='';
   if(data.character&&data.visibility!=='off'){
    try{published='<details><summary>公開中の魔法を見る</summary>'+preview(data.character)+'</details>'}catch{}
   }
   const choices=spells.map((s,i)=>{
    const checked=deck.includes(s.id);
    return '<label style="display:flex;gap:.6rem;align-items:center;border-top:1px solid #8292aa55;padding:.6rem 0">'+
     '<input type="checkbox" data-spell="'+i+'" style="width:1.25rem;height:1.25rem;flex:none"'+
     (checked?' checked':deck.length>=6?' disabled':'')+'><span>'+describe(learningEffectiveSpell(p.learning,s.id),p)+'</span></label>';
   }).join('');
   const disclosure='<p>主人公の名前・外見・属性・能力と、選んだ魔法の才能・熟練度・改良内容を共有します。</p>'+
    '<p>ほかの冒険者はレベルを調整したあなたの分身を操作します。あなたのHP・MPや装備は変わりません。</p>'+
    '<p class="muted">公開した内容は更新するまでそのままです。非公開にすると新たな貸出が止まります。出発済みの冒険は続きます。</p>';
   const controls='<h3>公開範囲</h3>'+Object.entries(scopeNames).map(([key,label])=>
    '<label style="display:flex;gap:.5rem;align-items:center;min-height:44px"><input type="radio" name="coop-scope" value="'+key+'" style="width:1.25rem;height:1.25rem"'+
    (scope===key?' checked':'')+'>'+label+'</label>').join('');
   dialog.innerHTML=head+'<p role="status">'+esc(notice)+'</p><strong>現在の設定　'+esc(scopeNames[data.visibility])+'</strong>'+published+
    disclosure+controls+'<h3>貸し出す魔法　'+deck.length+' / 6</h3>'+button('current','いまの装備を使う')+
    '<details id="coop-choices"><summary>魔法を選び直す</summary>'+choices+'</details>'+
    (deck.length?'<h3>公開前の確認</h3>'+preview({...p,learningDeck:deck}):'<p>魔法を1〜6個選んでください。</p>')+
    '<button type="button" class="primary" data-act="save"'+(scope==='off'?data.visibility==='off'?' disabled':'':!deckOK(deck)?' disabled':'')+'>'+
    (scope==='off'?'貸出を停止する':data.visibility==='off'?'この内容で公開する':'この内容で更新する')+'</button>'+close;
  }
  function refresh(){
   const scroll=dialog.scrollTop,expanded=dialog.querySelector('#coop-choices')?.open;
   paint();
   dialog.querySelector('#coop-choices').open=!!expanded;
   dialog.scrollTop=scroll;
  }
  async function update(save){
   if(!valid())return dialog.close();
   busy=true;
   if(!data)paint('読み込み中…');
   for(const el of dialog.querySelectorAll('input,button:not([data-act="close"])'))el.disabled=true;
   try{
    const result=save?await publish(scope,deck):await rpc('status');
    if(!valid())return dialog.close();
    if(!Object.hasOwn(scopeNames,result.visibility))invalid();
    data=result;
    scope=data.visibility;
    deck=Array.isArray(data.deck)&&data.deck.length?data.deck.filter(allowed):current();
    paint(save?'貸出設定を保存しました。':'');
   }catch{
    if(!valid())return dialog.close();
    paint('貸出設定を確認できませんでした。クラウドへの保存と通信状況を確認し、もう一度お試しください。');
   }finally{busy=false;dialog.scrollTop=0}
  }
  dialog.onchange=event=>{
   if(busy)return;
   const el=event.target,s=spells[Number(el.dataset.spell)];
   if(el.name==='coop-scope')scope=el.value;
   else if(s){
    if(el.checked&&deck.length<6&&!deck.includes(s.id))deck.push(s.id);
    if(!el.checked)deck=deck.filter(id=>id!==s.id);
   }
   refresh();
  };
  dialog.onclick=event=>{
   const act=event.target.closest('button')?.dataset.act;
   if(act==='close')return dialog.close();
   if(busy)return;
   if(act==='status'||act==='save')return update(act==='save');
   if(act==='current'){deck=current();refresh()}
  };
  await update(false);
 }
 return {enabled,normalize,list,borrow,finish,request,settings,open};
})();
