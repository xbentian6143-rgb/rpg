import {readFileSync,writeFileSync,existsSync} from 'node:fs';import {join} from 'node:path';import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex').slice(0,12),asset=(dir,f)=>readFileSync(new URL(dir+'/'+f,import.meta.url),'utf8');
export function applyTerritoryBeta(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 let html=read('index.html'),frame=read('chapter6-battle/index.html');
 const replace=(str,anchor,replacement)=>{if(str.split(anchor).length!==2)throw Error('Missing/ambiguous '+anchor);return str.replace(anchor,()=>replacement)};
 for(const f of ['rules.js','npc.js','chapter6.js','story-integration.js','story-integration.css']){
  const path='territory/'+f,code=asset('web',f),reg=new RegExp('"'+path.replaceAll('.','\\.')+'\\?v=[^\"]+"','g'),refs=html.match(reg);if(refs?.length!==1)throw Error('Missing/ambiguous stage1 asset '+path);if(f.endsWith('.js'))new Function(code);put(path,code);html=replace(html,refs[0],'"'+path+'?v='+sha(code)+'"');
 }
 for(const f of ['feedback.css','rule-guide.css','live-chat.css','feedback.js','rule-guide.js','live.js']){
  const path='territory/'+f,code=asset('web',f);if(existsSync(join(out,path)))throw Error('Territory beta asset collision '+path);if(f.endsWith('.js'))new Function(code);put(path,code);const tag=f.endsWith('.css')?'<link rel="stylesheet" href="'+path+'?v='+sha(code)+'">':'<script src="'+path+'?v='+sha(code)+'"></script>';const anchor=f.endsWith('.css')?'</head>':'</body>';html=replace(html,anchor,tag+anchor);
 }
 for(const f of ['engine.js','replay.js','ui.js','integrated.css']){
  const path='chapter6-battle/'+f,code=asset('frame',f);const refs=frame.match(new RegExp('"'+f.replaceAll('.','\\.')+'\\?v=[^\"]+"','g'));if(refs?.length!==1)throw Error('Missing frame asset '+f);if(f.endsWith('.js'))new Function(code);put(path,code);frame=replace(frame,refs[0],'"'+f+'?v='+sha(code)+'"');
 }
 // The root loads the same exact engine as the battle frame, if already referenced.
 const engineRefs=html.match(/"chapter6-battle\/engine\.js\?v=[^"]+"/g);if(engineRefs?.length!==1)throw Error('Shared engine reference missing');html=replace(html,engineRefs[0],'"chapter6-battle/engine.js?v='+sha(read('chapter6-battle/engine.js'))+'"');
 if(/giftale-territory-live-dev|npc-practice|territory-qa|dev-fixture/i.test(html+frame+read('territory/live.js')))throw Error('Development route escaped');
 const version=createHash('sha256').update(html).digest('hex').slice(0,16);const tags=html.match(/<meta name="giftale-release-version" content="[a-f0-9]+">/g);if(tags?.length!==1)throw Error('Release version mismatch');html=replace(html,tags[0],'<meta name="giftale-release-version" content="'+version+'">');put('chapter6-battle/index.html',frame);put('index.html',html);put('notice-check-20261225-v3.html',html);put('release-version.json',JSON.stringify({version})+'\n');
}
