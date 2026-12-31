import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {patchStore} from '../checkout-preparation/apply.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const asset=f=>readFileSync(new URL(f,import.meta.url),'utf8');
// Integrate the already deployed payment preparation UI and the previous
// update entry into the reward-capable shop, rather than overwriting it.
export function applyCombinedCheckoutAndHistory(out){
 const read=f=>readFileSync(join(out,f),'utf8'),write=(f,s)=>writeFileSync(join(out,f),s);
 let html=read('index.html');
 const swap=(a,b)=>{if(html.split(a).length!==2)throw Error('Combined release asset anchor mismatch: '+a);html=html.replace(a,()=>b)};
 const note='data/release-notes.js',original=read(note);
 const prior=asset('../hotfix-20261230/release-notes.js').replace('const giftaleReleaseNotes=','const giftalePriorReleaseNotes=');
 if(!prior.includes('hotfix-20261230')||original.includes('hotfix-20261230'))throw Error('Previous history mismatch');
 const notes=original+'\n'+prior+'\ngiftaleReleaseNotes.push(...giftalePriorReleaseNotes);\n';new Function(notes);
 swap('src="'+note+'?v='+sha(original).slice(0,12)+'"','src="'+note+'?v='+sha(notes).slice(0,12)+'"');
 write(note,notes);
 const old='core/store-rewards-release-20261229-v1.js',dest='core/store-combined-20261230-v1.js';
 const before=read(old),code=patchStore(before);
 swap('src="'+old+'?v='+sha(before).slice(0,12)+'"','src="'+dest+'?v='+sha(code).slice(0,12)+'"');
 const css=asset('../checkout-preparation/prepare.css'),cssPath='ui/checkout-prep-20261230.css';
 swap('</head>','<link rel="stylesheet" href="'+cssPath+'?v='+sha(css).slice(0,12)+'"></head>');
 write(dest,code);write(cssPath,css);write('index.html',html);
}
// Both previously published entry points must share the active scripts/version.
export function finalizeCombinedEntry(out){
 const html=readFileSync(join(out,'index.html'),'utf8');
 const version=JSON.parse(readFileSync(join(out,'release-version.json'),'utf8')).version;
 if(!html.includes('name="giftale-release-version" content="'+version+'"'))throw Error('Entry version mismatch');
 writeFileSync(join(out,'notice-check-20261225-v3.html'),html);
}
