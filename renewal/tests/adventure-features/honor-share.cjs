'use strict';
const path=require('node:path'),root=process.argv[2],migrations=path.resolve(__dirname,'../../../supabase/migrations');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(root+'/core/release.js','utf8'),book=fs.readFileSync(root+'/ui/road-book.js','utf8');
const ctx=vm.createContext({giftaleProduction:true,giftaleShareUrl:()=> 'https://giftale.games/?utm_source=x&utm_medium=social&utm_campaign=player_share&utm_content=party_honors',giftaleRoadTitle:h=>h.title,giftaleIcons:{name:x=>x,color:()=> '#ffffff'},avatarSVG:a=>'<svg>'+a.name+'</svg>'});
vm.runInContext(source.slice(source.indexOf('function giftaleHonorShareData('),source.indexOf('async function giftaleHonorSharePng('))+'\nthis.share=giftaleHonorShareData',ctx);
const members=[{name:'リーヴ',title:'蒼水の一閃',cores:['水','植物'],line:'記録1',appearance:{name:'A'}},{name:'ミレア',title:'迅雷の掃討者',cores:['雷','溶岩'],line:'記録2',appearance:{name:'B'}},{name:'フィオナ',title:'爆裂の魔闘士',cores:['風','爆発'],line:'記録3',appearance:{name:'C'}}];
const before=JSON.stringify(members),payload=ctx.share(members);
assert.equal(payload.honors.length,3);
for(const h of members){assert(payload.text.includes(h.name)&&payload.text.includes(h.title));assert(payload.honors.find(m=>m.name===h.name).art.includes(h.appearance.name))}
assert(payload.text.includes('utm_content=party_honors')&&!payload.text.includes('検証版'));
assert.equal(before,JSON.stringify(members));
assert.match(source,/data\.honors\.length===3\)return giftaleHonorSharePng\(data\)/);
assert.match(book,/bindHonorShare\(article,page\.honors\)/);assert.match(book,/bindHonorShare\(d,shownHonors\)/);assert.match(book,/data-honor-share/);
console.log('Three honors: real names, frozen appearances, tracked URL, live and replay share bindings, no save mutation.');
