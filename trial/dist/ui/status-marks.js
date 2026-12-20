// Pixel icons and labels for the status rows outside the battle grid.
const giftaleStatus=(()=>{
 const sprite=(body,size=16)=>'<svg viewBox="0 0 '+size+' '+size+'" aria-hidden="true" shape-rendering="crispEdges">'+body+'</svg>';
 const ink='#0a142b';
 const path=(fill,d)=>'<path fill="'+fill+'" d="'+d+'"/>';
 function sword(up){
  const edge=up?'#fff7a6':'#91ddff',shade=up?'#d28c31':'#447bd6';
  const arrow=path(ink,'M11 1h2v1h1v1h1v1h1v4h-2v5h-4V8H8V4h1V3h1V2h1Z')+
   path(shade,'M11 3h2v1h1v1h1v2h-2v5h-2V7H9V5h1V4h1Z')+
   path(edge,'M11 2h2v1h1v1h1v2h-2v5h-2V6H9V4h1V3h1Z');
  return sprite(path(ink,'M3 0h2v1h1v1h1v7h1v3H6v4H2v-4H0V9h1V2h1V1h1Z')+
   path(shade,'M3 2h2v1h1v7H2V3h1ZM1 10h6v1H5v4H3v-4H1Z')+
   path(edge,'M3 1h2v2h1v2H5v5H2V3h1ZM1 9h1v1h4V9h1v2H1Zm2 5h2v1H3Z')+
   path('#fffef1','M3 2h1v6H3Zm0 8h2v1H3Z')+(up?arrow:'<g transform="translate(0 16) scale(1 -1)">'+arrow+'</g>'));
 }
 const guard=sprite(path(ink,'M6 0h4v1h4v1h2v7h-1v2h-2v2h-2v1H9v2H7v-2H5v-1H3v-2H1V9H0V2h2V1h4Z')+
  path('#76d7ff','M6 1h4v1h4v1h1v6h-1v1h-2v2h-2v1H9v1H7v-1H6v-1H4v-2H2V9H1V3h1V2h4Z')+
  path('#3179bd','M6 3h4v1h3v5h-2v2H9v1H7v-1H5V9H3V4h3Z')+
  path('#224388','M8 3h2v1h3v5h-2v2H9v1H8Z')+path('#ffdf86','M7 4h2v2h2v2H9v3H7V8H5V6h2Z')+
  path('#edfdff','M6 1h4v1H6ZM2 2h4v1H2ZM1 3h1v5H1Zm6 3h2v2H7Z'));
 const seal=sprite(path(ink,'M5 0h6v1h2v2h1v3h1v9h-1v1H2v-1H1V6h1V3h1V1h2ZM6 4v2h4V4Z').replace('<path','<path fill-rule="evenodd"')+
  path('#ffd674','M5 1h6v1h1v1h1v4h-2V4h-1V3H6v1H5v3H3V3h1V2h1Z')+
  path('#ff5686','M2 7h12v7H2Z')+path('#b92f61','M2 13h12v1h-1v1H3v-1H2Z')+
  path('#ffe6c1','M3 7h10v1H3Zm1-4h1v3H4Z')+path('#440b3e','M6 9h4v2H9v2H7v-2H6Z'));
 const link=path(ink,'M7 3h1V1h2V0h4v1h1v1h1v5h-1v1h-1v1h-2v1H8V9H7V8H6V5h1Z')+
  path('#ffc45a','M10 1h4v1h1v4h-1v1h-1v1h-1v1H8V8H7V5h1V4h1V3h1Zm1 2v1h-1v1H9v2h2V6h1V5h1V3Z').replace('<path','<path fill-rule="evenodd"')+
  path('#fff0a6','M10 1h4v1h-4ZM8 4h1v1H8ZM7 5h1v2H7Z');
 const root=sprite(link+'<g transform="translate(16 16) rotate(180)">'+link+'</g>'+
  path('#e7832f','M8 5h3v3h-1v1H9v1H8v1H5V8h1V7h1V6h1Z')+path('#ffeb90','M9 5h2v2H9v1H8v1H7v1H5V8h2V7h1V6h1Z'));
 const shield=sprite(path(ink,'M5 0h6v1h2v2h2v2h1v6h-1v2h-2v2h-2v1H5v-1H3v-2H1v-2H0V5h1V3h2V1h2Z')+
  path('#59f8df','M5 1h6v1h2v2h1v1h1v6h-2v2h-2v2H5v-2H3v-2H1V5h1V4h1V2h2Z')+
  path('#115077','M5 3h6v2h2v6h-2v2H5v-2H3V5h2Z')+path('#efffff','M7 4h2v2h1v1h2v2h-2v1H9v2H7v-2H6V9H4V7h2V6h1Z'));
 const resonance=sprite(path(ink,'M0 6h3V3h4v4h2V4h4v2h3v5h-4V9h-1v4H6v-2H5V8H4v2H0Z')+path('#ff9cda','M1 7h2V5h1V4h2v3h1v3h1v1h1V8h1V6h1V5h2v2h2v2h-3V8h-1v3h-1v1H7v-1H6V9H5V7H4v2H1Z'));
 const ccCooldown=sprite(path(ink,'M2 2h12v8h-1v2h-2v2H9v1H7v-1H5v-2H3v-2H2Z')+
  path('#c6d6e3','M3 3h10v6h-1v2h-2v1H9v1H7v-1H6v-1H4V9H3Z')+path('#37516c','M4 4h8v2H4Zm1 3h6v2H5Zm2 3h2v1H7Z'));
 const art={boost:sword(true),weak:sword(false),guard,shield,root,seal,resonance,ccCooldown};
 const sub={burn:'fire',poison:'poison',paralyze:'thunder',freeze:'ice',voidWeak:'void',erode:'void',
  slow:'time',rangebuff:'@boost',movebuff:'@dash',mpbuff:'@mana',effectbuff:'@boost',teamboost:'@boost',teamguard:'@guard'};
 const names={burn:'火傷',poison:'毒',paralyze:'麻痺',freeze:'凍結',resonance:'共鳴',voidWeak:'耐性無効化',erode:'耐性低下',ccCooldown:'行動不能耐性',
  slow:'鈍足',rangebuff:'射程強化',movebuff:'移動強化',mpbuff:'消費軽減',effectbuff:'効果強化',teamboost:'戦意強化',teamguard:'集団防御'};
 const cached=new Map();
 function icon(k){
  if(!cached.has(k)){
   const mark=Object.hasOwn(art,k)?art[k]:giftaleIcons.icon(Object.hasOwn(sub,k)?sub[k]:'@'+k);
   cached.set(k,mark.replace('class="gt-glyph"',''));
  }
  return cached.get(k);
 }
 const name=k=>Object.hasOwn(names,k)?names[k]:giftaleIcons.name('@'+k);
 return {icon,name};
})();
