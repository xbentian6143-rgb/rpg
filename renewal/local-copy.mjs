// A last resort when the previous anonymous session has expired. Never claim
// or re-bind that identity. A browser-only copy is not a portable credential.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {publicBetaAsset} from './beta.mjs';
export function copyStorage(store){
 const prefix='giftale-beta-copy-v1:';
 const slot='magic-rpg-auto-learning-v1';
 let previous=store.getItem(prefix+slot);
 function check(){
  if(previous!==store.getItem(prefix+slot))throw Error('The copy changed in another tab');
 }
 return {
  getItem:k=>store.getItem(prefix+k),
  setItem(k,v){
   check();store.setItem(prefix+k,v);
   if(k===slot)previous=v;
  },
  removeItem(k){if(k!==slot)store.removeItem(prefix+k)}
 };
}
// Only use a previous automatic backup as an explicit, device-only fallback.
// A copy never becomes a new credential or a binding to the old account.
export function localCandidate(source,store,valid){
 const slot='magic-rpg-auto-learning-v1',legacy='magic-rpg-auto-learning-legacy-v1';
 function read(raw,kind){
  const a=JSON.parse(raw),id=a?.activeCharacterId;
  if(!a||a.edition||a.schemaVersion!==1||typeof id!=='string'||!id||!Object.hasOwn(a.characters||{},id))throw Error('invalid');
  const progress=a.characters[id]?.progress;
  if(!valid(progress)||kind==='copy'&&a.account?.id)throw Error('invalid');
  return {a,progress,kind,raw};
 }
 const saved=store?.getItem(slot);
 if(saved!=null)return read(saved,'copy');
 const raw=source.getItem(slot);
 if(raw!==null){
  try{return read(raw,'current')}catch{
   let bad;
   try{bad=JSON.parse(raw)}catch{}
   if(bad?.edition||bad?.schemaVersion!=null&&bad.schemaVersion!==1)throw Error('different edition');
  }
 }else{
  const old=source.getItem(legacy);
  if(old!==null){
   let p;
   try{p=JSON.parse(old)}catch{}
   if(p?.edition)throw Error('different edition');
   if(valid(p))return {progress:p,kind:'legacy',raw:old};
  }
 }
 const backup=source.getItem(slot+'-backup');
 if(backup===null)throw Error('no backup');
 const candidate=read(backup,'backup');
 const marker=JSON.parse(source.getItem('giftale-dev-cloud-marker')||'null');
 const owner=candidate.a.account?.id||null;
 let damaged;
 try{damaged=JSON.parse(raw)}catch{}
 if((marker?.user||null)!==owner||
    (damaged?.account?.id&&damaged.account.id!==owner)||
    (damaged?.activeCharacterId&&damaged.activeCharacterId!==candidate.a.activeCharacterId))
  throw Error('different backup');
 return candidate;
}
export function openCopy(source,store,valid,create,confirmed){
 const slot='magic-rpg-auto-learning-v1';
 const {kind,raw,progress,a}=localCandidate(source,store,valid);
 if(!confirmed||kind!==confirmed.kind||raw!==confirmed.raw)throw Error('source changed');
 if(kind==='copy')return a;
 if(['gender','concept'].includes(progress.giftaleIntro))throw Error('no character');
 const local=create(progress);
 if(local.account?.id)throw Error('unexpected binding');
 // Reuse the original game's checkpoint validation and only resume solo/NPC
 // fights. The new local character has its own ID and no cloud permissions.
 const r=a?.resume;
 if(r?.version===1&&r.characterId===a.activeCharacterId&&r.screen==='battle'&&
    !r.battle?.done&&['move','magic','stairs'].includes(r.battle?.phase)&&
    (!r.battle.party||Array.isArray(r.battle.party)&&r.battle.party.every(m=>m&&['player','npc'].includes(m.owner)&&!m.friendUid))){
  local.resume={version:1,screen:'battle',context:{},characterId:local.activeCharacterId,
   battle:r.battle,dungeonId:r.dungeonId,resistanceVersion:r.resistanceVersion};
 }
 const data=JSON.stringify(local);
 store.setItem(slot,data);
 if(store.getItem(slot)!==data)throw Error('not written');
 return local;
}
async function runLocal(){
 const app=document.getElementById('app');
 try{
  if(location.origin!=='https://giftale.games'||!['/beta-rescue/local/','/beta-rescue/local/index.html'].includes(location.pathname)||location.search||location.hash)throw Error();
  betaCopy=copyStorage(localStorage);betaTab=copyStorage(sessionStorage);
  const scripts=[...document.getElementById('copy-scripts').content.querySelectorAll('script')];
  function load(el){return new Promise((ok,fail)=>{
   const s=document.createElement('script');s.src=el.getAttribute('src');s.onload=ok;s.onerror=fail;
   document.body.append(s);
  })}
  const account=scripts.find(el=>el.getAttribute('src').startsWith('storage/account.js?'));
  await load(account);
  const candidate=localCandidate(localStorage,betaCopy,validCharacter);
  const existing=candidate.kind==='copy',backup=candidate.kind==='backup';
  const name=String(candidate.progress.avatarName||'冒険者').slice(0,30);
  const button=document.createElement('button');
  app.textContent=(existing?'保存済みの端末専用コピー':backup?'直前のバックアップ':'以前のβ版の冒険')+'　'+name+'　Lv.'+candidate.progress.level;
  const message=document.createElement('p');
  message.textContent=existing?'このコピーの続きから遊びます。元の冒険とは別に進みます。':backup?'現在の記録を読み取れないため、上のバックアップからコピーを作れます。元の記録は残ります。':'この冒険のコピーを作ります。元の記録は残ります。';
  app.appendChild(message);
  const note=document.createElement('p');note.textContent='コピーの進行はこのブラウザ専用です。Google連携、他の端末への同期、β特典の引き継ぎはできません。';
  button.textContent=existing?'端末専用のコピーで続ける':backup?'バックアップからコピーを作る':'コピーを作って続ける';
  app.append(note,button);
  await new Promise(ok=>{button.onclick=()=>{button.disabled=true;ok()}});
  openCopy(localStorage,betaCopy,validCharacter,newAccount,candidate);
  for(const el of scripts)if(el!==account)await load(el);
  giftaleAudio.updateButton();
 }catch{
  app.textContent='コピーを安全に開けませんでした。以前遊んだブラウザに戻り、空き容量やセーブの控えを確認してください。';
 }
}
export function buildLocal(source,out){
 const read=f=>publicBetaAsset(f,readFileSync(join(source,f),'utf8'));
 function put(file,data){
  const path=join(out,file);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,data,{flag:'wx'});
 }
 const check=(s,re,v)=>{const r=s.replace(re,()=>v);if(s===r)throw Error('Missing copy hook '+re);return r};
 let html=read('index.html');
 const begin=html.indexOf('<script src="core/geometry.js?');
 const last=html.indexOf('<script id="giftale-game-script"');
 if(begin<=0||last<=begin)throw Error('Unexpected legacy entry');
 const scripts=html.slice(begin,html.indexOf('</script>',last)+9)
  .replace(/<script src="https:[^"]+"><\/script>/g,'')
  .replace('type="application/x-giftale-pending"','');
 if(/<script(?![^>]*\bsrc="[\w./-]+\.js\?)/.test(scripts))throw Error('Unexpected external script');
 html=html.slice(0,begin).replace(/<link [^>]*(manifest\.webmanifest|pwa-180\.png)[^>]*>/g,'')
  .replace(/<title>.*?<\/title>/,'<title>Giftale｜β版の端末専用コピー</title>')
  .replace('<head>',"<head><meta name=\"referrer\" content=\"no-referrer\"><meta name=\"robots\" content=\"noindex,nofollow\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; connect-src 'none'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; media-src 'self' blob:; form-action 'none'; base-uri 'none'\">")
  .replace('<body>','<body><div style="background:#142539;color:white;padding:9px;text-align:center;font-size:14px">β版・端末専用コピー　<a style="color:#ffdb92" href="../">引き継ぎガイドへ</a></div>');
 html+='<template id="copy-scripts">'+scripts+'</template>';
 const files=new Set();
 html=html.replace(/((?:src|href)=")((?:[\w-]+\/)*[\w-]+\.(?:css|js))(?:\?[^"]*)?"/g,(_,attr,f)=>{
  let s=read(f);
  if(f==='core/ga4.js')s='window.giftaleGAPreferences=()=>{};window.giftaleGAEvent=window.giftaleGAMark=()=>false;';
  if(f==='core/pwa.js')s='// No service worker on the local copy.';
  if(f==='core/release.js')s=check(s,/^function giftaleHosted\(\).*\nfunction giftaleBetaProduction\(\).*$/m,
    'function giftaleHosted(){return false}\nfunction giftaleBetaProduction(){return false}');
  if(f==='game.js'){
   s=check(s,/^const giftaleProduction=.*\nconst giftaleSupabaseUrl=.*\nconst giftaleSupabaseKey=.*$/m,
    "const giftaleProduction=false,giftaleSupabaseUrl='',giftaleSupabaseKey='';");
   s=check(s,'giftaleRefreshMaster();giftaleCloudInit().then(giftaleReloadResumePage);','giftaleReloadResumePage();');
   s=check(s,/^async function giftaleCloudInit\(force=false\)\{/m,'async function giftaleCloudInit(force=false){return;');
   s=check(s,/<button class="giftale-google" onclick="giftaleGoogleRestore\(\)">.*?<\/small>/,'<small>このブラウザのみで保存します</small>');
   s=check(s,/<button onclick="giftaleAccountDialog\(\)">.*?<\/button>/,'<a href="../">引き継ぎガイドへ</a>');
   s=check(s,'const giftaleNewSave=',"if(!betaCopy.getItem(ACCOUNT_SAVE_KEY))throw Error('missing copy');const giftaleNewSave=");
  }
  if(f.endsWith('.js')){
   s=s.replace(/\b(?:window\.)?localStorage\b/g,'betaCopy').replace(/\b(?:window\.)?sessionStorage\b/g,'betaTab')
    .replaceAll('giftale-local-recovery-v1','giftale-beta-copy-recovery-v1');
   new Function(s);
   if(/sb_publishable_|(?:\bwindow\.)?(?:local|session)Storage\b/.test(s))throw Error('Non-local access in '+f);
  }
  if(!files.has(f)){files.add(f);put(f,s)}
  return attr+f+'?v='+createHash('sha256').update(s).digest('hex').slice(0,12)+'"';
 });
 if(!files.has('storage/account.js')||!files.has('game.js'))throw Error('Missing local startup');
 const boot=localCandidate.toString()+'\n'+copyStorage.toString()+'\n'+openCopy.toString()+'\nlet betaCopy,betaTab;\n('+runLocal.toString()+')();';
 put('index.html',html+'<script>'+boot+'</script></body></html>');
}
