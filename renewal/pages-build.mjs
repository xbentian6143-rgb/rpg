// Entry point exclusively for the separate Giftale Pages project. Build in the
// repo root and publish only the generated giftale-play-dist directory.
import {execFileSync} from 'node:child_process';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const {CF_PAGES,CF_PAGES_BRANCH,CF_PAGES_COMMIT_SHA,CF_PAGES_URL,
 GIFTALE_RELEASE_SHA,GIFTALE_V2_PUBLISHABLE_KEY:key}=process.env;
if(CF_PAGES!=='1'||CF_PAGES_BRANCH!=='giftale-v2-dev'||
 !/^https:\/\/(?:[a-z0-9-]+\.)?giftale-play\.pages\.dev\/?$/.test(CF_PAGES_URL||'')||
 !/^[a-f0-9]{40}$/.test(GIFTALE_RELEASE_SHA||'')||CF_PAGES_COMMIT_SHA!==GIFTALE_RELEASE_SHA)
 throw Error('Unapproved project, branch or revision. No release built.');
const out='giftale-play-dist';
function run(file,args=[],input){
 execFileSync(process.execPath,['renewal/'+file,...args],{cwd:root,input,stdio:['pipe','inherit','inherit']});
}
run('build.mjs',[out,'--include-coop'],JSON.stringify({
 target:'release',url:'https://hyofjttopgcaroabclpt.supabase.co',key,googleOrigin:'https://giftale.games'
}));
run('tests/release.cjs',[out]);
run('tests/cloud.cjs',[out,'giftale.games']);
run('tests/google-flow.cjs',[out,'https://giftale.games']);
run('tests/google-recovery.cjs',[out,'https://giftale.games']);
run('tests/beta.cjs',['beta-origin']);
run('tests/beta-transfer.cjs',[out]);
run('tests/beta-export.cjs',[out]);
run('tests/beta-worker.cjs',[out]);
run('tests/rescue.cjs',[out]);
run('tests/local-copy.cjs',[out]);
for(const test of ['identity','friends','perks'])run('tests/'+test+'.cjs');
run('tests/regression.mjs',[out]);
for(const test of ['loan-flow','loan-actors','tower-unlock','book-improvements','welcome-mail','worldtree','star-campaign'])
 run('tests/'+test+'.cjs',[out,'https://giftale.games']);
