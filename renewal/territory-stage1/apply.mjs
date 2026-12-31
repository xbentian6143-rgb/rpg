import {readFileSync,writeFileSync,mkdirSync,existsSync,cpSync,readdirSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const here=dirname(fileURLToPath(import.meta.url)),sha=s=>createHash('sha256').update(s).digest('hex');
const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Chapter 6 anchor mismatch: '+a.slice(0,140));return s.replace(a,()=>b)};
export function applyTerritoryStage1(out,{publishedAt=null}={}){
 if(publishedAt!==null&&!/^\d{4}-\d{2}-\d{2}$/.test(publishedAt))throw Error('Invalid publish date');
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>{mkdirSync(dirname(join(out,f)),{recursive:true});writeFileSync(join(out,f),s)};
 let html=read('index.html');
 const game=html.match(/<script id="giftale-game-script" src="(game-[\w-]+\.js)\?v=[^"]+"><\/script>/);
 if(!game||!html.includes('core/sparring-live-20261229-v1.js'))throw Error('Missing live game/sparring');
 if(existsSync(join(out,'territory'))||existsSync(join(out,'chapter6-battle')))throw Error('Refusing to overwrite an existing territory build');
 if(/dev-fixture|GiftaleDevSeed|territory-qa/.test(html))throw Error('Refusing QA baseline');
 const scripts=[];
 function add(f){return '<script src="'+f+'?v='+sha(read(f)).slice(0,12)+'"></script>'}
 function css(f){return '<link rel="stylesheet" href="'+f+'?v='+sha(read(f)).slice(0,12)+'">'}
 function patch(old,next,fn){
  const code=fn(read(old));new Function(code);put(next,code);
  const re=new RegExp('src="'+old.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\?v=[^"]+"','g');
  const refs=html.match(re);if(refs?.length!==1)throw Error('Wrong active asset '+old);
  html=once(html,refs[0],'src="'+next+'?v='+sha(code).slice(0,12)+'"');
 }
 // Keep original dungeon indexes and save, checkout and cooperative functions.
 patch(game[1],'game-territory-stage1-v1.js',s=>{s=once(s,"}).join('')+(!p.learningDeck.length?'<p>魔法書で冒険用魔法を装備してください。</p>':'')}", "}).join('')+(window.GiftaleChapter6Story?.section(p)||'')+(!p.learningDeck.length?'<p>魔法書で冒険用魔法を装備してください。</p>':'')}");
  // Match the existing permission gate: only the standard theme is free.
  return once(s,"['classic','abyss'].includes(v)?'無料'","v==='classic'?'無料'");
 });
 patch('core/endgame-raid-levels-20261229-v1.js','core/endgame-territory-stage1-v1.js',s=>{
  s=once(s,' const records=owner.records||{};\n return mode===', " const records=owner.records||{};\n if(mode==='territory')return !!window.GiftaleChapter6Story?.status(owner).unlocked;\n return mode===");
  s=once(s,"['raid','高難度']];","['raid','高難度']];"); // assert baseline only
  s=once(s,"return [...endgameTabs,...([...endgameStages.values()]","return [...endgameTabs,...(window.GiftaleChapter6Story?.status(p).unlocked?[['territory','領地戦']]:[]),...([...endgameStages.values()]");
  s=once(s,'endgameTab=t;render()}','endgameTab=t;render();if(t==="territory")void window.GiftaleChapter6Story.refreshWaiting()}');
  s=once(s,'function endgameExploration(){',"function endgameExploration(){\n if(endgameTab==='territory')return window.GiftaleChapter6Story.waiting();");
  return s;
 });
 patch('ui/road-book-20261227-v1.js','ui/road-book-territory-stage1-v1.js',s=>{
  s=once(s,' function paint(el){',' function paint(el){\n  window.GiftaleChapter6Art?.paint(el);');
  s=once(s,' function journey(){',` function journey(){
  const chapter=window.GiftaleChapter6Story?.status(p),chNext=window.GiftaleChapter6Story?.next(p);
  if(chapter?.first){
   const title=chapter.complete?'次の出兵を待つ':window.GiftaleChapter6Story.chapters[chapter.current-1].title;
   const action=chapter.complete?'<button class="map-main" onclick="window.GiftaleChapter6Story.returnTo(\\'territory\\')">領地戦へ</button>':'<button class="map-main" onclick="window.GiftaleChapter6Training.openStory('+chapter.current+')">'+esc(chNext.name)+'へ</button>';
   return '<section class="map-trail map-chapter6">'+window.GiftaleChapter6Art.markup(chapter.stage,chapter.homeSide)+'<div class="map-note"><small>第6章：故郷の旗</small><h3>'+esc(title)+'</h3>'+action+'</div></section>';
  }`);
  return s;
 });
 const homeRef=html.match(/src="(ui\/home-layout(?:-[\w-]+)?\.js)\?v=[^"]+"/)?.[1];if(!homeRef)throw Error('Home script missing');
 patch(homeRef,'ui/home-layout-territory-stage1-v1.js',s=>{
  s=once(s,' function explore(){', ' function explore(){\n  if(window.GiftaleChapter6Story?.status(p).first&&!window.GiftaleChapter6Story.status(p).complete)return window.GiftaleChapter6Story.returnTo();');
  s=once(s,' function nextStory(){',' function nextStory(){\n  const chapter=window.GiftaleChapter6Story?.next(p);if(chapter)return chapter;');
  s=once(s,'finished:!!p.records?.[dungeonIds[endgameStoryCount-1]],next:nextStory(),clears:dungeonIds.slice(0,endgameStoryCount).filter(id=>p.records[id]).length,total:endgameStoryCount',
   'finished:window.GiftaleChapter6Story?window.GiftaleChapter6Story.status(p).complete:!!p.records?.[dungeonIds[endgameStoryCount-1]],territoryUnlocked:!!window.GiftaleChapter6Story?.status(p).unlocked,next:nextStory(),clears:dungeonIds.slice(0,endgameStoryCount).filter(id=>p.records[id]).length+(window.GiftaleChapter6Story?.status(p).clears||0),total:endgameStoryCount+(window.GiftaleChapter6Story?3:0)');
  s=once(s,"'<div class=\"home-actions gh-explore\"><button", "'<div class=\"home-actions gh-explore'+(v.territoryUnlocked?' tw-home-dual':'')+'\"><button");
  s=once(s,"+'</strong></button></div>'+", "+'</strong></button>'+(v.territoryUnlocked?'<button type=\"button\" class=\"home-primary tw-home-territory\" onclick=\"window.GiftaleChapter6Story.returnTo(\\'territory\\')\"><strong>領地戦へ</strong></button>':'')+'</div>'+");
  return s;
 });
 // Only our new, private training files are copied. No existing file is overwritten.
 for(const dir of ['territory','chapter6-battle','media/territory']){
  if(existsSync(join(out,dir)))throw Error('Asset collision '+dir);
  cpSync(join(here,'assets',dir),join(out,dir),{recursive:true});
 }
 put('territory/client.js',readFileSync(join(here,'client.js'),'utf8'));
 put('territory/wiring.js',readFileSync(join(here,'wiring.js'),'utf8'));
 // Define model before runtime game render, initialize auth wrapper afterwards.
 const active=html.match(/<script id="giftale-game-script" src="game-territory-stage1-v1\.js\?v=[^"]+"><\/script>/)?.[0];
 if(!active)throw Error('Missing patched active script');
 html=once(html,active,['territory/rules.js','territory/chapter6.js','territory/story-art.js','territory/story-integration.js','territory/client.js','territory/party.js'].map(add).join('')+active+add('territory/wiring.js'));
 html=once(html,'</head>',css('territory/story-integration.css')+css('territory/training.css')+'</head>');
 html=once(html,'</body>',['territory/npc.js','chapter6-battle/engine.js','territory/training.js'].map(add).join('')+'</body>');
 // All frame files are pinned to existing compiled assets; fail closed on missing dependencies.
 let frame=read('chapter6-battle/index.html');
 frame=frame.replace(/((?:src|href)=")((?:\.\.\/)?[\w/-]+\.(?:css|js))(?:\?[^"]*)?"/g,(_,a,f)=>{
  const target=f.startsWith('../')?f.slice(3):'chapter6-battle/'+f;
  if(!existsSync(join(out,target)))throw Error('Missing training frame asset: '+target);
  return a+f+'?v='+sha(read(target)).slice(0,12)+'"';
 });
 put('chapter6-battle/index.html',frame);
 let headers=read('_headers');
 const framePath=p=>p+"\n  ! X-Frame-Options\n  X-Frame-Options: SAMEORIGIN\n  ! Content-Security-Policy\n  Content-Security-Policy: frame-ancestors 'self'; base-uri 'self'; object-src 'none'; connect-src 'none'\n";
 put('_headers',headers+'\n'+framePath('/chapter6-battle/')+framePath('/chapter6-battle/index.html'));
 if(publishedAt){
  const note='data/release-notes.js',original=read(note);
  const entry={id:'territory-stage1-20261231',publishedAt,title:'第6章「故郷の旗」を先行公開',sections:[{heading:'新しい物語',items:['第5章クリア後、第6章の領地戦訓練に挑戦できます。','第6章をクリアすると領地戦の参加資格を獲得できます。実際の対人戦は両国の参加者が集まるまで準備中です。']}]};
  const notes=original+'\ngiftaleReleaseNotes.unshift('+JSON.stringify(entry)+');\n';new Function(notes);
  const ref=html.match(/src="data\/release-notes\.js\?v=[^"]+"/)?.[0];if(!ref)throw Error('Missing release notes');
  put(note,notes);html=once(html,ref,'src="'+note+'?v='+sha(notes).slice(0,12)+'"');
 }
 const version=sha(html).slice(0,16);
 html=html.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');
 if(/GiftaleDevSeed|dev-fixture|territory-qa|openCampaign|検証旅団/.test(html+frame+read('territory/training.js')))throw Error('QA surface in candidate');
 put('index.html',html);put('notice-check-20261225-v3.html',html);put('release-version.json',JSON.stringify({version})+'\n');
 return version;
}
