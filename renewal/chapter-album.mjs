import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

// Keep the illustrated archive separate from live encounters and their checkpoints.
export function chapterAlbum(put,get,replace,web){
 const patch=(name,edits)=>{
  let s=get(name);
  for(const [a,b] of edits)s=replace(s,a,b);
  put(name,s);
 };
 const art=readFileSync(new URL('./web/chapter-scenes.webp',import.meta.url));
 const hash=createHash('sha256').update(art).digest('hex').slice(0,12);
 put('media/chapter-scenes.webp',art);
 put('ui/chapter-album.css',replace(web('chapter-album.css'),'chapter-scenes.webp','chapter-scenes.webp?v='+hash));
 patch('index.html',[['</head>','<link rel="stylesheet" href="ui/chapter-album.css"></head>']]);
 patch('ui/road-book.js',[
  ['if(place===7){','if(place===7&&(p.returnMap?.honors||!el.closest?.(".story-album"))){'],
  ["+prose(R.before(stageId))+'</div>';", "+prose(approach(stageId))+'</div>';"],
  ["if(next<=0)return '';","if(next<0)return '';\n  if(next===0)return '<section class=\"map-trail\">'+partyPic(1,1)+'<div class=\"map-note\">'+stage(0)+'</div></section>';"],
  [/ function chapter\(ch\)\{[\s\S]*?(?= function recall\(\)\{)/,web('chapter-album.js')+'\n'],
  ['return {paint,hall,journey,guild,chapter,recall,','return {paint,hall,journey,guild,chapter,albumEntry,albumPages,albumOpen,recall,']
 ]);
 patch('game.js',[
  [ /panel\('<strong>ストーリー<\/strong>[\s\S]*?\+giftaleStoryReplayButtons\(ch\)\)/,'giftaleRoadBook.albumEntry(ch)' ],
  ["let ch=j+1,available=chapterAvailable(start),joined=roster().length>=renewalStoryCompanions(ch),stop=","let ch=j+1,stop="],
  [/^function openStory\(ch\).*$/m,`function openStory(ch){
 if(pendingRecruit()===ch)return giftaleRoadBook.guild();
 if(ch===1&&giftaleFirstAdventure(p)){storyChapter=1;recruitChapter=0;(p.storyRead??={})[1]=true;save();return go('story')}
 giftaleRoadBook.albumOpen(ch);
}`],
  ['章のストーリーを読むことができます。','探索の上部に、次の冒険の物語が表示されます。'],
  ['仲間の加入が解放されている場合は、仲間を選択してください。','各章のダンジョンをすべてクリアすると「ストーリー回想」で読み返せます。'],
  ['章ごとにダンジョンが解放されます。','探索の上部で次の依頼を確認できます。章をクリアすると「ストーリー回想」が開きます。'],
  // Preserve the old onboarding entry point when an import predates the slime scene.
  ["targets=get('button[onclick=\"openStory(1)\"]');msg='第一章のストーリーを読もう。';",
   "targets=get('.giftale-dungeon-card button[onclick=\"start(0)\"]');msg='草原の洞窟で最初の依頼に挑戦しよう。';"],
  // Reuse the exact lines selected for this recruit in the matching album.
  ["function giftaleRecruitScene(ch,replay=false){\n const i=giftaleRecruitIndex(ch),c=roster()[i];\n if(!c)return;\n const n=companionBuild(c.seed,p.level),rows=[],voice=giftalePersonality(c);",
   "function giftaleRecruitLines(i,c,n){\n const rows=[],voice=giftalePersonality(c);"],
  [" queueGuide(ch===3?'聖域までの約束':'ふたりの旅',{scene:true,rows,memberCount:i+1,replay});",
   ` return rows;
}
function giftaleRecruitScene(ch,replay=false){
 const i=giftaleRecruitIndex(ch),c=roster()[i];
 if(!c)return;
 const rows=giftaleRecruitLines(i,c,companionBuild(c.seed,p.level));
 queueGuide(ch===3?'聖域までの約束':'ふたりの旅',{scene:true,rows,memberCount:i+1,replay});`]
 ]);
 patch('core/party-journey.js',[
  ["btn('ストーリーを読む','openStory(3)')","btn('案内人を探す','giftaleRoadBook.guild()')"]
 ]);
}
