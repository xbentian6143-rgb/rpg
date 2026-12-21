const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({assert});
for(const file of ['data/learning-catalog','core/learning','ui/diversity-guide'])vm.runInContext(fs.readFileSync('dist/'+file+'.js','utf8'),ctx);
vm.runInContext(`
const numbers=giftaleDiversityCounts();
assert.equal(numbers.attributes,70);
assert.equal(numbers.attack,1775);
const html=giftaleDiversityMarkup();
assert.match(html,/70<span>通り/);
assert.match(html,/1,775<span>通り/);
assert.match(html,/数百万<span>通り以上/);
assert.match(html,/補助魔法/);
assert.doesNotMatch(html,/術式|希少性|出現確率/);
let closed=false;
const button={focus(){}},d={setAttribute(){},querySelector(){return button}};
giftaleDiversityPage(d,()=>closed=true);assert.match(d.innerHTML,/冒険を続ける/);
button.onclick();assert(closed);
`,ctx);
console.log('PASS: 70 attribute combinations, 1,775 form combinations from current catalog, approved guide and continue');
