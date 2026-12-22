// Extend only the V2 development client. Preserve the trial and archived beta.
export function autoLoan(put,get,replace,web){
 const patch=(name,edits)=>{
  let s=get(name);
  for(const [a,b] of edits)s=replace(s,a,b);
  put(name,s);
 };
 patch('core/coop-online.js',[
  ["giftaleLinkKnownUser===giftaleCloudUser && giftaleLinkKnownState==='linked' &&",
   "giftaleLinkKnownUser===giftaleCloudUser && !!p.records?.['sky-tower'] &&"],
  ["['sent','incoming'].includes(row.pending)","['sent','incoming','unavailable'].includes(row.pending)"],
  [/ const scopeNames=[\s\S]*?(?= return \{enabled,normalize,list,borrow,finish,request,settings,open\};)/,
   ['loan-actors.js','loan-sync.js','loan-settings.js'].map(web).join('\n')+'\n'],
  ['request,settings,open};','request,settings,open,scheduleLoans,refreshLoans,loanStatus,loanSave,loanSummary};'],
  ['  character.name=base.name;',`  character.name=base.name;
  if(row.kind==='friend'&&typeof row.team==='string')base.team=row.team;
  if(row.character.companion===true){
   base.recruit=true;
   if(typeof row.ownerName==='string')base.ownerName=Array.from(row.ownerName.trim()).slice(0,6).join('');
  }
  const tid=row.character.titleId;
  if(typeof tid==='string'&&typeof titleEntry==='function')base.loanTitle=titleEntry(tid)?.name||'';`]
 ]);
 patch('ui/journey-polish.js',[
  ['Google連携でフレンドも、フレンド登録していない冒険者も誘えます。','Google連携やフレンド登録をしなくても、ほかのプレイヤーの冒険者を誘えます。'],
  ['相手がログインしていなくても遊べます。','相手がログインしていなくても遊べます。あなたと仲間も、自動貸出で誰かの冒険を手伝えます。'],
 ]);
 patch('game.js',[
  ['function companionBuild(seed,level,isolated=false){let owner=isolated?null:roster().find(c=>c.seed===seed),n=',
   'function companionBuild(seed,level,isolated=false,loanOwner=null){let owner=loanOwner||(isolated?null:roster().find(c=>c.seed===seed)),n='],
  ['const manual=giftaleManualDeck(owner,n.learning);','const manual=giftaleManualDeck(loanOwner?roster().find(c=>c.seed===seed):owner,n.learning);'],
  ['if(!giftaleCloudLastOK)giftaleCloudSchedule();','if(!giftaleCloudLastOK)giftaleCloudSchedule();else if(typeof coopOnline!=="undefined")coopOnline.scheduleLoans();'],
  ["if(giftaleReading)return giftaleReader.settled();if(screen==='book'", "if(giftaleReading)return giftaleReader.settled();if(typeof coopOnline!=='undefined'&&['home','dungeon','friendParty'].includes(screen))coopOnline.scheduleLoans();if(screen==='book'"],
  ['貸出設定を保存すると、フレンドが第2章以降の探索であなたのキャラクターを召喚できます。','2-2クリア後はGoogle連携なしで、主人公と仲間を自動で貸し出せます。「共闘の貸出設定」で一人ずつ公開範囲を変更できます。'],
  ['「貸出設定を保存」を押すとフレンドが召喚できるようになります。','装備中の魔法がセーブ時に自動で反映されます。']
 ]);
 // A friend may own multiple adventurers, but only one can join a single party.
 patch('core/coop.js',[
  ["m=>m.coopKind==='visitor'", "m=>m.coopKind==='visitor'&&m.coopPending!=='unavailable'"],
  ["  visitors.splice(4-fixed.length);",`  // Each visitor is a different account. Friends share a per-list team key.
  const friends=all.filter(o=>o.kind==='friend');
  const accounts=visitors.length+new Set(friends.filter(o=>!o.disabled&&o.character).map(o=>o.team||o.uid)).size;
  const npcCount=accounts===0?4:accounts===1?2:0;
  // Preserve any already selected NPCs when online players return.
  d.npcCount=npcCount;`],
  ["[...fixed,...rest].slice(0,4-visitors.length)","[...fixed,...rest.slice(0,Math.max(0,npcCount-fixed.length))]"],
  ['  &&new Set(list.map(coopKey)).size===list.length','  &&new Set(list.map(o=>o.team||coopKey(o))).size===list.length'],
  ['  d.selected.push(i);',`  if(o.team&&d.selected.some(j=>d.options[j].team===o.team)){
   d.notice='同じフレンドから誘えるのは一人までです。';return coopDraw(false);
  }
  d.selected.push(i);`],
  ['申請すると、相手にあなたの名前とフレンドIDが表示されます。','仲間と共闘した場合は、その仲間を育てたプレイヤーに申請します。相手にあなたの名前とフレンドIDが表示されます。']
 ]);
 put('core/coop.js',get('core/coop.js')+'\n'+web('coop-refresh.js'));
 patch('ui/coop-party.js',[
  ["const scene=options.filter(o=>o.kind==='guild'||o.kind==='visitor').slice(0,2);",
   "const scene=options.filter(o=>coopRemote(o)&&!o.disabled).concat(options.filter(o=>o.kind==='guild'&&d.npcCount!==0)).slice(0,2);"],
  ["if(!kinds.includes(o.kind))return '';","if(!kinds.includes(o.kind)||o.kind==='guild'&&d.npcCount===0)return '';"],
  ["   (lines.length?'<div class=\"coop-skills\">","   (o.recruit&&o.ownerName?'<small class=\"coop-owner\">'+esc(o.ownerName)+'の仲間</small>':'')+\n   (lines.length?'<div class=\"coop-skills\">"],
  [`  (d.loading?'<p role="status">冒険者を探しています…</p>':'')+`,
   `  (d.loading?'<p role="status">冒険者を探しています…</p>':'')+
  (coopOnline.enabled()?'<div class="coop-lending-bar"><small id="coop-loan-summary">'+esc(coopOnline.loanSummary())+'</small>'+
   '<button type="button" onclick="coopOnline.open()"'+disabled()+'>貸出設定</button>'+
   (selected.some(i=>coopRemote(options[i]))?'':'<button type="button" onclick="coopRefreshCandidates()"'+disabled(d.loading)+'>候補を更新</button>')+'</div>':'')+`],
  ["others=cards(['guild','visitor'])","players=cards(['visitor']),guildCards=cards(['guild'])"],
  ['<section class="coop-list"><h3>道中で出会った冒険者</h3>','<section class="coop-list">'],
  [`  '<div class="coop-grid">'+others+'</div>'+
  (friends?'<h3>フレンド</h3><div class="coop-grid">'+friends+'</div>':'')+`,
   `  (players?'<h3>他のプレイヤーの冒険者</h3><div class="coop-grid">'+players+'</div>':'')+
  (friends?'<h3>フレンド</h3><div class="coop-grid">'+friends+'</div>':'')+
  (guildCards?'<h3>ギルド冒険者（NPC）</h3><div class="coop-grid">'+guildCards+'</div>':'')+`],
  ["'+kindName[o.kind]+(ch?.level?","'+kindName[o.kind]+(o.recruit&&!o.ownerName?'の仲間':'')+(ch?.level?"],
  ["'<strong>'+esc(o.name)+'</strong><div class=\"coop-attrs\">'","(o.loanTitle?'<small class=\"coop-gold\">'+esc(o.loanTitle)+'</small>':'')+'<strong>'+esc(o.name)+'</strong><div class=\"coop-attrs\">'"]
 ]);
 put('ui/loan-settings.css',web('loan-settings.css'));
 patch('index.html',[['</head>','<link rel="stylesheet" href="ui/loan-settings.css"></head>']]);
}
