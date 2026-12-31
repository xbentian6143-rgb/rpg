import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const asset=f=>readFileSync(new URL('./'+f,import.meta.url),'utf8');
export function applyHomeOnboarding(out){
 const read=p=>readFileSync(join(out,p),'utf8'),put=(p,s)=>writeFileSync(join(out,p),s);
 let html=read('index.html');
 const active=html.match(/<script id="giftale-game-script" src="(game-[\w-]+\.js)\?v=[a-f0-9]+"><\/script>/);
 if(!active)throw Error('Missing active game script');
 const dest='game-home-onboarding-20261230-v1.js';
 if(existsSync(join(out,dest)))throw Error('Home onboarding is already applied');
 let game=read(active[1]);
 function once(before,after){if(game.split(before).length!==2)throw Error('Home onboarding source anchor mismatch: '+before.slice(0,70));game=game.replace(before,()=>after)}
 once("p.tutorialCompleteV2=true;p.workshopNextHintV1=true;","p.tutorialCompleteV2=true;p.workshopNextHintV1=true;giftaleHomeTutorial.begin(p);");
 once("p.guideSeen.home=true;learnBookMode='all';giftaleTuneReturn='';screen='home';","p.guideSeen.home=true;learnBookMode='all';giftaleTuneReturn='';screen='book';");
 once("screen=s;render();if(s==='dungeon'","giftaleHomeTutorial.arriveHome(s);screen=s;render();if(s==='dungeon'");
 once("function render(){if(giftaleReading)return;","function render(){if(giftaleReading)return;giftaleHomeTutorial.beforeRender();");
 once("queueGuide('チュートリアル完了！',{tutorialAdventure:true});","giftaleHomeTutorial.schedule();");
 once("if(body?.tutorialAdventure){","if(body?.homeTutorial){giftaleHomeTutorial.open(d,body);return}if(body?.tutorialAdventure){");
 once("if(!guideQueue.length){giftaleScheduleAutoStairs();","if(!guideQueue.length){giftaleHomeTutorial.schedule();giftaleScheduleAutoStairs();");
 once("k==='shop'?'data-engagement-nav-shop ':'')","k==='shop'?'data-engagement-nav-shop ':k==='dungeon'?'data-home-tutorial-explore ':k==='home'?('data-home-tutorial-home '+(screen==='home'?'aria-current=\"page\" ':'')):'')");
 once("giftaleHome.mount();","giftaleHome.mount();giftaleHomeTutorial.schedule();");
 const js=asset('guide.js'),css=asset('guide.css'),fit=asset('home-fit.css');
 put(dest,game);put('ui/home-tutorial-20261230.js',js);put('ui/home-tutorial-20261230.css',css);put('ui/home-fit-20261230.css',fit);
 html=html.replace(active[0],'<script src="ui/home-tutorial-20261230.js?v='+sha(js).slice(0,12)+'"></script><script id="giftale-game-script" src="'+dest+'?v='+sha(game).slice(0,12)+'"></script>');
 if(!html.includes('</head>'))throw Error('Missing head');
 html=html.replace('</head>','<link rel="stylesheet" href="ui/home-tutorial-20261230.css?v='+sha(css).slice(0,12)+'"></head>');
 html=html.replace('</body>','<link rel="stylesheet" href="ui/home-fit-20261230.css?v='+sha(fit).slice(0,12)+'"></body>');
 const version=sha(html).slice(0,16);
 html=html.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');
 put('index.html',html);put('release-version.json',JSON.stringify({version})+'\n');
}
