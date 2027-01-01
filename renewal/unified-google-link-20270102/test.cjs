const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path'),crypto=require('node:crypto');
const out=process.argv[2],dev=process.argv[3]==='dev';
const html=fs.readFileSync(path.join(out,'index.html'),'utf8');
const ref=html.match(/<script id="giftale-game-script" src="([^"?]+)\?v=([^"]+)">/);
assert.match(ref[1],/game-unified-google-link/);
const js=fs.readFileSync(path.join(out,ref[1]),'utf8');
assert.equal(ref[2],crypto.createHash('sha256').update(js).digest('hex').slice(0,12));
assert.equal((js.match(/option\('Googleアカウントと連携する'/g)||[]).length,1);
assert(!js.includes("option('新しいGoogleアカウントに連携'"));
assert(!js.includes("option('使用済みのGoogleアカウントを付け替える'"));
assert.match(js,/別の冒険データに切り替え/);
assert.match(js,/detectSessionInUrl:false,flowType:'pkce'/);
const src=js.slice(js.indexOf('// Unified entry:'),js.indexOf('async function giftaleBeginTransfer(){'));
assert(src.length>5000);
const tab='a1234567-1234-4123-8123-123456789012';
const flow={mode:'switch',transfer:true,unified:true,guest:true,sourceUser:'source',sourceCharacter:'hero',sourceRevision:9,ticket:'ticket',tab};
const makeSave=(owner,id,avatarName,level)=>({edition:'giftale-v2',schemaVersion:1,account:{id:owner},activeCharacterId:id,characters:{[id]:{progress:{avatarName,level,learning:{seed:id}}}}});
function setup(opt={}){
 const f={...flow},save=makeSave('source','hero','セイヴィン',2),old=opt.used?{revision:13,payload:makeSave('old','other','ナシディナ',8)}:null;
 const original=JSON.stringify(save),oldOriginal=JSON.stringify(old),ledger={source:['衣装','月額パス','交換チケット'],old:['購入アイテム']};
 const ledgerOriginal=JSON.stringify(ledger);
 let current=f,marker={user:'source',revision:9},guest={id:'source',is_anonymous:true,identities:[]},destination={id:opt.already?'source':'old',is_anonymous:false,identities:[{provider:'google',id:'g'}]};
 const gates=[],calls=[],sessions=new Map(),location={origin:'https://giftale.games',pathname:'/',search:opt.query===undefined?'?code=test-code':opt.query,hash:opt.hash||'',reload(){}};
 const client={auth:{getUser:async()=>({data:{user:guest}})},rpc:async(name,v)=>{calls.push([name,v]);return {data:'ticket'}}};
 const temp={auth:{getUser:async()=>({data:{user:destination}}),exchangeCodeForSession:async code=>{assert.equal(code,'test-code');calls.push(['exchange']);return opt.exchangeError?{error:Error('failed')}:{data:{}}},signInWithOAuth:async v=>{calls.push(['oauth',v]);return {data:{}}}},from:n=>{assert.equal(n,'giftale_v2_saves');return {select:()=>({eq:(k,v)=>{assert.equal(k,'user_id');assert.equal(v,destination.id);return {maybeSingle:async()=>({data:old})}}})}},rpc:async(name,v)=>{assert.equal(name,'giftale_v2_transfer_commit');assert.equal(v.old_owner,'old');assert.equal(v.old_revision,old?.revision??null);assert.equal(v.code,'ticket');calls.push(['commit']);if(opt.commitError)return {error:Error('revision')};destination={...destination,id:'source'};return {data:'source'}}};
 const ctx={URLSearchParams,location,navigator:{onLine:!opt.offline},window:{v2GoogleEnabled:true,supabase:{createClient(){}}},GIFTALE_SWITCH_AUTH:'auth',accountSave:save,p:save.characters.hero.progress,v2DevKey:k=>k,v2DevOrigin:false,v2DevSlot:'original',
 giftaleAuthFlow:()=>current,v2DeviceCurrent:()=>!opt.stale,giftaleOwnerMatches:(s,u,m)=>s.account.id===u&&m.user===u,giftaleMarker:()=>marker,giftaleAuthClient:()=>client,giftaleGoogleIdentities:u=>u.identities,giftaleGoogleEmails:()=>['test@example.test'],giftaleVerifySource:(f,u,row)=>f.sourceUser===u.id&&row.payload.activeCharacterId===f.sourceCharacter,
 giftaleReadAuthSave:async(c)=>({revision:c===temp?10:opt.remoteChanged?10:9,payload:save}),giftaleRemoteAllowed:(s,id)=>s.account.id===id,giftaleCharacterBinding:(a,b)=>a.activeCharacterId===b.activeCharacterId,
 giftaleBetaGate:()=>true,giftalePrepareAuthSource:async()=>({client,user:guest,revision:9}),giftaleClearSwitchSession:()=>{},giftaleStartAuthFlow:async f=>{current={...f,tab}},giftaleSwitchClient:()=>temp,
 giftaleDialog:{ask:async()=>opt.cancel!==false,notice:m=>calls.push(['notice',m])},giftaleRestoreGate:(m,a=[])=>gates.push([m,a]),history:{replaceState:()=>{location.search='';location.hash=''}},localStorage:{getItem:k=>!opt.noVerifier&&k==='auth-unified-'+tab+'-code-verifier'?'verifier':null},sessionStorage:{getItem:k=>sessions.get(k),setItem:(k,v)=>sessions.set(k,v),removeItem:k=>sessions.delete(k)},v2CheckFlow:f=>assert.equal(sessions.get('giftale-v2-oauth-restore'),f.tab),
 giftaleTransferFinish:async(f,c)=>{assert.equal(c,temp);assert.equal(destination.id,'source');assert.equal(JSON.stringify(save),original);assert.equal(JSON.stringify(old),oldOriginal);assert.equal(JSON.stringify(ledger),ledgerOriginal);calls.push(['finish'])},giftaleReturnOriginal:async()=>{assert.equal(JSON.stringify(save),original);assert.equal(JSON.stringify(ledger),ledgerOriginal);calls.push(['return'])}};
 vm.createContext(ctx);vm.runInContext(src,ctx);
 return {ctx,calls,gates,f,location,marker,changed:()=>{marker.revision++},get action(){return Object.fromEntries(gates.at(-1)[1])},async resume(){await ctx.giftaleResumeUnifiedLink(f)},names:()=>calls.map(x=>x[0])};
}
(async()=>{
 let t=setup();await t.resume();assert.deepEqual(t.names(),['exchange','commit','finish']);assert.equal(t.location.search,'');
 t=setup({used:true});await t.resume();assert.deepEqual(t.names(),['exchange']);assert.match(t.gates.at(-1)[0],/ナシディナ.*Lv\.8.*セイヴィン.*Lv\.2/);assert.match(t.gates.at(-1)[0],/月額パス.*自動解約されません/);
 await Promise.all([t.action['連携先を変更する'](),t.action['連携先を変更する']()]);assert.deepEqual(t.names(),['exchange','commit','finish']);
 t=setup({used:true});await t.resume();await t.action['キャンセル']();assert.deepEqual(t.names(),['exchange','return']);
 t=setup({used:true});await t.resume();t.changed();await t.action['連携先を変更する']();assert.deepEqual(t.names(),['exchange']);
 for(const opt of [{query:'?code=a&code=b'},{hash:'#access_token=bad'},{noVerifier:true},{remoteChanged:true},{stale:true},{offline:true},{exchangeError:true},{commitError:true}]){
  t=setup(opt);await t.resume();assert(!t.names().includes('finish'));if(!opt.commitError)assert(!t.names().includes('commit'));assert.match(t.gates.at(-1)[0],/保護/);
 }
 t=setup({already:true,query:''});await t.resume();assert.deepEqual(t.names(),['finish']);
 t=setup();await t.ctx.giftaleBeginUnifiedLink();assert.deepEqual(t.names(),['giftale_v2_transfer_begin','oauth']);
 // Early HTML guard: exact saved guest, flow-scoped verifier, one PKCE code.
 const guard=html.match(/<script>(if\(location.origin!==[\s\S]*?)<\/script>/)[1];
 const origin=html.match(/if\(location.origin!=="([^"]+)"/)[1];
 const prefix=dev?'giftale-v2-dev-slot-'+tab+':':'';
 function gate(query,hash,valid=true){
  const items={'giftale-v2-dev-active-slot':tab,[prefix+'giftale-v2-oauth-pending-v2']:JSON.stringify(flow),[prefix+'giftale-v2-save-v1']:JSON.stringify(makeSave('source','hero','A',1)),[prefix+'giftale-v2-cloud-marker']:JSON.stringify({user:'source',revision:9}),...(valid?{[prefix+'giftale-v2-switch-auth-v1-unified-'+tab+'-code-verifier']:'verifier'}:{})};
  let cleaned=0;const c={URLSearchParams,location:{origin,pathname:'/',search:query,hash,replace(){cleaned++}},history:{replaceState(){cleaned++}},localStorage:{getItem:k=>items[k]??null},sessionStorage:{getItem:()=>null}};
  vm.runInNewContext(guard,c);return cleaned;
 }
 assert.equal(gate('?code=valid',''),0);assert.equal(gate('?code=valid','',false),1);assert.equal(gate('?code=valid&code=other',''),1);assert.equal(gate('','#access_token=bad'),1);
 console.log('PASS unified Google: new account auto, used account confirmation/cancel, double click, revision conflicts, token/PKCE guards, interrupted callback, retry, mock existing save and paid ledger unchanged');
})().catch(e=>{console.error(e);process.exitCode=1});
