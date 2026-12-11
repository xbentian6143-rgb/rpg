function resolveEnemyAction(p,b,e,awardKill,random=Math.random){if(!e.hp){return false}if(e.effects?.freeze||e.effects?.paralyze&&random()<.3){b.log.unshift(e.name+' は行動不能');return false}let pending=e.warning,charged=e.chargeTarget!=null;delete e.chargeTarget;if(pending){delete e.warning;}if(!pending&&!charged&&(dist(e,b.pos)>(e.range||1)||!clearRay(b,e,b.pos))){if(!e.effects?.root&&(!e.effects?.slow||b.turn%2===0)){let opts=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:e.x+dx,y:e.y+dy})).filter(v=>!battleBlocked(b,v.x,v.y)&&!battleOccupied(b,v.x,v.y)).sort((a,c)=>dist(a,b.pos)-dist(c,b.pos));let wall=b.fields.find(f=>f.kind==='wall'&&dist(e,f)===1&&dist(f,b.pos)<dist(e,b.pos));if(wall&&(!opts.length||dist(opts[0],b.pos)>=dist(e,b.pos))){wall.hp-=e.atk;b.log.unshift(e.name+' が壁を攻撃');if(wall.hp<=0)b.fields=b.fields.filter(f=>f!==wall)}else if(opts.length){e.x=opts[0].x;e.y=opts[0].y}}return false}let seq=[[1],[0,1],[0,0,1],[.4,1],[.4,0,1]][e.pattern],mult=pending?(e.warningPower||1.8):charged?1.5:seq[e.turn++%seq.length];if(e.boss&&!pending&&mult===0){let pos={...b.pos};e.warning=Array.from({length:49},(_,i)=>({x:i%7,y:Math.floor(i/7)})).filter(v=>(b.id>=12?Math.abs(v.x-pos.x)<=2&&Math.abs(v.y-pos.y)<=2:dist(v,pos)<=1));e.warningDelay=b.id>=12?2:1;e.warningPower=b.id>=12?2.5:1.8;b.log.unshift(e.name+' が大技を溜めた！ 赤いマスから離れよう');return true}if(!pending&&!charged&&mult===0){e.chargeTarget=b.actor??0;b.log.unshift(combatEnemy(b,e)+'は'+combatActor(b)+'を狙って力を溜めた');return true}let d=Math.round(e.atk*mult*100/Math.max(100,p.defense||100)*(1-Math.min(.7,.25*(e.effects?.weak?.q||0)))*(1-Math.min(.8,.25*(b.effects?.guard?.q||0))));if(charged&&(dist(e,b.pos)>(e.range||1)+2||!clearRay(b,e,b.pos)))d=0;if(pending&&(!pending.some(v=>v.x===b.pos.x&&v.y===b.pos.y)||!clearRay(b,e,b.pos)))d=0;if(e.effects?.freeze||e.effects?.paralyze&&random()<.3||e.effects?.blind&&random()<Math.min(.8,.3*e.effects.blind.q)||b.effects?.evade&&random()<.3)d=0;if(d&&b.effects?.nullify){d=0;delete b.effects.nullify}if(d&&b.effects?.shield){d=Math.max(0,d-Math.round(p.hp*.15*b.effects.shield.q));delete b.effects.shield;}if(d&&b.effects?.reflect){let rd=Math.min(e.hp,Math.round(d*Math.min(.8,.25*b.effects.reflect.q)));e.hp-=rd;if(!e.hp){awardKill(e)}}b.hp=Math.max(0,b.hp-d);let message=e.effects?.freeze?e.name+' は凍結して動けない':d?combatEnemy(b,e)+'の'+(pending?'予告攻撃':charged?'溜め攻撃':'通常攻撃')+'：'+combatActor(b)+'に'+d+'ダメージ':pending?e.name+' の大技を回避・防御した':mult?e.name+' の攻撃は無効化された':e.name+' は力を溜めた';b.log.unshift(message);b.fx={kind:mult||pending?'enemy':'charge',source:{x:e.x,y:e.y},cells:pending||[{...b.pos}],impacts:mult||pending?[{...b.pos,damage:d}]:[],enemy:d?b.enemies.indexOf(e)+1:0,damage:d,message};return true}

const enemySpecials={'幻影の魔王':['paralyze'],'終焉の魔王':['regen'],'魔導兵':['burn'],'石像兵':['push'],'影蜘蛛':['poison'],'月光鳥':['heal'],'忘却の王':['regen'],'星界兵':['paralyze'],'虚空竜':['burn'],'星界の巨人':['push'],'虚空の守護竜':['regen'],'境界の魔王':['regen','push']};
function* enemyActionFlow(p,b,e,awardKill,random=Math.random){
 if(!e.hp)return;
 const abilities=enemySpecials[e.name]||[], show=(message,cells,impacts=[])=>{b.log.unshift(message);b.fx={kind:'enemy',source:{x:e.x,y:e.y},cells,impacts,message}};
 b.fx=null;
 if(abilities.includes('regen')&&!e.effects?.block&&!e.effects?.seal&&e.hp<e.max){let gain=Math.min(e.max-e.hp,Math.round(e.max*.03));e.hp+=gain;show(e.name+'：自己再生 HP +'+gain,[{x:e.x,y:e.y}],[{x:e.x,y:e.y,damage:'+'+gain}]);yield 420}
 if(e.effects?.freeze||e.effects?.paralyze&&random()<.3){show(e.name+' は行動不能',[{x:e.x,y:e.y}]);yield 350;return}
 if(abilities.includes('heal')){let t=b.enemies.filter(t=>t!==e&&t.hp&&t.hp/t.max<=.7&&!t.effects?.block&&dist(e,t)<=3&&clearRay(b,e,t)).sort((a,c)=>a.hp/a.max-c.hp/c.max)[0];if(t){let gain=Math.min(t.max-t.hp,Math.round(t.max*.1));t.hp+=gain;show(e.name+'：治癒 → '+t.name+' HP +'+gain,[{x:t.x,y:t.y}],[{x:t.x,y:t.y,damage:'+'+gain}]);yield 550;return}}
 let hadWarning=!!e.warning;
 show(combatEnemy(b,e)+'の行動',[]);yield 200;
 if(!hadWarning&&e.chargeTarget==null&&(dist(e,b.pos)>(e.range||1)||!clearRay(b,e,b.pos))){
 let base=/スライム|ゴーレム|石像兵|魔導兵|星界兵/.test(e.name)?1:/狼|蜘蛛|鳥/.test(e.name)?3:2;
 let opts=moveReach(b,e,moveLimit(base,e.effects)).sort((a,c)=>dist(a,b.pos)-dist(c,b.pos)||a.steps-c.steps);
 let best=opts.find(v=>dist(v,b.pos)<dist(e,b.pos));
 if(best){for(let v of best.path){e.x=v.x;e.y=v.y;show(combatEnemy(b,e)+'が移動',[v]);yield 350}}
 else{let wall=b.fields.find(f=>f.kind==='wall'&&dist(e,f)===1);if(wall){wall.hp-=e.atk;if(wall.hp<=0)b.fields=b.fields.filter(f=>f!==wall);show(combatEnemy(b,e)+'が壁を攻撃',[wall]);yield 600;return}}
 if(dist(e,b.pos)>(e.range||1)||!clearRay(b,e,b.pos))return;
 }
 if(e.warning&&e.warningDelay>1){e.warningDelay--;show(combatEnemy(b,e)+'は大技を準備中',e.warning);yield 500;return}
 show(combatEnemy(b,e)+'の攻撃準備',e.warning||[{...b.pos}]);yield 400;
 b.fx=null;
 if(!resolveEnemyAction(p,b,e,awardKill,random))return;
 if(!b.fx)show(b.log[0]||e.name+' が力を溜めた',[]);
 yield 950;
 if(!b.hp||!b.fx?.damage)return;
 for(let k of abilities){let chance={poison:.5,burn:.5,paralyze:.2}[k];if(chance&&random()<chance){b.effects??={};b.effects[k]={n:k==='poison'?3:k==='burn'?2:1,q:1,enemyInflicted:true};show(e.name+'：'+({poison:'毒',burn:'火傷',paralyze:'麻痺'}[k])+' を付与',[{...b.pos}]);yield 400}
 if(k==='push'){let x=b.pos.x+Math.sign(b.pos.x-e.x),y=b.pos.y+Math.sign(b.pos.y-e.y);if(!battleBlocked(b,x,y)&&!battleOccupied(b,x,y)){b.pos={x,y};show(e.name+'：押し出し',[{x,y}]);yield 400}}}
}
function* enemyPlayerStatus(p,b){for(let k of ['poison','burn'])if(b.hp&&b.effects?.[k]){let d=Math.max(1,Math.round(p.hp*(k==='poison'?.05:.03)));b.hp=Math.max(0,b.hp-d);let message=(k==='poison'?'毒':'火傷')+'：'+d+' ダメージ';b.log.unshift(message);b.fx={kind:'enemy',cells:[{...b.pos}],impacts:[{...b.pos,damage:d}],message};yield 400}}
