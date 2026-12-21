// node tests/coop-online.cjs — synthetic visitors, no private save or network.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=file=>fs.readFileSync('dist/'+file+'.js','utf8');
const ctx=vm.createContext({assert,console,crypto:require('node:crypto').webcrypto});
for(const file of ['data/learning-catalog','core/learning','core/learning-tuning','core/learning-performance','core/renewal','core/coop-online','core/coop-guild']){
 vm.runInContext(read(file),ctx,{filename:file+'.js'});
}
vm.runInContext([read('game'),read('ui/avatars')].join('\n').split('\n')
 .filter(line=>/^function (avatarData|learnDef|learnName|learnBaseName|learnMeta)\(|^const (avatarPalettes|learnShapeNames|learnForms|learnSpecialPrefixes|singleNames|areaNames)=/.test(line))
 .join('\n'),ctx);
vm.runInContext(`
(async()=>{
 assert.equal(coopOnline.enabled(),false);
 assert.equal(coopOnline.settings(),'');
 assert.deepEqual(await coopOnline.list(0),[]);
 for(const {id} of coopGuild){
  const npc=coopGuildBuild(id,11);
  assert.equal(npc.hp+npc.mp+npc.power+npc.defense,520);
  assert.equal(npc.learning.active.length,1);
 }
 const learning=learningCreate(32,false,3,4,true);
 learningAdvance(learning,11);
 const spell=learning.spells.find(s=>s.form==='basic'&&!s.core.startsWith('@'));
 const id=spell.id;
 const tune=spell.stats.strength>0?{strength:-1}:{efficiency:-1};
 learningTuneSave(learning,id,{delta:tune});
 const src={name:'エリ',level:11,hp:117,mp:138,power:137,defense:128,appearance:avatarData(12),learning,learningDeck:[id],
  uses:{[spell.core]:12},spellUses:{[id]:11},records:{private:1}};
 const before=JSON.stringify(src),high=coopOnline.normalize(src,15),low=coopOnline.normalize(src,6);
 assert.deepEqual(high.learning.spells[0],learningEffectiveSpell(learning,id));
 assert.equal(high.learning.spells.length,1);
 assert.equal(low.hp+low.mp+low.power+low.defense,460);
 assert(low.learning.spells[0].budget<spell.budget);
 assert.deepEqual(low.learning.tuning,{});
 assert.deepEqual(low.loanTuning[id],{delta:tune});
 assert(!high.records);
 high.spellUses[id]++;
 high.learning.talents[spell.core][1]=0;
 assert.equal(JSON.stringify(src),before);
 for(const deck of [[],[id,id],['missing']])assert.throws(()=>coopOnline.normalize({...src,learningDeck:deck},11));
 const dash={...spell,id:'learn-11-55',core:'@dash',form:'area',shape:'cross',target:'tile',fixedStrength:true};
 const teleport=coopOnline.normalize({...src,learning:{...learning,talents:{'@dash':[0,40,50,60]},spells:[dash]},learningDeck:[dash.id]},11);
 assert.equal(teleport.learning.spells[0].core,'@dash');

 const calls=[],row={kind:'visitor',uid:'first',character:src,pending:'incoming'},ally={...row,kind:'friend',uid:'second',pending:null};
 const bondKey='123456789ABCDEF0';
 globalThis.dungeonIds=['guild-trial-swarm'];
 globalThis.p={...src,records:{'sky-tower':{count:1}}};
 globalThis.giftaleHosted=globalThis.friendListEnabled=()=>true;
 Object.assign(globalThis,{giftaleCloudUser:'self',giftaleLinkKnownUser:'self',giftaleCloudReady:true,giftaleCloudConflict:false,
  giftaleReading:false,giftaleResetting:false,giftaleLinkKnownState:'guest',esc:String});
 let failed=false,retry=false,swap=false,full=false,visibility='off';
 globalThis.giftaleCloudClient={rpc:async(name,{op,payload})=>{
  assert.equal(name,'giftale_v2_coop');calls.push({op,payload});
  if(swap)giftaleCloudUser='different';
  if(op==='list')return {data:{guests:[row,row,ally,{kind:'friend',uid:'third',disabled:'貸出を停止中'},{kind:'visitor',uid:'broken'}]}};
  if(op==='borrow'){
   if(failed)return {error:{message:'candidate_expired_2'}};
   if(retry){retry=false;throw Error('offline')}
   return {data:{run:payload.run,guests:[{...ally,bondKey},{...row,bondKey}]}};
  }
  if(op==='finish')return {data:{ok:true}};
  if(op==='request_from_run')return full?{error:{message:'list_full'}}:{data:{ok:true,state:'sent'}};
  if(op==='publish'){visibility=payload.visibility;return {data:payload}}
  if(op==='status')return {data:{visibility,deck:[]}};
  assert.fail(op);
 }};
 assert.equal(coopOnline.enabled(),false);
 giftaleLinkKnownState='linked';giftaleReading=true;
 assert.deepEqual(await coopOnline.list(0),[]);
 assert.equal(calls.length,0);
 giftaleReading=false;
 assert.equal(coopOnline.enabled(),true);
 assert(coopOnline.settings().includes('共闘の貸出設定'));
 const options=await coopOnline.list(0);
 assert.deepEqual(calls[0].payload,{stage:'guild-trial-swarm'});
 assert.equal(options.length,3);assert.equal(options[0].pending,'incoming');assert(options[2].disabled);
 const pair=options.slice(0,2);
 await assert.rejects(coopOnline.borrow(0,[row,row]));
 await assert.rejects(coopOnline.borrow(0,[options[2]]));
 failed=true;await assert.rejects(coopOnline.borrow(0,pair),e=>e.expiredUid==='second');
 failed=false;retry=true;await assert.rejects(coopOnline.borrow(0,pair));
 const {run,guests}=await coopOnline.borrow(0,pair);
 assert.equal(run,calls.at(-2).payload.run);
 assert.deepEqual(guests.map(g=>g.uid),['first','second']);
 assert.equal(guests[0].bondKey,undefined);
 assert.equal(guests[1].bondKey,bondKey);
 assert.notEqual(guests[0].character,options[0].character);
 await coopOnline.finish(run,'clears');
 assert.equal((await coopOnline.request(run,'first')).state,'sent');
 assert.deepEqual(calls.at(-1),{op:'request_from_run',payload:{run,uid:'first'}});
 full=true;await assert.rejects(coopOnline.request(run,'first'),e=>e.code==='list_full'&&e.message.includes('50人'));
 assert.equal(JSON.stringify(src),before);
 const choices={open:false},dialog={style:{},addEventListener(){},showModal(){this.open=true},close(){this.open=false},querySelectorAll(){return []},querySelector(){return choices}};
 globalThis.document={createElement(){return dialog},body:{append(){}},getElementById(){return null}};
 await coopOnline.open();
 assert(dialog.innerHTML.includes('非公開'));
 const press=act=>dialog.onclick({target:{closest:()=>({dataset:{act}})}});
 dialog.onchange({target:{name:'coop-scope',value:'friends',dataset:{}}});
 assert.equal(visibility,'off');
 await press('save');
 assert.equal(visibility,'friends');
 assert.deepEqual(calls.at(-1),{op:'publish',payload:{visibility:'friends',deck:[id]}});
 dialog.onchange({target:{name:'coop-scope',value:'off',dataset:{}}});
 await press('save');
 assert.equal(visibility,'off');
 assert.deepEqual(calls.at(-1),{op:'publish',payload:{visibility:'off',deck:[]}});
 swap=true;
 await assert.rejects(coopOnline.list(0));
 console.log('Co-op projection, offline gate, publication, loan and encounter requests passed.');
})()
`,ctx).catch(e=>{console.error(e);process.exitCode=1});
