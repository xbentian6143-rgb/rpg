import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
export function applyXBrowserGuide(out){
  const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
  const insertOnce=(s,anchor,replacement)=>{if(s.split(anchor).length!==2)throw Error('X browser guide anchor mismatch: '+anchor);return s.replace(anchor,replacement)};
  const anchor="giftaleRoadMount();giftaleDesktop.update();giftalePersistResume()}\nfunction startGiftaleTutorial()";
  const hook="giftaleRoadMount();giftaleDesktop.update();giftalePersistResume();if(introStep==='title'&&typeof giftaleXBrowser!=='undefined')giftaleXBrowser.mountTitle({started:!!p.serverDrawVersion||!['concept','gender'].includes(p.giftaleIntro)||accountSave.startPending===false})}\nfunction startGiftaleTutorial()";
  const game=insertOnce(read('game.js'),anchor,hook);
  let html=read('index.html');
  html=insertOnce(html,'<script id="giftale-game-script"','<script src="ui/x-browser-guide.js"></script><script id="giftale-game-script"');
  html=insertOnce(html,'</head>','<link rel="stylesheet" href="ui/x-browser-guide.css"></head>');
  put('game.js',game);
  put('index.html',html);
  put('ui/x-browser-guide.js',readFileSync(join(here,'x-browser-guide.js'),'utf8'));
  put('ui/x-browser-guide.css',readFileSync(join(here,'x-browser-guide.css'),'utf8'));
}
