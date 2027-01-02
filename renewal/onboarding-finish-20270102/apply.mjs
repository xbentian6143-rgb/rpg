import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Onboarding finish anchor mismatch: '+a.slice(0,90));return s.replace(a,()=>b)};
export function applyOnboardingFinish(out,{dev=false}={}){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const h=read('index.html'),ref=h.match(/<script id="giftale-game-script" src="([^"?]+)\?v=[^"]+">/);
 if(!ref)throw Error('Active game missing');
 const next=dev?'game-onboarding-finish-20270102-dev-v1.js':'game-onboarding-finish-20270102-v1.js',guideName='ui/home-tutorial-20270102-fit-v2.js',cssName='ui/home-tutorial-20270102-fit-v2.css';
 for(const f of [next,guideName,cssName])if(existsSync(join(out,f)))throw Error('Onboarding asset collision: '+f);
 const game=once(read(ref[1]),'    "3人の候補から選んだ仲間は、後から選び直せません。",\n','');
 new Function(game);put(next,game);
 let guide=read('ui/home-tutorial-20261230.js');
 const start=guide.indexOf('    // Keep both icon rails'),end=guide.indexOf('    return;',start);
 if(start<0||end<=start)throw Error('Home bubble positioning missing');
 guide=guide.slice(0,start)+`    // Prefer the stage, but the entire visible screen is available for the guide.
    const vx=vv?.offsetLeft||0,vw=vv?.width||w;
    const safeTop=vt+6,safeBottom=vb-6;
    const preferTop=clamp(sr.top+6,safeTop,safeBottom);
    const preferBottom=clamp(Math.min(pr?.top||sr.bottom,sr.bottom)-7,preferTop,safeBottom);
    const avail=preferBottom-preferTop;
    let bw=Math.min(vw-12,380);
    root.dataset.compact='false';bubble.style.width=bw+'px';bubble.style.maxHeight='none';
    let bh=bubble.offsetHeight;
    if(bh>safeBottom-safeTop){root.dataset.compact='true';bw=Math.min(vw-12,500);bubble.style.width=bw+'px';bh=bubble.offsetHeight}
    const bx=clamp((hr.left+hr.right-bw)/2,vx+6,vx+vw-bw-6);
    const preferredY=preferTop+Math.max(0,(avail-bh)*.32);
    Object.assign(bubble.style,{left:bx+'px',top:clamp(preferredY,safeTop,safeBottom-bh)+'px'});
`+guide.slice(end);
 guide=once(guide,'   let focus={left:tr.left','   delete root.dataset.compact;\n   let focus={left:tr.left');
 guide=once(guide,'様々なボタンがありますが、ストーリーを進めていく中でだんだん説明があります。','各ボタンの使い方は、ストーリーを進めると順に説明されます。');
 new Function(guide);put(guideName,guide);
 const css=read('ui/home-tutorial-20261230.css')+"\n/* Home overview has no internal scrollbar; position uses natural dimensions. */\n.giftale-home-tour[data-stage=\"1\"] .home-tour-bubble{overflow:visible;max-height:none;height:auto;min-height:0}\n\n.giftale-home-tour[data-stage=\"1\"][data-compact=\"true\"] .home-tour-bubble{padding:7px 9px;font-size:13px;line-height:1.35}\n.giftale-home-tour[data-stage=\"1\"][data-compact=\"true\"] .home-tour-bubble strong{margin-bottom:3px}\n.giftale-home-tour[data-stage=\"1\"][data-compact=\"true\"] .home-tour-bubble button{margin-top:4px}\n";
 put(cssName,css);
 let version;
 for(const f of ['index.html','notice-check-20261225-v3.html']){
  let html=read(f);const r=html.match(/<script id="giftale-game-script" src="([^"?]+)\?v=[^"]+">/);if(r?.[1]!==ref[1])throw Error('Entry mismatch');
  html=once(html,r[0],'<script id="giftale-game-script" src="'+next+'?v='+sha(game).slice(0,12)+'">');
  for(const [old,n,src] of [['ui/home-tutorial-20261230.js',guideName,guide],['ui/home-tutorial-20261230.css',cssName,css]]){
   const tag=html.match(new RegExp(old.replaceAll('.','\\.')+'\\?v=[a-f0-9]+'));if(!tag)throw Error('Guide asset ref missing');html=once(html,tag[0],n+'?v='+sha(src).slice(0,12));
  }
  const tag=html.match(/<meta name="giftale-release-version" content="[a-f0-9]+">/);if(!tag)throw Error('Release version missing');
  version??=sha(html).slice(0,16);html=once(html,tag[0],'<meta name="giftale-release-version" content="'+version+'">');put(f,html);
 }
 put('release-version.json',JSON.stringify({version})+'\n');
}
