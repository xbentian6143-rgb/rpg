// Stateless avatar art shared by the RPG and the equipment preview.
const avatarPalettes=[['#344c78','#e1d4b5','#454550','#79543b'],['#45634c','#b6b28a','#594a39','#362d25'],['#783c50','#d4b36c','#35323c','#493237'],['#ded9cb','#7896b3','#a8a5a1','#655749'],['#35313f','#79628e','#24252c','#49434e'],['#b58b53','#e7d5b3','#71624b','#644533'],['#476e77','#d9b47a','#394953','#473b34'],['#755b89','#e4c6a0','#464052','#594438']];
function avatarData(seed){let r=learningRandom(seed^0x5ab1c9),pick=a=>a[Math.floor(r()*a.length)];let gender=pick(['男','女']);return {gender,hair:pick(gender==='男'?[0,1,2,6,7,8]:[3,4,5,9,10,11]),hairColor:pick(['#382b28','#765039','#bd9250','#c4c5ce','#8d4938','#343747']),skin:pick(['#f2c9a5','#e0ac82','#bc855e','#895b43']),palette:Math.floor(r()*avatarPalettes.length),style:Math.floor(r()*4),eyes:pick(['#393239','#425c66','#67513d']),face:Math.floor(r()*4),eyeShape:Math.floor(r()*4),brow:Math.floor(r()*3),mouth:Math.floor(r()*4),freckles:r()<.18,outfit:0,footwear:'#344c78',hat:0,cape:0,accessory:0,earring:0,held:0}}
function avatarShade(c,f){return '#'+[1,3,5].map(i=>Math.max(0,Math.min(255,Math.round(parseInt(c.slice(i,i+2),16)*f))).toString(16).padStart(2,'0')).join('')}

// The random draw order identifies the same character across save versions.
const giftaleCostume = (() => {
 const box='-9 -9 66 78', parts=new Map(), faces=new Map(), colors=new Map();
 const starter='#344c78';
 let catalog;
 function getSet(kind,id){
  if(!catalog){
   catalog=new Map();
   const all=[...cosmeticSets,...storyWardrobeSeries,
    ...endgameLootSets.map(s=>({...s,parts:s.parts.map(p=>[p.kind,p.v,p.name])})),
    {name:'原初の旅人',parts:pioneerParts}];
   for(const s of all){
    const look=Object.fromEntries(s.parts);
    const set={...s,top:wardrobeOutfitItems()[look.outfit]};
    for(const [k,v] of s.parts)catalog.set(k+':'+v,set);
   }
  }
  return catalog.get(kind+':'+id)||(kind==='outfit'?{top:wardrobeOutfitItems()[id]}:{});
 }
 function cached(cache,key,fn,limit=512){
  if(cache.has(key))return cache.get(key);
  const result=fn();
  if(cache.size>=limit)cache.delete(cache.keys().next().value);
  cache.set(key,result);return result;
 }
 function palette(a){
  const key=[a.palette,a.hairColor,a.eyes,a.skin,a.topColor].join(':');
  return cached(colors,key,()=>{
   const ink={'*':'#0c101f',o:'#191a2d',r:'#e1bea4',s:'#fff5df',t:'#ffffff',u:'#e8997c'};
   const apply=(keys,s)=>s.split(' ').forEach((v,i)=>ink[keys[i]]='#'+v);
   const art=giftaleSpriteArt;
   apply('abcdefg',art.hair[a.hairColor]||art.hair['#c4c5ce']);
   apply('1234567',art.skin[a.skin]||art.skin['#f2c9a5']);
   apply('jklmn',a.eyes==='#425c66'?'141527 193345 216474 35a6b9 94e1ee':a.eyes==='#67513d'?'201221 45202a 873f28 c67c35 ffd472':'19111e 32202a 56303b 945345 c68457');
   const shades=art.cloth[a.palette]||art.cloth[0];
   ['ABCDEF','GHIJK','LMNOPQ','RSTUVW'].forEach((keys,i)=>apply(keys,shades[i]));
   apply('XYZ','554352 a7988e f1e0c0');
   const custom=(field,value,keys)=>{
    if(!/^#[0-9a-f]{6}$/i.test(value)||Object.hasOwn(field,value))return;
    const b=pixelBrush(),c=b.ramp(value);
    [c[0],c[1],b.mix(c[1],value,.52),value,c[3],c[4],b.mix(c[4],'#ffffff',.5)].slice(0,keys.length).forEach((v,i)=>ink[keys[i]]=v)
   }
   custom(art.skin,a.skin,'1234567');custom(art.hair,a.hairColor,'abcdefg');custom({},a.topColor,'ABCDEF');
   return ink;
  },192);
 }
 function applyFrame(b,frame,pal){if(frame)b.stamp(...frame,pal)}
 // Compact runs of identical pixels into one SVG path per colour. All test,
 // battle, inventory and shop views use the same paths with no canvas state.
 function pack(b,kind){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  const paths=new Map(), keys=Array.from(b.cells.keys()).sort((a,b)=>a-b);
  for(let i=0;i<keys.length;i++){
   const k=keys[i],x=k%128-32,y=Math.floor(k/128)-16,c=b.cells.get(k);
   let w=1;while(keys[i+1]===k+w&&b.cells.get(k+w)===c){w++;i++}
   x0=Math.min(x0,x);x1=Math.max(x1,x+w);y0=Math.min(y0,y);y1=Math.max(y1,y+1);
   paths.set(c,(paths.get(c)||'')+'M'+x+' '+y+'h'+w+'v1h-'+w+'z')
  }
  const svg=Array.from(paths,([c,d])=>'<path fill="'+c+'" d="'+d+'"/>').join('');
  return {svg:kind&&svg?'<g data-gear="'+kind+'">'+svg+'</g>':svg,box:svg?[x0-2,y0-2,x1-x0+4,y1-y0+4].join(' '):box}
 }
 function head(a,mode){
  const key=[a.hair,a.hairColor,a.skin,a.eyes,a.eyeShape,a.face,a.brow,a.mouth,!!a.freckles,a.gender,mode,a.palette].join(':');
  return cached(faces,key,()=>{
   const b=pixelBrush(),rear=pixelBrush(),ink=palette(a);
   const hair=giftaleSpriteArt[a.hair]?.front?giftaleSpriteArt[a.hair]:giftaleSpriteArt[0];
   const mark=(x,y,rows)=>b.stamp(x,y,rows,ink);
   if(mode!=='closed')applyFrame(rear,hair.back,ink);
   applyFrame(b,giftaleSpriteArt.face,ink);
   // Shape the jaw separately from the eyes and fringe.
   const face=a.face||0;
   for(let i=0;i<2;i++){
    const X=x=>i?47-x:x;
    const row=(x,y,s)=>[...s].forEach((k,j)=>b.p(X(x+j),y,ink[k]));
    if(face===1){row(15,27,'*3344');row(16,28,'**3334');row(18,29,'**33')}
    if(face===2){row(14,26,'*234');row(15,27,'**234');row(17,28,'**233');row(19,29,'**233');row(21,30,'**2')}
    if(face===3){row(14,27,'*3344');row(15,28,'**33444');row(16,29,'**3333');row(18,30,'****')}
   }
   mark(20,26,'55544444/55554444/45554444');
   mark(21,26,['....../..11..','.2..2./..11..','....../.2112.','2....2/.2112.'][a.mouth]||'....../..11..');
   const female=a.gender==='女',shape=a.eyeShape||0;
   const pair=[
    ['.2jjj./.jjjjj/ssjtkj/ssjjkj/rsjlmj/.1jkj2','.jjj2./jjjjj./jtjjss/jkjjss/jmljsr/2jkj1.'],
    ['....../..22../jjjjjj/sjtkjj/rsjkmj/.1jlj2','....../..22../jjjjjj/jtjjjs/jmkjsr/2jlj1.'],
    ['.jjjj./jjjjjj/sjtkjj/ssjkkj/rsklnj/.2jlj1','.jjjj./jjjjjj/jtjjjs/jkkjss/jnlksr/1jlj2.'],
    ['....../jjjj2./sjjjjj/rsjtkj/.skmlj/..1jj2','....../.2jjjj/jjjjjs/jtjjrs/jlmks./2jj1..']
   ][shape]||[];
   const brow=a.hairColor==='#c4c5ce'?'c':a.hairColor==='#bd9250'?'b':'a';
   const arch=[['.bbbb.','..bbb.'],['bbbb../....bb','..bbbb/bb....'],['..bbb./.b...b','.bbb../b...b.']][a.brow]||['.bbbb.','.bbbb.'];
   for(let i=0;i<2;i++){
    const x=i?27:15;
    mark(x,shape===1?18:17,arch[i].replace(/b/g,brow));
    mark(x,19,pair[i]||pair[0]||'jjjjj/sjtkj/ssjjj/rsjlj');
    if(female){mark(i?33:14,shape===1?21:20,'j');mark(i?30:15,25,'676')}
    if(a.freckles)mark(i?28:15,25,'2.3.2')
   }
   // Under a brim retain the actual fringe, nape, braids and side locks.
   // Under a full hood or helmet tuck the length and trim to the opening.
   if(mode==='open')applyFrame(b,hair.front,ink);
   else{
    const brushed=pixelBrush(), full=mode==='closed';
    applyFrame(brushed,hair.front,ink);
    for(const [pos,color] of brushed.cells){
     const x=pos%128-32,y=Math.floor(pos/128)-16;
     if(y<10)continue;
     if(full&&(x<11||x>36||y>22))continue;
     if(!full&&y===10&&(x<8||x>39)&&a.hair!==9)continue;
     b.cells.set(pos,color);
    }
    if(full){
     mark(11,14,'ab/ab/ab/ab/aa/aa/a');mark(35,14,'ba/ba/ba/ba/aa/aa/.a');
    }
   }
   return {rear:pack(rear).svg,front:pack(b).svg}
  },240)
 }
 function aura(id){
  return {box,svg:'<g data-gear="aura">'+giftalePixelAura.render(+id,pack)+'</g>'}
 }
 function part(a,kind,id){
  const base=kind==='outfit'?!id:kind==='footwear'&&(!id||id===starter);
  const key=kind+':'+id+(base?':'+[a.palette,a.topColor].join(':'):'');
  return cached(parts,key,()=>{
   if(kind==='aura')return aura(id);
   const b=pixelBrush();
   if(base){
    const colors=palette(a);
    if(kind==='footwear'){
     // The starter palette follows the wearer, including in the offline gallery.
     applyFrame(b,giftaleSpriteArt.legColor,colors);
     b.r(15,46,18,4,colors.L);b.r(15,50,18,1,colors.M);
     applyFrame(b,giftaleSpriteArt.shoeColor,colors);
    }else applyFrame(b,giftaleSpriteArt.outfit,colors);
    if(kind==='outfit'&&a.palette===3){
     for(const [loc,c] of b.cells){
      const next=[colors.B,colors.C,colors.D,colors.E,colors.F].indexOf(c)
      if(next>=0)b.cells.set(loc,[colors.C,colors.E,colors.F,colors.F,colors.F][next])
     }
    }
   }
   else{
    const set=getSet(kind,id);
    const draw=giftaleAcademyArt[set.id]?.[kind];
    if(draw){draw(b);return pack(b,kind)}
    switch(kind){
     case 'outfit':drawPixelTops(b,+id,set);break;
     case 'footwear':{
      // Resolve the complete pair by the boot ID, including legacy tower colours.
      const pair=wardrobeSlots.colors(id);
      if(pair){
       drawPixelFeet(b,'legColor',pair.legColor,set);
       drawPixelFeet(b,'shoeColor',pair.shoeColor,set);
      }
      break;
     }
     case 'earring':drawPixelHats(b,'accessory',+id,set);break;
     case 'hat':case 'accessory':drawPixelHats(b,kind,+id,set);break;
     case 'cape':case 'held':drawPixelHand(b,kind,+id,set);break;
    }
    if(!b.cells.size&&['outfit','footwear'].includes(kind))return part(a,kind,kind==='outfit'?0:starter);
   }
   return pack(b,kind)
  })
 }
 function body(a){
  // Legacy appearances can still arrive from a friend or an old preview.
  if(typeof wardrobeSlots!=='undefined'&&(!a.footwear||a.earring==null||a.legColor||a.shoeColor||wardrobeSlots.isEarring(a.accessory))){
   a=wardrobeSlots.upgrade(a);
  }
  const hat=+a.hat||0;
  const mode=!hat||giftaleAcademyArt[getSet('hat',hat).id]?'open':([1,2,4,5,11,13,14,208,209,210,9001].includes(hat)||(hat>=240&&hat<=254)?'brim':pixelHatMode(hat));
  const h=head(a,mode),gear=k=>a[k]?part(a,k,a[k]).svg:'';
  const hands=cached(parts,'hands:'+a.skin,()=>{const b=pixelBrush();applyFrame(b,giftaleSpriteArt.hands,palette(a));return pack(b).svg});
  return gear('aura')+'<ellipse cx="24" cy="62" rx="17" ry="2" fill="#10152a" opacity=".36"/>'+
   gear('cape')+h.rear+part(a,'footwear',a.footwear||starter).svg+
   hands+part(a,'outfit',a.outfit||0).svg+h.front+gear('hat')+gear('earring')+gear('accessory')+gear('held')
 }
 return {box,body,part};
})();
function avatarSVG(a,small=false){
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+giftaleCostume.box+'" shape-rendering="crispEdges" aria-hidden="true" style="width:'+(small?'100%':'180px')+';max-width:100%;height:auto;display:block;margin:auto">'+giftaleCostume.body(a)+'</svg>'
}
function wardrobePartSVG(base,kind,value){
 const none='<span class="wardrobe-none" aria-hidden="true">−</span>';
 if(!value&&kind!=='outfit')return none;
 const {svg,box}=giftaleCostume.part(base,kind,value);
 // The dark librarian rims need a lighter ink against the navy inventory slots.
 const style=kind==='accessory'&&[208,209,210].includes(+value)?' style="filter:contrast(.52) brightness(1.6)"':'';
 return svg?'<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'" shape-rendering="crispEdges" aria-hidden="true"'+style+'>'+svg+'</svg>':none;
}

function avatarHeld(i,R,P,skin){if(pioneerHeld(i,R,P,skin))return;let o='#292631',m='#dce4ee',g='#d7ad58';if(i===8){R(41,13,3,42,o);R(42,13,1,40,'#d4dff0');P('42,3 49,10 42,18 35,10',o);P('42,5 46,10 42,15 38,10','#a9d9f4');R(41,8,2,4,'#f0fdff')}if(i===9){P('42,6 48,12 43,39 37,39 37,13',o);P('42,9 45,13 41,36 39,36 39,14','#e67e65');R(40,14,2,20,'#f6d39b');R(34,37,13,4,'#d7ad58');R(39,41,3,9,o)}if(i===1){R(41,13,3,42,o);R(42,14,1,40,g);P('42,5 48,10 42,17 36,10',o);P('42,7 46,10 42,14 38,10','#80cde9')}if(i===2){P('42,8 46,15 42,40 38,40 38,15',o);P('42,11 44,16 41,37 39,37 40,16',m);R(35,38,11,3,g);R(39,41,3,8,o)}if(i===3){P('39,12 46,20 48,33 46,46 39,53 37,50 43,44 45,33 43,22 37,15','#825238');R(39,15,1,35,m)}if(i===4){R(42,13,2,44,'#805a39');P('43,0 48,12 43,18 38,12',o);P('43,3 46,12 43,15 40,12',m)}if(i===5){P('0,31 14,31 14,44 7,52 0,44',o);P('2,33 12,33 12,43 7,49 2,43','#577a9e');R(6,34,2,12,g);R(3,38,8,2,g)}if(i===6){for(let j=0;j<8;j++){let q=j*Math.PI/4;R(Math.round(42+5*Math.cos(q)),Math.round(44+7*Math.sin(q)),3,3,j%2?g:'#8c5540')}}if(i===7){P('35,34 48,31 49,45 36,48',o);P('37,35 46,33 47,43 38,46','#694d91');R(41,36,2,7,g);R(39,38,6,2,g)}}
const giftaleAuraElements=[["fire","火",[1,14,19],"#ff7041"],["water","水",[2,15,20],"#53c5ef"],["wind","風",[3,16,21],"#a0e8c5"],["earth","土",[4,17,22],"#ba9357"],["thunder","雷",[5,18,23],"#ffe45a"],["ice","氷",[6,25,26],"#a8e8ff"],["light","光",[7,27,28],"#ffe8a1"],["dark","闇",[8,29,30],"#a07be3"],["blast","爆発",[31,32,33],"#ff9c42"],["lava","溶岩",[34,35,36],"#f04b27"],["plant","植物",[37,38,39],"#71d35d"],["poison","毒",[40,41,42],"#a6d744"],["crystal","結晶",[43,44,45],"#e19cf9"],["magnet","磁力",[46,47,48],"#ec759a"],["sound","音",[49,50,51],"#64d9dd"],["gravity","重力",[52,53,54],"#8461c9"],["time","時間",[55,56,57],"#d9b96c"],["space","空間",[58,59,60],"#779bff"],["life","生命",[61,62,63],"#77f0b3"],["void","虚無",[64,65,66],"#bb80ef"]];
function giftaleAuraMeta(id){if(id===pioneerID)return {key:'pioneer',name:'原初の灯火',tier:1,color:'#e7cb8b'};if(id===100)return {key:'dawn',name:'始まりの星光',tier:4,color:'#ffe0a0'};for(let [key,name,ids,color] of giftaleAuraElements){let j=ids.indexOf(id);if(j>=0)return {key,name,tier:j+1,color}}return null}
// The item palette is fixed once the story, shop and endgame catalogues are loaded.
let outfitPaletteCache;
function wardrobeOutfitItems(){return outfitPaletteCache??=academyOutfits(pioneerOutfits(giftaleRecolorOutfits(giftaleAtelierOutfits(storyWardrobeOutfits([['冒険者服',0,'#344c78','#e1d4b5'],['白魔道士のローブ',1,'#ded9cb','#d7ad58'],['黒魔道士のローブ',1,'#35313f','#79628e'],['森の旅装',2,'#45634c','#b6b28a'],['赤の長衣',3,'#783c50','#d4b36c'],['砂漠の旅装',0,'#b58b53','#e7d5b3'],['星詠みのローブ',1,'#273b79','#e7c477'],['薔薇の魔道士服',1,'#923449','#efd7a7'],['月影の旅装',2,'#566178','#dce6ee'],['白銀の法衣',1,'#e7e8ed','#a5b8d5'],['紅蓮の鎧',0,'#873e43','#e3b56f'],['精霊の旅装',2,'#527d53','#b8d79d'],...endgameOutfits()]))))) }
function giftaleAuraCatalog(){let old={1:'火の加護',14:'紅蓮の加護',19:'炎帝の加護',2:'水の加護',15:'蒼流の加護',20:'海皇の加護',3:'風の加護',16:'疾風の加護',21:'嵐王の加護',4:'土の加護',17:'岩壁の加護',22:'大地の覇者',5:'雷の加護',18:'迅雷の加護',23:'雷帝の加護',6:'氷',7:'光',8:'闇'};return [[0,'なし'],...giftaleAuraElements.flatMap(([k,n,ids])=>ids.map((id,j)=>[id,old[id]||n+'のオーラ'+['Ⅰ','Ⅱ','Ⅲ'][j]])),[24,'冒険者の輝き'],...endgameAuraData.map(a=>[a.id,a.name]),[100,'始まりの星光'],[pioneerID,'原初の灯火']]}
