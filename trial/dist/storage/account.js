// Local prototype only. Entitlements are not proof of purchase.
// The new prologue has its own local slot. Opening an old adventure is explicit.
const giftalePreviousSlot=typeof location!=='undefined'&&new URLSearchParams(location.search).get('save')==='previous';
const giftaleMapSlot=typeof location!=='undefined'&&new URLSearchParams(location.search).get('save')==='map';
const giftaleArtSlot=typeof location!=='undefined'&&new URLSearchParams(location.search).get('save')==='arts';
const giftaleTalentSlot=typeof location!=='undefined'&&new URLSearchParams(location.search).get('save')==='talents';
const giftaleJourneySlot=typeof location!=='undefined'&&new URLSearchParams(location.search).get('save')==='journey';
const LEGACY_SAVE_KEY=giftaleJourneySlot?'giftale-story-trial-legacy':giftaleArtSlot?'giftale-arts-legacy':giftaleTalentSlot?'giftale-talents-legacy':giftaleMapSlot?'giftale-map-legacy':giftalePreviousSlot?'giftale-renewal-legacy-v1':'giftale-v7-legacy', ACCOUNT_SAVE_KEY=giftaleJourneySlot?'giftale-story-trial-v1':giftaleArtSlot?'giftale-arts-save-v1':giftaleTalentSlot?'giftale-talents-save-v1':giftaleMapSlot?'giftale-map-save-v1':giftalePreviousSlot?'giftale-renewal-save-v1':'giftale-journey-save-v7';
function validCharacter(p){return !!p&&Number.isInteger(p.level)&&p.level>=1&&['xp','hp','mp','power'].every(k=>Number.isFinite(p[k]))&&Array.isArray(p.g)&&(p.g.length===3||p.g.length===4&&Number.isFinite(p.defense)&&p.defense>=100)&&p.g.every(x=>Number.isFinite(x)&&x>0)&&p.t&&Array.isArray(p.active)&&Array.isArray(p.spells)&&Array.isArray(p.history)&&p.uses&&p.records&&p.seen}
function characterId(){return 'char-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}
function newAccount(p,id=characterId()){return {schemaVersion:1,account:{id:null},entitlements:{extraCharacterSlots:0,cosmetics:[]},settings:{theme:'default'},activeCharacterId:id,characters:{[id]:{id,appearance:{},progress:p}}}}
function readAccount(store,create=fresh){let raw=store.getItem(ACCOUNT_SAVE_KEY);if(raw!==null){let a=JSON.parse(raw);if(a.schemaVersion!==1||!a.characters||!validCharacter(a.characters[a.activeCharacterId]?.progress))throw Error('Invalid or unsupported account save');return a}let old=store.getItem(LEGACY_SAVE_KEY),p=old===null?create():JSON.parse(old);if(!validCharacter(p))throw Error('Invalid legacy save');let a=newAccount(p);writeAccount(store,a);return a}
function writeAccount(store,a){giftaleEnsureMemberIdentities(a);let raw=JSON.stringify(a),previous=store.getItem(ACCOUNT_SAVE_KEY);if(previous!==null&&previous!==raw){let valid=false;try{let prior=JSON.parse(previous);valid=prior.schemaVersion===1&&validCharacter(prior.characters?.[prior.activeCharacterId]?.progress)}catch{}if(valid)store.setItem(ACCOUNT_SAVE_KEY+'-backup',previous);}store.setItem(ACCOUNT_SAVE_KEY,raw)}
function recoverAccount(store){let raw=store.getItem(ACCOUNT_SAVE_KEY+'-backup');if(raw===null)throw Error('No backup');let a=JSON.parse(raw);if(a.schemaVersion!==1||!validCharacter(a.characters?.[a.activeCharacterId]?.progress))throw Error('Invalid backup');let damaged=store.getItem(ACCOUNT_SAVE_KEY);if(damaged!==null)store.setItem(ACCOUNT_SAVE_KEY+'-damaged',damaged);store.setItem(ACCOUNT_SAVE_KEY,raw);return a}
function characterLimit(a){return 1+Math.max(0,Number.isInteger(a.entitlements.extraCharacterSlots)?a.entitlements.extraCharacterSlots:0)}
function addCharacter(a,create=fresh,id=characterId()){if(Object.keys(a.characters).length>=characterLimit(a)||Object.hasOwn(a.characters,id))return false;a.characters[id]={id,appearance:{},progress:create()};return true}
function selectCharacter(a,id){if(!Object.hasOwn(a.characters,id))return false;a.activeCharacterId=id;return true}
function replaceActiveCharacter(a,create=fresh,id=characterId()){if(Object.hasOwn(a.characters,id))throw Error('Duplicate character ID');let old=a.activeCharacterId;a.characters[id]={id,appearance:{},progress:create()};a.activeCharacterId=id;delete a.characters[old];return a}

 // Identity metadata only: never an authorization or ownership proof.
function giftaleEnsureMemberIdentities(a){
 const seen=new Set();
 for(const [partyId,entry] of Object.entries(a.characters||{})){
  const p=entry.progress;if(!p)continue;
  const members=[p,...[p.companion,...(p.extraCompanions||[])].filter(Boolean)];
  members.forEach((m,i)=>{
   let id=m.memberId;
   if(typeof id!=='string'||!/^member-[a-zA-Z0-9-]+$/.test(id)||seen.has(id)){
    const base='member-'+partyId.replace(/[^a-zA-Z0-9-]/g,'-')+'-'+(i===0?'hero':('npc-'+String(m.seed??i)))+'-'+i;
    id=base;let n=0;while(seen.has(id))id=base+'-'+(++n);
    m.memberId=id;
   }
   seen.add(id);m.memberIdentityVersion=1;m.memberKind=i===0?'protagonist':'companion';
  });
 }
 return a;
}


// Recovery archives belong in IndexedDB, not the small synchronous localStorage quota.
// Only verified, committed copies of the explicitly recognized archive keys may be removed.
function giftaleRecoveryDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open('giftale-local-recovery-v1',1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('saves'))req.result.createObjectStore('saves',{keyPath:'key'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('recovery database blocked'))})}
async function giftaleStoreRecoveryCopies(items,openDB=giftaleRecoveryDB){
 if(!items.length)return;
 const db=await openDB();
 try{await new Promise((resolve,reject)=>{
  const tx=db.transaction('saves','readwrite'),store=tx.objectStore('saves'),req=store.getAll();
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error||Error('recovery write failed'));tx.onabort=()=>reject(tx.error||Error('recovery write aborted'));
  req.onsuccess=()=>{try{
   const rows=req.result,used=new Set(rows.map(x=>x.key)),raws=new Set(rows.map(x=>x.raw));
   for(const item of items){if(raws.has(item.raw))continue;let key=item.key,n=0;while(used.has(key))key=item.key+'-copy-'+(++n);used.add(key);raws.add(item.raw);const put=store.put({key,raw:item.raw});put.onsuccess=()=>{const check=store.get(key);check.onsuccess=()=>{if(check.result?.raw!==item.raw)tx.abort()}}}
  }catch(e){tx.abort()}};
 })}finally{db.close()}
}
async function giftaleMigrateRecoveryArchives(storage=localStorage,openDB=giftaleRecoveryDB){
 const prefix=ACCOUNT_SAVE_KEY+'-account-recovery-',extra=new Set([ACCOUNT_SAVE_KEY+'-pre-growth-v3',ACCOUNT_SAVE_KEY+'-pre-magic-v116',ACCOUNT_SAVE_KEY+'-damaged']),items=[];
 for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key||(!key.startsWith(prefix)&&!extra.has(key)))continue;const raw=storage.getItem(key);if(raw!==null)items.push({key,raw})}
 if(!items.length)return 0;
 await giftaleStoreRecoveryCopies(items,openDB);
 let moved=0;for(const {key,raw} of items){if(storage.getItem(key)===raw){storage.removeItem(key);moved++}}
 return moved
}
