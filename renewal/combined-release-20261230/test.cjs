'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=process.argv[2],read=p=>fs.readFileSync(path.join(root,p),'utf8');
const h=read('index.html'),manifest=JSON.parse(read('release-version.json'));
assert.equal(h,read('notice-check-20261225-v3.html'));
assert.equal(h.match(/name="giftale-release-version" content="([a-f0-9]+)"/)[1],manifest.version);
for(const [,asset,hash] of h.matchAll(/(?:src|href)="([\w/-]+\.(?:js|css))\?v=([a-f0-9]{12})"/g)){
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,asset))).digest('hex').slice(0,12),hash,asset);
}
assert(h.includes('core/store-combined-20261230-v1.js'));
assert(h.includes('game-home-onboarding-20261230-v1.js'));
assert(h.includes('ui/guild-ranking-live-20261229-v1.js'));
assert(h.includes('core/sparring-live-20261229-v1.js'));
assert(h.includes('data/renewal-store-catalog-release-20261229-v1.js'));
const before=read('core/store-rewards-release-20261229-v1.js'),after=read('core/store-combined-20261230-v1.js');
new vm.Script(after);new vm.Script(read('game-home-onboarding-20261230-v1.js'));
assert.equal(after.split('/* Payment UI only.')[0].trimEnd().replace('function giftaleOriginalStripeCall(','function storeStripeCall(').replace('function giftaleOriginalStripeRedirect(','function storeStripeRedirect('),before.trimEnd());
assert(after.includes('storeRewardCall')&&after.includes('giftaleCheckoutPreparation'));
const context=vm.createContext({});
vm.runInContext(read('data/release-notes.js')+'\nthis.notes=giftaleReleaseNotes',context);
assert.equal(context.notes.length,2);
assert.equal(context.notes[0].id,'sparring-20261229');
assert.match(context.notes[0].publishedAt,/^\d{4}-\d{2}-\d{2}$/);
assert.equal(context.notes[1].id,'hotfix-20261230');
assert.equal(context.notes[1].publishedAt,'2026-12-30');
assert(context.notes[1].sections[0].items[0].includes('約10分'));
const game=read('game-home-onboarding-20261230-v1.js');
assert(!/GiftaleDevSeed|giftale-sparring-qa|database-disabled\.invalid|QAアクセス/.test(h+after+game));
// The original game explicitly EXCLUDES old synthetic friend IDs; that
// negative guard must be retained, not interpreted as a QA transport.
const fixtureGuard="!String(m.friendUid).startsWith('dev-fixture-')";
assert.equal(game.split('dev-fixture-').length,game.split(fixtureGuard).length);
assert.equal(game.split(fixtureGuard).length,read('game-wardrobe-drop-20261228-v1.js').split(fixtureGuard).length);
assert(!/dev-fixture/.test(h+after));
assert(fs.existsSync(path.join(root,'beta-rescue/play/index.html')));
assert(fs.existsSync(path.join(root,'beta-rescue/local/index.html')));
assert(fs.existsSync(path.join(root,'contact.html')));
assert(!fs.existsSync(path.join(root,'NOT-FOR-DEPLOYMENT.txt')));
console.log('PASS final combined entry, complete legacy rescue, published notes history, active asset integrity, preserved checkout wrapper and reward operations, no QA transport');
