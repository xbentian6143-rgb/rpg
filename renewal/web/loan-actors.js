 // Companion books are reconstructed from the recruit at the current level.
 // Project only the equipped forms. Seeds, unlearned attributes, journal entries,
 // unrelated spells and even alternative forms never enter the lending request.
 function loanBuild(c,deck){
  const fields=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj&&
   (obj[k]===null||['number','boolean','string'].includes(typeof obj[k]))).map(k=>[k,obj[k]]));
  const stats=['strength','efficiency','range','area','duration'],l=c.learning;
  const learning={...fields(l,['version','magicRevision','balanceVersion','attackFormsVersion',
   'fixedArtForms','renewalOpeningVersion','renewalVersion','talentRules']),
   active:[...l.active],spells:[],tuning:{},talents:{},formTalents:{},artTalents:{}};
  const uses={},spellUses={};
  for(const id of deck){
   const original=l.spells.find(s=>s.id===id),patch=l.tuning?.[id];
   const s=learningVariantForPatch(original,patch||{}),k=s.core;
   if(!learnDef(s)||learnDef(s).retired||(!k.startsWith('@')&&!l.active.includes(k)))invalid();
   learning.spells.push({...fields(s,['core','level','form','shape','target','budget','reach',
    'artForm','fixedStrength','fixedArtForm']),id,stats:fields(s.stats,stats)});
   if(patch)learning.tuning[id]={shape:patch.shape??s.shape,delta:fields(patch.delta,stats)};
   uses[k]=Number(c.uses?.[k])||0;spellUses[id]=Number(c.spellUses?.[id])||0;
   learning.talents[k]=l.talents[k].slice(0,4);
   if(l.talentRules>=3&&!k.startsWith('@')){
    const f=learningFormKey(s);
    (learning.formTalents[k]??={})[f]=fields(l.formTalents[k][f],['power','effect']);
   }else if(l.talentRules===4&&s.artForm){
    const a=l.artTalents[k],f=s.artForm;
    (learning.artTalents[k]??={metric:a.metric,forms:{}}).forms[f]=fields(a.forms[f],['strength']);
   }
  }
  return {...fields(c,['level','hp','mp','power','defense']),g:c.g?.slice(0,4),learning,uses,spellUses};
 }
 function loanActors(){
  return [p,...roster()].map((owner,slot)=>{
   const name=slot?String(owner.name||'冒険者'):giftalePlayerName(p.avatarName);
   const build={avatarName:name,avatarAppearance:avatar(slot?owner.appearance||avatarData(owner.seed):playerAvatar())};
   const id=slot&&!companionWardrobeUnlocked()?titleBest(owner)?.id:owner.titleEquipped;
   const title=typeof id==='string'&&owner.titleUnlocked?.includes(id)?titleEntry(id)?.name||'':'';
   const actor={slot,name,build,title,titleId:title?id:'',deck:[]};
   try{
    // Some legacy migrations in companionBuild write back usage counters.
    // Only the detached owner participates in those migrations.
    const c=slot?companionBuild(owner.seed,p.level,false,JSON.parse(JSON.stringify(owner))):p;
    if(!deckOK(c.learningDeck))return actor;
    const deck=[...c.learningDeck];
    Object.assign(build,loanBuild(c,deck));
    actor.deck=deck;
   }catch{ /* Keep this slot editable even if an old spell cannot be lent. */ }
   return actor;
  });
 }
