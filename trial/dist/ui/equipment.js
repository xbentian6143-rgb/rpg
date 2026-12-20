// Read-only samples. All shapes come from the same renderer and catalogues as
// the game. This page has no account, save, payment or progression entry point.
(()=>{
 const $=id=>document.getElementById(id);
 const base={...storyWardrobeDefault(avatarData(46)),gender:'男',palette:0,hair:3,hairColor:'#c4c5ce',skin:'#f2c9a5',aura:0};
 const labels={hat:'頭',outfit:'上衣',legColor:'下衣',shoeColor:'靴',cape:'背中',accessory:'装飾',held:'持ち物',aura:'オーラ'};
 const groups=[
  ['ショップ',cosmeticSets.map(s=>({...s,source:'ショップ'}))],
  ['物語',storyWardrobeSeries.map((s,i)=>({...s,source:'第'+(i+1)+'章のドロップ'}))],
  ['塔・高難度',endgameLootSets.map(s=>({name:s.name,source:s.key.startsWith('tower-')?'無限の塔':'高難度のドロップ',parts:s.parts.map(a=>[a.kind,a.v,a.name])}))],
  ['限定',[{name:'原初の旅人',source:'βテスターキャンペーン',parts:pioneerParts}]],
  ['オーラ',giftaleAuraCatalog().filter(([id])=>id).map(([id,name])=>({name,source:'オーラ',parts:[['aura',id,name]]}))]
 ];
 let group=0,index=cosmeticSets.findIndex(s=>s.id==='atelier-armor-silver'),single=-1;
 const findItem=()=>groups[group][1][index];
 const outfit=(item,part=-1)=>({...base,...Object.fromEntries(part===-1?item.parts:[item.parts[part]])});
 const btn=(text,active)=>'<button type="button" aria-pressed="'+active+'">'+text+'</button>';
 const select=(container,fn)=>$(container).onclick=e=>{
  const b=e.target.closest('button');if(b)fn(Array.from($(container).children).indexOf(b));
 };
 function show(){
  const item=findItem(),pieces=item.parts,look=outfit(item,single);
  $('model').innerHTML=avatarSVG(look);
  $('origin').textContent=item.source+'　'+(index+1)+' / '+groups[group][1].length;
  $('item').textContent=single<0?item.name:pieces[single][2];
  $('parts').innerHTML=pieces.length===1?'':pieces.map(([kind,id],i)=>btn(wardrobePartSVG(base,kind,id)+labels[kind],i===single)).join('');
  $('help').textContent=pieces.length===1?'':single<0?'部位をタップすると単品で試着できます。':'同じ部位をもう一度タップするとセットに戻ります。';
  Array.from($('items').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
 }
 function grid(){
  $('tabs').innerHTML=groups.map(([title],i)=>btn(title,i===group)).join('');
  $('items').innerHTML=groups[group][1].map((s,i)=>btn(avatarSVG(outfit(s),true)+s.name,i===index)).join('');
  show();
 }
 function present(){
  if($('viewer').getBoundingClientRect().top<0)$('viewer').scrollIntoView({block:'start'});
 }
 select('parts',i=>{single=single===i?-1:i;show();$('parts').children[i].focus({preventScroll:true})});
 select('tabs',i=>{group=i;index=0;single=-1;grid();$('tabs').children[i].focus({preventScroll:true});present()});
 select('items',i=>{index=i;single=-1;show();present()});
 function move(d){
  const n=groups[group][1].length;index=(index+d+n)%n;single=-1;show();
 }
 $('prev').onclick=()=>move(-1);
 $('next').onclick=()=>move(1);
 giftaleHorizon(document.querySelector('canvas'));
 grid();
})();
