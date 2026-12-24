const fs=require('fs'),path=require('path'),vm=require('vm');
const ac={exports:{}}; vm.runInNewContext(process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'],{exports:ac.exports,module:ac});
const acorn=ac.exports; const d=process.argv[2];const sandbox={window:{navigator:{language:'en'},localStorage:{getItem:()=>null,setItem(){}}}};vm.createContext(sandbox);
for(let f of ['en.js','runtime.js'])vm.runInContext(fs.readFileSync(path.join(d,'i18n',f),'utf8'),sandbox);
const t=sandbox.window.GiftaleI18n; const ja=/[\u3040-\u30ff\u3400-\u9fff]/; const out={};
function add(f,s){if(!s||!ja.test(s))return;let parts=s.replace(/(?:<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>)/gi,'').split(/<[^>]*>|\r?\n/);
for(let a of parts){a=a.trim().replace(/^(?:&nbsp;|&amp;)/,'').trim();if(!a||!ja.test(a)||a.length>1200)continue;let e=t.translate(a);if(ja.test(e)) (out[f]??=new Set()).add(a)}
// attributes
for(const m of s.matchAll(/(?:title|aria-label|placeholder|alt)\s*=\s*["']([^"'<>]+)["']/g)){const a=m[1];if(ja.test(a)&&ja.test(t.translate(a)))(out[f]??=new Set()).add(a)}
}
const files=['game.js','index.html',...['core','data','ui','storage'].flatMap(x=>fs.readdirSync(path.join(d,x)).filter(f=>/\.js$/.test(f)).map(f=>x+'/'+f))];
for(const f of files){if(/companion-names|sound-samples|monster-assets/.test(f))continue;const src=fs.readFileSync(path.join(d,f),'utf8');
if(f.endsWith('.html')){add(f,src);continue}
try{const ast=acorn.parse(src,{ecmaVersion:'latest',sourceType:'script'});function walk(o){if(!o||typeof o!=='object')return;if(o.type==='Literal'&&typeof o.value==='string')add(f,o.value);if(o.type==='TemplateElement')add(f,o.value.cooked);for(const [k,v] of Object.entries(o)){if(k==='value'&&o.type==='Literal')continue;if(typeof v==='object')walk(v)}}walk(ast)}catch(e){console.error(f,e.message)}}
const obj=Object.fromEntries(Object.entries(out).map(([k,v])=>[k,[...v]]));if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(obj,null,2));console.log(Object.entries(obj).map(([k,v])=>[k,v.length]).sort((a,b)=>b[1]-a[1]).map(v=>v.join('\t')).join('\n'));console.log('Unique',new Set(Object.values(obj).flat()).size)
