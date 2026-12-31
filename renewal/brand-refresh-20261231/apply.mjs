// Presentation-only Giftale icon refresh, shared by Web and native builds.
import {copyFileSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const assets=dirname(fileURLToPath(import.meta.url));
const version='20261231';
export const brandFiles=Object.freeze({
 'media/pwa-180.png':'brand-pwa-180.png',
 'media/pwa-192.png':'brand-pwa-192.png',
 'media/pwa-512.png':'brand-pwa-512.png',
 'media/pwa-maskable-512.png':'brand-pwa-maskable-512.png',
 'media/icon.webp':'brand-icon.webp',
 'favicon.ico':'brand-favicon.ico',
});
const brandQuery='?v=brand-'+version;
export function applyBrandRefresh(out,{native=false}={}) {
 if(!existsSync(join(out,'index.html'))||!existsSync(join(out,'media')))throw Error('Missing isolated build output');
 for(const [dest,src] of Object.entries(brandFiles))copyFileSync(join(assets,src),join(out,dest));
 let html=readFileSync(join(out,'index.html'),'utf8');
 // Existing payment/session/auth markup is deliberately not changed.
 html=html.replace(/<link\b[^>]*\brel=["'](?:shortcut )?icon["'][^>]*>/gi,'');
 const icon='<link rel="icon" href="favicon.ico'+brandQuery+'" sizes="any">';
 if(!html.includes('</head>')) throw Error('Missing document head');
 html=html.replace('</head>',icon+'</head>');
 html=html.replace(/href="media\/pwa-180\.png(?:\?[^"]*)?"/g,'href="media/pwa-180.png'+brandQuery+'"');
 const mf=join(out,'manifest.webmanifest');
 if(existsSync(mf)) {
  const manifest=JSON.parse(readFileSync(mf,'utf8'));
  for(const i of manifest.icons||[])if(Object.hasOwn(brandFiles,i.src.split('?')[0]))i.src=i.src.split('?')[0]+brandQuery;
  writeFileSync(mf,JSON.stringify(manifest,null,2)+'\n');
  html=html.replace(/href="manifest\.webmanifest(?:\?[^"]*)?"/g,'href="manifest.webmanifest'+brandQuery+'"');
 }
 writeFileSync(join(out,'index.html'),html);
 // The native icon is produced directly from a true opaque 1024px PNG,
 // not from the 512px image or a JPEG conversion.
 if(native) return join(assets,'brand-pwa-1024.png');
}
