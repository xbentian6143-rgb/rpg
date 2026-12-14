
async function releaseCloudTests(){
 const console={warn(){}};
 let assertions=0;function check(v,m){if(!v)throw Error(m);assertions++}
 let giftaleResetting=false,giftaleCloudReady=true,giftaleCloudConflict=false,giftaleCloudBusy=false,giftaleCloudLastOK=false,giftaleCloudRevision=7,giftaleCloudUser='test',ACCOUNT_SAVE_KEY='test',pending=0,paused=0,errors=0,mode='ok',expectedRev=null,write=null,dbCalls=0;
 let map=new Map([['test',JSON.stringify({schemaVersion:1,marker:'local'})]]),localStorage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v)};
 function giftaleCloudSchedule(){pending++}function giftalePausePlay(){paused++;giftaleCloudConflict=true;giftaleCloudReady=false}function friendDrain(){}function giftaleReleaseError(){errors++}
 const chain={eq(k,v){if(k==='revision')expectedRev=v;return this},select(){return this},async maybeSingle(){if(mode==='network')throw Error('offline');if(mode==='denied')return {error:{code:'42501'}};if(mode==='conflict')return {data:null};if(mode==='changed')map.set('test',JSON.stringify({schemaVersion:1,marker:'newer'}));return {data:{revision:giftaleCloudRevision+1}}},async single(){return {data:{revision:1}}}};
 let giftaleCloudClient={from(){dbCalls++;return {insert(v){write=v;return chain},update(v){write=v;return chain}}}};
 async function giftaleCloudFlush(){
 if(giftaleResetting||!giftaleCloudReady||giftaleCloudConflict)return;if(giftaleCloudBusy){giftaleCloudSchedule();return;}
 giftaleCloudBusy=true;giftaleCloudLastOK=false;
 try{
 let payload=JSON.parse(localStorage.getItem(ACCOUNT_SAVE_KEY));if(!payload)return;
 let revision=giftaleCloudRevision+1, row={payload,revision,updated_at:new Date().toISOString()};
 let table=giftaleCloudClient.from('giftale_saves');
 let q=giftaleCloudRevision===0?await table.insert({...row,user_id:giftaleCloudUser}).select('revision').single():await table.update(row).eq('user_id',giftaleCloudUser).eq('revision',giftaleCloudRevision).select('revision').maybeSingle();
 if(q.error)throw q.error;
 if(!q.data){giftalePausePlay();return}
 giftaleCloudLastOK=true;friendDrain();giftaleCloudRevision=q.data.revision;localStorage.setItem('giftale-dev-cloud-marker',JSON.stringify({user:giftaleCloudUser,revision:giftaleCloudRevision}));
 if(JSON.stringify(payload)!==localStorage.getItem(ACCOUNT_SAVE_KEY))giftaleCloudSchedule();
 }catch(e){giftaleReleaseError('cloud');console.warn('Cloud backup pending',e);if(e.code==='42501')giftalePausePlay();else giftaleCloudSchedule()}finally{giftaleCloudBusy=false}
}

 await giftaleCloudFlush();check(giftaleCloudRevision===8&&expectedRev===7&&giftaleCloudLastOK,'revision success');check(write.payload.marker==='local','payload');check(!giftaleCloudBusy,'busy released');check(JSON.parse(map.get('giftale-dev-cloud-marker')).revision===8,'marker');
 mode='network';await giftaleCloudFlush();check(giftaleCloudRevision===8&&!giftaleCloudLastOK&&!giftaleCloudBusy,'network failure');check(pending===1&&errors===1,'network retry');check(JSON.parse(map.get('test')).marker==='local','local retained');
 mode='changed';await giftaleCloudFlush();check(giftaleCloudRevision===9&&pending===2,'changed while saving');check(JSON.parse(map.get('test')).marker==='newer','latest local retained');
 mode='conflict';await giftaleCloudFlush();check(paused===1&&giftaleCloudConflict&&!giftaleCloudReady,'conflict pause');check(giftaleCloudRevision===9,'conflict revision retained');let calls=dbCalls;await giftaleCloudFlush();check(dbCalls===calls,'no write after conflict');
 giftaleCloudConflict=false;giftaleCloudReady=true;giftaleCloudBusy=true;await giftaleCloudFlush();check(pending===3&&dbCalls===calls,'busy retry');giftaleCloudBusy=false;giftaleResetting=true;await giftaleCloudFlush();check(dbCalls===calls,'reset guard');giftaleResetting=false;
 mode='denied';await giftaleCloudFlush();check(paused===2&&errors===2,'permission denied pause');
 return assertions
}
releaseCloudTests().then(n=>console.log(n+' assertions passed'));
