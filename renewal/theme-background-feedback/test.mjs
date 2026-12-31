import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {themeKeys,patchStore,patchHelp,patchSettings,patchWake} from './apply.mjs';
const root=process.argv[2],baseline=process.argv[3];
if(!root||!baseline)throw Error('Pass patched dist and baseline dist');
const read=(r,f)=>readFileSync(join(r,f),'utf8');
const index=read(root,'index.html'),store='core/store-shop-google-link-v1.js';
const game=index.match(/id="giftale-game-script" src="([^"?]+)\?/)[1];
const wake='ui/awake-journey-viewport-20261227-v1.js';
const orig=read(baseline,store),updated=read(root,store),g=read(root,game),oldg=read(baseline,game);
const assets=Object.fromEntries(themeKeys.map(k=>[k,'media/territory/forts/'+k+'.webp']));
assert.equal(updated,patchStore(orig,assets),'Only the preview and comparison note are replaced');
assert.equal(g,patchSettings(patchHelp(oldg)),'Only theme settings markup and help text changed');
assert.equal(read(root,wake),patchWake(read(baseline,wake)));
const bytes=(r,f)=>readFileSync(join(r,f));
for(const f of ['storage/account.js','core/sparring-live-20261229-v1.js','territory/client.js','territory/wiring.js']){
 if(existsSync(join(baseline,f)))assert(bytes(root,f).equals(bytes(baseline,f)),f+' unchanged');
}
for(const name of ['storeBuy','storeProductCard','storeStripeCall','storeStripeRedirect','storeMembershipJoin','storeRedeemSeries','storeMembershipUseTheme']){
 const from=s=>{let i=s.indexOf('function '+name+'(');assert(i>=0,name);let end=s.indexOf('\nfunction ',i+1);return s.slice(i,end<0?s.length:end)};
 assert.equal(from(updated),from(orig),name+' unchanged');
}
const ctx=vm.createContext({giftaleWorldThemes:themeKeys.map(k=>[k,k]),esc:String,giftaleTheme:()=> 'classic',storeThemeAllowed:k=>k==='classic',storeThemePermanent:()=>false,btn:(label,action)=>'<button data-action="'+action+'">'+label+'</button>'});
vm.runInContext(updated.slice(updated.indexOf('function storeThemeName('),updated.indexOf('function storeProductPreview(')),ctx);
for(const key of themeKeys){
 const mini=ctx.storeThemePreview(key,true),full=ctx.storeThemePreview(key);
 assert.equal((mini.match(/theme-background-tile/g)||[]).length,3);
 assert(!mini.includes('<button'),'list must not nest buttons');
 assert.equal((full.match(/<button type="button"/g)||[]).length,3);
 assert(full.includes('data-theme-preview-kind="home"')&&full.includes('data-theme-preview-kind="room"')&&full.includes('data-theme-preview-kind="fort"'));
 assert(full.includes(assets[key].replace('.webp','-thumb.webp')));
 assert.equal(ctx.giftaleThemePreviewAsset(key,'fort'),assets[key]);
 for(const f of [assets[key],assets[key].replace('.webp','-thumb.webp')]){
  const img=bytes(root,f);assert.equal(img.subarray(8,12).toString(),'WEBP',f);
 }
}
assert.equal(ctx.giftaleThemePreviewAsset('unknown','fort'),'');
assert.equal(ctx.giftaleThemePreviewAsset('classic','invalid'),'');
const comparison=ctx.storeThemeCompare({asset:'abyss'});
assert.equal((comparison.match(/<button type="button"/g)||[]).length,6);
assert(comparison.includes('現在のテーマ')&&comparison.includes('選択したテーマ'));
vm.runInContext(g.slice(g.indexOf('function giftaleThemePage('),g.indexOf('\n\nvar joinedCompanionIndex')),ctx);
const list=ctx.giftaleThemePage();
assert.equal((list.match(/theme-background-tile/g)||[]).length,39);
assert.equal((list.match(/class="theme-option /g)||[]).length,13);
assert(list.includes("giftaleSetTheme('world','classic')"));
assert(list.includes("storeOpen('shop','theme')"));
for(const f of [game,store,wake,'ui/theme-background-preview.css'])assert(index.includes(f+'?v='+createHash('sha256').update(bytes(root,f)).digest('hex').slice(0,12)),f);
console.log('PASS: 13 themes × 3 backgrounds, 26 source fort images, zoom targets, compact card/setting selection, comparison, copy, immutable checkout/entitlement/save/co-op code, content hashes.');
