import {readFileSync,writeFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
export function applyNoticeDelivery(out){
 const here=dirname(fileURLToPath(import.meta.url)),src=readFileSync(join(here,'notice-delivery.js'),'utf8');
 const hash=s=>createHash('sha256').update(s).digest('hex');
 const html=readFileSync(join(out,'index.html'),'utf8');
 const version=hash(html+'\n'+src).slice(0,16);
 const asset='core/notice-delivery-20261226-v1.js';
 writeFileSync(join(out,asset),src);
 for(const f of ['index.html','notice-check-20261225-v3.html']){
  const path=join(out,f),s=readFileSync(path,'utf8');
  if(s.split('<script id="giftale-game-script"').length!==2||s.includes('giftale-release-version'))throw Error('Notice delivery baseline mismatch: '+f);
  writeFileSync(path,s.replace('<head>','<head><meta name="giftale-release-version" content="'+version+'">').replace('<script id="giftale-game-script"','<script src="'+asset+'?v='+hash(src).slice(0,12)+'"></script><script id="giftale-game-script"'));
 }
 writeFileSync(join(out,'release-version.json'),JSON.stringify({version})+'\n');
 const headers=join(out,'_headers');writeFileSync(headers,readFileSync(headers,'utf8')+'\n/release-version.json\n  ! Cache-Control\n  Cache-Control: no-store, max-age=0, must-revalidate\n');
}
