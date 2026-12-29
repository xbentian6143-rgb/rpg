import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const patch=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Guild loader baseline mismatch: '+a.slice(0,100));return s.replace(a,()=>b)};
const loader='<div class="gr-loading" data-gr-loading role="status" aria-live="polite" hidden><span class="gr-spinner" aria-hidden="true"></span><div><strong>ランキングを読み込み中です</strong><small>最新の踏破実績を取得しています。少々お待ちください。</small></div></div>';
export const guildLoadingStyle=`.gr-loading{margin:12px 14px 0;padding:19px 12px;display:flex;align-items:center;justify-content:center;gap:13px;text-align:left;background:#263c52;border:1px solid #e0bd75;border-radius:12px;color:#fff4da;box-shadow:0 2px 14px #07111c66}.gr-loading[hidden]{display:none!important}.gr-loading strong{display:block;font-size:clamp(16px,4.5vw,20px);line-height:1.35;color:#ffe0a3}.gr-loading small{display:block;line-height:1.4;font-size:12px;margin-top:5px;color:#d8e2ec}.gr-spinner{width:28px;height:28px;box-sizing:border-box;flex:0 0 28px;border:3px solid #698197;border-top-color:#f8d38a;border-radius:50%;animation:gr-loading-spin .9s linear infinite}@keyframes gr-loading-spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.gr-spinner{animation:none}}`;
export function patchGuildLoading(js){
 js=patch(js,'</header><div class="gr-body" data-gr-body></div>','</header>'+loader+'<div class="gr-body" data-gr-body aria-busy="false"></div>');
 js=patch(js,"async function refresh(force=false){mode='live';selected=-1;loading=true;notice='ランキングを読み込み中…';paint();try{result=await load(force);notice=''}catch(e){result=null;notice=e.message==='sync'?'クラウド同期完了後に再読み込みしてください。':'ランキングを取得できません。通信状況を確認してください。'}finally{loading=false;if(d.open&&p===owner)paint()}}",
 "async function refresh(force=false){if(loading)return;mode='live';selected=-1;loading=true;notice='';const banner=d.querySelector('[data-gr-loading]'),body=d.querySelector('[data-gr-body]');banner.hidden=false;body.setAttribute('aria-busy','true');d.scrollTop=0;if(!result)paint();else{const button=body.querySelector('[data-gr-refresh]');if(button)button.disabled=true}try{result=await load(force);notice=''}catch(e){result=null;notice=e.message==='sync'?'クラウド同期完了後に再読み込みしてください。':'ランキングを取得できません。通信状況を確認してください。'}finally{loading=false;if(d.open&&p===owner){banner.hidden=true;body.setAttribute('aria-busy','false');paint()}}}");
 js=patch(js,"else if(b.dataset.grRow!==undefined){selected=", "else if(b.dataset.grRow!==undefined&&!loading){selected=");
 return js;
}
export function applyGuildLoading(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const old='ui/guild-ranking-monetization-20261227-v1.js',next='ui/guild-ranking-loading-20261227-v1.js',css='ui/guild-ranking-loading-20261227-v1.css';
 const js=patchGuildLoading(read(old));put(next,js);put(css,guildLoadingStyle);
 let version;
 for(const file of ['index.html','notice-check-20261225-v3.html']){
  let html=read(file);
  const asset=html.match(/<script src="ui\/guild-ranking-monetization-20261227-v1\.js\?v=[a-f0-9]+"><\/script>/g);
  if(asset?.length!==1)throw Error('Guild JS ref baseline mismatch');
  html=patch(html,asset[0],'<link rel="stylesheet" href="'+css+'?v='+hash(guildLoadingStyle).slice(0,12)+'"><script src="'+next+'?v='+hash(js).slice(0,12)+'"></script>');
  if(!version)version=hash(html).slice(0,16);
  html=html.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');put(file,html);
 }
 put('release-version.json',JSON.stringify({version})+'\n');
}
