/* Deterministic battle/replay shared between browser and server. */
(function(root,factory){const api=factory(typeof module==='object'?require('./engine.js'):root.GiftaleSpar);if(typeof module==='object')module.exports=api;else root.GiftaleSparReplay=api})(globalThis,function(E){
'use strict';
function random(seed){let state=seed>>>0;const fn=()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296};fn.state=()=>state;return fn}
function initial(a,b,seed){return E.start(a,b,{random:random(seed),timeRuleVersion:a?.timeRuleVersion===1?1:0})}
function restore(cp){return {...JSON.parse(JSON.stringify(cp.battle)),random:random(cp.rng)}}
function checkpoint(b){const {random,...battle}=b;return {battle,rng:random.state()}}
function auto(b){let n=0;while(!b.result&&b.turn===1){if(++n>25)throw Error('enemy loop');const actor=E.enemyReady(b)[0];if(!actor)throw Error('missing enemy');if(!E.ai(b)&&!E.pass(b,actor.id,actor.pos))throw Error('invalid AI')}}
const tile=p=>p&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<7&&p.y>=0&&p.y<7;
function apply(b,a){auto(b);if(b.result||b.turn!==0)throw Error('battle already ended');if(a?.kind==='surrender'){E.surrender(b);return}if(!/^0-[012]$/.test(a?.id||''))throw Error('invalid actor');let ok=false;if(a.kind==='cast'&&tile(a.pos)&&tile(a.aim)&&Number.isInteger(a.index)&&a.index>=0&&a.index<6)ok=E.cast(b,a.id,a.pos,a.index,a.aim,a.teleportPlan);else if(a.kind==='pass'&&tile(a.pos))ok=E.pass(b,a.id,a.pos);else if(['rest','mana'].includes(a.kind))ok=E.natural(b,a.id,a.kind);if(!ok)throw Error('invalid action');auto(b)}
function verify(match,actions){if(!Array.isArray(actions)||actions.length>3000||actions.length<match.actions.length||actions.length-match.actions.length>12)throw Error('invalid replay length');for(let i=0;i<match.actions.length;i++)if(!sameAction(actions[i],match.actions[i]))throw Error('replay prefix mismatch');const b=match.checkpoint?restore(match.checkpoint):initial(match.party_a,match.party_b,match.seed);auto(b);for(let i=match.actions.length;i<actions.length;i++)apply(b,actions[i]);return {checkpoint:checkpoint(b),result:b.result,uses:b.units.filter(u=>u.team===0).map(u=>u.used)}}
function sameTeleport(a,b){if(a===undefined||b===undefined)return a===b;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)||Array.isArray(b))return false;return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&tile(a[k])&&tile(b[k])&&Object.keys(a[k]).length===2&&Object.keys(b[k]).length===2&&a[k].x===b[k].x&&a[k].y===b[k].y)}
function sameAction(a,b){return a?.kind===b?.kind&&a.id===b.id&&a.index===b.index&&a.pos?.x===b.pos?.x&&a.pos?.y===b.pos?.y&&a.aim?.x===b.aim?.x&&a.aim?.y===b.aim?.y&&sameTeleport(a.teleportPlan,b.teleportPlan)}
function syncSignature(cp){
 const b=cp.battle, canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 const units=b.units.map(({portrait,...u})=>u);
 return JSON.stringify(canonical({rng:cp.rng,units,walls:b.walls,fields:b.fields,round:b.round,turn:b.turn,first:b.first,actions:b.actions,result:b.result,turnHistory:b.turnHistory,timeRuleVersion:b.timeRuleVersion,timeSlots:b.timeSlots}));
}
return {random,initial,restore,checkpoint,apply,auto,verify,sameAction,syncSignature};
});
