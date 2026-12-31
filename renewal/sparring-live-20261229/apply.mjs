import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const asset=f=>readFileSync(new URL('./'+f,import.meta.url),'utf8');
export function applySparringLive(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>{mkdirSync(dirname(join(out,f)),{recursive:true});writeFileSync(join(out,f),s)};
 let html=read('index.html');
 function once(a,b){if(html.split(a).length!==2)throw Error('Integration anchor mismatch: '+a);html=html.replace(a,()=>b)}
 const assets={'ui/guild-ranking-live-20261229-v1.js':'guild-ranking-live.js','core/sparring-live-20261229-v1.js':'sparring-live.js','core/sparring-receipt-20261229-v1.js':'sparring-receipt.js','ui/sparring-live-20261229-v1.css':'sparring-live.css','sparring/index.html':'sparring-index.html','sparring/ui.js':'sparring-ui.js','sparring/replay.js':'replay.js','sparring/engine.js':'engine.js','sparring/integrated.css':'integrated.css'};
 for(const [to,from] of Object.entries(assets)){if(existsSync(join(out,to)))throw Error('Refusing to overwrite active asset: '+to);put(to,asset(from))}
 const onboarding=new URL('../release-20261229/',import.meta.url);
 for(const f of ['guild-onboarding.js','guild-onboarding.css'])put('ui/'+f,readFileSync(new URL(f,onboarding),'utf8'));
 put('core/sparring-results.js',readFileSync(new URL('../raid-levels-20261229/core/sparring-results.js',import.meta.url),'utf8'));
 const js=f=>'<script src="'+f+'?v='+sha(read(f)).slice(0,12)+'"></script>';
 const css=f=>'<link rel="stylesheet" href="'+f+'?v='+sha(read(f)).slice(0,12)+'">';
 const old='ui/guild-ranking-loading-20261227-v1-home-20261228-v1.js';
 const oldRef='<script src="'+old+'?v='+sha(read(old)).slice(0,12)+'"></script>';
 once(oldRef,js('ui/guild-ranking-live-20261229-v1.js'));
 const game=html.match(/<script id="giftale-game-script" src="game-raid-levels-20261229-v1\.js\?v=[a-f0-9]+"><\/script>/)?.[0];
 if(!game)throw Error('Missing verified game version');
 // Extend the existing render lifecycle without replacing state, storage or auth functions.
 const src='game-raid-levels-20261229-v1.js',dest='game-sparring-release-20261229-v1.js';
 let g=read(src);
 const mark='function render(){if(giftaleReading)return;';
 if(g.split(mark).length!==2)throw Error('Render anchor changed');
 g=g.replace(mark,mark+'window.GiftaleGuildOnboarding?.schedule();');
 put(dest,g);
 once(game,'<script id="giftale-game-script" src="'+dest+'?v='+sha(g).slice(0,12)+'"></script>'+js('core/sparring-receipt-20261229-v1.js')+js('core/sparring-live-20261229-v1.js')+js('ui/guild-onboarding.js'));
 once('</head>',css('ui/sparring-live-20261229-v1.css')+css('ui/guild-onboarding.css')+'</head>');
 // Only the embedded sparring document may be framed by the same origin.
 const headers=read('_headers');
 if(!headers.includes('X-Frame-Options: DENY')||!headers.includes("frame-ancestors 'none'"))throw Error('Unexpected security header baseline');
 const framePath=p=>p+"\n  ! X-Frame-Options\n  X-Frame-Options: SAMEORIGIN\n  ! Content-Security-Policy\n  Content-Security-Policy: frame-ancestors 'self'; base-uri 'self'; object-src 'none'; connect-src 'self'\n";
 put('_headers',headers+'\n'+framePath('/sparring/')+framePath('/sparring/index.html'));
 // Rehash all iframe resource references from the compiled release.
 let iframe=read('sparring/index.html');
 iframe=iframe.replace(/((?:src|href)=")((?:\.\.\/)?[\w/-]+\.(?:css|js))(?:\?[^"]*)?"/g,(_,a,f)=>{
  const target=f.startsWith('../')?f.slice(3):'sparring/'+f;
  if(!existsSync(join(out,target)))throw Error('Missing sparring asset '+target);
  return a+f+'?v='+sha(read(target)).slice(0,12)+'"';
 });
 put('sparring/index.html',iframe);
 if(/GiftaleDevSeed|giftale-sparring-qa|dev-fixture|territory\//.test(html+read('sparring/ui.js')+read('core/sparring-live-20261229-v1.js')))throw Error('QA or territory transport in active release');
 const version=sha(html).slice(0,16);
 html=html.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');
 put('index.html',html);put('release-version.json',JSON.stringify({version})+'\n');
}
