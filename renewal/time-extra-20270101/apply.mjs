import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const asset=f=>readFileSync(new URL('./'+f,import.meta.url),'utf8');
export function applyTimeExtraAndMagicScroll(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Unexpected reference '+a);return s.replace(a,()=>b)};
 const changes=[
 ['chapter6-battle/engine.js','territory/engine.js','ad3a65fe1f944ad4c053e310aa65340ab377ed7b3b43bde20a0dc2e2d831f5c6'],
 ['chapter6-battle/replay.js','territory/replay.js','b4d8ca5ca105da024093ad4483568bf40c7d1ab0594019d796bad01a94d64d25'],
 ['sparring/engine.js','sparring/engine.js','78717e8cd87ff85e218bc545d72ae18cbb7441d4e711cf9a49a9c960e68c5a9a'],
 ['sparring/replay.js','sparring/replay.js','25521f0a561f00fd4bbd7fadd07916c68de1d7f11aed3d7d1d87c616e505fd1b'],
 ['core/sparring-live-20261229-v1.js','sparring/client.js','3d556d527b6803b1a3f1c753ed3d4e2c195ee5cf25321c7bdb9527d1ec548d6d'],
 ['territory/live.js','territory/client.js','67858d72d29604f9f6201d58e20bd7ea0cf03b2de751021633deaf83b2bb2c94']
 ];
 let html=read('index.html'),territory=read('chapter6-battle/index.html'),sparring=read('sparring/index.html');
 for(const [file,src,baseHash] of changes){
  if(sha(read(file))!==baseHash)throw Error('Baseline moved; revalidate '+file);
  const s=asset(src);new Function(s);put(file,s);
  const version=sha(s).slice(0,12),old=baseHash.slice(0,12),ref=(p)=>p+'?v='+old,newRef=p=>p+'?v='+version;
  if(file.startsWith('chapter6-battle/')){
   const p=file.split('/')[1];territory=replace(territory,ref(p),newRef(p));
   if(file.endsWith('/engine.js'))html=replace(html,ref(file),newRef(file));
  }else if(file.startsWith('sparring/')){
   const p=file.split('/')[1];sparring=replace(sparring,ref(p),newRef(p));
  }else html=replace(html,ref(file),newRef(file));
 }
 const css='ui/magic-book-scroll-20270101.css',style=asset('magic-book-scroll.css');if(existsSync(join(out,css)))throw Error('Magic book style collision');
 put(css,style);html=replace(html,'</head>','<link rel="stylesheet" href="'+css+'?v='+sha(style).slice(0,12)+'"></head>');
 const version=sha(html).slice(0,16),tag=html.match(/<meta name="giftale-release-version" content="[a-f0-9]+">/g);
 if(tag?.length!==1)throw Error('Unexpected release version');html=replace(html,tag[0],'<meta name="giftale-release-version" content="'+version+'">');
 put('index.html',html);put('notice-check-20261225-v3.html',html);put('release-version.json',JSON.stringify({version})+'\n');put('chapter6-battle/index.html',territory);put('sparring/index.html',sparring);
}
