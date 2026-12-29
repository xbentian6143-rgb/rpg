import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
const src=f=>readFileSync(new URL('./'+f,import.meta.url),'utf8');
export function patchStore(s){
 for(const [old,name] of [['storeStripeCall','giftaleOriginalStripeCall'],['storeStripeRedirect','giftaleOriginalStripeRedirect']]){
  const anchor='function '+old+'(';
  if(s.split(anchor).length!==2||s.includes(name))throw Error('Unexpected checkout function '+old);
  s=s.replace(anchor,'function '+name+'(');
 }
 const next=s+'\n'+src('prepare.js');new Function(next);return next;
}
export function applyCheckoutPreparation(out){
 const read=f=>readFileSync(join(out,f),'utf8'),write=(f,s)=>writeFileSync(join(out,f),s);
 const old='core/store-hotfix-20261230.js',next='core/store-checkout-prep-20261230.js',cssPath='ui/checkout-prep-20261230.css';
 const baseline=read(old),code=patchStore(baseline),css=src('prepare.css');
 const pages=['index.html','notice-check-20261225-v3.html'].map(file=>{
  let h=read(file),tag='src="'+old+'?v='+sha(baseline).slice(0,12)+'"';
  if(h.split(tag).length!==2||h.split('</head>').length!==2)throw Error('Checkout preparation asset mismatch '+file);
  h=h.replace(tag,'src="'+next+'?v='+sha(code).slice(0,12)+'"').replace('</head>','<link rel="stylesheet" href="'+cssPath+'?v='+sha(css).slice(0,12)+'"></head>');
  return {file,h};
 });
 const version=sha(pages[0].h).slice(0,16);
 write(next,code);write(cssPath,css);
 for(const {file,h} of pages){if(!/<meta name="giftale-release-version" content="[a-f0-9]+">/.test(h))throw Error('Missing version');write(file,h.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"'))}
 write('release-version.json',JSON.stringify({version})+'\n');
}
