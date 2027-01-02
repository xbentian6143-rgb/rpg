/* Neutral fallback garrisons: fixed talent/deck profiles, generated at the
   configured NPC level. No player data, equipment or proficiency copied. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.GiftaleTerritoryNPC=api})(globalThis,function(){
'use strict';
const ELEMENTS=['fire','water','wind','earth','thunder'];
const PREFIX={fire:'フレイム',water:'アクア',wind:'ゲイル',earth:'ストーン',thunder:'サンダー'};
const ROLES=[
 {name:'守備隊長',growth:[.35,.15,.28,.22],talent:[52,40,35,48],forms:['melee','ranged']},
 {name:'守備魔導士',growth:[.18,.34,.32,.16],talent:[48,46,56,50],forms:['ranged','area']},
 {name:'守備騎士',growth:[.32,.18,.18,.32],talent:[45,53,35,46],forms:['melee','emission']}
];
const TRIPLES=[[0,1,2],[1,2,3],[2,3,4],[3,4,0],[4,0,1],[0,2,4],[1,3,0],[2,4,1],[3,0,2],[4,1,3]];
// Each preset is immutable: archetype, one element, rolls, and fixed spell forms.
const PRESETS=Object.freeze(TRIPLES.map((elements,i)=>Object.freeze(elements.map((e,j)=>{
 const role=ROLES[j],variation=((i*7+j*3)%9)-4;
 return Object.freeze({element:ELEMENTS[e],name:role.name,growth:Object.freeze([...role.growth]),talents:Object.freeze(role.talent.map((v,k)=>v+(k%2? -variation:variation))),forms:Object.freeze([...role.forms]),avatarSeed:100000+100*i+j});
}))));
function minLevel(parties){const levels=parties.map(p=>Number(p?.level)).filter(v=>Number.isFinite(v)&&v>=1);return levels.length?Math.floor(Math.min(...levels)):1}
function presetIndex(seed,fort){let hash=Number(seed)>>>0;for(const ch of String(fort)){hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0}return hash%PRESETS.length}
function spell(profile,form,level,power,idx){
 const [strengthTalent,areaTalent,rangeTalent,efficiency]=profile.talents;
 // Giftale baseline: one basic core at 40 power / 12 MP, 100 base
 // stats, modest fixed talents, no growth through proficiency.
 const formData={melee:{form:'basic',shape:'point',range:1,tiles:1,reach:'melee',suffix:'ランス',balance:1.35},ranged:{form:'basic',shape:'point',range:3,tiles:1,reach:'ranged',suffix:'ショット',balance:.85},longRange:{form:'basic',shape:'point',range:4,tiles:1,reach:'ranged',suffix:'ロングショット',balance:.68},area:{form:'area',shape:'cross',range:3,tiles:5,reach:null,suffix:'バースト',balance:1},emission:{form:'emission',shape:'line',range:1,tiles:2,reach:null,suffix:'ウェーブ',balance:1}};
 const f=formData[form],rank=Math.min(3,Math.floor((level-1)/15)),strength=(.5+strengthTalent/100)*(1+.22*rank)/f.tiles**.20;
 const range=f.range===3?Math.max(2,Math.min(4,2+Math.floor(rangeTalent/40))):f.range;
 return {id:'npc-'+profile.element+'-'+idx+'-'+form,name:PREFIX[profile.element]+f.suffix,core:profile.element,form:f.form,attack:true,effect:'',range,stage:0,tiles:f.tiles,duration:1,strength,damage:Math.max(1,Math.round(40*strength*power/100*f.balance)),mp:Math.max(1,Math.round(12*(1.3-.006*efficiency)*(1+.15*rank)*Math.sqrt(f.tiles))),hpCost:0,special:{strength},shape:f.shape,reach:f.reach,target:'enemy',uses:0,spellUses:0};
}
function create({seed,fort,name,level,portrait,longRange=0}){
 level=Math.max(1,Math.floor(Number(level)||1));const index=presetIndex(seed,fort),profiles=PRESETS[index];
 const chars=profiles.map((p,j)=>{
  const [hp,mp,power,defense]=p.growth.map(w=>100+Math.round(12*(level-1)*w));
  const c={name:p.name,level,hp,mp,power,defense,attributes:[p.element],talents:[...p.talents],avatarSeed:p.avatarSeed,spells:[...p.forms,...(longRange===1&&j===2?['longRange']:[])].map((f,k)=>spell(p,f,level,power,k))};
  if(portrait)c.portrait=portrait(p.avatarSeed,j);return c;
 });
 return {name,guild:name,level,theme:'classic',npc:true,template:index,chars};
}
return {ELEMENTS,PRESETS,minLevel,presetIndex,create};
});
