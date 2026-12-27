import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';

const hash=s=>createHash('sha256').update(s).digest('hex');
const patch=(s,a,b)=>{
 if(s.split(a).length!==2)throw Error('Story reward baseline mismatch: '+a.slice(0,100));
 return s.replace(a,()=>b);
};
export function patchStoryWardrobe(js){
 // Keep the original catalog, IDs, legacy migration, stock and equip validation.
 // The formal release combines trousers/shoes into footwear; older source
 // variants have two separate slots. Restrict the reward pool only.
 js=patch(js,'function storyWardrobeItem(kind,v)',`const storyWardrobeDropKinds=new Set(['outfit','footwear','legColor','shoeColor']);
function storyWardrobeDropPool(chapter){return storyWardrobeCatalog.filter(a=>a.chapter===chapter&&storyWardrobeDropKinds.has(a.kind))}
function storyWardrobeCollectionParts(chapter,owner=p){return storyWardrobeCatalog.filter(a=>a.chapter===chapter&&(storyWardrobeDropKinds.has(a.kind)||storyWardrobeOwned(a,owner)))}
function storyWardrobeItem(kind,v)`);
 js=patch(js,'let chapter=Math.floor(id/3),pool=storyWardrobeCatalog.filter(a=>a.chapter===chapter),guaranteed=', 'let chapter=Math.floor(id/3),pool=storyWardrobeDropPool(chapter),guaranteed=');
 js=patch(js,'let chapter=Math.floor(id/3),items=storyWardrobeCatalog.filter(a=>a.chapter===chapter),n=', 'let chapter=Math.floor(id/3),items=storyWardrobeDropPool(chapter),n=');
 js=patch(js,'let items=storyWardrobeItems(kind).filter(a=>!storyWardrobeOwned(a));','let items=storyWardrobeItems(kind).filter(a=>storyWardrobeDropKinds.has(a.kind)&&!storyWardrobeOwned(a));');
 js=patch(js,'let parts=storyWardrobeCatalog.filter(x=>x.chapter===i),n=','let parts=storyWardrobeCollectionParts(i),n=');
 js=patch(js,'let parts=storyWardrobeCatalog.filter(x=>x.chapter===i);if(!parts.length||!parts.every(x=>storyWardrobeOwned(x)))return;','let parts=storyWardrobeCollectionParts(i);if(!parts.length||!parts.every(x=>storyWardrobeOwned(x)))return;');
 // A manual set equip changes only the collected pieces; it never clears
 // unrelated equipment (including old drops and paid pieces).
 js=patch(js,'let a={...storyWardrobeDefault(target),aura:target.aura,...Object.fromEntries(parts.map(x=>[x.kind,x.v]))};','let a={...target,...Object.fromEntries(parts.map(x=>[x.kind,x.v]))};');
 return js;
}
export function patchStoryCollection(js){
 js=patch(js,'parts:storyWardrobeCatalog.filter(a=>a.chapter===i).map(a=>({...a,count:storyWardrobeCount(a)}))','parts:storyWardrobeCollectionParts(i).map(a=>({...a,count:storyWardrobeCount(a),legacyStoryReward:!storyWardrobeDropKinds.has(a.kind)}))');
 js=patch(js,"esc(x.name)+'</span><small>'+(x.count?", "esc(x.name)+(x.legacyStoryReward?'（旧報酬）':'')+'</span><small>'+(x.count?");
 return js;
}
export function applyStoryDropRestriction(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const assets=[
  ['core/story-wardrobe.js','core/story-wardrobe-20261227-v1.js',patchStoryWardrobe],
  ['core/wardrobe-collection.js','core/wardrobe-collection-20261227-v1.js',patchStoryCollection]
 ];
 for(const [old,next,transform] of assets){
  const js=transform(read(old));
  put(old,js);put(next,js);
 }
 let version;
 for(const file of ['index.html','notice-check-20261225-v3.html']){
  let html=read(file);
  for(const [old,next] of assets){
   const escaped=old.replaceAll('.','\\.');
   const refs=html.match(new RegExp('<script src="'+escaped+'(?:\\?[^"]*)?"><\\/script>','g'));
   if(refs?.length!==1)throw Error('Story wardrobe asset reference mismatch: '+file+' '+old);
   html=patch(html,refs[0],'<script src="'+next+'?v='+hash(read(next)).slice(0,12)+'"></script>');
  }
  if(!version)version=hash(html).slice(0,16);
  const meta=html.match(/<meta name="giftale-release-version" content="[a-f0-9]+">/g);
  if(meta?.length!==1)throw Error('Release version metadata mismatch: '+file);
  html=patch(html,meta[0],'<meta name="giftale-release-version" content="'+version+'">');
  put(file,html);
 }
 put('release-version.json',JSON.stringify({version})+'\n');
}
