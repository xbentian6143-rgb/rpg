// Independent, read-only report. Never load game.js or account.js.
const analysisSlots={map:{key:'giftale-map-save-v1',label:'門の向こうへ',url:'./?save=map'},talents:{key:'giftale-talents-save-v1',label:'方式別の才能',url:'./?save=talents'},arts:{key:'giftale-arts-save-v1',label:'補助魔法の方式選択',url:'./?save=arts'},normal:{key:'giftale-journey-save-v7',label:'新序章',url:'./'},previous:{key:'giftale-renewal-save-v1',label:'以前の冒険',url:'./?save=previous'}};
const analysisDefs=new Map([...learningAttributes,...learningArts].map(a=>[a.id,a]));
const analysisName=id=>analysisDefs.get(id)?.name||id;
const analysisNum=n=>Number.isFinite(n)?n:0;
const analysisMap=o=>Object.fromEntries(Object.entries(o||{}).filter(([,v])=>Number.isFinite(v)));
const analysisNested=o=>Object.fromEntries(Object.entries(o||{}).map(([k,v])=>[k,analysisMap(v)]));
function analysisRead(storage,slot){
 const raw=storage.getItem(analysisSlots[slot].key);
 if(raw===null)return null;
 const a=JSON.parse(raw),p=a.characters?.[a.activeCharacterId]?.progress;
 if(a.schemaVersion!==1||!p||!Number.isInteger(p.level)||p.level<1||p.level>10000)throw Error('セーブ形式を読み取れませんでした。');
 return p;
}
function analysisCompanion(owner,hero){
 const n={level:hero.level,learning:giftaleCompanionBook(owner.seed,owner),uses:{...owner.uses},spellUses:{...owner.spellUses}};
 rebuildBaseStats(n,learningRandom(owner.seed^0x63c52b8e));
 giftaleCompanionProgress(owner,n.learning,hero.level);
 retireEffectBuff(n);
 if((hero.records?.['union-sanctuary']||hero.records?.['world-tree'])&&!['invite','joined','leader'].includes(hero.returnMap?.pending)&&owner.magicTuning){
  n.learning.tuning={};
  for(const [id,patch] of Object.entries(owner.magicTuning)){
   const s=n.learning.spells.find(x=>x.id===id);
   if(s&&learningStoredPatch(s,patch))n.learning.tuning[id]=JSON.parse(JSON.stringify(patch));
  }
 }
 learningEnableBalance(n.learning);
 const manual=(hero.records?.['union-sanctuary']||hero.records?.['world-tree'])&&!['invite','joined','leader'].includes(hero.returnMap?.pending)&&Array.isArray(owner.manualDeck)?[...new Set(owner.manualDeck)].filter(id=>n.learning.spells.some(s=>s.id===id)).slice(0,6):[];
 n.learningDeck=manual.length?manual:giftaleCompanionAuto(owner,n);
 return n;
}
// Raw aptitude values are not affected by tuning or proficiency. Do not infer
// missing values from a spell's current performance.
const analysisFormNames={melee:'近距離単点',ranged:'遠距離単点',aura:'周囲',emission:'放出',area:'範囲',placement:'設置'};
const analysisArtFormNames={self:'自分単点',basic:'指定単点',aura:'周囲',emission:'放出',area:'範囲',placement:'設置'};
function analysisActive(state){
 const active=state?.active||[];
 // V3+ reserves a second attribute before it is awakened. Keep its identity private.
 return state?.talentRules>=3?active.filter(id=>state.spells?.some(s=>s.core===id)):active;
}
function analysisFormTalents(state,id){
 const forms=state.formTalents?.[id],out={};
 for(const key of Object.keys(analysisFormNames)){
  const t=forms?.[key];if(!t)continue;
  out[key]={power:Number.isFinite(t.power)?t.power:null,effect:Number.isFinite(t.effect)?t.effect:null};
 }
 return out;
}
function analysisArtTalents(state,id){
 const talent=state.artTalents[id],spell=state.spells?.find(s=>s.core===id);
 const learnedLevel=spell?.level??null,forms={};
 let selectedForm=null;
 if(spell){try{selectedForm=learningEffectiveSpell(state,spell.id).artForm??null}catch{}}
 const order=talent.order.filter(key=>Object.hasOwn(analysisArtFormNames,key));
 for(const [i,key] of order.entries()){
  const strength=talent.forms[key]?.strength,owned=state.fixedArtForms?state.spells.find(s=>s.core===id&&s.artForm===key):null,levelsAfterLearning=state.fixedArtForms?(owned?owned.level-learnedLevel:null):learningArtUnlockLevel({level:0},i);
  // The unlock schedule is relative until the art is learned. Only report
  // actually available forms as unlocked, even for incomplete saves.
  forms[key]={strength:talent.metric&&Number.isFinite(strength)?strength:null,
   levelsAfterLearning,unlockLevel:state.fixedArtForms?owned?.level??null:learnedLevel===null?null:learnedLevel+levelsAfterLearning,
   unlocked:state.fixedArtForms?!!owned:!!spell?.artVariants?.[key],selected:state.fixedArtForms?false:key===selectedForm};
 }
 return {metric:talent.metric,learnedLevel,selectedForm:state.fixedArtForms?null:selectedForm,order,forms,...(state.fixedArtForms?{fixedForms:true}:{})};
}
function analysisTalents(state){
 if(!state?.talents)return null;
 const learned=new Set((state.spells||[]).map(s=>s.core)),active=analysisActive(state);
 const fields=['strength','area','range','efficiency'];
 const row=(a,status)=>{
  const raw=state.talents[a.id];
  const values=Object.fromEntries(fields.map((key,i)=>[key,Number.isFinite(raw?.[i])?raw[i]:null]));
  const art=state.talentRules===4&&state.artTalents?.[a.id];
  if(art||(state.talentRules>=3&&!a.id.startsWith('@'))){
   // Slot zero is a compatibility aggregate. It is not the strength of any spell.
   const active=status==='learned'||status==='eligible';
   const {area,range,efficiency}=active?values:{area:null,range:null,efficiency:null};
   const utility=[area,range,efficiency].filter(Number.isFinite);
   const utilityMean=utility.length>0&&(art||utility.length===3)?Math.round(utility.reduce((a,b)=>a+b,0)*100/utility.length)/100:null;
   const detail=art&&active?analysisArtTalents(state,a.id):{forms:active?analysisFormTalents(state,a.id):{}};
   return {id:a.id,name:a.name,tier:a.tier,status,strength:null,area,range,efficiency,mean:null,...detail,utilityMean};
  }
  const mean=fields.every(k=>values[k]!==null)?Math.round(fields.reduce((sum,k)=>sum+values[k],0)/4*100)/100:null;
  return {id:a.id,name:a.name,tier:a.tier,status,...values,mean};
 };
 return {
  attributes:learningAttributes.map(a=>row(a,learned.has(a.id)?'learned':Array.isArray(state.active)?(active.includes(a.id)?'eligible':'inactive'):'unknown')),
  arts:learningArts.filter(a=>!a.retired).map(a=>row(a,learned.has(a.id)?'learned':Array.isArray(state.arts)?(state.arts.includes(a.id)?'eligible':'ineligible'):'unknown'))
 };
}
function analysisMember(owner,hero,index){
 let n=index===0?{...hero,learning:hero.learning?JSON.parse(JSON.stringify(hero.learning)):null}:null,buildError=false;
 if(index===0)learningEnableBalance(n.learning);
 if(index!==0){try{n=analysisCompanion(owner,hero)}catch{buildError=true}}
 const state=n?.learning,style=owner.achievementStats?.styleV1||{},uses=analysisMap(owner.uses),spellUses=analysisMap(owner.spellUses);
 const learned=(state?.spells||[]).map(s=>{
  let name=s.core,performance=null,selected=s;
  try{name=learnName(s,state)}catch{}
  try{const effective=learningEffectiveSpell(state,s.id);
   if(s.artForm)selected=effective;
   const c=learningPerformance(state,effective,n);
   performance={mp:c.mp,damage:c.damage,range:c.range,tiles:c.tiles,effect:c.effect,duration:c.duration};
  }catch{}
  return {id:s.id,name,core:s.core,attribute:analysisName(s.core),learnedLevel:s.level,form:selected.form,shape:selected.shape,reach:selected.reach??null,
   ...(s.artForm?{artForm:selected.artForm,initialArtForm:s.artForm,...(s.fixedArtForm?{fixedForm:true}:{})}:{}),
   equipped:(n?.learningDeck||[]).includes(s.id),uses:analysisNum(spellUses[s.id]),performance};
 });
 const known=new Set(learned.map(s=>s.id));
 for(const [id,count] of Object.entries(spellUses))if(!known.has(id))learned.push({id,name:'過去・不明の魔法 '+id,core:null,uses:count,unknown:true});
 const active=analysisActive(state);
 const byCore=analysisNested(style.byCore),cores=[...new Set([...Object.keys(uses),...Object.keys(byCore),...active,...learned.map(s=>s.core).filter(Boolean)])].map(id=>({id,name:analysisName(id),kind:id.startsWith('@')?'術式':'属性',uses:analysisNum(uses[id]),recorded:byCore[id]||{}}));
 // Preserve the bounded histories, aggregated for easy copying. Old missing samples are not inferred.
 const sampleGroups=new Map();
 for(const e of style.casts||[]){
  const key=JSON.stringify([e.core,e.form,e.shape,e.effect]);
  let g=sampleGroups.get(key);
  if(!g){g={core:e.core,form:e.form,shape:e.shape,effect:e.effect,count:0,metrics:{}};sampleGroups.set(key,g)}
  g.count++;for(const [k,v] of Object.entries(analysisMap(e)))g.metrics[k]=(g.metrics[k]||0)+v;
 }
 const runs=(style.runs||[]).map(r=>({id:r.id,outcome:r.outcome,...analysisMap(r)}));
 return {role:index===0?'主人公':'仲間'+index,name:index===0?(hero.avatarName||'あなた'):(owner.name||'仲間'+index),level:hero.level,
  joinedLevel:index===0?1:owner.joined??null,attributes:active.map(id=>({id,name:analysisName(id)})),
  secondAwakened:index===0?null:owner.secondAwakened??null,buildError,stats:n?Object.fromEntries(['hp','mp','power','defense'].map(k=>[k,n[k]??null])):null,
  talents:analysisTalents(state),cores,spells:learned,recordedTotals:analysisMap(style.totals),attackDamage:style.attackDamageV1?{...analysisMap(style.attackDamageV1),complete:style.attackDamageV1.complete===true}:null,
  recentCastCount:(style.casts||[]).length,recentCastGroups:[...sampleGroups.values()],recentRuns:runs};
}
function analysisReport(hero,slot){
 const members=[hero,hero.companion,...(hero.extraCompanions||[])].filter(Boolean);
 const rules=members.map((m,i)=>i===0?m.learning?.talentRules:m.talentRules);
 const notes=rules.some(rule=>rule>=3)?
  ['方式別の属性は forms に威力（power）と補助効果（effect）を記録。melee=近距離単点、ranged=遠距離単点、aura=周囲、emission=放出、area=範囲、placement=設置。effect のない方式は null。未習得方式も含む。',
   'forms がある属性は strength と mean を使わず、utilityMean に射程・範囲展開・消費効率の平均を表示。現在対象外の属性は数値を非表示。']:[];
 if(rules.includes(4))notes.push(
  '方式別の補助魔法の forms は旧方式では解放順、新方式では候補一覧。self=自分単点、basic=指定単点、aura=周囲、emission=放出、area=範囲、placement=設置。方式ごとの strength は metric が strength なら効果強度、duration なら持続適性（持続延長時の追加MPを抑える）、null なら対象外。utilityMean は対象外（null）を除いた共通項目の平均。',
  'unlocked=解放済み、selected=選択中、unlockLevel=解放Lv（未習得は null）、levelsAfterLearning=習得から解放までのLv差。旧方式の artForm は選択中、新方式の fixedForm=true は習得時に固定された方式。新方式の解放Lvは実際の習得Lv、未習得のLv差はnull。補助魔法の使用回数は全方式の合計、個別魔法のusesは各方式別。');
 return {format:'Giftale-analysis-v1',slot,level:hero.level,notes:['uses = 保存済み使用回数。recordedTotals / recorded = チュートリアルを除く記録済み戦闘統計。','recentCastGroups = 最大300発の保存履歴を属性・形式・形状・効果別に集約。recentRuns = 最大50戦の履歴。','ダメージは実際に減ったHP（過剰ダメージを除く）。詳細記録は魔法ID別ではない。','仲間の魔法書は保存された設定から再構成。過去・不明IDも残す。未記録の戦闘は推測しない。','talents = 属性・補助魔法ごとの生まれ持つ才能（0〜100）。strength=効果強度、area=空間展開、range=射程、efficiency=消費効率。meanは4項目の平均。nullは不明。','補助魔法status: learned=習得済み、eligible=未習得・習得候補、ineligible=習得対象外。候補は習得を保証しない。廃止補助魔法は除外。属性inactive=現在の習得対象外（未覚醒の属性も含む）。',...notes],
  dungeonRecords:Object.entries(hero.records||{}).map(([id,r])=>({id,...analysisMap(r)})),members:members.map((m,i)=>analysisMember(m,hero,i))};
}
