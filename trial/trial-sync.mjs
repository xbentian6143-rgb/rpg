// Run from the standalone Sites checkout. No credentials or remote writes.
// The GitHub connector handles commits, this checks their exact Git tree.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const cwd = fileURLToPath(new URL('.', import.meta.url));
const git = (...args) => execFileSync('git', args, {cwd, encoding:'utf8',maxBuffer:16*1024*1024});
const [command,sha] = process.argv.slice(2);
const allow = ['AGENTS.md','dist','tests','trial-sync.mjs'];
if (!['plan','verify'].includes(command) || !/^[a-f0-9]{40}$/.test(sha??'')) {
  throw Error('Usage: node trial-sync.mjs plan <previous Sites commit> | verify <GitHub trial tree SHA>');
}
if (git('rev-parse','--show-prefix').trim()) throw Error('Run in the Sites checkout, not the GitHub copy');
if (git('status','--porcelain','--',...allow).trim()) throw Error('Commit the pending trial changes first');
const head = git('rev-parse','HEAD').trim();
const entries = (rev,recursive) => git('ls-tree','-z',...(recursive?['-r']:[]),rev,'--',...allow)
  .split('\0').filter(Boolean).map(s=>{
    const i=s.indexOf('\t'), [mode,type,hash]=s.slice(0,i).split(' ');
    return {path:s.slice(i+1),mode,type,sha:hash};
  });
function tree(rev) {
  // Preserve Git's tree ordering and binary object encoding without writing a tree.
  const data=Buffer.concat(entries(rev,false).flatMap(e=>[
    Buffer.from(e.mode.replace(/^0/,'')+' '+e.path+'\0'), Buffer.from(e.sha,'hex')
  ]));
  return createHash('sha1').update('tree '+data.length+'\0').update(data).digest('hex');
}
if(command==='verify'){
  const expected=tree(head);
  if(sha!==expected) throw Error('Trial tree mismatch: expected '+expected+', received '+sha);
  console.log('Verified trial/ '+expected+' at Sites '+head);
}else{
  git('merge-base','--is-ancestor',sha,head);
  const before = new Map(entries(sha,true).map(x=>[x.path,x]));
  const changed=[];
  for (const e of entries(head,true)){
    if(e.type!=='blob'||!['100644','100755'].includes(e.mode))throw Error('Unexpected file type: '+e.path);
    if(before.get(e.path)?.sha!==e.sha || before.get(e.path)?.mode!==e.mode)changed.push({...e,path:'trial/'+e.path});
    before.delete(e.path);
  }
  for (const e of before.values())changed.push({...e,path:'trial/'+e.path,sha:null});
  console.log(JSON.stringify({repository:'xbentian6143-rgb/rpg',branch:'trial-spellbook',previousTree:tree(sha),expectedTree:tree(head),source:head,changed},null,2));
}
