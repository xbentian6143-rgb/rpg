import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const asset=f=>readFileSync(new URL('./'+f,import.meta.url),'utf8');
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Unexpected unified Google hook: '+a.slice(0,150));return s.replace(a,()=>b)};
// Only allow a PKCE callback for the exact existing guest and flow; retain all
// legacy and ordinary adventure-switch callback guards. No bearer adoption.
export function patchUnifiedGuard(html,dev=false){
 const prefix=dev?"const slot=sessionStorage.getItem('giftale-v2-dev-active-slot')||localStorage.getItem('giftale-v2-dev-active-slot')||'original';if(!(slot==='original'||/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(slot)))throw Error('invalid slot');const k=slot==='original'?'':'giftale-v2-dev-slot-'+slot+':';":"const k='';";
 const guard=`if(!result)return;let unified=false,verifiedCode=false;try{${prefix}const f=JSON.parse(localStorage.getItem(k+'giftale-v2-oauth-pending-v2')),s=JSON.parse(localStorage.getItem(k+'giftale-v2-save-v1')),m=JSON.parse(localStorage.getItem(k+'giftale-v2-cloud-marker'));unified=f?.mode==='switch'&&f.transfer===true&&f.unified===true&&f.guest===true&&typeof f.tab==='string'&&/^[0-9a-f-]{36}$/i.test(f.tab)&&!!f.ticket&&!!f.sourceUser&&typeof f.sourceCharacter==='string'&&s?.edition==='giftale-v2'&&s.account?.id===f.sourceUser&&s.activeCharacterId===f.sourceCharacter&&m?.user===f.sourceUser&&Number.isSafeInteger(f.sourceRevision)&&m.revision===f.sourceRevision;if(unified){const q=new URLSearchParams(location.search),h=new URLSearchParams((location.hash||'').replace(/^#/,'')),fields=['access_token','refresh_token','id_token','error','error_description','error_code','code'];verifiedCode=q.getAll('code').length===1&&!!q.get('code')&&fields.every(x=>!h.has(x)&&(x==='code'||!q.has(x)))&&!!localStorage.getItem(k+'giftale-v2-switch-auth-v1-unified-'+f.tab+'-code-verifier');}}catch{}if(unified){if(!verifiedCode)history.replaceState(null,'',location.pathname);return;}let valid=false;`;
 return replace(html,'if(!result)return;let valid=false;',guard);
}
export function patchUnifiedGame(js,dev=false){
 let code=asset('unified.js');
 if(dev)code=replace(code,'  // QA simulation is injected only into the development build.',"  // Explicit QA URL, non-original development slots only.\n  if(v2DevOrigin&&v2DevSlot!=='original'&&new URLSearchParams(location.search).get('qa-interrupted-link')==='1')sessionStorage.removeItem(v2DevKey('giftale-v2-oauth-restore'));");
 js=replace(js,'async function giftaleBeginTransfer(){',code+'\nasync function giftaleBeginTransfer(){');
 js=replace(js,"try{await giftaleBeginLink('link')}finally{button.disabled=false;","try{await giftaleBeginUnifiedLink()}finally{button.disabled=false;");
 js=replace(js,"giftaleAuthFlow()?.mode==='link'?'Googleアカウント連携':'冒険データの引き継ぎ'","(giftaleAuthFlow()?.mode==='link'||giftaleIsUnifiedLink(giftaleAuthFlow()))?'Googleアカウント連携':'冒険データの引き継ぎ'");
 js=replace(js,"if(!linked){option('新しいGoogleアカウントに連携','未使用のGoogleアカウントを選んでください。',()=>giftaleBeginLink('link'));option('使用済みのGoogleアカウントを付け替える','以前の冒険との連携を解除し、今の冒険に連携します。',giftaleBeginTransfer);}","if(!linked)option('Googleアカウントと連携する','Googleアカウントを選んで、今の冒険を守ります。',giftaleBeginUnifiedLink);");
 js=replace(js,"function giftaleClearSwitchSession(){giftaleSwitchClientInstance?.auth.stopAutoRefresh?.();localStorage.removeItem(GIFTALE_SWITCH_AUTH);localStorage.removeItem(GIFTALE_SWITCH_AUTH+'-code-verifier');giftaleSwitchClientInstance=null}","function giftaleClearSwitchSession(f=giftaleAuthFlow()){giftaleSwitchClientInstance?.auth.stopAutoRefresh?.();if(giftaleIsUnifiedLink(f)){const k=giftaleUnifiedStorageKey(f);localStorage.removeItem(k);localStorage.removeItem(k+'-code-verifier')}localStorage.removeItem(GIFTALE_SWITCH_AUTH);localStorage.removeItem(GIFTALE_SWITCH_AUTH+'-code-verifier');giftaleSwitchClientInstance=null}");
 js=replace(js,"function giftaleSwitchClient(){return giftaleSwitchClientInstance??=giftaleV2Client(giftaleSupabaseUrl,giftaleSupabaseKey,{auth:{storageKey:GIFTALE_SWITCH_AUTH,autoRefreshToken:false,detectSessionInUrl:true}})}","function giftaleSwitchClient(){const f=giftaleAuthFlow(),unified=giftaleIsUnifiedLink(f);return giftaleSwitchClientInstance??=giftaleV2Client(giftaleSupabaseUrl,giftaleSupabaseKey,{auth:unified?{storageKey:giftaleUnifiedStorageKey(f),autoRefreshToken:false,detectSessionInUrl:false,flowType:'pkce'}:{storageKey:GIFTALE_SWITCH_AUTH,autoRefreshToken:false,detectSessionInUrl:true}})}");
 js=replace(js,"function giftaleClearRestore(){localStorage.removeItem(GIFTALE_RESTORE_KEY);sessionStorage.removeItem(v2DevKey('giftale-v2-oauth-restore'));giftaleClearSwitchSession()}","function giftaleClearRestore(){const f=giftaleAuthFlow();localStorage.removeItem(GIFTALE_RESTORE_KEY);sessionStorage.removeItem(v2DevKey('giftale-v2-oauth-restore'));giftaleClearSwitchSession(f)}");
 js=replace(js,"function v2ResumeLogin(){\n const flow=giftaleAuthFlow();","function v2ResumeLogin(){\n const flow=giftaleAuthFlow();\n if(giftaleIsUnifiedLink(flow)){if(!giftaleBetaAccepted()){giftaleRestoreGate('冒険を復元する前に保存内容をご確認ください。',[['保存内容を確認',()=>giftaleBetaGate(v2ResumeLogin)]]);return}void giftaleResumeUnifiedLink(flow);return}");
 js=replace(js,"async function giftaleRestoreOAuth(){\n giftaleRestoreGate();\n const flow=giftaleAuthFlow();","async function giftaleRestoreOAuth(){\n const flow=giftaleAuthFlow();\n if(giftaleIsUnifiedLink(flow))return giftaleResumeUnifiedLink(flow);\n giftaleRestoreGate();");
 new Function(js);return js;
}
export function applyUnifiedGoogleLink(out,{dev=false}={}){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const old=read('index.html'),ref=old.match(/<script id="giftale-game-script" src="([^"?]+)\?v=[^"]+">/);
 if(!ref)throw Error('Missing active script');
 const next=dev?'game-unified-google-link-20270102-dev-v1.js':'game-unified-google-link-20270102-v1.js';
 if(existsSync(join(out,next)))throw Error('Unified asset collision');
 const js=patchUnifiedGame(read(ref[1]),dev);put(next,js);
 let release;
 for(const file of ['index.html','notice-check-20261225-v3.html']){
  let html=patchUnifiedGuard(read(file),dev);
  const r=html.match(/<script id="giftale-game-script" src="([^"?]+)\?v=[^"]+">/);if(r?.[1]!==ref[1])throw Error('Entry mismatch');
  html=replace(html,r[0],'<script id="giftale-game-script" src="'+next+'?v='+sha(js).slice(0,12)+'">');
  const version=html.match(/<meta name="giftale-release-version" content="[a-f0-9]+">/g);if(version?.length!==1)throw Error('Release version mismatch');
  release??=sha(html).slice(0,16);html=replace(html,version[0],'<meta name="giftale-release-version" content="'+release+'">');
  put(file,html);
 }
 put('release-version.json',JSON.stringify({version:release})+'\n');
}
