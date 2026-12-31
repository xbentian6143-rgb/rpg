/* Production wiring for the existing authenticated cloud save. Load after the
 * active game script, before the stage-1 story controller. Nothing runs on
 * page load; the first RPC is triggered only by entering Chapter 6. */
(function(){
 'use strict';
 const context=()=>({
   userId:giftaleCloudUser,
   characterId:accountSave.activeCharacterId,
   ready:!!giftaleCloudClient&&giftaleCloudReady&&!giftaleCloudConflict&&!giftalePlayPaused
     &&!giftaleResetting&&!giftaleLocalFailed&&!giftaleRestorePending()&&v2DeviceCurrent()&&navigator.onLine!==false
 });
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const client=window.GiftaleStage1ClientFactory({
   context,
   flush:async()=>{
     // Use the existing revision-checked cloud save; never update saves directly.
     const c=context(),deadline=Date.now()+15000;
     const same=()=>{const x=context();return x.ready&&x.userId===c.userId&&x.characterId===c.characterId};
     while(giftaleCloudBusy&&same()&&Date.now()<deadline)await sleep(100);
     if(!same()||giftaleCloudBusy)throw Error('クラウド同期を確認してください。');
     if(!giftaleCloudLastOK)await giftaleCloudFlush();
     if(!same()||!giftaleCloudLastOK)throw Error('クラウド同期の完了後に、もう一度お試しください。');
   },
   call:characterId=>giftaleCloudClient.rpc('giftale_territory_stage1_join',{p_character_id:characterId})
 });
 window.GiftaleStage1Membership=Object.freeze({
   prepare:client.ensure,current:client.current,
   async storyOptions(){
     const m=await client.ensure();
     return {homeSide:m.homeSide,reserve:m.side===null};
   },
   async confirmQualification(){
     const m=await client.ensure();
     if(!m.qualified)throw Error('訓練の参加資格を同期しています。少し待って再度お試しください。');
     return m;
   }
 });
})();
