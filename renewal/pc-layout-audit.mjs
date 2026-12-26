import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

function replaceOnce(source, before, after){
 const at=source.indexOf(before);
 if(at<0||source.indexOf(before,at+before.length)>=0)throw Error('Unexpected PC layout source: '+before.slice(0,100));
 return source.slice(0,at)+after+source.slice(at+before.length);
}

export function applyPcLayoutAudit(out){
 const gamePath=join(out,'game.js'),cssPath=join(out,'ui/desktop.css');
 let game=readFileSync(gamePath,'utf8'),css=readFileSync(cssPath,'utf8');
 // The highlighted target is the first enabled battle spell, regardless of rail position.
 game=replaceOnce(game,"'左上の魔法を選んでみよう'","'ハイライトされた魔法を選んでみよう'");
 // Keep the two-column list in normal document flow instead of making the bounded
 // scrolling #app a grid; intrinsic row heights must include opened resistances.
 game=replaceOnce(game,"+giftaleDexContents():wardrobeCollectionPage(true)","+ '<div class=\"collection-monsters\">'+giftaleDexContents()+'</div>':wardrobeCollectionPage(true)");
 game=replaceOnce(game,"giftaleCollectionKind=kind;render();if(kind==='outfit'","giftaleCollectionKind=kind;render();document.getElementById('app').scrollTop=0;if(kind==='outfit'");
 game=replaceOnce(game,"(screen==='lab'||screen==='companionTune'||screen==='story'||screen==='dungeon'&&endgameTab==='story')","(screen==='lab'||screen==='companionTune'||screen==='story'||screen==='collection'||screen==='dungeon'&&endgameTab==='story')");
 css=replaceOnce(css,` body[data-screen=collection] #app{padding:0 12px 14px 0}
 body[data-screen=collection] #app:has(.bestiary-note){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:start;align-items:start;gap:12px}
 body[data-screen=collection] #app>:not(.bestiary-card){grid-column:1/-1}
 body[data-screen=collection] #app>.bestiary-card{margin:0}
 body[data-screen=collection] .bestiary-card summary{padding:12px}`,` body[data-screen=collection] #app{display:block;min-width:0;min-height:0;overflow-y:auto;padding:0 12px 14px 0;scrollbar-gutter:stable}
 body[data-screen=collection] .collection-monsters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:max-content;align-items:start;gap:12px;min-width:0}
 body[data-screen=collection] .collection-monsters>:not(.bestiary-card){grid-column:1/-1}
 body[data-screen=collection] .collection-monsters>.bestiary-card{margin:0;min-width:0;min-height:max-content}
 body[data-screen=collection] .bestiary-card summary{padding:12px}`);
 writeFileSync(gamePath,game);writeFileSync(cssPath,css);
}
