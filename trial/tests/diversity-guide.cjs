const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({assert});
for(const file of ['data/learning-catalog','core/learning','ui/diversity-guide'])vm.runInContext(fs.readFileSync('dist/'+file+'.js','utf8'),ctx);
vm.runInContext(`
const numbers=giftaleDiversityCounts();
assert.equal(numbers.attributes,70);
assert.equal(numbers.attack,1700);
const html=giftaleDiversityMarkup();
assert.match(html,/属性の組み合わせだけでも<strong>70通り/);
assert.match(html,/数百万通り/);
for(const text of ['遠距離・近距離','ステータスの伸び方','補助魔法','個性に合わせた戦い方'])assert(html.includes(text));
assert.doesNotMatch(html,/術式|希少性|出現確率|もっと見る|button|1,775|1,700/);
assert.equal(typeof giftaleDiversityPage,'undefined');
`,ctx);
console.log('PASS: 70 attribute pairs, five attack form families, inline individuality introduction only.');
