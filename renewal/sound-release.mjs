import {readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const here=dirname(fileURLToPath(import.meta.url));
const digest=b=>createHash('sha256').update(b).digest('hex');
const parts=["sound-assets.part-000.b64", "sound-assets.part-001.b64", "sound-assets.part-002.b64", "sound-assets.part-003.b64", "sound-assets.part-004.b64", "sound-assets.part-005.b64", "sound-assets.part-006.b64"];
const fileHashes={"core/audio.js": "24827effecd2c7354ddc55ca0c903bd71c48f091c69f1ba77125f8100cca240b", "core/enemy-ai.js": "648754a5b0eb5a1ca4828bf61561af57f50e8a227a395072d9d04c482a8690b9", "core/learning-battle.js": "b2aea2948c79cc1d63d8e7a789fd5fb9d74cc038e59f66d830d2f06946e66f02", "ui/journey-polish.js": "3878cc0d82b6bfafd53e3a0b5a946a1768f6d9194089bdbe9bab408aec4105bd"};
const gameEdits=[["()},{once:true});d.showModal();d.scrollTop=0;\n}", "()},{once:true});d.showModal();d.scrollTop=0;if(title==='ダンジョンクリア！'&&typeof giftaleSoundStage!=='undefined')giftaleSoundStage.clear(d,typeof b==='undefined'?null:b);\n}"], ["function awardBattleKill(e){giftaleAudio.effect('kill');", "function awardBattleKill(e){"], ["giftaleAwakeDialog(d,body);return}if(!(body?.levelGrowth", "giftaleAwakeDialog(d,body);return}if(!body?.dungeonResult&&!body?.celebration&&!(body?.levelGrowth"], ["giftaleAudio.observe(screen==='battle'?b:null);giftaleUpgradeMagic();", "giftaleAudio.observe(screen==='battle'?b:null);if(screen==='battle')giftaleSoundStage.enter(b);giftaleUpgradeMagic();"]];
export function applySoundRelease(out){
 const archive=Buffer.from(parts.map(p=>readFileSync(join(here,p),'utf8').trim()).join(''),'base64');
 if(digest(archive)!=='5653860cd5b476d9a04ede92ca1871b740cd83bbf6ccd565d03cbbee23090f87')throw Error('Sound archive checksum mismatch');
 for(const [f,hash] of Object.entries(fileHashes))if(digest(readFileSync(join(out,f)))!==hash)throw Error('Sound overlay baseline mismatch: '+f);
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 let g=read('game.js');
 for(const [a,b] of gameEdits){if(g.split(a).length!==2)throw Error('Sound game patch mismatch '+a.slice(0,70));g=g.replace(a,b)}
 let html=read('index.html');
 const audio=html.match(/<script src="core\/audio\.js[^"]*"><\/script>/)?.[0];
 const game=html.match(/<script[^>]*src="game\.js[^"]*"[^>]*><\/script>/)?.[0];
 if(!audio||!game)throw Error('Sound scripts insertion mismatch');
 html=html.replace(audio,'<script src="core/sound-samples.js"></script>'+audio);
 html=html.replace(game,'<link rel="stylesheet" href="ui/sound-stage.css"><script src="ui/sound-stage.js"></script>'+game);
 execFileSync('tar',['-xzf','-','-C',out],{input:archive});
 put('game.js',g);put('index.html',html);
}
