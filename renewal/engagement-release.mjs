import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
export function applyEngagementRelease(out){
 for(const name of ['engagement.js','engagement.css'])copyFileSync(join(here,'web',name),join(out,'ui',name));
 const patches={
  "game.js": [
    [
      "if(giftaleReading)return giftaleReader.settled();if(typeof coopOnline",
      "if(giftaleReading)return giftaleReader.settled();giftaleEngagement.schedule();if(typeof coopOnline"
    ],
    [
      "body='改良した魔法を、次の冒険で試してみましょう。'}",
      "body='改良した魔法を、次の冒険で試してみましょう。';d.addEventListener('close',()=>giftaleEngagement.workshopMove(),{once:true})}"
    ],
    [
      "(k==='book'?'data-workshop-nav-book ':'')",
      "(k==='book'?'data-workshop-nav-book ':k==='shop'?'data-engagement-nav-shop ':'')"
    ],
    [
      "giftalePwaLinkCompleteCheck();if(typeof arcaneMaybeOffer",
      "giftalePwaLinkCompleteCheck();giftaleEngagement.schedule();if(typeof arcaneMaybeOffer"
    ],
    [
      "function giftaleDungeonCard(record,available,body,legacy=false)",
      "function giftaleDungeonCard(record,available,body,legacy=false,highlight=false)"
    ],
    [
      "giftale-dungeon-card '+state+'\"><div",
      "giftale-dungeon-card '+state+(highlight?' engagement-next-stage':'')+'\"><div"
    ],
    [
      "storyWardrobePreview(i))}).join",
      "storyWardrobePreview(i),false,i===1&&giftaleEngagement.workshopHint())}).join"
    ],
    [
      "function visit(){if(giftaleHosted()&&!giftaleBetaTrackingAllowed())return;const jstDay=new Date(Date.now()+9*3600000).toISOString().slice(0,10);",
      "function visit(){const jstDay=new Date(Date.now()+9*3600000).toISOString().slice(0,10);giftaleEngagement.noteVisit(accountSave,jstDay);if(giftaleHosted()&&!giftaleBetaTrackingAllowed())return;"
    ],
    [
      "if(visible){stats.activeSeconds=",
      "if(visible){giftaleEngagement.noteActivity(accountSave);stats.activeSeconds="
    ]
  ],
  "ui/mage-card.js": [
    [
      "if(!giftaleReading)giftaleWorkshopDetailMark('continued');d.close()",
      "if(!giftaleReading)giftaleWorkshopDetailMark('continued');d.close();if(!giftaleReading)giftaleEngagement.workshopMove()"
    ]
  ],
  "ui/road-book.js": [
    [
      "return '<section class=\"map-trail\">'+partyPic(Math.floor(next/3)+1,chapterSize(next))+'<div class=\"map-note\">'+stage(next)+",
      "const highlight=next===1&&giftaleEngagement.workshopHint();return '<section class=\"map-trail'+(highlight?' engagement-next-stage':'')+'\">'+partyPic(Math.floor(next/3)+1,chapterSize(next))+'<div class=\"map-note\">'+(highlight?giftaleEngagement.workshopHintMarkup():'')+stage(next)+"
    ]
  ],
  "core/pioneer.js": [
    [
      "const hint=ready?'受け取れる特典 '+ready+'件'",
      "if(ready)return giftaleEngagement.campaignHomeCard(ready,wardrobePartSVG(playerAvatar(),'held',starID));\n const hint=ready?'受け取れる特典 '+ready+'件'"
    ]
  ],
  "index.html": [
    [
      "<script id=\"giftale-game-script\"",
      "<link rel=\"stylesheet\" href=\"ui/engagement.css\"><script src=\"ui/engagement.js\"></script>\n<script id=\"giftale-game-script\""
    ]
  ]
};
 for(const [file,changes] of Object.entries(patches)){
  const path=join(out,file);let s=readFileSync(path,'utf8');
  for(const [a,b] of changes){if(s.split(a).length!==2)throw Error('Engagement anchor mismatch: '+file+' '+a.slice(0,80));s=s.replace(a,b)}
  writeFileSync(path,s);
 }
}
