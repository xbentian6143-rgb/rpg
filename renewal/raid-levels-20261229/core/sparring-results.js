/* Shared two-outcome sparring record, including idempotent legacy migration. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.GiftaleSparResults=api})(globalThis,function(){
'use strict';
const outcome=result=>result==='win'?'win':['loss','surrender','draw'].includes(result)?'loss':null;
const count=n=>Math.max(0,Math.trunc(Number(n)||0));
function addTotal(totals,name,result){const type=outcome(result);if(!type)return;const t=totals[name]??={win:0,loss:0};t[type]++}
function normalize(data){
 if(!data.matchTotals){data.matchTotals={};for(const h of data.history)addTotal(data.matchTotals,h.name,h.result)}
 else for(const [name,t] of Object.entries(data.matchTotals))if('surrender' in t||'draw' in t)data.matchTotals[name]={win:count(t.win),loss:count(t.loss)+count(t.surrender)+count(t.draw)};
 for(const h of data.history){const type=outcome(h.result);if(type&&type!==h.result){h.reason??=h.result;h.result=type}}
 return data;
}
function record(data,name,result,xp,gp){const type=outcome(result);if(!type)return false;normalize(data);addTotal(data.matchTotals,name,type);data.history.unshift({name,result:type,xp,gp,...(type!==result?{reason:result}:{})});data.history=data.history.slice(0,200);return true}
// Incoming snapshots are supplied by the shared match server in the challenger's
// perspective. Invert each result exactly once for the defending party. Null is
// deliberately different from a valid empty snapshot (no received matches).
function summarize(snapshot,defending=false){
 if(!snapshot||typeof snapshot!=='object'||(!snapshot.matchTotals&&!Array.isArray(snapshot.history)))return null;
 const all=Object.create(null),history=Array.isArray(snapshot.history)?snapshot.history:[];
 const perspective=result=>{const type=outcome(result);return defending&&type?type==='win'?'loss':'win':type};
 if(snapshot.matchTotals&&typeof snapshot.matchTotals==='object'){
  for(const [name,t] of Object.entries(snapshot.matchTotals)){
   const w=count(t?.win),l=count(t?.loss)+count(t?.surrender)+count(t?.draw);
   all[name]={win:defending?l:w,loss:defending?w:l};
  }
 }else for(const h of history){const type=perspective(h.result);if(!type)continue;const t=all[h.name]??={win:0,loss:0};t[type]++}
 const rivals=Object.entries(all).map(([name,t])=>({name,...t,count:t.win+t.loss})).filter(r=>r.count>0).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ja'));
 const wins=rivals.reduce((a,r)=>a+r.win,0),losses=rivals.reduce((a,r)=>a+r.loss,0);
 return {wins,losses,count:wins+losses,rivals,history:history.map(h=>({...h,result:perspective(h.result)})).filter(h=>h.result).slice(0,10)};
}
return {outcome,normalize,record,summarize};
});
