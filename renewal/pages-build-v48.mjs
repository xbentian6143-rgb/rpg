import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const sha=process.env.CF_PAGES_COMMIT_SHA;
if(process.env.CF_PAGES_BRANCH!=='qa/home-companions-20261228')throw Error('Preview only');
const out=resolve(here,'../release-v48-dist');
const env={...process.env,GIFTALE_V48_OUTPUT:out,GIFTALE_RELEASE_PHASE:'live',GIFTALE_RELEASE_PAYMENTS:'live',GIFTALE_RELEASE_PUBLIC_KEY:process.env.GIFTALE_QA_PUBLIC_KEY};
delete env.GIFTALE_V48_SOURCE;
execFileSync(process.execPath,[resolve(here,'build-v48.mjs')],{env,stdio:'inherit'});
execFileSync(process.execPath,[resolve(here,'test-v48-release.cjs'),out],{env:{...env,FULL_RELEASE:'1'},stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'tests/sync-load.cjs'),out],{env,stdio:'inherit'});



for(const test of ['title-entry','early-battle-help','first-cave-objective','first-cave-stairs','slime-battle-intro','stairs-cinema','tutorial-aim-copy'])execFileSync(process.execPath,[resolve(here,'tests/onboarding-ux',test+'.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'notice-delivery.test.cjs')],{env,stdio:'inherit'});

for(const test of ['detail-analysis','feature-announcements','guild-ranking','honor-share','production'])execFileSync(process.execPath,[resolve(here,'tests/adventure-features',test+'.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'tests/custom-dialogs.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'monetization-funnel.test.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'tutorial-compact.test.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'battle-awakening-viewport.test.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'guild-ranking-loading.test.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'tower-drop.test.cjs'),out],{env,stdio:'inherit'});

execFileSync(process.execPath,[resolve(here,'x-viewport-safe.test.cjs'),out],{env,stdio:'inherit'});

// Apply the scoped revival overlay only after every existing production check.
const {applyStoryRevival}=await import('./story-revival-overlay.mjs');applyStoryRevival(out);
execFileSync(process.execPath,[resolve(here,'story-revival.test.cjs'),out],{env,stdio:'inherit'});

// Only after all existing release checks: validate then apply the scoped tower encounter overlay.
execFileSync(process.execPath,[resolve(here,'tower-boss-balance.test.mjs'),out],{env,stdio:'inherit'});
const {applyTowerBossBalance}=await import('./tower-boss-balance.mjs');applyTowerBossBalance(out);

// Preserve every previous release check and apply only the verified UI overlay.
const {applyHomeLayout}=await import('./home-layout-20261228/apply.mjs');applyHomeLayout(out);
for(const test of ['test-home.cjs','test-workshop.cjs','test-refresh.cjs','test-contract.cjs'])execFileSync(process.execPath,[resolve(here,'home-layout-20261228',test),out],{env,stdio:'inherit'});

// Preview output is offline by construction; never publish the production shell as a live client.
const {readFileSync,writeFileSync,readdirSync,rmSync}=await import('node:fs');
const version=JSON.parse(readFileSync(resolve(out,'release-version.json'),'utf8')).version;
const guard='if(location.origin!=="https://giftale.games"){location.replace(\'https://giftale.games/\');throw Error(\'Unexpected host\')};';
let html=readFileSync(resolve(out,'index.html'),'utf8');
if(!html.includes(guard))throw Error('Missing canonical HTML guard');html=html.replace(guard,'');
const game=resolve(out,'game-home-20261228-v1.js');const gameBody=readFileSync(game,'utf8');if(!gameBody.startsWith(guard))throw Error('Missing canonical game guard');writeFileSync(game,gameBody.slice(guard.length));
html=html.replace('</head>', '<meta name="robots" content="noindex,nofollow"></head>').replace('</body>', '<script src="qa-home-fixture.js"></script></body>');
for(const file of readdirSync(out))if(file.endsWith('.html')||file==='_redirects')rmSync(resolve(out,file));
writeFileSync(resolve(out,'index.html'),html);
writeFileSync(resolve(out,'_headers'),"/*\n  X-Robots-Tag: noindex, nofollow\n  Content-Security-Policy: default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'none'; form-action 'none'; frame-ancestors 'none'; base-uri 'none'\n  Cache-Control: no-store\n");
writeFileSync(resolve(out,'qa-home-fixture.js'),readFileSync(resolve(here,'home-layout-20261228/qa-fixture.js')));
console.log('Offline QA release version '+version);
