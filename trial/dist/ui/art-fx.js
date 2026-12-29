// Cast art uses the card palette but leaves the centre open for a character.
function giftaleRestorationArt(id){
 const drawIn=id==='@supply'||id==='@manaregen';
 const mp=id==='@mana'||drawIn;
 const regen=id==='@regen'||id==='@manaregen';
 const dark=mp?'#142980':'#09483e',bright=mp?'#4ac5ff':'#57f6aa',glint=mp?'#d0fbff':'#d9ffdd';
 const ground='<path fill="'+dark+'" d="M3 17h2v2h4v1h6v-1h4v-2h2v3h-4v2H7v-2H3Z"/><path fill="'+bright+'" d="M1 16h2v2h3v1h3v1h6v-1h3v-1h3v-2h2v3h-4v1h-3v1H8v-1H5v-1H1Z"/>';
 const plus='<path fill="'+dark+'" d="M-2-4h4v2h2v4H2v2h-4V2h-2v-4h2Z"/><path fill="'+bright+'" d="M-1-3h2v2h2v2H1v2h-2V1h-2v-2h2Z"/><path fill="#fafffc" d="M-1-2h1v1h2v1H0v2h-1V0h-1v-1h1Z"/>';
 const mote='<path fill="'+dark+'" d="M-1-5h2v2h1v1h1v4H2v1H1v2h-2V3h-1V2h-1v-4h1v-1h1Z"/><path fill="'+bright+'" d="M0-4h1v3h1v2H1v2h-2V1h-1v-2h1v-2h1Z"/><path fill="#e1fdff" d="M-1-2h1v3h-1Z"/>';
 const halo='<g class="gt-sustain"><path fill="'+glint+'" d="M2 13H0V7h2V4h3V2h5v1H6v2H3v3H2ZM22 11h2v6h-2v3h-3v2h-5v-1h4v-2h3v-3h1Z"/><path fill="'+bright+'" d="M9 1h4v4h-2V3H9ZM11 19h2v2h2v2h-4Z"/></g>';
 return ground+(regen?halo:'')+[[5,12],[18,15],[13,6]].map(([x,y],i)=>
  '<g transform="translate('+x+' '+y+')"><g class="'+(drawIn?'gt-draw-in':'gt-rise-up')+' gt-bloom-'+i+'">'+(drawIn?mote:plus)+'</g></g>'
 ).join('')+'<path class="gt-pulse-dust" fill="'+glint+'" d="M1 6h2v2H1ZM19 3h2v2h-2ZM8 17h2v2H8ZM15 12h1v1h-1ZM22 10h1v2h-1Z"/>';
}
function giftaleWardArt(id){
 if(id==='@wall')return [0,1,2].map(i=>'<g transform="translate(1 '+(16-i*6)+')"><g class="gt-brick gt-bloom-'+i+'">'+
  '<path fill="#452932" d="M0 0h22v7H0Z"/><path fill="#ac6044" d="M1 1h20v4H1Z"/><path fill="#f4bc77" d="M1 1h20v2H1Z"/><path fill="#ffecba" d="M1 1h7v1H1Z"/><path fill="#4c2f34" d="'+(i===1?'M5 1h1v5H5ZM16 1h1v5h-1Z':'M10 1h2v5h-2Z')+'"/></g></g>').join('');
 if(id==='@evade'){
  const ribbon='<path fill="#0b4a58" d="M1 16h4v-3h5v-2h4V9h4V7h4v4h-3v2h-4v2h-4v2H5v1H1Z"/><path fill="#50ebcc" d="M2 16h4v-2h5v-2h4v-2h4V8h3v2h-2v2h-4v2h-4v2H7v1H2Z"/><path fill="#e7fffd" d="M13 12h3v-2h4v1h-3v2h-4Z"/>';
  return [-5,0,5].map((dy,i)=>'<g transform="translate(0 '+dy+')"><g class="gt-dodge gt-bloom-'+i+'">'+ribbon+'</g></g>').join('');
 }
 const mirror=id==='@reflect';
 const half=mirror?'<path fill="#894324" d="M12 2H7v2H4v3H2v11h2v2h3v2h5v-2H8v-3H5V8h3V5h4Z"/><path fill="#ffce64" d="M12 2H8v2H5v3H3v10h2v3h3v2h4v-1H9v-2H6v-3H5V8h1V5h3V4h3Z"/><path fill="#fff8b9" d="M4 8h1v5H4ZM5 5h2V4h2v2H7v1H5Z"/>':
  '<path fill="#0b596d" d="M12 0H9v2H5v2H1v13h3v2h3v2h3v2h2v-4H9v-2H6v-2H4V6h3V4h5Z"/><path fill="#51edee" d="M12 1h-2v2H6v2H2v11h3v2h3v2h2v2h2v-2H9v-2H6v-2H4V6h3V4h5Z"/><path fill="#e1ffff" d="M3 6h1v8H3ZM7 4h3v1H7ZM5 16h2v1H5Z"/>';
 const glint=mirror?'<path fill="#c1f9ff" d="M5 15h2v-3h3V9h3V6h3V5h2v4h-3v3h-3v3H9v3H5Z"/><path fill="#fff" d="M9 17h2v-3h3v-3h3V8h2v2h-1v3h-3v3h-3v2H9Z"/>':'<path fill="#caffff" d="M11 5h2v2h2v2h-2v2h-2V9H9V7h2ZM7 14h2v2H7Z"/>';
 return '<g class="gt-close"><path fill="'+(mirror?'#508eef':'#33eed5')+'" fill-opacity=".33" d="M4 6H8V4h8v2h4v11h-4v3H8v-3H4Z"/>'+half+'<g transform="translate(24 0) scale(-1 1)">'+half+'</g><g class="gt-flare">'+glint+'</g></g>';
}
// 24px combat art. Buffs rise or lock together. Debuffs fall or split apart.
const giftaleMartialArt=(()=>{
 const sword=(edge,gem)=>`<path fill="#101727" d="M11 1h2v2h1v2h1v11H9V5h1V3h1Z"/>
 <path fill="currentColor" d="M11 4h2v2h1v9h-4V6h1Z"/>
 <path fill="${edge}" d="M11 4h1v10h-2V6h1Z"/>
 <path fill="#080f36" opacity=".34" d="M13 6h1v8h-1Z"/>
 <path fill="#101727" d="M5 12h2v1h2v1h6v-1h2v-1h2v4h-2v1h-3v4h-1v1h-2v-1h-1v-4H7v-1H5Z"/>
 <path fill="currentColor" d="M6 13h1v1h3v1h4v-1h3v-1h1v2h-2v1h-3v4h-2v-4H8v-1H6Z"/>
 <path fill="${gem}" d="M11 14h2v2h-2Zm0 5h2v1h-2Z"/>`;
 // Reflect the streaks around the centre of the tile, keeping the sword upright.
 const streaks=(color,tip,spark)=>`<g class="m84-fount"><path fill="${color}" d="M1 14h2v6H1Zm20-2h2v7h-2ZM6 5h1v6H6Zm11 1h1v4h-1Z"/>
 <path fill="${tip}" d="M1 13h1v3H1Zm20-2h1v4h-1ZM6 4h1v3H6Zm11 1h1v2h-1Z"/>
 <path fill="${spark}" d="M4 5h1v1H4Zm15 2h1v1h-1ZM8 18h1v3H8Zm8-1h1v3h-1Z"/></g>`;
 const steel=`<path fill="#0b1839" d="M10 8h2v15H9v-1H7v-1H6v-1H5v-1H4v-2H3v-2H2V9h5V8Z"/>
 <path fill="#2974bf" d="M8 9h3v12H9v-1H7v-1H6v-1H5v-2H4v-2H3v-4h5Z"/>
 <path fill="#82d6ff" d="M8 9h3v2H5v5H4v-2H3v-4h5Zm-3 7h1v2H5Zm1 2h1v1H6Zm1 1h2v1H7Zm2 1h2v1H9Z"/>
 <path fill="#eefeff" d="M3 10h5v1H4v2H3Z"/>
 <path fill="#234680" d="M6 12h4v1H8v1H6Zm2 4h2v3H9v-1H8Z"/>
 <path fill="#ffbf49" d="M4 11h2v2H4Z"/>`;
 const art={
 '@guard':`<g class="m84-west">${steel}</g>
 <g transform="translate(24 0) scale(-1 1)"><g class="m84-west">${steel}</g></g>
 <g class="m84-clasp"><path fill="#bdedff" d="M11 8h2v14h-2Z"/>
 <path fill="#193656" d="M11 10h2v2h2v1h1v2h-1v1h-2v2h-2v-2H9v-1H8v-2h1v-1h2Z"/>
 <path fill="#ffbd44" d="M11 11h2v2h2v2h-2v2h-2v-2H9v-2h2Z"/>
 <path fill="#fffbe1" d="M11 12h2v3h-2Z"/></g>
 <path class="m84-flare" fill="#e7faff" d="M1 5h3v1H1Zm19 0h3v1h-3ZM7 4h1v2H7Zm9 0h1v2h-1ZM2 19h2v1H2Zm18 0h2v1h-2Z"/>`,
 '@boost':`<g class="m84-surge" color="#ffba37">${sword('#fffde4','#fff6bd')}</g>
 ${streaks('#ffbf3f','#fffed8','#86ffe1')}
 <path class="m84-flare" fill="#fff6a6" d="M11 2h1v2h2v1h-2v2h-1V5H9V4h2Z"/>`,
 '@weak':`<g class="m84-drop" color="#328aff">${sword('#90e5ff','#d5f8ff')}</g>
 <g transform="translate(0 24) scale(1 -1)">${streaks('#44bcff','#e0fcff','#86dcff')}</g>`,
 '@break':`<g class="m84-shard-l">
 <path fill="#271529" d="M11 5h3v4h-2v2h-2v1h3v3h-2v3H9v3H7v-1H5v-2H3v-3H2V7h4V6h5Z"/>
 <path fill="#ca343c" d="M7 7h4V6h2v2h-2v2H9v3h3v1h-2v3H8v2H6v-2H4v-3H3V8h4Z"/>
 <path fill="#ff9f36" d="M7 7h4V6h2v1h-2v1H8v1H4v5H3V8h4ZM4 14h1v2H4Zm1 2h1v1H5Zm1 1h2v1H6Z"/>
 <path fill="#ffedab" d="M3 8h4v1H4v2H3Zm8 0h1v2h-1Zm-2 2h1v3H9Z"/></g>
 <g class="m84-shard-r">
 <path fill="#261328" d="M16 6h3v1h3v8h-1v2h-1v1h-1v1h-2v2h-2v1h-4v-4h2v-3h2v-2h-3v-2h2V9h2Z"/>
 <path fill="#922840" d="M17 7h1v1h3v6h-1v2h-1v1h-1v1h-2v2h-2v1h-2v-2h2v-3h2v-4h-2v-1h1V9h2Z"/>
 <path fill="#f55730" d="M17 7h1v1h3v6h-1v2h-1v1h-1v1h-2v2h-2v1h-2v-1h1v-1h2v-2h2v-1h1v-2h1V9h-2Z"/>
 <path fill="#ffb849" d="M17 7h1v1h3v1h-4Zm-2 3h1v2h-1Zm0 5h1v2h-1Zm-2 4h1v1h-1Z"/></g>
 <path class="m84-crack" fill="#fff3be" d="M15 2h2v4h-2v3h-2v2h-1v1h3v3h-2v3h-2v4H9v-5h2v-3h2v-1H9v-2h2V9h2V6h2Z"/>
 <path class="m84-flare" fill="#ffac36" d="M3 4h2v2H3Zm16-2h2v2h-2ZM2 19h2v1H2Zm18 0h2v2h-2ZM8 2h1v2H8Z"/>`,
 '@block':`<g class="m84-wilt">
 <path fill="#0b2130" d="M9 4h6v5h5v6h-5v5H9v-5H4V9h5Z"/>
 <path fill="#32be89" d="M10 5h4v5h5v4h-5v5h-4v-5H5v-4h5Z"/>
 <path fill="#b8ffda" d="M10 5h4v1h-3v5H5v-1h5Zm4 5h5v1h-5Z"/></g>
 <g class="m84-sever"><path fill="#3a1029" d="M19 1h4v4h-2v2h-2v2h-2v2h-2v2h-2v2h-2v2H9v2H7v2H5v2H1v-4h2v-2h2v-2h2v-2h2v-2h2V9h2V7h2V5h2V3h2Z"/>
 <path fill="#ff4255" d="M20 2h2v2h-2v2h-2v2h-2v2h-2v2h-2v2h-2v2H8v2H6v2H4v2H2v-2h2v-2h2v-2h2v-2h2v-2h2v-2h2V8h2V6h2V4h2Z"/>
 <path fill="#ffb6a1" d="M19 3h1v2h-2v2h-2v2h-2v2h-2v2h-2v2H8v2H6v2H4v-1h1v-2h2v-2h2v-2h2v-2h2V8h2V6h2V4h2Z"/></g>
 <path class="m84-flare" fill="#94ffbf" d="M5 5h1v2H5Zm2-2h1v1H7Zm11 14h2v2h-2Zm-3 4h2v1h-2Z"/>`,
 '@blind':`<g class="m84-haze">
 <path fill="#231540" d="M1 10h2V8h3V6h5v1h2V5h5v1h2v3h3v6h-2v2h-4v2h-5v-1H9v1H5v-2H2v-2H1Z"/>
 <path fill="#593092" d="M2 11h2V9h3V7h3v1h4V6h4v1h1v3h3v3h-4v2h-3v-2h-3v2H7v-2H5v1H2Z"/>
 <path fill="#bd7dfd" d="M2 11h2v1H2Zm2-2h3v1H4Zm3-2h3v1H7Zm7-1h4v1h-4Zm5 4h2v1h-2Z"/></g>
 <g class="m84-smog">
 <path fill="#15102c" d="M0 12h3v-1h2v-1h5v2h3v-2h5v2h4v1h2v2h-3v2h-5v-1h-5v2H6v-2H3v-1H0Z"/>
 <path fill="#8157bc" d="M0 12h3v1H0Zm3-1h2v1H3Zm4 5h3v1H7Zm10-6h1v2h-1Zm1 2h3v1h-3Zm3 1h3v1h-3Z"/></g>
 <path class="m84-vapor" fill="#df9cff" d="M2 5h2v2H2Zm5-2h1v2H7Zm13 3h1v2h-1Zm-4 14h2v1h-2ZM5 19h1v2H5Z"/>`
 };
 return id=>art[id]||'';
})();
// Per-target spells. All paths use the same 24-pixel grid as the impact marks.
const giftaleSealArt=(()=>{
 const mirror=part=>part+'<g transform="translate(24 0) scale(-1 1)">'+part+'</g>';
 const seals={
  // The two strips meet first. The shackle clicks down into the wax.
  '@seal':'<g transform="translate(0 2)">'+mirror(`<g class="gs-tie">
   <path fill="#350f33" d="M1 9h4v2h3v1h4v7H8v-1H5v-1H2v-2H1Z"/>
   <path fill="#a2194e" d="M2 10h2v2h3v1h5v5H8v-1H5v-1H3v-2H2Z"/>
   <path fill="#ec3665" d="M2 10h2v2h3v1h5v3H6v-1H4v-1H2Z"/>
   <path fill="#ff8baa" d="M2 10h2v1H2Zm2 2h3v1H4Z"/>
   <path fill="#ffdfa1" d="M3 12h1v2H3Zm2 1h1v2H5Z"/>
   <path fill="#d52a5b" d="M1 8V5h2V3h4v2H4v2H3v1Z"/>
   <path fill="#ffb43f" d="M2 8V6h1v2Zm1-2V5h2v1Zm2-1V4h2v1Z"/>
  </g>`)+`
  <g class="gs-catch">
   <path fill="#430f32" d="M8 15V9h1V8h1V7h4v1h1v1h1v6h-3v-5h-2v5Z"/>
   <path fill="#f2a433" d="M9 14v-4h1V9h1V8h2v1h1v1h1v4h-1v-4h-1V9h-2v1h-1v4Z"/>
   <path fill="#fff6ad" d="M9 12v-2h1v2Zm1-2V9h1v1Zm1-2h2v1h-2Z"/>
  </g>
  <g class="gs-wax">
   <path fill="#320f29" d="M8 12h8v1h1v6h-1v1H8v-1H7v-6h1Z"/>
   <path fill="#961747" d="M8 13h8v6H8Z"/>
   <path fill="#f34167" d="M8 13h7v5H8Z"/>
   <path fill="#ff94ad" d="M8 13h7v1H8v3H8Z"/>
   <path fill="#ffe989" d="M11 14h2v1h1v1h-1v2h-2v-2h-1v-1h1Z"/>
   <path fill="#fffded" d="M11 14h2v2h-2Z"/>
  </g>`+mirror(`<path class="gs-ring" fill="#ffeaa0" d="M4 7h1v1H4Zm2 2h1v1H6Zm4-6h1v2h-1ZM3 18h2v1H3Z"/>`)+'</g>',

  // Ground pins stay low. Pull the chain taut between them, then close the cuff.
  '@root':mirror(`<g class="gs-anchor">
   <path fill="#281728" d="M1 22v-3H0v-2h1v-3h1v-2h2v2h1v4h1v4Z"/>
   <path fill="#bd5821" d="M2 21v-6h1v-2h1v6h1v2Z"/>
   <path fill="#ffd060" d="M2 15h1v4H2Zm1-2h1v2H3Z"/>
   <path fill="#ffe5a1" d="M1 20h3v1H1Z"/>
  </g>
  <g class="gs-chain">
   <path fill="#251527" d="M0 16h2v-1h5v1h2v1h3v4H7v1H2v-1H1v-2H0Z"/>
   <path fill="#9b441b" d="M1 17h2v-1h4v1h1v1h4v2H7v1H3v-1H2v-1H1Z"/>
   <path fill="#f79a29" d="M1 17h2v-1h3v1h1v1H3v1h2v1H3v-1H2v-1H1Zm4 1h6v1H5Z"/>
   <path fill="#341928" d="M3 17h2v1H3Zm1 1h1v1H4Zm3 1h2v1H7Z"/>
   <path fill="#ffdf75" d="M2 16h4v1H2Zm3 2h5v1H5Zm-2 1h1v1H3Z"/>
   <path fill="#fffada" d="M2 16h2v1H2Zm4 2h2v1H6Z"/>
  </g>`)+`
  <g class="gs-cuff">
   <path fill="#251527" d="M8 16h1v-1h6v1h1v6H8Z"/>
   <path fill="#b65420" d="M9 16h6v5H9Z"/>
   <path fill="#ffb437" d="M9 16h6v1H9Zm0 1h1v3H9Zm2 3h4v1h-4Z"/>
   <path fill="#ffe987" d="M9 16h5v1H9Zm2 2h2v1h-2Z"/>
   <path fill="#fffbee" d="M9 16h2v1H9Zm2 2h1v1h-1Z"/>
  </g>`+mirror(`<path class="gs-clink" fill="#ffea97" d="M5 11h1v2H5Zm2 2h1v1H7Zm1-5h1v2H8Zm-7 2h1v1H1Z"/>`),

  // The moving edge strips away the dark fragments. Star points linger.
  '@clean':mirror(`<g class="gs-mote" opacity="0">
   <path fill="#360c56" d="M2 10h1V9h2v1h1v2H5v1H3v-1H2Zm4 5h3v3H6Zm1-9h2v2H7Z"/>
   <path fill="#c25ce2" d="M3 10h2v1H3Zm4 5h2v1H7Zm0-9h1v1H7Z"/>
  </g>`)+`
  <g class="gs-wash">
   <path fill="#199bc2" opacity=".4" d="M1 18h6v-1h4v-1h4v-2h3v-2h4v3h-2v2h-3v2h-4v1H8v1H4v-1H1Z"/>
   <path fill="#36c6e4" d="M1 16h5v-1h4v-1h4v-2h3v-1h2V9h2V7h2v4h-2v2h-2v2h-3v1h-3v1H9v1H5v1H2Z"/>
   <path fill="#aeffff" d="M1 16h5v-1h5v-1h3v-2h3v-1h2V9h2V7h1v4h-2v1h-2v2h-3v1h-2v1H9v1H6v1H2Z"/>
   <path fill="#ffffed" d="M1 16h5v-1h4v1H6v1H1Zm9-2h4v1h-4Zm4-2h3v1h-3Zm3-1h2v1h-2Zm2-2h2v1h-2Zm2-2h1v2h-1Z"/>
   <path fill="#ffe182" d="M5 20h4v1H5Zm6-1h3v1h-3Zm5-2h2v1h-2Zm5-4h1v2h-1Z"/>
  </g>
  <g class="gs-star">
   <path fill="#48cae2" d="M6 4h2v3h1v1h3v2H9v2H8v3H6v-3H5v-2H2V8h3V7h1Z"/>
   <path fill="#aeffff" d="M6 5h2v3h1v1h2v1H8v2H6v-2H3V9h2V8h1Z"/>
   <path fill="#fffef2" d="M6 6h2v2h1v2H8v2H6v-2H5V8h1Z"/>
  </g>
  <g class="gs-star2">
   <path fill="#ffca42" d="M16 1h1v2h1v1h2v1h-2v1h-1v2h-1V6h-1V5h-2V4h2V3h1Z"/>
   <path fill="#fffcd0" d="M16 2h1v2h1v1h-1v2h-1V5h-1V4h1Z"/>
   <path fill="#e1ffff" d="M18 15h1v2h2v1h-2v2h-1v-2h-2v-1h2ZM2 3h1v2H2Z"/>
  </g>`,

  // Translucent facets leave the centre open. Both halves meet at the keystone.
  '@nullify':mirror(`<g class="gs-facet">
   <path fill="#9c63ff" opacity=".21" d="M1 6 12 1V23L1 18Z"/>
   <path fill="#2e1768" d="M1 6h2V5h2V4h2V3h2V2h2V1h1v4h-1v1H8v1H6v10h2v1h3v1h1v4h-1v-1H9v-1H7v-1H5v-1H3v-1H1Z"/>
   <path fill="#9a4ff4" d="M2 7 5 8 5 16 2 18ZM2 6 12 2 12 4 5 8ZM2 17 5 16 12 20 12 22Z"/>
   <path fill="#ecadff" d="M2 7h2v4H3v6H2Zm1-1h2V5h2V4h2V3h3v1H9v1H7v1H5v1H3Zm1 11h2v1H4Zm2 1h2v1H6Zm2 1h2v1H8Zm2 1h2v1h-2Z"/>
   <path fill="#fff7ff" d="M2 7h1v4H2Zm1-1h2v1H3Zm2-1h2v1H5Zm2-1h2v1H7Z"/>
   <path fill="#b998ff" d="M5 8h1v8H5Zm1-1h2v1H6Zm2-1h2v1H8Zm2-1h2v1h-2Z"/>
  </g>
  <path class="gs-prism" fill="#fff4ff" d="M4 3h1v2h2v1H5v2H4V6H2V5h2Zm-1 11h1v1h1v1H4v1H3v-1H2v-1h1Z"/>`)+`
  <path class="gs-gem" fill="#fffaff" d="M11 0h2v2h1v2h-1v2h-2V4h-1V2h1ZM11 19h2v2h1v1h-1v2h-2v-2h-1v-1h1Z"/>`
 };
 return id=>seals[id]||'';
})();
// In local coordinates the affected unit travels toward +x. Draw only real movement.
function giftaleArtMove(f){
 const dash=f.core==='@dash',push=f.core==='@push';
 if(!(dash||push||f.core==='@pull')||!f.moves?.length)return '';
 const at=(v,body)=>'<g transform="translate('+(v.x*100+50)+' '+(v.y*100+50)+')">'+body+'</g>';
 const pair=body=>body+'<g transform="scale(1 -1)">'+body+'</g>';
 const portal=(v,exit)=>at(v,`<g class="gt-door ${exit?'gt-arrive':'gt-leave'}">
  <g class="gt-gate">
   <path fill="#311f7c" fill-opacity=".52" d="M-10-43H10V-35H19V-24H25V24H19V35H10V43H-10V35H-19V24H-25V-24H-19V-35H-10Z"/>
   ${pair(`<path fill="#171841" d="M-33 0V-17H-29V-29H-23V-39H-14V-46H14V-39H23V-29H29V-17H33V0H17V-20H11V-29H-11V-20H-17V0Z"/>
    <path fill="var(--door-dark)" d="M-30 0V-17H-26V-28H-20V-37H-11V-43H11V-37H20V-28H26V-17H30V0H20V-20H15V-26H10V-32H-10V-26H-15V-20H-20V0Z"/>
    <path fill="var(--door-lit)" d="M-30 0V-16H-26V-27H-20V-36H-11V-42H11V-36H20V-28H15V-32H-10V-27H-15V-21H-20V0ZM20-5V-20H17V-25H23V-18H26V-5Z"/>
    <path fill="#f5ffff" d="M-28-7V-16H-24V-26H-19V-17H-23V-7ZM-11-41H6V-37H-11ZM20-1H25V-11H20Z"/>`)}
  </g>
  <path class="gt-portal-dust" fill="var(--door-lit)" d="M-43-15h7v7h-7ZM36-30h6v7h-6ZM33 16h8v8h-8ZM-40 29h6v6h-6Z"/>
  <path class="gt-portal-flash" fill="#eeffff" d="M-4-39H4V-11H8V-5H24V4H8V12H4V39H-4V11H-8V5H-23V-4H-8V-11H-4Z"/>
 </g>`);
 const blade=pair(`<path fill="#712d23" d="M-26 0V-16H-32V-24H-39V-32H-49V-42H-34V-38H-22V-31H-14V-23H-7V-13H-2V0Z"/>
   <path fill="#fa6c30" d="M-22 0V-16H-28V-25H-36V-33H-45V-38H-35V-34H-23V-27H-16V-20H-10V-11H-6V0Z"/>
   <path fill="#ffd055" d="M-17 0V-13H-22V-23H-29V-30H-23V-26H-16V-19H-11V-10H-6V0Z"/>
   <path fill="#fffee2" d="M-12 0V-12H-16V-19H-11V-10H-6V0Z"/>
   <path fill="#ff9b37" d="M-67-23H-40V-17H-67ZM-75-7H-36V-3H-75Z"/>`);
 // The concave grip cradles the unit while the two strands shorten into the anchor.
 const grip=pair(`<path fill="#23174d" d="M-45 0V-15H-39V-27H-28V-36H-9V-28H-18V-20H-26V-11H-30V0Z"/>
   <path fill="#9260ff" d="M-41 0V-14H-35V-24H-25V-32H-12V-30H-21V-23H-29V-13H-34V0Z"/>
   <path fill="#f0deff" d="M-39 0V-14H-34V-22H-28V-17H-33V-12H-36V0Z"/>`);
 const cords=pair(`<path fill="#39266a" d="M0-18L46-27L100-12V-3L47-17L0-9Z"/>
   <path fill="#ab80ff" d="M0-16L46-25L100-11V-5L46-19L0-11Z"/>
   <path fill="#e1d9ff" d="M4-14L46-24L96-10L47-20Z"/>`);
 return f.moves.map(({from,to})=>{
  const dx=to.x-from.x,dy=to.y-from.y;
  if(!dx&&!dy)return '';
  if(dash)return portal(from,false)+portal(to,true);
  const span=Math.hypot(dx,dy)*100;
  const shape=push?`<g class="gt-air"><g transform="translate(-20 0)">${blade}</g>
    <path class="gt-air-spray" fill="#ffe99a" d="M-67-33h13v5h-13ZM-93 13h14v6h-14ZM-57 30h9v7h-9Z"/></g>`:
    `<g transform="translate(${span} 0)">
      <g transform="scale(${-(span-25)/100} 1)"><g class="gt-cords">${cords}</g></g>
      <g class="gt-knot"><path fill="#6844cb" d="M-18-5H-8V-16H-4V-25H4V-16H8V-5H18V5H8V16H4V25H-4V16H-8V5H-18Z"/>
      <path fill="#b8fcff" d="M-8-3H-3V-13H3V-3H8V3H3V13H-3V3H-8Z"/></g>
     </g><g class="gt-grip">${grip}</g>`;
  return at(from,`<g transform="rotate(${Math.atan2(dy,dx)*180/Math.PI})" style="--art-span:${span}px">${shape}</g>`);
 }).join('');
}
// Single source of board feedback for the spell viewer and actual turn engine.
// Only the art that succeeded on this tile may draw a result.
function giftaleArtGlyph(id){
 const sprite=['@heal','@mana','@cure','@supply','@regen','@manaregen'].includes(id)
  ?giftaleRestorationArt(id)
  :giftaleSealArt(id)||giftaleMartialArt(id)||giftaleWardArt(id);
 return '<svg class="gt-art" viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">'+sprite+'</svg>';
}
function giftaleArtWall(hp,n){
 const turns=n>0?'<b aria-label="壁生成 '+n+'ターン">'+n+'ターン</b>':'';
 return '<span class="gt-wall">'+giftaleArtGlyph('@wall')+turns+'<small>'+hp+'</small></span>';
}
function giftaleArtUnit(f,x,y){
 const move=f?.moves?.find(m=>m.to.x===x&&m.to.y===y);
 if(!move)return '';
 const shift=n=>'calc('+n+' * (100% + var(--tile-step,4px)))';
 return ' data-shift="'+(f.core==='@dash'?'warp':'slide')+'" style="--from-x:'+shift(move.from.x-x)+';--from-y:'+shift(move.from.y-y)+'"';
}
function giftaleArtLayer(id,kind=''){
 return '<span class="gt-effect '+kind+'" style="--gt-hue:'+giftaleIcons.color(id)+'">'+giftaleArtGlyph(id)+'</span>';
}
function giftaleArtText(value,phase=''){
 if(!value)return '';
 const width=Array.from(value).reduce((n,c)=>n+(/[ -~]/.test(c)?.58:1),0);
 return '<span class="gt-result '+phase+'" style="--size:'+Math.min(38,Math.floor(92/width))+'cqw"><b>'+value+'</b></span>';
}
function giftaleArtCell(f,x,y){
 const id=f.core,matches=v=>v.x===x&&v.y===y;
 if(f.phase==='charge')return matches(f.source)?'<span class="gt-ready" style="--gt-hue:'+giftaleIcons.color(id)+'"></span>':'';
 if(f.phase==='release'){
  if(!f.cells.some(matches))return '';
  const style='--gt-hue:'+giftaleIcons.color(id);
  return '<span class="gt-trace" style="'+style+'"></span>';
 }
 const result=f.results?.find(matches)||f.impacts?.find(matches);
 if(!result)return '';
 const named=f.labels?.some(matches);
 if(named&&(id==='@clean'||id==='@dash'))return result.cleared?.length?giftaleArtLayer(id):'';
 if(result.steps!=null){
  if(!result.steps)return giftaleArtText('移動不可');
  return giftaleArtText(id==='@dash'?'転移':result.steps+'マス',id==='@push'?'gt-amber':'gt-lilac');
 }
 if(result.cleared&&!result.cleared.length)return giftaleArtText('異常なし');
 const tick=f.phase==='tick',mp=['@mana','@supply','@manaregen'].includes(id);
 const mark=giftaleArtLayer(tick?(mp?'@supply':'@heal'):id);
 if(result.heal!=null||result.mana!=null){
  const gain=(mp?result.mana:result.heal)||0;
  return (gain?mark:'')+giftaleArtText(gain?'+'+gain:'満タン',mp?'gt-mp':'gt-hp');
 }
 if(named&&result.turns)return mark;
 return mark+giftaleArtText(result.cleared?'浄化':result.turns?result.turns+'T':'');
}
function giftaleArtDefense(f,x,y){
 const hit=f.impacts?.find(v=>v.x===x&&v.y===y&&v.defense);
 if(!hit)return '';
 const {art,saved}=hit.defense;
 const label=({'@nullify':'無効','@evade':'回避','@reflect':'反射','@blind':'ミス'})[art]||'';
 if(label&&art!=='@blind'&&f.labels?.some(l=>l.x===x&&l.y===y))return giftaleArtLayer(art,'gt-parry');
 const text=label||(!hit.damage?saved+'軽減':String(hit.damage));
 return giftaleArtLayer(art,'gt-parry')+giftaleArtText(text,'gt-blocked'+(hit.damage?' gt-wound':''));
}
function giftaleArtPath(f){
 let inner='';
 if(f.moves?.length)inner=giftaleArtMove(f);
 if(f.kind==='enemy'){
  const reflected=f.impacts?.reduce((n,h)=>n+(h.defense?.returned||0),0);
  if(reflected&&f.source){
   const x=f.source.x*100+50,y=f.source.y*100+47;
   inner+='<g transform="translate('+x+' '+y+')"><text class="gt-return" text-anchor="middle" fill="#ffefb9" stroke="#101928" stroke-width="12" paint-order="stroke" font-size="46" font-weight="900">'+reflected+'</text></g>';
  }
 }else if(f.phase==='release'){
  const {source,aim}=f;
  const x=source.x*100+50,y=source.y*100+50,dx=(aim.x-source.x)*100,dy=(aim.y-source.y)*100;
  const len=Math.hypot(dx,dy);
  if(len&&f.core!=='@dash'){
   const hue=giftaleIcons.color(f.core);
   inner='<g transform="translate('+x+' '+y+') rotate('+(Math.atan2(dy,dx)*180/Math.PI)+')" style="--dist:'+len+'px">'+
    '<g class="gt-signal"><path fill="'+hue+'" d="M-65 -3H-22V-8H-7V-13H7V-7H13V7H7V13H-7V8H-22V3H-65ZM-41-13h14v4h-14Zm-12 24h13v4h-13Z"/><path fill="#fffbe3" d="M-10-3h7v-6h6v6h6v6H3v6h-6V3h-7Z"/></g></g>';
  }
 }
 return inner?'<svg class="gt-cast-path" aria-hidden="true" viewBox="0 0 700 700" shape-rendering="crispEdges">'+inner+'</svg>':'';
}
