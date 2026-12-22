// Offline inspection of the generated Cloudflare Pages directory. Never print credentials or source.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
if (!process.argv[2]) throw Error('Usage: node renewal/tests/release.cjs <official-output>');
const root = path.resolve(process.argv[2]);
const origin = 'https://giftale.games';
const project = 'https://hyofjttopgcaroabclpt.supabase.co';
const files = new Set();
function walk(dir = '') {
  for (const item of fs.readdirSync(path.join(root, dir), {withFileTypes:true})) {
    const name = path.posix.join(dir, item.name);
    assert(!/^(?:\.|node_modules$|trial$|renewal$|supabase$|tests?$|promo$|auto-learning$|functions$)/i.test(item.name), 'Non-release path: '+name);
    if (item.isDirectory()) {
      if(name==='beta-rescue/play'||name==='beta-rescue/local')continue; // Compared byte-for-byte to an independent rebuild below.
      walk(name); continue;
    }
    assert(item.isFile() && fs.statSync(path.join(root,name)).size, 'Not a regular nonempty file: '+name);
    assert(name==='beta-rescue/index.html'||/^(?:_headers|_redirects|robots\.txt|sitemap\.xml|(?:index|recovery|contact|404|analytics-info)\.html|manifest\.webmanifest)$|\.(?:js|css|png|jpe?g|webp|ico|svg|woff2?|avif|mp3|ogg|wav)$/i.test(name), 'Unexpected file: '+name);
    assert(!/(?:^|\/)(?:save-analysis|analysis-spell-names|promo|audio-(?:lab|test|demo)|(?:art|cast|awake)-(?:gallery|examples|studies))\./i.test(name), 'Developer assets: '+name);
    files.add(name);
  }
}
walk();
function read(name) {
  assert(files.has(name), 'Missing '+name);
  return fs.readFileSync(path.join(root,name),'utf8');
}
const html = read('index.html'), recovery = read('recovery.html');
const game = read('game.js'), release = read('core/release.js'), account = read('storage/account.js');
assert(!files.has('ui/reader.js'),'Reader script shipped in production');
for(const name of ['journey.html','transfer.html','google-check.html','perks-check.html'])assert(!files.has(name),'Preview page shipped: '+name);
for(const name of ['home','book','dungeon','dex'])read('media/nav-'+name+'.png');
assert(files.has('core/coop-online.js'),'Co-op absent from release');
assert(!/story=1|物語を読む（戦闘なし）|v2DevReset|v2DevSlot|v2DevKey|開発用リセット/.test(html+game+release+account+recovery),'Developer preview or reset leaked');
assert(/const giftaleReading=false;/.test(game),'Reader must be disabled even via URL');
const attrs = tag => Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)].map(([,k,,v])=>[k.toLowerCase(),v]));
const tags = (doc, name) => [...doc.matchAll(new RegExp('<'+name+'\\b[^>]*>','ig'))].map(([s])=>attrs(s));
const meta = tags(html,'meta');
const title = html.match(/<title>([^<]*)<\/title>/i)?.[1] || '';
assert(/Giftale/i.test(title) && !/開発|試遊|テスト|β版|\b(?:beta|dev|trial)\b/i.test(title), 'Wrong Giftale release title');
assert(!/開発テスト|新版テスト|試遊版へ|\?save=(?:previous|map|arts|talents)\b|v2-dev-/.test(html+release), 'Trial or dev branding/link');
assert(tags(html,'link').some(t=>t.rel==='canonical' && t.href===origin+'/'), 'Canonical URL');
assert(meta.some(t=>t.property==='og:url' && t.content===origin+'/'), 'OG URL');

const linked = new Set();
function dependency(ref, parent) {
  const url = new URL(ref, origin+'/'+parent);
  if (url.protocol==='data:') return;
  if (url.origin!==origin) {
    assert(url.protocol==='https:' && url.hostname==='cdn.jsdelivr.net' && url.pathname.startsWith('/npm/@supabase/supabase-js@'), 'Unexpected external dependency in '+parent);
    return;
  }
  const name = decodeURIComponent(url.pathname.slice(1));
  assert(files.has(name), 'Missing dependency '+name+' in '+parent);
  if (/\.(?:js|css)$/i.test(name)) {
    assert(url.searchParams.get('v') || /[.-][a-f0-9]{8,}\./i.test(name), 'Unversioned dependency: '+name);
  }
  linked.add(name);
}
for (const [name,doc] of [['index.html',html],['recovery.html',recovery]]) {
  for (const t of tags(doc.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi,'$1</script>'),'(?:script|link|img|source|audio|video)')) {
    if (t.rel==='canonical') continue;
    for (const ref of [t.src,t.href,t.poster]) if (ref!=null) dependency(ref,name);
  }
}
for (const t of meta) if (['og:image','twitter:image'].includes(t.property||t.name)) dependency(t.content,'index.html');
const manifest = 'manifest.webmanifest';
for (const icon of JSON.parse(read(manifest)).icons) dependency(icon.src,manifest);
for (const name of ['game.js','core/release.js','storage/account.js',manifest]) assert(linked.has(name), 'Not linked: '+name);
// ui/monster-art.js assembles these image URLs at runtime.
if (linked.has('data/monster-assets.js')) {
  for (const [,file] of read('data/monster-assets.js').matchAll(/"file"\s*:\s*"([^"]+)"/g)) dependency('media/monsters/'+file,'index.html');
}
for (const name of files) {
  if (/\.css$/i.test(name)) for (const [,ref] of read(name).matchAll(/url\(\s*['"]?([^'"()\s]+)['"]?\s*\)/ig)) {
    if (!ref.startsWith('#')) dependency(ref,name);
  }
}
for (const name of files) {
  if (name!=='sw.js'&&/\.(js|css)$/i.test(name)) assert(linked.has(name), 'Unused executable or stylesheet: '+name);
  if (!/\.(js|css|html|svg|webmanifest|txt|xml)$|^_(headers|redirects)$/i.test(name)) continue;
  const text = read(name);
  if (/\.js$/i.test(name)) {
    try { new vm.Script(text); } catch { throw Error('Malformed JavaScript in '+name); }
    assert(!/試遊版へ|\?save=(?:previous|map|arts|talents)\b/.test(text), 'Trial link in '+name);
  }
  assert(!/sb_secret_|\b(?:sk|rk)_(?:live|test)_|-----BEGIN [A-Z ]*PRIVATE KEY-----|postgres(?:ql)?:\/\/|\beyJ[\w-]+\.eyJ[\w-]+\.[\w-]+|sourceMappingURL\s*=/i.test(text), 'Credential or source map in '+name);
  if (name==='beta-rescue/index.html') {
    assert(text.includes('connect-src \'none\'')&&text.includes('magic-rpg-auto-learning-v1'));
    assert(!/\.setItem\(|\.removeItem\(|\.clear\(|\bfetch\(|<script src|\.supabase\.|giftale-v2-save-v1|giftale-dev-auth/.test(text));
    continue;
  }
  assert(!/\b(?:giftale_(?:saves|master|dev_reset|store|pioneer|friend|play_sessions|funnel)|giftale-(?:(?:map|renewal|journey|arts|talents)-(?:save|legacy)|dev-(?:auth|cloud)|switch-auth|oauth|local-recovery)|magic-rpg-auto-learning-v1)\b|\.unlinkIdentity\s*\(/.test(text), 'Legacy client in '+name);
  for (const [url] of text.matchAll(/https?:\/\/[\w-]+\.supabase\.co\b/gi)) assert(url===project, 'Wrong project in '+name);
  for (const [,table] of text.matchAll(/\.(?:rpc|from)\(\s*['"](giftale_\w+)['"]/g)) assert(table.startsWith('giftale_v2_'), 'Cross-version call in '+name);
}
if (files.has('core/dev-tools.js')) assert(/function devTestEnabled\(\)\s*\{\s*return false\s*;?\s*\}/.test(read('core/dev-tools.js')), 'Dev tools active');
assert(/ACCOUNT_SAVE_KEY\s*=\s*['"]giftale-v2-save-v1['"]/.test(account) && recovery.includes('giftale-v2-save-v1'), 'Wrong local save');
for (const src of [account,game,recovery]) assert(src.includes("'giftale-v2'") || src.includes('"giftale-v2"'), 'Missing edition guard');
for (const key of ['giftale-v2-auth-v1','giftale-v2-switch-auth-v1','giftale-v2-cloud-marker','giftale_v2_saves','giftale_v2_play_sessions']) assert(game.includes(key), 'Missing '+key);
assert(game.match(/giftaleSupabaseUrl\s*=\s*['"]([^'"]+)['"]/)?.[1]===project, 'Wrong Supabase endpoint');
assert(/giftaleSupabaseKey\s*=\s*['"]sb_publishable_[\w-]+['"]/.test(game), 'Only a publishable key is allowed');
const headers = read('_headers');
assert.equal(read('contact.html'),fs.readFileSync(path.join(__dirname,'../../beta-origin/contact.html'),'utf8'));
assert(recovery.includes('./beta-rescue/'));
assert(!headers.split('\n/contact\n')[0].includes('giftale-contact.'));
for(const route of ['/contact','/contact.html']){
 const policy=headers.split('\n'+route+'\n')[1]?.split('\n').slice(0,2);
 assert(policy?.[0].trim()==='! Content-Security-Policy'&&policy[1].endsWith('connect-src https://giftale-contact.poeticanvil18.chatgpt.site/api/contact'));
}
assert(/connect-src\b[^;"\n]+/.exec(html+'\n'+headers)?.[0].includes(project), 'CSP must allow the official project');
assert(/^\s*[\w-]+:\s*\S/m.test(headers), 'Missing Pages response headers');
const redirects = read('_redirects').split(/\r?\n/).map(s=>s.trim().split(/\s+/));
assert(redirects.some(([from,to,status])=>/^https:\/\/[\w-]+\.pages\.dev\/\*$/.test(from) && to===origin+'/:splat' && /^30[1278]$/.test(status)), 'Missing Pages redirect preserving the path');

for (const doc of [html,recovery]) {
  const redirects=[];
  const first=doc.match(/<script>([\s\S]*?)<\/script>/i)[1];
  assert.throws(()=>vm.runInNewContext(first,{location:{origin:'https://other.invalid',replace:u=>redirects.push(u)}}),/Unexpected host/);
  assert.deepEqual(redirects,[origin+'/']);
}
assert(!html.includes('noindex'));
assert(release.includes('https://beta.giftale.games/')&&release.includes('./beta-rescue/'));
assert(files.has('beta-rescue/index.html'));
assert(read('sw.js').includes('registration.unregister()'));
assert(!html.includes('https://play.giftale.games'));
assert(read('core/ga4.js').includes("PROD=location.origin==='https://giftale.games'"));
assert(read('analytics-info.html').includes('アクセス解析設定'));
for(const policy of [html,headers.split('\n/contact\n')[0]])assert(policy.includes('https://www.googletagmanager.com')&&policy.includes('https://*.google-analytics.com'));
require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'check-bundles.mjs'),root],{stdio:'inherit'});
assert(!files.has('perks-check.html'));
assert(!release.includes('βテスター募集'));
console.log('Giftale official output verified ('+files.size+' files, '+linked.size+' linked assets)');
