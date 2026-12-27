import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');
const replace=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Tower drop baseline mismatch: '+a.slice(0,100));return s.replace(a,()=>b)};
export function patchTowerEndgame(js){
 js=replace(js,'endgameDropRate=.05','endgameDropRate=.15');
 js=replace(js,` if(part.floor){
  // Tower rewards are defined by the current cleared floor, not old equipment ownership.
  return !!owner.records?.[part.set+'-'+String(part.floor).padStart(3,'0')];
 }
 const loot=owner.endgameLoot;
 return !!(loot?.includes(part.id)||(part.legacyId&&loot?.includes(part.legacyId)));`,` const loot=owner.endgameLoot;
 if(loot?.includes(part.id)||(part.legacyId&&loot?.includes(part.legacyId)))return true;
 if(part.floor){
  // Existing pre-release clears remain permanent entitlements. Only new records
  // explicitly created by the new reward rule require a successful drop.
  const r=owner.records?.[part.set+'-'+String(part.floor).padStart(3,'0')];
  return !!r&&r.towerDropV1!==true;
 }
 return false;`);
 js=replace(js,`  if(record.count!==1||!m.boss)return [];
  let a=endgameAuraData.find(a=>a.mode===m.mode&&a.floor===m.last),item=endgameTowerReward(m.mode,m.last);
  return a?[a.name+'（オーラ）を獲得！']:item?[item.name+' を獲得！']:[];`,`  if(!m.boss)return [];
  let a=endgameAuraData.find(a=>a.mode===m.mode&&a.floor===m.last),item=endgameTowerReward(m.mode,m.last);
  if(a)return record.count===1?[a.name+'（オーラ）を獲得！']:[];
  if(!item||endgameLootOwned(owner,item))return [];
  if(random()>=endgameDropRate)return ['今回は限定装備のドロップなし。'];
  (owner.endgameLoot??=[]).push(item.id);
  return [item.name+' を獲得！'];`);
 js=replace(js,`if(!p.records?.[m.key])return '<small class="muted">ドロップ報酬：？？？</small>';`,`if(!p.records?.[m.key])return '<small class="muted">初回装備1点確定・再挑戦15%：？？？</small>';`);
 js=replace(js,`'<small class="muted">ドロップ報酬：'+esc(s.name)+'装備 '`,`'<small class="muted">再挑戦ドロップ15%：'+esc(s.name)+'装備 '`);
 js=replace(js,`return '<small class="muted">初回報酬：'+((item?endgameLootOwned(p,item):p.records?.[m.key])?esc(a?a.name+'（オーラ）':item.name):'？？？')+'</small>'`,`if(a)return '<small class="muted">初回報酬（確定）：'+(p.records?.[m.key]?esc(a.name+'（オーラ）'):'？？？')+'</small>';const owned=endgameLootOwned(p,item);return '<small class="muted">装備ドロップ15%：'+(owned?esc(item.name)+' ✓':p.records?.[m.key]?esc(item.name)+'（未入手）':'？？？')+'</small>'`);
 return js;
}
export function patchTowerBattle(js){
 return replace(js,`let r=p.records[dungeonIds[b.id]]||{count:0,level:b.startLevel,turn:b.turn};r.count++;`,`const prior=p.records[dungeonIds[b.id]],stage=endgameStage(b.id);let r=prior||{count:0,level:b.startLevel,turn:b.turn};if(!prior&&stage?.type==='tower'&&stage.boss&&endgameTowerReward(stage.mode,stage.last))r.towerDropV1=true;r.count++;`);
}
export function applyTowerDrop(out){
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const mappings=[['core/endgame.js','core/endgame-tower-drop-20261227-v1.js',patchTowerEndgame],['core/battle.js','core/battle-tower-drop-20261227-v1.js',patchTowerBattle]];
 for(const [src,dest,fn] of mappings){let code=fn(read(src));put(dest,code)}
 let version;
 for(const file of ['index.html','notice-check-20261225-v3.html']){
  let html=read(file);
  for(const [src,dest] of mappings){const re=new RegExp('src="'+src.replaceAll('.','\\.')+'\\?v=[a-f0-9]+"','g'),matches=html.match(re);if(matches?.length!==1)throw Error('Tower asset mismatch: '+file+' '+src);html=replace(html,matches[0],'src="'+dest+'?v='+hash(read(dest)).slice(0,12)+'"')}
  if(!version)version=hash(html).slice(0,16);html=html.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');put(file,html)
 }
 put('release-version.json',JSON.stringify({version})+'\n');
}
