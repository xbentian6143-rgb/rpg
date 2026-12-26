// Add first-party attribution to the existing share payloads. No save or payment changes.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
export function applyPlayerShareAttribution(out){
 const edit=(file,changes)=>{
  const path=join(out,file);let s=readFileSync(path,'utf8');
  for(const [old,next] of changes){
   if(s.split(old).length!==2)throw Error('Share attribution baseline mismatch: '+file+' '+old.slice(0,80));
   s=s.replace(old,()=>next);
  }
  writeFileSync(path,s);
 };
 edit('core/release.js',[
  ["function giftaleShareUrl(){return 'https://giftale.games/'}", `function giftaleShareUrl(content='achievement'){
 const kinds=['talent_card','first_magic','profile','achievement','milestone','story_clear','clear_illustration','beta_recruit'];
 return 'https://giftale.games/?utm_source=x&utm_medium=social&utm_campaign=player_share&utm_content='+encodeURIComponent(kinds.includes(content)?content:'achievement');
}
function giftaleShareContent(title,card){
 if(title==='最初に目覚めた魔法')return 'first_magic';
 if(title==='冒険者プロフィール')return 'profile';
 if(String(title).includes('物語クリア')||card.name==='物語クリア')return 'story_clear';
 return card.kind==='milestone'?'milestone':'achievement';
}
function giftaleXIntent(data){
 const text=String(data.text||'');
 const link=text.split('\\n').at(-1);
 if(!/^https:\\/\\/giftale\\.games\\/\\?utm_source=x&/.test(link))return 'https://twitter.com/intent/tweet?text='+encodeURIComponent(text);
 return 'https://twitter.com/intent/tweet?text='+encodeURIComponent(text.slice(0,-link.length).trimEnd())+'&url='+encodeURIComponent(link);
}`],
  ["'#Giftale #ギフテイル',giftaleShareUrl()", "'#Giftale #ギフテイル',giftaleShareUrl(giftaleShareContent(title,card))"],
  ["window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(data.text),'_blank','noopener,noreferrer')","window.open(giftaleXIntent(data),'_blank','noopener,noreferrer')"],
  ["#Giftale #個人開発 #ゲーム制作'}", "#Giftale #個人開発 #ゲーム制作\\n'+giftaleShareUrl('beta_recruit')}"]
 ]);
 edit('ui/mage-card.js',[
  ["'あなたはどんな魔法使い？','#Giftale #ギフテイル'].join", "'あなたはどんな魔法使い？','#Giftale #ギフテイル',giftaleShareUrl('talent_card')].join"]
 ]);
 edit('core/store.js',[
  ["encodeURIComponent('Giftale,ギフテイル,Giftaleクリア記念企画'),'_blank'", "encodeURIComponent('Giftale,ギフテイル,Giftaleクリア記念企画')+'&url='+encodeURIComponent(giftaleShareUrl('clear_illustration')),'_blank'"]
 ]);
}
