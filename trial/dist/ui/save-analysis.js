'use strict';
const el=id=>document.getElementById(id),fmt=n=>Number.isFinite(n)?n.toLocaleString('ja-JP'):'—';
const make=(tag,value,cls)=>{const x=document.createElement(tag);if(value!=null)x.textContent=value;if(cls)x.className=cls;return x};
const add=(parent,tag,value,cls)=>{const x=make(tag,value,cls);parent.append(x);return x};
const talentClass=v=>v>=90?'talent-high':v<30?'talent-low':'talent-normal';
function table(parent,headers,rows,selected=-1){
 const wrap=add(parent,'div',null,'table-wrap'),t=add(wrap,'table'),head=add(add(t,'thead'),'tr');
 for(const h of headers)add(head,'th',h);
 const hasTalent=headers.some(h=>['強度','威力','持続適性'].includes(h));
 const body=add(t,'tbody');
 for(const [i,row] of rows.entries()){
  const tr=add(body,'tr',null,i===selected?'active-form':'');
  for(const v of row){const td=add(tr,'td',v);if(typeof v==='number'&&hasTalent)td.classList.add(talentClass(v))}
 }
}
const talentStatus={learned:'習得済み',eligible:'習得候補',ineligible:'対象外',inactive:'現在対象外',unknown:'不明'};
const talentHeaders=['名称','状態','強度','空間','射程','効率','平均'];
const talentRows=rows=>rows.map(r=>[r.name,talentStatus[r.status],r.strength??'—',r.area??'—',r.range??'—',r.efficiency??'—',r.mean??'—']);
function drawUtility(panel,r){
 const items=[['射程',r.range],['範囲展開',r.area],['消費効率',r.efficiency]].filter(([,value])=>!r.order||value!==null);
 if(!items.length)return;
 add(panel,'p','全方式共通の'+items.length+'項目　平均 '+fmt(r.utilityMean),'muted');
 const grid=add(panel,'div',null,'metrics');
 for(const [name,value] of items){
  const metric=add(grid,'div',null,'metric');add(metric,'small',name);
  add(metric,'strong',fmt(value),Number.isFinite(value)?talentClass(value):'');
 }
}
function drawAttribute(parent,m,r){
 const panel=add(parent,'div',null,'attribute-talents');
 add(panel,'h4',r.name+'の才能');
 drawUtility(panel,r);
 const learned=new Set(m.spells.filter(s=>s.core===r.id).map(s=>s.reach||s.form));
 const rows=Object.entries(r.forms).map(([form,t])=>[analysisFormNames[form],t.power??'—',t.effect??'—',learned.has(form)?'済':'未']);
 if(rows.length)table(panel,['方式','威力','補助効果','習得'],rows);
 else add(panel,'p','方式別の才能を確認できませんでした。','muted');
}
function drawArts(parent,arts){
 if(!arts.length){add(parent,'p','該当なし','muted');return}
 const common=arts.filter(r=>!r.forms);
 if(common.length)table(parent,talentHeaders,talentRows(common));
 for(const r of arts.filter(r=>r.forms)){
  const panel=add(parent,'div',null,'attribute-talents art-talents');
  const learned=r.status==='learned';
  add(panel,'h5',r.name+'　'+(learned?'Lv.'+fmt(r.learnedLevel)+' 習得':talentStatus[r.status]));
  if(r.metric==='duration')add(panel,'p','持続適性が高いほど、持続を延ばすときの追加MPが少なくなります。','muted');
  if(r.metric===null)add(panel,'p','この補助魔法には強度・持続適性がありません。','muted');
  drawUtility(panel,r);
  const headers=['方式',...(r.metric?[r.metric==='duration'?'持続適性':'強度']:[]),learned?'解放Lv':'解放時期','状態'];
  const rows=r.order.map(key=>{
   const t=r.forms[key];
   const time=learned?fmt(t.unlockLevel):t.levelsAfterLearning?'+'+t.levelsAfterLearning+'Lv':'習得時';
   const status=t.selected?'選択中':t.unlocked?'解放済み':learned?'未解放':'候補';
   return [analysisArtFormNames[key],...(r.metric?[t.strength??'—']:[]),time,status];
  });
  table(panel,headers,rows,r.order.indexOf(r.selectedForm));
 }
}
function drawTalents(m,parent){
 add(parent,'h3','才能・習得適性');
 if(!m.talents){add(parent,'p','才能情報を取得できませんでした。','muted');return}
 const {attributes,arts}=m.talents;
 const current=attributes.filter(r=>r.status==='learned'||r.status==='eligible');
 const other=attributes.filter(r=>!current.includes(r));
 const known=arts.filter(r=>r.status==='learned');
 const future=arts.filter(r=>r.status==='eligible');
 const remaining=arts.filter(r=>!known.includes(r)&&!future.includes(r));
 add(parent,'p','各0〜100。90以上は緑、30未満は橙。強度は効果強度、空間は範囲展開、効率は消費効率を表します。','muted');
 if(attributes.some(r=>r.forms)){
  add(parent,'p','習得は、その方式の魔法を1つでも覚えているかを示します。補助効果の「—」は対象外または不明です。','muted');
  for(const r of current)drawAttribute(parent,m,r);
 }else{
  add(parent,'h4','現在の属性');
  add(parent,'p','この冒険では、近距離単点と遠距離単点を含む全方式で属性ごとの強度が共通です。','muted');
  table(parent,talentHeaders,talentRows(current));
  const attr=add(parent,'details');add(attr,'summary','その他の属性の才能（'+other.length+'種）');
  add(attr,'p','未覚醒の属性も現在対象外に含まれます。','muted');
  table(attr,talentHeaders,talentRows(other));
 }
 add(parent,'h4','習得済みの補助魔法（'+known.length+'種）');
 if(arts.some(r=>r.forms))add(parent,'p','方式を選べる補助魔法は習得時に2方式まで、以後3Lvごとに1方式ずつ解放されます。','muted');
 drawArts(parent,known);
 add(parent,'h4','今後習得可能な補助魔法（'+future.length+'種）');
 add(parent,'p','現在の適性に基づく未習得の候補です。習得時期・習得そのものは保証されません。','muted');
 drawArts(parent,future);
 const rest=add(parent,'details');
 if(arts.some(r=>r.forms)){
  add(rest,'summary','習得対象外の補助魔法（'+remaining.length+'種）');
  add(rest,'p',remaining.map(r=>r.name).join('、'),'muted');
 }else{
  add(rest,'summary','その他の補助魔法の才能（'+remaining.length+'種）');
  if(remaining.length)table(rest,talentHeaders,talentRows(remaining));
 }
}
function drawMember(m,parent){
 const a=add(parent,'article');add(a,'h2',m.name+'  Lv.'+m.level);add(a,'p',m.role+' / '+(m.attributes.map(x=>x.name).join('・')||'属性情報なし'),'muted');
 if(m.buildError)add(a,'p','魔法書の再構成に失敗しました。保存済み使用回数は表示しています。','muted');
 drawTalents(m,a);
 const total=m.recordedTotals,uses=m.cores.reduce((s,c)=>s+c.uses,0),grid=add(a,'div',null,'metrics');
 for(const [label,v] of [['使用回数',uses],['実ダメージ',total.damage],['HP回復',total.heal]]){const b=add(grid,'div',null,'metric');add(b,'strong',fmt(v));add(b,'small',label)}
 add(a,'h3','属性・補助魔法別');table(a,['名称','使用','ダメージ','消費MP'],m.cores.slice().sort((a,b)=>b.uses-a.uses).map(c=>[c.name,fmt(c.uses),fmt(c.recorded.damage),fmt(c.recorded.mp)]));
 const details=add(a,'details');details.open=true;add(details,'summary','魔法別使用回数（'+m.spells.length+'件）');
 if(m.spells.some(s=>s.artForm))add(details,'p','補助魔法の系統は現在選択中の方式です。使用回数は全方式の合計です。','muted');
 table(details,['魔法','系統','習得Lv','使用','装備'],m.spells.slice().sort((a,b)=>b.uses-a.uses).map(s=>[s.name,analysisArtFormNames[s.artForm]||analysisFormNames[s.reach||s.form]||(s.form==='basic'?'基礎':'—'),fmt(s.learnedLevel),fmt(s.uses),s.unknown?'—':s.equipped?'○':'—']));
 add(a,'p','詳細統計：記録済み '+fmt(total.casts)+'回／直近履歴 '+fmt(m.recentCastCount)+'回（最大300）','muted');
}
let exported='';
function refresh(){
 const slot=el('slot').value;el('back').href=analysisSlots[slot].url;el('members').replaceChildren();el('actions').hidden=true;el('export').hidden=true;exported='';
 try{
  const p=analysisRead(localStorage,slot);
  if(!p){el('status').textContent='このブラウザに選択した冒険のセーブが見つかりません。いつものブラウザで開いてください。';return}
  const report=analysisReport(p,slot);
  el('status').textContent='Lv.'+p.level+' / '+report.members.length+'人の記録を読み取りました。';
  exported=JSON.stringify(report);el('export').value=exported;
  for(const m of report.members)drawMember(m,el('members'));
  el('actions').hidden=false;
 }catch(e){el('status').textContent='記録を読み取れませんでした。セーブは変更していません。';console.warn('Analysis unavailable',e)}
}
const requested=new URLSearchParams(location.search).get('save');
el('slot').value=Object.prototype.hasOwnProperty.call(analysisSlots,requested)?requested:'map';
el('slot').addEventListener('change',refresh);
el('copy').addEventListener('click',async()=>{
 if(!exported)return;
 try{await navigator.clipboard.writeText(exported);el('status').textContent='全員分の分析データをコピーしました。ChatGPTに貼り付けてください。'}
 catch{el('export').hidden=false;el('export').focus();el('export').select();el('status').textContent='コピーできない場合は、表示された全文を選択してコピーしてください。'}
});
el('download').addEventListener('click',()=>{
 if(!exported)return;const url=URL.createObjectURL(new Blob([exported],{type:'application/json'})),a=make('a');a.href=url;a.download='giftale-analysis-'+el('slot').value+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
refresh();
