// Keep the original reward rules, achievement journal and epilogue untouched.
// Only the text shown to a player and the contents of the share card change.
export function rewardCopy(put,get,replace,web){
 const patch=(file,changes)=>{
  let js=get(file);
  for(const [from,to] of changes)js=replace(js,from,to);
  put(file,js);
 };
 patch('core/story-wardrobe.js',[
  ["a.chapterReward?'章の試練を乗り越えた冒険者に贈られる一品。':'探索の中で見つかった一品。仲間と分け合って着飾ろう。'","'探索中に見つけた装備です。「着せ替え」で身につけられます。'"],
  ["giftaleCelebration('衣装獲得！',cards)","giftaleCelebration('ドロップ報酬',cards)"]
 ]);
 // Raids have equipment drops. The tower's fixed boss awards are separate.
 patch('game.js',[
  ["giftaleCelebration('希少報酬獲得！',reward.cards)","giftaleCelebration(endgameStage(b.id)?.type==='raid'?'ドロップ報酬':'希少報酬獲得！',reward.cards)"]
 ]);
 patch('core/titles.js',[
  [/function giftaleTitleDescription\(t\)\{[\s\S]*?\n\}/,web('reward-copy.js')],
  [/function titleEvidenceMarkup\(lines\)\{[\s\S]*?\n\}/,''],
  ["equip.textContent=on?'装備中':'称号を装備する';","equip.textContent=c===p?(on?'装備中':'称号を装備する'):c.name+(on?'が装備中':'に装備する');"],
  [/const d=document.createElement\('dialog'\),owned=titleOwned\(c\),count=.*\n const next=.*;/,"const d=document.createElement('dialog'),owned=titleOwned(c);"],
  [/const row=t=>\{\n  const r=titleRecord\(c,t\);[\s\S]*?\n \};/,`const row=t=>button(t.id,t.name,'<small class="title-description">'+esc(giftaleTitleDescription(t))+'</small>');`],
  [/<h2>称号<\/h2><p>魔法を.*?<\/p>/,'<h2>称号</h2><p>これまでの戦い方や旅の思い出にちなんで、称号が授けられます。</p>'],
  [/<h3>戦い方の証<\/h3><p class="muted">.*?<\/p>'/,`<h3>戦い方の証</h3>'+(rows.length?'':'<p class="muted">まだ戦い方の称号はありません。</p>')`]
 ]);
 patch('core/presentation.js',[
  // The battle engine retains its original evidence for internal checks. Only
  // this limited set of fields can cross into a title dialog or its SNS card.
  ["function giftaleCelebration(title,cards){if(cards.length)queueGuide(title,{celebration:true,cards})}",`function giftaleCelebration(title,cards){
 if(!cards.length)return;
 queueGuide(title,{celebration:true,cards:cards.map(card=>{
  if(card.kind!=='title')return card;
  const {kind,titleId,name,description,rare,color,ownerIndex,owner}=card;
  // A companion may earn a title before their wardrobe unlocks. Name the
  // recipient in the sentence so that it is clear whose honor this is.
  const line=ownerIndex>=0&&owner?description.replace(/者。$/,()=>owner+'に授けられた称号。'):description;
  return {kind,titleId,name,description:line,rare,color,ownerIndex,owner};
 })});
}`],
  ["'+(rare?'rare':'')+'\"><small class=\"celebrate-kicker\">'+esc(title)+'</small><div class=\"celebrate-art\">",`'+(rare?'rare':'')+(c.kind==='title'?' honor-award':'')+'">'+(c.kind==='title'?'':'<small class="celebrate-kicker">'+esc(title)+'</small>')+'<div class="celebrate-art">`],
  ["(c.owner?'<small>'","(c.kind!=='title'&&c.owner?'<small>'"],
  ["(c.sub?'<p class=\"celebrate-sub\"","(c.kind!=='title'&&c.sub?'<p class=\"celebrate-sub\""],
  ["(cards.length>1?'<small>'","(c.kind!=='title'&&cards.length>1?'<small>'"],
  ["(c.evidence?titleEvidenceMarkup(c.evidence):'')+",""]
 ]);
 patch('ui/titles.css',[
  [/^\.honor-proof\{.*\n\.honor-proof strong,/,''],
  [/^\.honor-list \.chosen \.honor-proof,.*\n/m,''],
  [/\.giftale-celebration:has\(\.honor-proof\) \.celebrate-frame/g,'.giftale-celebration .honor-award'],
  [/\.giftale-celebration:has\(\.honor-proof\) \.celebrate-art/g,'.giftale-celebration .honor-award .celebrate-art']
 ]);
}
