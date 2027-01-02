const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createHash}=require('node:crypto');
const out=process.argv[2],read=f=>fs.readFileSync(path.join(out,f),'utf8'),src=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const html=read('index.html'),js=read('game-account-magic-20270102-v2.js');
const flow={mode:'link',tab:'original-tab',sourceUser:'owner',sourceCharacter:'hero',sourceRevision:7,oldIds:[]};
const save={edition:'giftale-v2',account:{id:'owner'},activeCharacterId:'hero',characters:{hero:{progress:{learning:{seed:123}}}}};
const marker={user:'owner',revision:7};
function storage(data){const m=new Map(Object.entries(data));return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
const guard=html.match(/<script>(if\(location.origin!==[\s\S]*?)<\/script>/)[1];
function guardCase({f=flow,s=save,m=marker,tab=null,hash='#access_token=untrusted'}={}){
 const redirects=[],scrubs=[],localStorage=storage({'giftale-v2-oauth-pending-v2':JSON.stringify(f),'giftale-v2-save-v1':JSON.stringify(s),'giftale-v2-cloud-marker':JSON.stringify(m)}),sessionStorage=storage(tab?{'giftale-v2-oauth-restore':tab}:{});
 const location={origin:'https://giftale.games',pathname:'/',search:'',hash,replace:x=>redirects.push(x)};
 try{vm.runInNewContext(guard,{localStorage,sessionStorage,location,history:{replaceState:(_a,_b,v)=>{scrubs.push(v);location.hash='';location.search=''}}})}catch(e){assert.match(e.message,/Login needs to be restarted/)}
 return {redirects,scrubs,tab:sessionStorage.getItem('giftale-v2-oauth-restore')};
}
assert.deepEqual(guardCase({tab:flow.tab}),{redirects:[],scrubs:[],tab:flow.tab});
assert.deepEqual(guardCase(),{redirects:[],scrubs:['/'],tab:null});
for(const test of [{f:null},{f:{...flow,mode:'switch'}},{f:{...flow,tab:''}},{s:{...save,account:{id:'other'}}},{m:{...marker,revision:6}},{s:{...save,activeCharacterId:'other'}}])
 assert.deepEqual(guardCase(test).redirects,['/beta-rescue/?interrupted=1']);
assert.deepEqual(guardCase({hash:''}),{redirects:[],scrubs:[],tab:null});
assert(js.includes(src('recovery.js')));assert(js.includes(src('magic-detail.js')));
async function recoveryCase(o={}){
 let gates=[],installs=[],asked=0,flowNow=flow,tab=null,source=save,mark=marker;
 const user={id:'owner',is_anonymous:!o.linked,identities:o.linked?[{id:'google',provider:'google'}]:[]};
 if(o.otherUser)user.id='other';
 const row={payload:o.otherSave?{...save,activeCharacterId:'other'}:save,revision:o.rowRev??7};
 const ctx={location:{search:o.search??'',hash:'',reload(){}},navigator:{onLine:!o.offline},v2DevKey:k=>k,
  accountSave:source,giftaleMarker:()=>mark,giftaleAuthFlow:()=>flowNow,v2DeviceCurrent:()=>!o.conflict,
  giftaleOwnerMatches:(s,u,m)=>s.account.id===u&&m.user===u,
  giftaleAuthClient:()=>({auth:{getUser:async()=>({data:{user},error:null})}}),
  giftaleReadAuthSave:async()=>{if(o.stale)flowNow={...flow,tab:'new'};return row},
  giftaleVerifySource:(f,u,r)=>u.id===f.sourceUser&&r.payload.activeCharacterId===f.sourceCharacter&&r.payload.characters.hero.progress.learning.seed===source.characters.hero.progress.learning.seed,
  giftaleAddedIdentity:u=>u.identities[0],giftaleDialog:{ask:async()=>{asked++;return !o.decline}},
  giftaleRestoreGate:(m,actions=[])=>gates.push([m,actions.map(a=>a[0])]),
  sessionStorage:{setItem:(_k,v)=>{tab=v}},v2CheckFlow:f=>assert.equal(tab,f.tab),
  giftaleInstallRemote:async(...args)=>installs.push(args)};
 if(o.badMarker)mark={...mark,revision:8};
 vm.createContext(ctx);vm.runInContext(src('recovery.js'),ctx);
 // Run the actual resume branch extracted from the assembled game, rather than
 // manually calling the recovery button to simulate success.
 if(o.returnOriginal)await ctx.giftaleRecoverInterruptedLink(flow,true);
 else{
  const start=js.indexOf('function v2ResumeLogin(){'),end=js.indexOf('// iOS may bring',start);
  ctx.sessionStorage.getItem=()=>null;
  vm.runInContext(js.slice(start,end),ctx);
  ctx.v2ResumeLogin();
  if(o.doubleResume)ctx.v2ResumeLogin();
  // Let the asynchronous getUser and remote save checks settle.
  await new Promise(resolve=>setImmediate(resolve));
 }

 return {gates,installs,asked,tab};
}
(async()=>{
 let r=await recoveryCase({linked:true});assert.equal(r.installs.length,1);assert.equal(r.installs[0][1],'owner');assert.equal(r.installs[0][3],true);assert.equal(r.tab,flow.tab);assert.equal(r.gates.length,1);assert.equal(r.gates[0][1].length,0);assert.match(r.gates[0][0],/確認しています/);
 r=await recoveryCase({linked:true,doubleResume:true});assert.equal(r.installs.length,1);assert.equal(r.gates.length,1);
 r=await recoveryCase();assert.equal(r.installs.length,0);assert.equal(r.tab,null);assert.match(r.gates.at(-1)[0],/まだ完了/);
 r=await recoveryCase({returnOriginal:true});assert.equal(r.asked,1);assert.equal(r.installs[0][3],false);
 r=await recoveryCase({returnOriginal:true,decline:true});assert.equal(r.installs.length,0);assert.equal(r.tab,null);
 for(const opt of [{otherUser:true},{otherSave:true},{rowRev:6},{stale:true},{badMarker:true},{conflict:true},{offline:true},{search:'?code=untrusted'}]){
  r=await recoveryCase({...opt,linked:true});assert.equal(r.installs.length,0);assert.equal(r.tab,null);assert.match(r.gates.at(-1)[0],/安全に確認できません/);
 }
 console.log('PASS interrupted OAuth: valid callback unchanged, invalid callback scrubbed, automatic same-owner recovery, one invocation or confirmed cancel, stale/mismatched sources rejected');
 const calls=[],nodes=[],hero={},ally={},spell={id:'fire',core:'fire'},build={learning:{},learningDeck:['fire']};
 function node(tag){return {tag,children:[],append(...a){this.children.push(...a)},setAttribute(){},addEventListener(t,f){this[t]=f},showModal(){nodes.push(this)},close(){this.closeHandler?.()},remove(){}}}
 const ctx={screen:'book',p:hero,roster:()=>[ally],giftaleReading:false,guideOpen:false,renewalWorkshopRequired:()=>false,
  giftaleBookContext:()=>({owner:hero,deck:['fire'],spells:[spell],lend:false,build}),
  giftaleOpenSpellDetail:(...args)=>calls.push(args),esc:s=>String(s),learnName:()=>'炎魔法',giftaleIcons:{color:()=> '#fff'},giftaleCardFace:()=>'face',
  giftaleBookAction:(n,id)=>n+'('+id+')',document:{createElement:node,body:{append(){}}},
  learningEffectiveSpell:()=>spell,learningPerformance:()=>({attack:true,damage:123,mp:7,range:3,tiles:5}),learnMeta:()=> '火属性',
  giftaleSpellPattern:()=>'<svg/>',learnRecovery:()=>'<p>火傷</p>'};
 vm.createContext(ctx);vm.runInContext(src('magic-detail.js'),ctx);
 const card=ctx.giftaleEquippedDetailCard(spell,{},build,'fire');assert.match(card,/giftaleOpenEquippedDetail\(fire\)/);assert.match(card,/詳細を見る/);assert.doesNotMatch(card,/giftaleBookToggle|giftaleBookTune/);
 ctx.giftaleOpenEquippedDetail('fire');assert.deepEqual(calls,[[-1,'fire']]);
 ctx.screen='companionMagic';ctx.giftaleBookContext=()=>({owner:ally,deck:['fire'],spells:[spell],build});ctx.giftaleOpenEquippedDetail('fire');assert.deepEqual(calls[1],[0,'fire']);
 ctx.giftaleOpenEquippedDetail('not-equipped');ctx.screen='home';ctx.giftaleOpenEquippedDetail('fire');assert.equal(calls.length,2);
 ctx.screen='book';ctx.guideOpen=true;ctx.giftaleOpenEquippedDetail('fire');assert.equal(calls.length,2);ctx.guideOpen=false;
 ctx.screen='friendLend';ctx.giftaleBookContext=()=>({owner:ally,deck:['fire'],spells:[spell],lend:true,build});ctx.giftaleOpenEquippedDetail('fire');assert.equal(calls.length,2);assert.equal(nodes.length,1);assert.match(nodes[0].children[1].innerHTML,/威力 123.*MP 7.*射程 3.*範囲 5マス/);
 assert.match(js,/giftaleEquippedDetailCard\(s,c,n,id\).*v2-deck-actions/);
 assert.match(js,/n\.learningDeck\.includes\(id\)\?giftaleEquippedDetailCard/);
 const hash=x=>createHash('sha256').update(x).digest('hex').slice(0,12);
 assert(html.includes('game-account-magic-20270102-v2.js?v='+hash(js)));
 assert(html.includes('ui/equipped-detail-20270102.css?v='+hash(read('ui/equipped-detail-20270102.css'))));
 assert.equal(html,read('notice-check-20261225-v3.html'));
 console.log('PASS equipped spell detail: same hero/companion dialog, non-equipped and guide guards, read-only friend draft, equipment actions and release hashes');
})().catch(e=>{console.error(e);process.exitCode=1});
