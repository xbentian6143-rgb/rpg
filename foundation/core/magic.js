function attrParts(s){let fusion=s.attrs.filter(x=>Number.isInteger(x)&&x>=0&&x<5);return {fusion,k:s.core||[...fusion].sort().join('')}}
const talentCost=t=>t<=50?2-t/50:1-(t-50)/100;
const instant=['heal','mana','clean','dash','push','pull','swap','pierce','freeze','nullify','shield'];
const binary=['clean','dash','swap','freeze','seal','root','nullify','slow'];
const spellKey=s=>JSON.stringify([attrKey(s),s.f,s.effect||'',s.mods||[0,0,0,0,0],roleOf(s),shapeOf(s),rangeOf(s)]);
const attrKey=s=>s.core||attrParts(s).k;
function evaluateMagic(p,s,n=1,res=1){if(s.legacy)return {message:'旧仕様の魔法：再研究が必要'};let {fusion,k}=attrParts(s),art=artFor(k),t=p.t[k],attack=!art,e=art?art[0]:innate[k]||'',m=s.mods||[0,0,0,0,0],r=rangeOf(s),sh=shapeOf(s),N=offsets(s).length,baseN=offsets({...s,mods:[0,0,0,0,0]}).length;
if(directional(s)&&r!==1)return {message:'方向性を維持できなかった'};
if(art?(!art||!t||!guaranteed.includes(art[0])&&!p.arts.includes(art[0])):(!p.active.includes(k)||new Set(fusion).size!==fusion.length))return {message:'魔法核が共鳴しない'};
if(p.level<(art?art[3]:k.length===3?10:k.length===2?3:1)||p.level<shapeLevels[sh])return {message:'まだ解放されていない'};
if(m[0]&&binary.includes(e)&&!attack||m[4]&&(!e||instant.includes(e))||m[2]&&sh===0||m[3])return {message:'調整できない性能'};
let core=art?art[4]:[0,3,8,16][k.length],cost=Math.max(core,Math.ceil(core+(m[0]<0?3:4)*m[0]+3*m[1]+([0,2,5,3,3,3,5,4,3][sh]+(N-baseN)*(sh===6?4:2))*talentCost(t[1])+[0,0,2,5,9,14,20][r]*talentCost(t[2])+(m[4]<0?3:4)*m[4]));
if(cost>8+2*p.level)return {message:'魔法陣を維持できなかった'};
let u=p.uses[k]||0,v=p.spellUses[spellKey(s)]||0,prof=(1+.5*u/(u+50))*(1+.5*v/(v+50)),pow=[.2,.4,.6,.8,1,1.3,1.6,1.9,2.2][m[0]+4],strength=(.5+t[0]/100)*pow*prof*N**-.35,base=attack?[0,40,65,100][k.length]*strength:0,mp=Math.max(1,Math.round((art?art[5]:[0,12,20,32][k.length])*(1.3-.006*t[3])*[.4,.55,.7,.85,1,1.4,1.8,2.2,2.6][m[0]+4]*[2.6,2.2,1.8,1.4,1,.75,.56,.42,.32][m[1]+4]*Math.sqrt(N)*Math.max(.6,1+.2*m[4])));
let hpCost=0;if(art&&['mana','manaregen'].includes(e)){mp=0;hpCost=Math.max(1,Math.ceil(p.hp*.20*(1.3-.006*t[3])*[.4,.55,.7,.85,1,1.4,1.8,2.2,2.6][m[0]+4]*[2.6,2.2,1.8,1.4,1,.75,.56,.42,.32][m[1]+4]*Math.sqrt(N)*Math.max(.6,1+.2*m[4])))}
return {k,area:N>1,base,d:Math.round(base*p.power/100*res),mp,hpCost,u,e,strength,duration:Math.max(1,3+m[4]),cost}}

