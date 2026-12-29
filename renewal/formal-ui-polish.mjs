// UI-only overlay for the pinned v48 source. Keep archive, commerce and auth logic unchanged.
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
export function applyFormalUiPolish(out){
  const read=f=>readFileSync(join(out,f),'utf8');
  const put=(f,s)=>writeFileSync(join(out,f),s);
  const replace=(s,from,to)=>{
    if(s.split(from).length!==2)throw Error('UI polish expected one match: '+from.slice(0,100));
    return s.replace(from,to);
  };
  const css='ui/formal-ui-polish.css';
  copyFileSync(join(here,'web/formal-ui-polish.css'),join(out,css));
  put('index.html',replace(read('index.html'),'</head>','<link rel="stylesheet" href="'+css+'"></head>'));
  let game=read('game.js');
  game=replace(game,'+v2AnalyticsLinks()+renewalPrivateFooter()', '+v2AnalyticsLinks()');
  const oldFooter=game.match(/^function renewalPrivateFooter\(\)\{[^\n]+\}$/m)?.[0];
  if(!oldFooter||!oldFooter.includes('v2DevRecoveryHref()'))throw Error('Missing expected recovery footer');
  game=replace(game,oldFooter,`function giftaleRecoveryLink(){
  const a=document.createElement('a');a.className='giftale-recovery-link';
  a.href=v2DevRecoveryHref();a.target='_blank';a.rel='noopener';
  a.textContent='セーブデータの保護・復旧について';return a;
}`);
  game=replace(game,"option('別の冒険データに切り替え','別のGoogleアカウントに保存されている冒険を読み込みます。元のクラウドデータは残ります。',()=>giftaleGoogleRestore());",
    "option('別の冒険データに切り替え','別のGoogleアカウントに保存されている冒険を読み込みます。元のクラウドデータは残ります。',()=>giftaleGoogleRestore());\n  d.append(giftaleRecoveryLink());");
  put('game.js',game);
  let release=read('core/release.js');
  release=replace(release,'<button data-accept>同意して進む</button>','<button class="primary" data-accept>同意して進む</button>');
  release=replace(release,"d.querySelector('[data-retry]').onclick=", "d.querySelector('[data-close]').before(giftaleRecoveryLink());\n  d.querySelector('[data-retry]').onclick=");
  // The native-share button is primary; use the active theme instead of inline gold.
  release=replace(release,'class="primary" style="color:#35291b!important;-webkit-text-fill-color:#35291b!important;background:#e8d09a!important;border-color:#b99a60!important" data-native','class="primary" data-native');
  put('core/release.js',release);
  // Label the campaign reward category without changing its inventory name or entitlement.
  let pioneer=read('core/pioneer.js');
  pioneer=replace(pioneer,"'</span><div><b>'+name+'</b>'","'</span><div><b>'+(key==='aura'?'オーラ「'+name+'」':name)+'</b>'");
  put('core/pioneer.js',pioneer);
}
