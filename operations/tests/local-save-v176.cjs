const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ac=vm.runInNewContext(fs.readFileSync('auto-learning/storage/account.js','utf8')+'\n;({newAccount,writeAccount,recoverAccount,ACCOUNT_SAVE_KEY})');
const p={level:1,xp:0,hp:10,mp:10,power:10,g:[1,1,1],t:{},active:[],spells:[],history:[],uses:{},records:{},seen:{}};
const m=new Map(),store={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
const a=ac.newAccount(p,'test');ac.writeAccount(store,a);a.characters.test.progress.xp=2;ac.writeAccount(store,a);
const backup=m.get(ac.ACCOUNT_SAVE_KEY+'-backup');assert.ok(backup);m.set(ac.ACCOUNT_SAVE_KEY,'bad');ac.writeAccount(store,a);
assert.equal(m.get(ac.ACCOUNT_SAVE_KEY+'-backup'),backup);console.log('2 assertions passed');
