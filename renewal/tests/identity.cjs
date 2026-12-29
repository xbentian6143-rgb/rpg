// Google callback orchestration. No account, token or network is used.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(__dirname+'/../web/dev.js','utf8'),ctx);
(async()=>{
 let prompts=[],fresh=false,switched=0,failures=0,hasSave=false;
 Object.assign(ctx,{
   giftaleAccountOwner:a=>a.account.id,accountSave:{account:{id:null}},p:{giftaleIntro:'concept'},
   giftaleGoogleIdentities:u=>u.identities,
   giftaleRestoreGate:(_,buttons)=>{prompts=buttons},
   giftaleClearRestore:()=>{},giftaleReturnOriginal:()=>{},v2StartGame:newAdventure=>{fresh=newAdventure},
   v2CommitSession:async(flow,session,uid,install)=>{assert.equal(session.user.id,uid);switched++;await install()},
   giftaleAuthFailure:()=>{failures++}
 });
 const temp={auth:{getUser:async()=>({data:{user:{id:'a',is_anonymous:false,identities:[{}]}}}),getSession:async()=>({data:{session:{user:{id:'a'}}}})},
 from:table=>{assert.equal(table,'giftale_v2_saves');return {select(){return this},eq(_,uid){assert.equal(uid,'a');return this},maybeSingle:async()=>({data:hasSave?{revision:5}:null})}}};
 await assert.rejects(ctx.v2NewIdentity({sourceUser:'b'},temp,'a'));
 await assert.rejects(ctx.v2NewIdentity({recovery:true},temp,'a'));
 assert.equal(prompts.length,0);
 await ctx.v2NewIdentity({},temp,'a');
 assert.equal(switched,0);
 hasSave=true;
 await prompts[0][1]();
 assert.equal(switched,0);assert.equal(failures,1);assert.equal(fresh,false);
 hasSave=false;
 await prompts[0][1]();
 assert.equal(switched,1);assert(fresh);
 ctx.accountSave.account.id='b';
 await assert.rejects(ctx.v2NewIdentity({},temp,'a'));
 console.log('V2 first Google sign-in: no automatic replacement, fresh save only on consent, recheck on concurrent insert');
})().catch(e=>{console.error(e);process.exitCode=1});
