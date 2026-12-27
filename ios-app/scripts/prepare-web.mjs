import { readFile, writeFile, mkdir, rm, cp, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.resolve(root, '../auto-learning');
const dst = path.resolve(root, 'www');
const read = name => readFile(path.join(src, name), 'utf8');
const [index, game, release, store] = await Promise.all([
  read('index.html'), read('game.js'), read('core/release.js'), read('core/store.js')
]);
// Fail closed when the isolated prototype changes; never package the hosted game.
for (const [condition, why] of [
  [/const giftaleProduction=false;/.test(game), 'production flag'],
  [/const giftaleSupabaseUrl='';/.test(game), 'Supabase URL'],
  [/async function giftaleCloudInit\(force=false\)\{return;/.test(game), 'cloud init'],
  [/function giftaleHosted\(\)\{return false/.test(release), 'hosted flag'],
  [/if\(!giftaleHosted\(\)\)/.test(store), 'store guard'],
  [/connect-src 'none'/.test(index), 'existing CSP'],
]) if (!condition) throw new Error('Preview safety check failed: ' + why);

const assets = ['index.html','game.js','beta-info.html','recovery.html','manifest.webmanifest','core','data','media','storage','ui'];
await rm(dst,{recursive:true,force:true});
await mkdir(dst,{recursive:true});
for (const name of assets) await cp(path.join(src,name),path.join(dst,name),{recursive:true});
const csp = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'none'";
const meta = /<meta http-equiv="Content-Security-Policy" content="[^"]*">/i;
if (!meta.test(index)) throw new Error('Missing CSP');
const patched = index.replace(meta, `<meta http-equiv="Content-Security-Policy" content="${csp}">`)
  .replace('</head>', '<script src="ios-preview.js"></script></head>');
for (const m of patched.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)) {
  const ref = m[1].split('?')[0];
  if (/^(?:[a-z]+:|\/)/i.test(ref) || ref.includes('..')) throw new Error('Non-local script: '+ref);
  if (ref !== 'ios-preview.js' && !(await stat(path.join(dst,ref))).isFile()) throw new Error('Missing script: '+ref);
}
await writeFile(path.join(dst,'index.html'),patched);
await cp(path.join(root,'scripts/ios-preview.js'),path.join(dst,'ios-preview.js'));
console.log('Prepared isolated Giftale preview in www (no cloud or payment access).');
