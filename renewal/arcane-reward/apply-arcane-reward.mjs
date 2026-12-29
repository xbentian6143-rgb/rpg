import {readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const here=dirname(fileURLToPath(import.meta.url));
export function applyArcaneReward(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s),asset=f=>readFileSync(join(here,f),'utf8');
 const patch=(f,changes)=>{let s=read(f);for(const [a,b] of changes){if(!s.includes(a))throw Error('Arcane reward: missing '+f+' '+a.slice(0,80));s=s.replace(a,b)}put(f,s)};
 for(const f of ['arcane-handoff.js','arcane-reward.js'])put('core/'+f,asset(f));
 put('ui/arcane.css',asset('arcane.css'));
 patch('index.html',[
  ['<meta charset="utf-8">','<meta charset="utf-8"><script src="core/arcane-handoff.js"></script>'],
  ['</head>','<link rel="stylesheet" href="ui/arcane.css"></head>'],
  [read('index.html').match(/<script[^>]*src="game\.js[^"]*"\s*><\/script>/)[0],'<script src="core/arcane-reward.js"></script>'+read('index.html').match(/<script[^>]*src="game\.js[^"]*"\s*><\/script>/)[0]]
 ]);
 patch('ui/avatars.js',[
  ['function giftaleAuraMeta(id){','function giftaleAuraMeta(id){if(id===9401)return {key:"arcane-circle",name:"魔法陣の輝き",tier:1,color:"#f3d58b"};'],
  ["[9301,'世界樹の木漏れ日']]","[9301,'世界樹の木漏れ日'],[9401,'魔法陣の輝き']]"]
 ]);
 patch('ui/aura-art.js',[
  ["if(key==='worldtree')drawWorldTreeAura(b);","if(key==='arcane-circle')drawArcaneAura(b);\n  else if(key==='worldtree')drawWorldTreeAura(b);"],
  [' return {render,draw,letterIcon};',asset('arcane-aura.js')+'\n return {render,draw,letterIcon};']
 ]);
 patch('game.js',[
  ["if(screen==='home')h=starHomeCard()+","if(screen==='home')h=(typeof arcaneHomeCard==='function'?arcaneHomeCard():'')+starHomeCard()+"],
  ['giftaleWorkshopSpotlightSchedule();giftalePwaLinkCompleteCheck();','giftaleWorkshopSpotlightSchedule();giftalePwaLinkCompleteCheck();if(typeof arcaneMaybeOffer==="function")arcaneMaybeOffer();'],
  ['await pioneerOnCloudReady();giftalePwaLinkCompleteCheck();','await pioneerOnCloudReady();if(typeof arcaneRefresh==="function")void arcaneRefresh();giftalePwaLinkCompleteCheck();'],
  ['function giftaleAuraPersonalAllowed(c,id){','function giftaleAuraPersonalAllowed(c,id){if(id===9401)return typeof arcaneOwned==="function"&&arcaneOwned();'],
  ["if(starOwned('aura',starID))ids.add(starID);","if(typeof arcaneOwned==='function'&&arcaneOwned())ids.add(9401);if(starOwned('aura',starID))ids.add(starID);"],
  ['if(i!==24&&!old.includes(i))','if(i!==24&&i!==9401&&!old.includes(i))'],
  ["if(old.includes(starID)&&!ids.includes(starID)&&!starVerified())","if(old.includes(9401)&&!ids.includes(9401)&&!(typeof arcaneVerified==='function'&&arcaneVerified()))ids.push(9401);if(old.includes(starID)&&!ids.includes(starID)&&!starVerified())"],
  ['if((a?.aura===starID||c.auraUnlocked?.includes(starID))&&!starVerified())continue;', 'if((a?.aura===9401||c.auraUnlocked?.includes(9401))&&!(typeof arcaneVerified==="function"&&arcaneVerified()))continue;if((a?.aura===starID||c.auraUnlocked?.includes(starID))&&!starVerified())continue;']
 ]);
 // Preserve campaign attribution without ever sending the proof.
 patch('core/ga4.js',[["'rune','direct'","'rune','arcane_trials','direct'"],["'giftale_beta']);","'giftale_beta','initial_six_reward','dungeon_list','clear_result','reward_preview']);"]]);
 // Add to owned-limited wardrobe series; keep unearned reward out of the collection.
 patch('core/wardrobe-collection.js',[
  ["}else if(mode==='limited'){","}else if(mode==='limited'){\n  if(typeof arcaneOwned==='function'&&arcaneOwned())out.push({key:'arcane',name:'魔法陣の輝き',source:'手描き魔法陣クエスト踏破特典',parts:[{kind:'aura',v:9401,name:'魔法陣の輝き',count:1}],equip:null});"],
  ["let jump=equip?(s.key==='release'?","let jump=equip?(s.key==='arcane'?btn('オーラを確認','setWardrobeTab(8)'):s.key==='release'?"]
 ]);
 patch('game.js',[["(pioneerEnabled()||pioneerCount()>0)?'<h3>限定・その他</h3>'","(pioneerEnabled()||pioneerCount()>0||(typeof arcaneOwned==='function'&&arcaneOwned()))?'<h3>限定・その他</h3>'"]]);
 // Refresh the changed asset cache keys in the direct dev Site build too.
 const files=['core/arcane-handoff.js','core/arcane-reward.js','ui/arcane.css','game.js','ui/avatars.js','ui/aura-art.js','core/ga4.js','core/wardrobe-collection.js'];
 let html=read('index.html');for(const f of files){const escaped=f.replaceAll('.','\\.');html=html.replace(new RegExp('([="])'+escaped+'(?:\\?[^"]*)?"','g'),(_,a)=>a+f+'?v='+createHash('sha256').update(read(f)).digest('hex').slice(0,12)+'"')}put('index.html',html);
}
if(process.argv[1]===fileURLToPath(import.meta.url))applyArcaneReward(process.argv[2]);
