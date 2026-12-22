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
  const v=[],R=(x,y,w,h,f)=>v.push('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+f+'"/>'),
   P=(pts,f)=>v.push('<polygon points="'+pts+'" fill="'+f+'"/>');
  avatarAura(id,R,P,v);
  const art=giftaleGearLight.aura(v.join(''));
  return {box,svg:'<g data-gear="aura" transform="translate(-2 1) scale(1.08333 1.09)">'+art+'</g>'}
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
  const mode=!hat?'open':([1,2,4,5,11,13,14,208,209,210,9001].includes(hat)||(hat>=240&&hat<=254)?'brim':pixelHatMode(hat));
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
 return svg?'<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+box+'" shape-rendering="crispEdges" aria-hidden="true">'+svg+'</svg>':none;
}

function avatarHeld(i,R,P,skin){if(pioneerHeld(i,R,P,skin))return;let o='#292631',m='#dce4ee',g='#d7ad58';if(i===8){R(41,13,3,42,o);R(42,13,1,40,'#d4dff0');P('42,3 49,10 42,18 35,10',o);P('42,5 46,10 42,15 38,10','#a9d9f4');R(41,8,2,4,'#f0fdff')}if(i===9){P('42,6 48,12 43,39 37,39 37,13',o);P('42,9 45,13 41,36 39,36 39,14','#e67e65');R(40,14,2,20,'#f6d39b');R(34,37,13,4,'#d7ad58');R(39,41,3,9,o)}if(i===1){R(41,13,3,42,o);R(42,14,1,40,g);P('42,5 48,10 42,17 36,10',o);P('42,7 46,10 42,14 38,10','#80cde9')}if(i===2){P('42,8 46,15 42,40 38,40 38,15',o);P('42,11 44,16 41,37 39,37 40,16',m);R(35,38,11,3,g);R(39,41,3,8,o)}if(i===3){P('39,12 46,20 48,33 46,46 39,53 37,50 43,44 45,33 43,22 37,15','#825238');R(39,15,1,35,m)}if(i===4){R(42,13,2,44,'#805a39');P('43,0 48,12 43,18 38,12',o);P('43,3 46,12 43,15 40,12',m)}if(i===5){P('0,31 14,31 14,44 7,52 0,44',o);P('2,33 12,33 12,43 7,49 2,43','#577a9e');R(6,34,2,12,g);R(3,38,8,2,g)}if(i===6){for(let j=0;j<8;j++){let q=j*Math.PI/4;R(Math.round(42+5*Math.cos(q)),Math.round(44+7*Math.sin(q)),3,3,j%2?g:'#8c5540')}}if(i===7){P('35,34 48,31 49,45 36,48',o);P('37,35 46,33 47,43 38,46','#694d91');R(41,36,2,7,g);R(39,38,6,2,g)}}
const giftaleAuraElements=[["fire","火",[1,14,19],"#ff7041"],["water","水",[2,15,20],"#53c5ef"],["wind","風",[3,16,21],"#a0e8c5"],["earth","土",[4,17,22],"#ba9357"],["thunder","雷",[5,18,23],"#ffe45a"],["ice","氷",[6,25,26],"#a8e8ff"],["light","光",[7,27,28],"#ffe8a1"],["dark","闇",[8,29,30],"#a07be3"],["blast","爆発",[31,32,33],"#ff9c42"],["lava","溶岩",[34,35,36],"#f04b27"],["plant","植物",[37,38,39],"#71d35d"],["poison","毒",[40,41,42],"#a6d744"],["crystal","結晶",[43,44,45],"#e19cf9"],["magnet","磁力",[46,47,48],"#ec759a"],["sound","音",[49,50,51],"#64d9dd"],["gravity","重力",[52,53,54],"#8461c9"],["time","時間",[55,56,57],"#d9b96c"],["space","空間",[58,59,60],"#779bff"],["life","生命",[61,62,63],"#77f0b3"],["void","虚無",[64,65,66],"#bb80ef"]];
function giftaleAuraMeta(id){if(id===pioneerID)return {key:'pioneer',name:'原初の灯火',tier:1,color:'#e7cb8b'};if(id===100)return {key:'dawn',name:'始まりの星光',tier:4,color:'#ffe0a0'};for(let [key,name,ids,color] of giftaleAuraElements){let j=ids.indexOf(id);if(j>=0)return {key,name,tier:j+1,color}}return null}
function avatarExtendedAura(m,R,P,v){let {key,tier,color:c}=m,cls=tier===1?'':tier===2?'aura-float':'aura-grand';v.push('<g class="'+cls+'">');let pts=[[3,15],[43,18],[0,30],[46,34],[5,46],[41,49],[11,5],[35,7],[1,55],[47,9],[16,56],[30,54]];for(let [x,y] of pts.slice(0,tier*4)){let z=tier+2;switch(key){
case 'crystal':P(x+','+(y-z)+' '+(x+z)+','+y+' '+x+','+(y+z)+' '+(x-z)+','+y,c);R(x,y-z+1,1,z,'#fff');break;
case 'ice':{let arms=[];for(let j=0;j<6;j++){let a=j*Math.PI/3,dx=Math.cos(a),dy=Math.sin(a),ex=x+dx*z,ey=y+dy*z;arms.push('M'+x+' '+y+' L'+ex+' '+ey);for(let sign of [-1,1]){let q=a+Math.PI+sign*Math.PI/3;arms.push('M'+ex+' '+ey+' l'+Math.cos(q)*z*.48+' '+Math.sin(q)*z*.48)}}v.push('<path d="'+arms.join(' ')+'" stroke="#bdeeff" stroke-width="1" fill="none"/>');R(x,y,1,1,'#fff');break}
case 'light':P(x+','+(y-z-2)+' '+(x+1)+','+(y-1)+' '+(x+z+2)+','+y+' '+(x+1)+','+(y+1)+' '+x+','+(y+z+2)+' '+(x-1)+','+(y+1)+' '+(x-z-2)+','+y+' '+(x-1)+','+(y-1),'#ffe6a0');R(x-1,y-1,2,2,'#fffdf0');break;
case 'life':v.push('<circle cx="'+x+'" cy="'+y+'" r="'+(z*.55)+'" fill="#38a88a" stroke="#aaffd6" stroke-width="1"/>');R(x-1,y-1,2,2,'#eaffce');break;
case 'dark':P((x-z)+','+(y+z)+' '+(x-z-1)+','+y+' '+(x+1)+','+(y-z-3)+' '+x+','+(y-1)+' '+(x+z)+','+(y-3)+' '+(x+z-1)+','+(y+z),'#38234e');P((x-2)+','+(y+z)+' '+x+','+(y-z)+' '+(x+2)+','+(y+1)+' '+(x+3)+','+(y+z),c);break;
case 'void':R(x-z,y-2,z*2,4,'#090910');R(x-1,y-z,3,z*2,'#090910');R(x-z-1,y-3,z,1,'#e4d7ff');R(x+1,y+2,z,1,'#8d70c4');if(tier>=2){R(x+z+1,y-1,2,1,'#cbb9ff');R(x-z-2,y+3,2,2,'#080810')}break;
case 'blast':P(x+','+(y-z-2)+' '+(x+1)+','+(y-1)+' '+(x+z+2)+','+y+' '+(x+1)+','+(y+1)+' '+x+','+(y+z+2)+' '+(x-1)+','+(y+1)+' '+(x-z-2)+','+y+' '+(x-1)+','+(y-1),c);R(x-1,y-1,2,2,'#fff0b1');break;
case 'lava':P((x-z)+','+(y+z)+' '+(x-z)+','+y+' '+x+','+(y-z)+' '+(x+z)+','+y+' '+(x+z)+','+(y+z), '#59302b');R(x-1,y-1,3,z+1,c);break;
case 'plant':P(x+','+(y+z)+' '+(x-z)+','+y+' '+(x+z)+','+(y-z)+' '+(x+z)+','+y,c);R(x,y,1,z,'#d9f5a5');break;
case 'poison':v.push('<circle cx="'+x+'" cy="'+y+'" r="'+z/1.5+'" fill="'+c+'" opacity=".75" stroke="#657d34"/>');R(x-1,y-1,1,1,'#e8ffae');break;
case 'magnet':{
 for(const side of [-1,1]){
  const d='M'+x+' '+(y+side*z)+' Q'+(x+side*z*1.65)+' '+(y+side)+' '+(x+side*z*.6)+' '+(y-side*z);
  v.push('<path d="'+d+'" stroke="'+(side<0?'#ff5963':'#56ceff')+'" stroke-width="1.5" fill="none"/>');
 }
 P((x+1)+','+(y-z+1)+' '+(x+1)+','+y+' '+(x-1)+','+(y+z-1)+' '+(x-1)+','+y,'#c585ff');
 R(x-1,y-1,2,2,'#fffaff');break;
}
case 'sound':{let d='M'+(x-z)+' '+y+' l2 -2 l2 4 l2 -6 l2 6 l2 -2';v.push('<path d="'+d+'" stroke="#8df4ed" stroke-width="1.3" fill="none"/>');break}
case 'gravity':P((x-z)+','+(y-1)+' '+(x-1)+','+(y-z)+' '+(x+z)+','+(y-2)+' '+(x+z-1)+','+(y+z)+' '+(x-z+1)+','+(y+z-1),'#40374e');R(x-1,y-z+1,2,2,'#a49abb');if(tier>=2)v.push('<path d="M'+x+' '+y+' L'+(x+(24-x)*.22)+' '+(y+(31-y)*.22)+'" stroke="#b8a1ef" stroke-width="1" opacity=".8"/>');break;
case 'space':P(x+','+(y-z-2)+' '+(x+z)+','+y+' '+x+','+(y+z+2)+' '+(x-z)+','+y,'#8cbaff');P(x+','+(y-z)+' '+(x+z-1)+','+y+' '+x+','+(y+z)+' '+(x-z+1)+','+y,'#171d49');R(x,y-1,1,2,'#e9e5ff');break;
case 'time':P((x-z)+','+(y-z)+' '+(x+z)+','+(y-z)+' '+(x-z)+','+(y+z)+' '+(x+z)+','+(y+z),c);R(x-1,y-1,2,2,'#fff1b0');break;
}}
if(key==='sound'){if(tier>=2){for(let side of [-1,1]){let x=24+side*15;for(let j=0;j<tier;j++){let q=side*(5+j*4);v.push('<path d="M'+x+' '+(15-j*3)+' Q'+(x+q*2)+' 30 '+x+' '+(45+j*3)+'" stroke="'+(j%2?'#d6fff9':'#53c9dc')+'" stroke-width="'+(j===0?2:1)+'" fill="none" opacity="'+(1-j*.18)+'"/>')}}}if(tier===3){for(let [x,y] of [[4,7],[34,49]]){for(let j=0;j<7;j++){let h=[3,7,12,17,10,6,3][j];R(x+j*2,y+17-h,1.5,h,j%2?'#d6fff9':'#59cfe0')}}v.push('<g class="aura-ring"><ellipse cx="24" cy="52" rx="26" ry="7" stroke="#7de9e6" stroke-width="2" fill="none"/><ellipse cx="24" cy="52" rx="19" ry="4" stroke="#d6fff9" stroke-width="1" fill="none"/></g>')}v.push('</g>');return}
if(key==='light'){if(tier>=2){v.push('<ellipse cx="24" cy="4" rx="15" ry="4" fill="none" stroke="#ffe7a0" stroke-width="2"/><ellipse cx="24" cy="4" rx="12" ry="2" fill="none" stroke="#fffdf0" stroke-width="1"/>');}if(tier===3){for(let j=0;j<12;j++){let a=j*Math.PI/6,dx=Math.cos(a),dy=Math.sin(a);v.push('<path d="M'+(24+dx*19)+' '+(25+dy*21)+' L'+(24+dx*28)+' '+(25+dy*29)+'" stroke="'+(j%2?'#fff8d4':'#efc15c')+'" stroke-width="'+(j%2?1:3)+'" opacity=".9"/>')}v.push('<ellipse cx="24" cy="26" rx="23" ry="25" stroke="#e9bd61" stroke-width="1.5" fill="none" opacity=".8"/>');P('0,50 4,30 8,46 12,54','#ffe5a1');P('48,50 44,30 40,46 36,54','#ffe5a1')}v.push('</g>');return}
if(key==='life'){if(tier>=2){for(let side of [-1,1]){let x=side===-1?5:43;v.push('<path d="M'+x+' 5 Q'+(x+side*9)+' 12 '+x+' 19 T'+x+' 33 T'+x+' 47 T'+x+' 57" stroke="#79f0b4" stroke-width="2" fill="none"/><path d="M'+x+' 5 Q'+(x-side*9)+' 12 '+x+' 19 T'+x+' 33 T'+x+' 47 T'+x+' 57" stroke="#37a992" stroke-width="2" fill="none"/>');for(let y of [12,26,40,52])R(x-3,y,6,1,'#b7ffcf')}}if(tier===3){for(let [x,y] of [[5,16],[43,39]]){v.push('<circle cx="'+x+'" cy="'+y+'" r="7" fill="#267f69" stroke="#9fffd0" stroke-width="2"/><path d="M'+(x-5)+' '+y+' h3 l2 -4 l2 8 l2 -4 h2" stroke="#eaffce" stroke-width="1.5" fill="none"/>')}v.push('<path d="M0 52 Q12 63 24 53 T48 52" stroke="#a5ffd2" stroke-width="2" fill="none"/>')}v.push('</g>');return}
if(key==='ice'){if(tier>=2){P('0,56 2,42 6,48 9,34 13,56 24,53 35,56 39,34 42,48 46,42 48,56','#65b8e1');P('2,56 9,36 10,54 15,56 33,56 38,54 39,36 46,56','#d6f7ff')}if(tier===3){for(let [x,y,h] of [[1,44,24],[7,55,20],[47,44,24],[41,55,20]]){P((x-4)+','+y+' '+(x-2)+','+(y-h+6)+' '+x+','+(y-h)+' '+(x+4)+','+(y-h+9)+' '+(x+5)+','+y,'#438bbf');P(x+','+(y-h)+' '+(x+3)+','+(y-h+9)+' '+(x+3)+','+y+' '+x+','+y,'#e1faff')}v.push('<ellipse cx="24" cy="56" rx="26" ry="3" fill="#bcefff" opacity=".75"/>')}v.push('</g>');return}
if(key==='dark'){if(tier>=2){P('0,55 1,37 6,43 5,26 12,37 10,49 17,56','#30203f');P('48,55 47,37 42,43 43,26 36,37 38,49 31,56','#30203f');}if(tier===3){P('0,48 -2,23 5,29 3,12 13,25 9,34 16,48 8,56','#62428a');P('48,48 50,23 43,29 45,12 35,25 39,34 32,48 40,56','#62428a');P('0,57 5,44 12,52 24,48 36,52 43,44 48,57','#20152f')}v.push('</g>');return}
if(key==='void'){if(tier>=2){for(let [x,y] of [[0,21],[39,37],[9,51]]){R(x,y,9,5,'#080810');R(x+3,y-3,7,4,'#080810');R(x-1,y-1,5,1,'#e1d4ff');R(x+6,y+5,5,1,'#8d70c4')}}if(tier===3){for(let [x,y] of [[-3,8],[37,44]]){R(x,y,12,14,'#080810');R(x+4,y-4,8,7,'#080810');R(x-1,y+4,5,1,'#e1d4ff');R(x+8,y+14,5,1,'#bba1f1');R(x+14,y+2,3,2,'#080810');R(x+2,y+17,4,2,'#080810')}v.push('<path d="M-3 35 H5 V32 H10 M38 17 H44 V20 H51 M8 57 H17 V54 H22" fill="none" stroke="#e4d7ff" stroke-width="1.5" stroke-dasharray="4 2"/>')}v.push('</g>');return}
if(key==='gravity'){if(tier>=2){v.push('<g transform="rotate(-18 24 32)"><ellipse cx="24" cy="32" rx="25" ry="12" fill="none" stroke="#7357ac" stroke-width="3" opacity=".65"/><ellipse cx="24" cy="32" rx="22" ry="8" fill="none" stroke="#c3a8ff" stroke-width="1" stroke-dasharray="9 5"/></g>');}if(tier===3){for(let [x,y] of [[5,10],[43,44]]){v.push('<circle cx="'+x+'" cy="'+y+'" r="6" fill="#171321" stroke="#9576d8" stroke-width="2"/><ellipse cx="'+x+'" cy="'+y+'" rx="10" ry="4" transform="rotate(-35 '+x+' '+y+')" fill="none" stroke="#c6a8ff" stroke-width="1.5"/>')}}v.push('</g>');return}
if(key==='space'){if(tier>=2){P('1,9 9,17 4,25 10,32 1,27 5,18','#a7d6ff');P('47,19 39,28 44,37 38,46 47,40 43,29','#a7d6ff');}if(tier===3){for(let [x,y] of [[5,38],[43,10]]){P(x+','+(y-11)+' '+(x+6)+','+(y-4)+' '+(x+4)+','+(y+5)+' '+x+','+(y+11)+' '+(x-6)+','+(y+3)+' '+(x-4)+','+(y-5),'#a5d7ff');P(x+','+(y-8)+' '+(x+4)+','+(y-3)+' '+(x+2)+','+(y+4)+' '+x+','+(y+8)+' '+(x-4)+','+(y+2)+' '+(x-2)+','+(y-4),'#171b4a');R(x-1,y-2,2,2,'#fff');R(x+1,y+3,1,1,'#9dc9ff')}}v.push('</g>');return}
if(tier>=2)v.push('<ellipse cx="24" cy="49" rx="'+(tier===3?26:22)+'" ry="7" stroke="'+c+'" stroke-width="'+(tier===3?2:1)+'" fill="none" opacity=".8" stroke-dasharray="'+(key==='time'?'2 4':key==='sound'?'8 3':'12 5')+'"/>');
if(tier===3){if(['gravity','space','time','sound','magnet','void'].includes(key))v.push('<ellipse cx="24" cy="29" rx="25" ry="22" stroke="'+c+'" stroke-width="1.5" fill="none" stroke-dasharray="5 4" opacity=".8"/>');else{P('0,53 3,37 8,48 11,57',c);P('48,53 45,37 40,48 37,57',c)}}v.push('</g>')}
function avatarAura(i,R,P,v){if(pioneerAura(i,R,P,v))return;if(i===100){giftaleDawnAuraArt(R,P,v);return}if(endgameAuraArt(i,R,P,v))return;let meta=giftaleAuraMeta(i);if(meta&&!['fire','water','wind','earth','thunder'].includes(meta.key)){avatarExtendedAura(meta,R,P,v);return}let tier=i>=19?3:i>=14?2:i>=6?2:1,element=i>=19?i-18:i>=14?i-13:i; if(i===24){v.push('<g class="aura-sparkle">');for(let [x,y] of [[2,14],[45,23],[4,43],[43,48],[24,0]]){R(x,y-3,2,8,'#fff1bd');R(x-3,y,8,2,'#e9c66b');R(x,y,2,2,'#ffffff')}v.push('</g>');return}let colors=['','#ff7041','#53c5ef','#a0e8c5','#ba9357','#ffe45a','#a8e8ff','#ffe8a1','#a07be3'],c=colors[element];if(!c)return;let cls=tier===1?'':tier===2?['','aura-rise','aura-orbit','aura-wind','aura-float','aura-flash'][element]||'avatar-aura':'aura-grand';v.push('<g class="'+cls+'">');let count=tier===1?4:tier===2?8:12;for(let j=0;j<count;j++){let x=[3,43,0,46,5,41,11,35,1,47,16,30][j],y=[15,18,30,34,46,49,5,7,55,9,56,54][j];if(element===1){let h=tier===3?11:5;P(x+','+(y+5)+' '+(x-2)+','+y+' '+(x+2)+','+(y-h)+' '+(x+4)+','+(y+4),c);if(tier===3)R(x,y,2,4,'#ffe071')}else if(element===5){P(x+','+y+' '+(x+5)+','+(y-5)+' '+(x+2)+','+y+' '+(x+6)+','+y+' '+x+','+(y+7),c)}else if(element===4){let z=tier===3?6:3;P(x+','+y+' '+(x+z)+','+(y-2)+' '+(x+z+1)+','+(y+z)+' '+x+','+(y+z),c);R(x+1,y,2,2,'#e5c18a')}else if(element===2){P(x+','+(y-3)+' '+(x+3)+','+(y+2)+' '+x+','+(y+5)+' '+(x-3)+','+(y+2),c)}else if(element===3){R(x-2,y,7,1,c);R(x,y-2,4,1,c);if(tier===3)P(x+','+(y+3)+' '+(x+4)+','+(y+1)+' '+(x+2)+','+(y+6),'#68b878')}else{R(x,y-2,2,6,c);R(x-2,y,6,2,c)}}if(tier===3){if(element===2||element===3)v.push('<ellipse class="aura-ring" cx="24" cy="39" rx="27" ry="12" fill="none" stroke="'+c+'" stroke-width="2" stroke-dasharray="15 7" opacity=".85"/>');if(element===5){P('0,10 8,23 2,32 10,47 3,58 6,45 -1,33 4,23',c);P('47,5 40,18 49,28 41,43 48,56 45,43 52,28 44,18',c)}if(element===1){P('0,56 0,36 5,44 8,29 12,55 24,51 36,55 40,29 44,44 48,36 48,56','#ff883d')}}v.push('</g>')}


function giftaleDawnAuraArt(R,P,v){
 v.push('<g class="dawn-aura"><ellipse cx="24" cy="53" rx="23" ry="6" fill="#f9bd5b" opacity=".27"/><ellipse cx="24" cy="53" rx="22" ry="5" fill="none" stroke="#fff1b8" stroke-width="1.5"/><path d="M2 51 Q-1 20 13 6 M46 51 Q49 20 35 6" fill="none" stroke="#ffca69" stroke-width="2" opacity=".8"/><path d="M8 48 L3 32 L6 15 M40 48 L45 32 L42 15" fill="none" stroke="#ffedb6" stroke-width="1" opacity=".68"/><g class="aura-sparkle">');
 for(let [x,y,z] of [[3,12,4],[44,17,3],[24,-1,4],[0,36,3],[47,40,4],[8,48,2],[39,6,2],[14,1,2]]){P(x+','+(y-z)+' '+(x+1)+','+(y-1)+' '+(x+z)+','+y+' '+(x+1)+','+(y+1)+' '+x+','+(y+z)+' '+(x-1)+','+(y+1)+' '+(x-z)+','+y+' '+(x-1)+','+(y-1),'#ffe6a3');R(x,y,1,1,'#fffdf4')}
 v.push('</g></g>');
}

// The item palette is fixed once the story, shop and endgame catalogues are loaded.
let outfitPaletteCache;
function wardrobeOutfitItems(){return outfitPaletteCache??=pioneerOutfits(giftaleRecolorOutfits(giftaleAtelierOutfits(storyWardrobeOutfits([['冒険者服',0,'#344c78','#e1d4b5'],['白魔道士のローブ',1,'#ded9cb','#d7ad58'],['黒魔道士のローブ',1,'#35313f','#79628e'],['森の旅装',2,'#45634c','#b6b28a'],['赤の長衣',3,'#783c50','#d4b36c'],['砂漠の旅装',0,'#b58b53','#e7d5b3'],['星詠みのローブ',1,'#273b79','#e7c477'],['薔薇の魔道士服',1,'#923449','#efd7a7'],['月影の旅装',2,'#566178','#dce6ee'],['白銀の法衣',1,'#e7e8ed','#a5b8d5'],['紅蓮の鎧',0,'#873e43','#e3b56f'],['精霊の旅装',2,'#527d53','#b8d79d'],...endgameOutfits()])))) }
function giftaleAuraCatalog(){let old={1:'火の加護',14:'紅蓮の加護',19:'炎帝の加護',2:'水の加護',15:'蒼流の加護',20:'海皇の加護',3:'風の加護',16:'疾風の加護',21:'嵐王の加護',4:'土の加護',17:'岩壁の加護',22:'大地の覇者',5:'雷の加護',18:'迅雷の加護',23:'雷帝の加護',6:'氷',7:'光',8:'闇'};return [[0,'なし'],...giftaleAuraElements.flatMap(([k,n,ids])=>ids.map((id,j)=>[id,old[id]||n+'のオーラ'+['Ⅰ','Ⅱ','Ⅲ'][j]])),[24,'冒険者の輝き'],...endgameAuraData.map(a=>[a.id,a.name]),[100,'始まりの星光'],[pioneerID,'原初の灯火']]}
