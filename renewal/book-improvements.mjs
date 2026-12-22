// Apply after the shared story, campaign and ending overlays. The standalone
// story reader keeps its own non-interactive page sequence.
export function bookImprovements(put,get,replace,web){
 const patch=(file,changes)=>{
  let s=get(file);
  for(const [from,to] of changes)s=replace(s,from,to);
  put(file,s);
 };
 patch('core/renewal.js',[[/未改良/g,'改良なし']]);
 patch('game.js',[
  [/未改良/g,'改良なし'],
  ['data-result-close>探索を終了する</button>','data-result-close>魔法書へ</button>'],
  [/  if\(!r\.workshop\)return proceed\(\);[\s\S]*?  guideQueue\.unshift\(\[giftaleWorkshopPromptTitle,r\]\);\n  d\.close\(\);/,
   "  proceed(r.workshop?giftaleWorkshopOpen:null);"],
  // A player may already have left the results screen on the older version.
  ["if(body?.workshopPrompt||body?.workshopIntro){giftaleWorkshopGuideDialog(d,title,body);return}",
   "if(body?.workshopPrompt||body?.workshopIntro){if(giftaleReading)giftaleWorkshopGuideDialog(d,title,body);else{if(p.returnMap?.result===body)delete p.returnMap.result;giftaleWorkshopOpen();showNextGuide()}return}"],
  [/ if\(screen==='book'&&w\?\.viewed&&!w\.bookIntroSeen\)\{[\s\S]*?\n \}/,
   " if(screen==='book'&&w?.viewed&&!w.bookIntroSeen){\n  giftaleWorkshopSpotlightClear();\n  if(!guideOpen&&!guideQueue.length)v2BookGuideFocus();\n  return;\n }"],
  ['function giftaleBookContext(){',web('book-improvements.js')+'\nfunction giftaleBookContext(){'],
  ["if(plan?.step!=='tune'||!plan.ids.includes(id))return}let x=giftaleBookContext()",
   "if(plan?.step!=='tune'||!plan.ids.includes(id))return;const w=p.spellWorkshopV1;w.bookIntroSeen=true;delete w.bookIntroStep}let x=giftaleBookContext()"],
  // Keep the real filters on screen during the tour. The original equipment
  // recovery path is retained for old characters who must first free a slot.
  ['return panel(\'<div class="book-deck-heading">','return panel(v2BookGuide(0)+\'<div class="book-deck-heading">'],
  ["(w?.viewed?'<h2>習得済み魔法</h2>","(w?.viewed&&w.bookIntroSeen?'<h2>習得済み魔法</h2>"],
  ["panel('<h2>魔法を探す</h2>'","panel(v2BookGuide(1)+'<h2>魔法を探す</h2>'"],
  ["return (guided?'':'<p class=\"muted\">'+rows.length","return v2BookGuide(2)+(guided?'':'<p class=\"muted\">'+rows.length"],
  ['<section class="panel spell-book-card"><div class="spell-book-card-title">',
   '<section class="panel spell-book-card">\'+v2BookGuide(3,s.id)+\'<div class="spell-book-card-title">'],
  [`giftaleDeckCard(s,c,n)+'<button data-workshop-action="remove"`,
   `giftaleDeckCard(s,c,n)+'<div class="v2-deck-actions">'+v2DeckTune(x,id,s)+'<button data-workshop-action="remove"`],
  ['>装備解除</button></div>\'}).join(\'\')+Array.from','>装備解除</button></div></div>\'}).join(\'\')+Array.from']
 ]);
 put('ui/book-improvements.css',web('book-improvements.css'));
 patch('index.html',[['</head>','<link rel="stylesheet" href="ui/book-improvements.css"></head>']]);
}
