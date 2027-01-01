import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const asset=f=>readFileSync(new URL('./'+f,import.meta.url),'utf8');
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Unexpected account/magic hook: '+a.slice(0,110));return s.replace(a,()=>b)};

// Recovery must never consume an OAuth token in a different tab. For an interrupted
// current-account link, remove untrusted return credentials and let the player
// verify the already authenticated source via getUser + the canonical remote save.
// Account switching and unrecognized legacy callbacks still use the original gate.
export function applyAccountMagic(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 let html=read('index.html');
 const ref=html.match(/<script id="giftale-game-script" src="([^"?]+)\?v=([a-f0-9]+)">/);
 if(!ref)throw Error('Active game script missing');
 const base=ref[1];
 let js=read(base);
 // Protect the pre-SDK callback: this branch never passes callback credentials
 // to the main client and never adopts the old sessionStorage tab marker.
 html=replace(html,"if(!valid){history.replaceState(null,'',location.pathname);location.replace('/beta-rescue/?interrupted=1');throw Error('Login needs to be restarted')}",
 `if(!valid){let recover=false;try{const f=JSON.parse(localStorage.getItem('giftale-v2-oauth-pending-v2')),s=JSON.parse(localStorage.getItem('giftale-v2-save-v1')),m=JSON.parse(localStorage.getItem('giftale-v2-cloud-marker'));recover=f?.mode==='link'&&typeof f.tab==='string'&&!!f.tab&&!!f.sourceUser&&Array.isArray(f.oldIds)&&s?.edition==='giftale-v2'&&s.account?.id===f.sourceUser&&s.activeCharacterId===f.sourceCharacter&&m?.user===f.sourceUser&&Number.isSafeInteger(f.sourceRevision)&&m.revision===f.sourceRevision;}catch{}history.replaceState(null,'',location.pathname);if(!recover){location.replace('/beta-rescue/?interrupted=1');throw Error('Login needs to be restarted')}}`);
 const resumeStart="function v2ResumeLogin(){";
 js=replace(js,resumeStart,asset('recovery.js')+'\n'+resumeStart);
 const start=js.indexOf("  giftaleRestoreGate('別のタブでGoogle連携を確認中です。");
 const end=js.indexOf('\n  return;',start);
 if(start<0||end<0)throw Error('Missing separate tab gate');
 js=js.slice(0,start)+`  if(flow.mode==='link'&&flow.sourceUser){
   giftaleRestoreGate('Google認証の開始情報を確認できませんでした。ブラウザによっては同じタブでも発生します。元の冒険を保護したまま連携状況を確認できます。',[['連携状況を確認する',()=>giftaleRecoverInterruptedLink(flow)],['元の冒険に戻る',()=>giftaleRecoverInterruptedLink(flow,true)],reload]);
  }else{
`+js.slice(start,end)+`\n  }`+js.slice(end);
 js=replace(js,"giftaleDeckCard(s,c,n)+'<div class=\"v2-deck-actions\">'","giftaleEquippedDetailCard(s,c,n,id)+'<div class=\"v2-deck-actions\">'");
 js=replace(js,"return spell?'<div>'+giftaleDeckCard(spell,learningPerformance(n.learning,spell,n),n)+'<button", "return spell?'<div>'+(n.learningDeck.includes(id)?giftaleEquippedDetailCard(spell,learningPerformance(n.learning,spell,n),n,id):giftaleDeckCard(spell,learningPerformance(n.learning,spell,n),n))+'<button");
 js=replace(js,"function learnBookDeck(){",asset('magic-detail.js')+'\nfunction learnBookDeck(){');
 new Function(js);
 const next='game-account-magic-20270102-v1.js',style='ui/equipped-detail-20270102.css',css=asset('magic-detail.css');
 for(const file of [next,style])if(existsSync(join(out,file)))throw Error('Account/magic asset collision: '+file);
 put(next,js);put(style,css);
 html=replace(html,ref[0],'<script id="giftale-game-script" src="'+next+'?v='+sha(js).slice(0,12)+'">');
 html=replace(html,'</head>','<link rel="stylesheet" href="'+style+'?v='+sha(css).slice(0,12)+'"></head>');
 const tag=html.match(/<meta name="giftale-release-version" content="[a-f0-9]+">/g);
 if(tag?.length!==1)throw Error('Unexpected release version');
 const release=sha(html).slice(0,16);html=replace(html,tag[0],'<meta name="giftale-release-version" content="'+release+'">');
 put('index.html',html);put('notice-check-20261225-v3.html',html);put('release-version.json',JSON.stringify({version:release})+'\n');
}
