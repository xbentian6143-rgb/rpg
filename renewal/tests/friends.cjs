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
