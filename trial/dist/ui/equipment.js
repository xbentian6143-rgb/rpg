// Read-only samples. All shapes come from the same renderer and catalogues as
// the game. This page has no account, save, payment or progression entry point.
(()=>{
 const $=id=>document.getElementById(id);
 const presets=[
  ['流し前髪',8573],['金髪ショート',867264],['センター分け',9774],
  ['栗色のボブ',52362],['ツインテール',110433],['お団子',527350],
  ['無造作ヘア',18,{gender:'男',hair:2,hairColor:'#765039',palette:0,eyeShape:0,mouth:1}],
  ['銀髪ロング',49,{gender:'女',hair:5,hairColor:'#c4c5ce',palette:3,eyeShape:1,mouth:1}],
  ['短い前髪',52362,{gender:'男',hair:0,palette:0,brow:2}],
  ['束感ショート',8573,{hair:1,hairColor:'#c4c5ce',palette:4,eyeShape:3,mouth:3}],
  ['ひとつ結び',867264,{gender:'女',hair:4,hairColor:'#8d4938',brow:0}],
  ['三つ編み',9774,{gender:'女',hair:10,hairColor:'#bd9250',palette:6,brow:2,eyeShape:3,mouth:1}]
 ].map(([style,seed,mods],i)=>({name:String.fromCharCode(65+i)+'　'+style,source:'初期衣装',parts:[],base:{...storyWardrobeDefault(avatarData(seed)),...mods,aura:0}}));
 const query=new URLSearchParams(location.search);
 let wearer=presets.findIndex(p=>p.name[0]===query.get('model'));
 if(wearer<0)wearer=0;
 $('sample').innerHTML=presets.map(({name},i)=>'<option value="'+i+'">'+name+'</option>').join('');
 const labels={hat:'頭',outfit:'上衣',footwear:'足元',cape:'背中',accessory:'装飾',earring:'耳飾り',held:'持ち物',aura:'オーラ'};
 const shop=cosmeticSets.map(s=>({...s,source:'ショップ'}));
 const academy=shop.filter(s=>giftaleShopFamilies[s.id]?.family==='academy');
 const groups=[
  ['キャラ',presets],
  ['ショップ',shop],
  ['物語',storyWardrobeSeries.map((s,i)=>({...s,source:'第'+(i+1)+'章のドロップ'}))],
  ['塔・高難度',endgameLootSets.map(s=>({name:s.name,source:s.key.startsWith('tower-')?'無限の塔':'高難度のドロップ',parts:s.parts.map(a=>[a.kind,a.v,a.name])}))],
  ['限定',[{name:'原初の旅人',source:'βテスターキャンペーン',parts:pioneerParts}]],
  ['オーラ',giftaleAuraCatalog().filter(([id])=>id).map(([id,name])=>({name,source:'オーラ',parts:[['aura',id,name]]}))],
  ['王立魔導院',academy]
 ];
 let group=['characters','shop','story','tower','limited','aura','academy'].indexOf(query.get('tab'));
 if(group<0)group=0;
 let index=group===0?wearer:group===1?cosmeticSets.findIndex(s=>s.id==='atelier-armor-silver'):0,single=-1;
 const requestedItem=Number(query.get('item'));
 if(group&&Number.isInteger(requestedItem)&&requestedItem>=1&&requestedItem<=groups[group][1].length)index=requestedItem-1;
 const findItem=()=>groups[group][1][index];
 const outfit=(item,part=-1)=>({...(item.base||presets[wearer].base),...Object.fromEntries(part===-1?item.parts:[item.parts[part]])});
 const btn=(text,active)=>'<button type="button" aria-pressed="'+active+'">'+text+'</button>';
 const select=(container,fn)=>$(container).onclick=e=>{
  const b=e.target.closest('button');if(b)fn(Array.from($(container).children).indexOf(b));
 };
 function show(){
  const item=findItem(),pieces=item.parts,look=outfit(item,single);
  if(!group)wearer=index;
  $('wearer').hidden=!group;
  $('sample').value=String(wearer);
  const base=presets[wearer].base;
  $('model').innerHTML=avatarSVG(look);
  const cost=academy.includes(item)?'　'+(single<0?pieces.length+'点セット '+academySetPrice:storePartPrice({kind:pieces[single][0]}))+'円':'';
  $('origin').textContent=item.source+cost+'　'+(index+1)+' / '+groups[group][1].length;
  $('item').textContent=single<0?item.name:pieces[single][2];
  $('parts').innerHTML=pieces.length<=1?'':pieces.map(([kind,id],i)=>btn(wardrobePartSVG(base,kind,id)+labels[kind],i===single)).join('');
  $('help').textContent=!group?'キャラを選び、試着したい装備のタブを開いてください。':pieces.length===1?'':single<0?'部位をタップすると単品で試着できます。':'同じ部位をもう一度タップするとセットに戻ります。';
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
 $('sample').onchange=()=>{wearer=Number($('sample').value);grid()};
 select('tabs',i=>{group=i;index=group?0:wearer;single=-1;grid();$('tabs').children[i].focus({preventScroll:true});present()});
 select('items',i=>{index=i;single=-1;show();present()});
 function move(d){
  const n=groups[group][1].length;index=(index+d+n)%n;single=-1;show();
 }
 $('prev').onclick=()=>move(-1);
 $('next').onclick=()=>move(1);
 giftaleHorizon(document.querySelector('canvas'));
 grid();
})();
