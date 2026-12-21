const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('dist/game.js','utf8');
const ctx=vm.createContext({assert,esc:s=>String(s).replaceAll('<','&lt;'),screen:'home',helpText:{home:true},queueGuide:(t,b)=>ctx.queued=[t,b],p:{records:{},guideSeen:{}},save:()=>{},renewalWorkshopRequired:()=>ctx.required,giftaleFirstAdventure:()=>false,giftaleSpellWorkshopState:()=>null});
vm.runInContext(fs.readFileSync('dist/ui/journey-polish.js','utf8'),ctx);
vm.runInContext(source.split('\n').filter(l=>/^function (openHelp|firstGuide)\(/.test(l)).join('\n'),ctx);
vm.runInContext(`
firstGuide();assert(!p.guideSeen.home);
p.records['grass-cave']={};required=true;firstGuide();assert(!p.guideSeen.home);
required=false;firstGuide();assert(p.guideSeen.home);assert.equal(queued[0],'ホーム画面のご案内');
const guide=giftaleHomeGuideMarkup();assert(guide.indexOf('キャラクター')<guide.indexOf('探索'));assert(guide.indexOf('探索')<guide.indexOf('魔法書'));
openHelp();assert.equal(queued[0],'ホーム画面のご案内');assert(queued[1].homeGuide);
const rows=[{name:'主人公',delta:[6,1,2,3],spells:['クリスタルウェーブ']},{name:'仲間',delta:[2,3,4,5],spells:['浄化']}];
const html=giftaleLevelUpMarkup(rows);
assert.equal((html.match(/class="level-growth-stats"/g)||[]).length,2);
assert.equal((html.match(/<strong>/g)||[]).length,8);
assert(html.includes('クリスタルウェーブ')&&html.includes('浄化'));
assert(!html.includes('方式変更')&&!html.includes('経験値とレベル'));
`,ctx);
assert(source.includes("'+next+back+book+'"));
assert(source.includes("r.workshop?'class=\"primary\" ':''"));
assert(source.includes("data-result-close>探索を続ける"));
assert(fs.readFileSync('dist/core/road-story.js','utf8').includes('二人は笑顔でハイタッチを交わした。'));
assert(fs.readFileSync('dist/ui/road-book.js','utf8').includes('もし私が2属性めに目覚めるとしたら、なんだと思う？'));
for(const key of ['home','book','dungeon','dex']){const png=fs.readFileSync('dist/media/nav-'+key+'.png');assert.equal(png.readUInt32BE(16),24);assert.equal(png.readUInt32BE(20),24)}
console.log('PASS home help timing, 4-column growth cards, result priority, story copy, pixel icons');
