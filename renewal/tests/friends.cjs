const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/../web/friends.js','utf8');
const me='FADE123456780901', peer='AFAB000933BBB00F';
let dialog,code='',calls=[],answer={code:me,links:[]};
const ctx={
  giftaleHosted:()=>true,friendChapterUnlocked:()=>true,giftaleCloudReady:true,
  giftaleCloudUser:'v2user',giftaleLinkKnownUser:'v2user',giftaleLinkKnownState:'linked',
  giftaleCloudConflict:false,giftaleResetting:false,
  giftaleCloudClient:{rpc:async(name,{op,code})=>{calls.push([name,op,code]);return {data:answer}}},
  esc:s=>String(s).replace(/</g,'&lt;'),confirm:()=>true,
  document:{
    createElement(){return dialog={style:{},open:false,showModal(){this.open=true},close(){this.open=false},remove(){this.open=false},
      addEventListener(){},querySelectorAll:()=>[],querySelector:()=>({value:code})}},
    body:{append(){}},getElementById:()=>dialog?.open?dialog:null
  },
  p:{avatarName:'主人公'},screen:'home',partyManagementUnlocked:()=>true,
  chapterAvailable:()=>true,chapterSize:()=>2,freePartyMin:()=>2,mainCompanion:()=>null,roster:()=>[{name:'仲間1'},{name:'仲間2'}],
  giftalePlayerName:x=>x,playerAvatar:()=>null,render(){}, freePartyDraft:null, freePartyStart(){this.started=true}
};
vm.createContext(ctx);vm.runInContext(src,ctx);
const click=(op,index='')=>dialog.onclick({target:{closest:()=>({dataset:{op,index}})}});
(async()=>{
  ctx.friendChooseParty(2,['npc:1','npc:0']);
  assert.deepEqual(Array.from(ctx.friendParty.selected),[2,1]);
  assert(!ctx.friendPartyValid({...ctx.friendParty,selected:[0,0]}));
  ctx.friendPartyStart();assert.deepEqual(Array.from(ctx.freePartyDraft.selected),[2,1]);
  ctx.friendChooseParty(2,['npc:-1','unavailable']);
  assert.deepEqual(Array.from(ctx.friendParty.selected),[0,1]);assert.equal(calls.length,0);

  ctx.giftaleLinkKnownState='guest';await ctx.friendOpen();
  assert.match(dialog.innerHTML,/Google連携/);assert.equal(calls.length,0);await click('close');
  ctx.giftaleLinkKnownState='linked';await ctx.friendOpen();assert.match(dialog.innerHTML,new RegExp(me));
  for(const bad of [me,'','unknown']){code=bad;await click('request')}
  assert.equal(calls.length,1);
  code='afab-0009-33bb-b00f';await click('request');
  answer={code:me,links:[{code:peer,status:'incoming',name:'<img src=x>'}]};
  await click('list');assert.match(dialog.innerHTML,/承認/);assert(!dialog.innerHTML.includes('<img'));
  answer={code:me,links:[{code:peer,status:'friend',name:'仲間'}]};
  await click('accept','0');assert.match(dialog.innerHTML,/解除/);
  answer={code:me,links:[]};await click('remove','0');
  assert.deepEqual(calls,[['list',''],['request',peer],['list',''],['accept',peer],['remove',peer]]
    .map(args=>['giftale_v2_friend',...args]));
  ctx.giftaleCloudClient.rpc=async()=>{ctx.giftaleCloudUser='switched';return {data:{code:peer,links:[]}}};
  await click('list');assert(!dialog.open);assert(!dialog.innerHTML.includes(peer));
  console.log('V2 friends: own-party selection, sign-in gating, request/accept/remove, escaping and account change passed.');
})().catch(e=>{console.error(e);process.exitCode=1});

// Test the actual V2 loan projection with the published designs. The older
// trial lending RPC is deliberately absent from the V2 build.
function checkWardrobe(){
  const path=require('node:path');
  const dist=process.argv[2]||path.join(__dirname,'../../trial/dist');
  const read=f=>fs.readFileSync(path.join(dist,f),'utf8');
  const rt=vm.createContext({assert,window:{addEventListener(){}},console});
  const deps=new Set(['data/definitions','core/endgame','core/wardrobe-slots','core/learning','core/learning-tuning',
    'core/learning-performance','core/renewal','data/learning-catalog','core/store','core/story-wardrobe',
    'data/renewal-store-catalog','ui/gear-light','ui/portrait-art','ui/aura-art','ui/academy','ui/avatars',
    'core/pioneer','core/friends','core/coop-online']);
  for(const [,file] of read('index.html').matchAll(/<script src="([\w/-]+)\.js/g)){
    if(!deps.delete(file))continue;
    const script=process.argv[2]?read(file+'.js'):file==='core/friends'?src:file==='core/pioneer'?fs.readFileSync(__dirname+'/../web/perks.js','utf8'):read(file+'.js');
    vm.runInContext(script,rt,{filename:file});
  }
  assert.equal(deps.size,0,Array.from(deps).join(', '));
  vm.runInContext(read('game.js').split('\n').filter(line=>/^function learnDef\(/.test(line)).join('\n'),rt);
  vm.runInContext(`
    const learning=learningCreate(32,false,3,4,true);
    learningAdvance(learning,11);
    const id=learning.spells.find(s=>s.form==='basic'&&!s.core.startsWith('@')).id;
    const loan=appearance=>coopOnline.normalize({name:'エリ',level:11,hp:117,mp:138,power:137,defense:128,
      appearance,learning,learningDeck:[id]},11).appearance;
    const legacy=Object.freeze({legColor:'#b58b53',accessory:2,aura:100});
    const old=loan(legacy);
    assert.equal(old.footwear,'#8c7650');
    assert.equal(old.earring,2);
    assert.equal(old.accessory,0);
    assert.equal(old.aura,100);
    assert(!('legColor' in old||'shoeColor' in old));
    assert.equal(loan({shoeColor:'#b58b53'}).footwear,'#b58b53');
    assert.equal(loan({legColor:'#48433e'}).footwear,'#524136');
    const beta=loan(Object.fromEntries(pioneerParts));
    for(const [key,value] of pioneerParts)assert.equal(beta[key],value);
    for(const set of giftaleAcademy){
      const full=Object.freeze({earring:9101,accessory:9103,...Object.fromEntries(set.parts)});
      const guest=loan(full);
      for(const [key,value] of Object.entries(full))assert.equal(guest[key],value,set.id+' '+key);
    }
    for(const [id] of giftaleAuraCatalog())assert.equal(loan({aura:id}).aura,id);
    const bad=loan({footwear:'#eeeeee',earring:999,accessory:99999,hat:'4',hairColor:'<svg>',aura:9999,seed:3422,account:{}});
    assert.equal(bad.footwear,wardrobeSlots.starter);
    assert.equal(bad.earring,0);
    assert.equal(bad.accessory,0);
    assert.equal(bad.hat,0);
    assert.notEqual(bad.aura,9999);
    assert.notEqual(bad.hairColor,'<svg>');
    assert(!('seed' in bad||'account' in bad));
    console.log('V2 co-op portraits: legacy boots, accessory pairs, academy outfits, all auras and field filtering passed.');
  `,rt,{filename:'v2-friends-wardrobe'});
}
checkWardrobe();
