// Numbers come from the actual learned spell, the current caster and their tuning.
function giftaleArtSummary(c,ch){
 const q=c.strength,sp=c.special||{},pct=Number(((sp.rate||0)*100).toFixed(1))+'%';
 switch(c.effect){
  case 'heal': return '自分のHP＋'+Math.round(30*ch.power/100*q);
  case 'cure': return 'HP＋'+Math.round(40*ch.power/100*q);
  case 'mana': return '自分のMP＋'+Math.round(ch.mp*.15*q);
  case 'supply': return 'MP＋'+Math.round(ch.mp*.15*q);
  case 'regen': return '毎ターン HP＋'+Math.round(12*ch.power/100*q);
  case 'manaregen': return '毎ターン MP＋'+Math.round(ch.mp*.05*q);
  case 'guard': return '被ダメージ−'+pct;
  case 'shield': return '障壁・自分なら最大'+Math.round(ch.hp*.15*q)+'軽減';
  case 'wall': return '耐久'+Math.max(1,Math.round(ch.hp*.4*q))+'の壁を設置';
  case 'reflect': return '一撃を防ぎ'+pct+'反射';
  case 'nullify': return pct+'の確率で無効';
  case 'evade': return '回避率 '+pct;
  case 'push': return '敵を最大'+sp.distance+'マス押す';
  case 'pull': return '敵を最大'+sp.distance+'マス引く';
  case 'dash': return '敵や味方を移す';
  case 'boost': return '与ダメージ＋'+pct;
  case 'weak': return '敵の攻撃力−'+pct;
  case 'break': return '敵の被ダメージ＋'+pct;
  case 'blind': return '敵の攻撃失敗率 '+pct;
  case 'root': return '敵の移動を封じる';
  case 'seal': return '敵の特殊能力を封じる';
  case 'clean': return '味方の状態異常を消す';
  case 'block': return '敵の回復を止める';
  default: return '';
 }
}
function giftaleArtTimed(c){
 return !['heal','cure','mana','supply','push','pull','dash','clean'].includes(c.effect);
}
function giftaleArtDetail(c,ch,compact){
 const lines=[giftaleArtSummary(c,ch)];
 if(!compact&&(c.effect==='cure'||c.effect==='supply')){
  lines[0]=giftaleLinkTarget(c.form,c.includeCaster)+'の'+lines[0];
 }
 if(c.effect==='dash')lines[0]='範囲内の敵や味方を、1体ずつ範囲内の空きマスへ移す';
 if(c.effect==='nullify')lines[0]=lines[0].replace('無効','攻撃・毒・火傷のダメージを無効化');
 if(c.effect==='seal')lines[0]+='（通常攻撃と移動は可能）';
 if(c.effect==='push'||c.effect==='pull')lines.push((c.form==='area'?'指定したマス':'自分')+(c.effect==='push'?'から離れる向き':'に近づく向き'));
 if(giftaleArtTimed(c))lines.push('持続 '+c.duration+'ターン');
 if(c.hpCost)lines.push('最大HPを'+c.hpCost+'消費');
 return compact?'<br>'+lines.join('<br>'):'<p>'+lines.join(' / ')+'</p>';
}
function giftaleCardFace(s,c,ch,title){
 const glyph=giftaleIcons.chip(s.core)+learnIcon(s)+'<strong>'+esc(title)+'</strong>';
 if(!c)return glyph+'<small>発動不可</small>';
 const price=c.hpCost?'最大HP '+c.hpCost+' 消費':'MP '+c.mp;
 const shape=typeof s.shape==='number'?['単点','直線','四角','ひし形','十字','','扇形','リング'][s.shape]:learnShapeNames[s.shape];
 const line1=c.attack?(s.reach==='melee'?'近接単点':s.reach==='ranged'?'遠距離単点':shape)+' / 射程 '+c.range:giftaleArtSummary(c,ch);
 const line2=c.attack?'威力 '+c.damage+' / '+price:c.hpCost?price:(giftaleArtTimed(c)?c.duration+'ターン / ':c.range?'射程 '+c.range+' / ':'')+price;
 const ward=c.core==='crystal'?'<span class="gt-ward-note">範囲内の味方に障壁<wbr>('+c.duration+'ターン)</span>':'';
 return glyph+'<small>'+esc(line1)+'<br>'+esc(line2)+ward+'</small>';
}
function giftaleBattleButton(s,c,id,i){
 const ch=battleChar(),off=!c||c.mp>b.mp||b.busy||!canPayHP(ch,b,c);
 return '<button type="button" class="battle-spell gt-card" style="--gt-glow:'+giftaleIcons.color(s.core)+'" aria-pressed="'+(b.selected===id)+'" '+(off?'disabled ':'')+'onclick="pickGrid('+i+')">'+giftaleCardFace(s,c,ch,s.name)+'</button>';
}
function giftaleDeckCard(s,c,ch){
 return '<div class="battle-spell gt-card" style="--gt-glow:'+giftaleIcons.color(s.core)+'">'+giftaleCardFace(s,c,ch,learnName(s,ch.learning))+'</div>';
}
function giftaleShieldAim(ch,spell,c,cells){
 if(!cells.length)return '効果範囲内の味方に障壁。射程内のマスを指定';
 const targets=learningShieldTargets(ch,b,spell,c,cells);
 if(!targets.length){
  const hint=spell.form==='emission'?'放出は範囲内の仲間だけが対象':c.tiles===1?'自分か味方を狙うと付与':'自分か味方を範囲に入れると付与';
  return '<b class="ef-shield-off">障壁の付与なし</b>　'+hint;
 }
 const caps=targets.map(v=>'<b class="ef-shield-cap">'+esc(v.name)+'</b>');
 return '障壁 '+c.duration+'ターン　'+caps.join(' / ');
}
function giftaleAimCaption(s){
 const ch=battleChar(),{s:spell,c,cells}=learningBattlePreview(ch,b,s.id);
 let detail='';
 if(c.effect==='shield'){
  if(!b.busy){
   detail=giftaleShieldAim(ch,spell,c,cells);
   detail=c.tiles>1&&b.party?.length>1?'<span class="ef-shield-aim">'+detail+'</span>':'<br>'+detail;
  }
 }else if(c.attack)detail=learnRecovery(c,ch,true);
 else if(c.effect==='wall')detail='<br>壁はキャラのいない空きマスに設置';
 else if(c.effect==='dash')detail='<br>範囲内の敵や味方を選んで、空きマスへ移す';
 else if(c.effect==='push'||c.effect==='pull')detail='<br>'+(spell.form==='area'?'指定したマス':'自分')+(c.effect==='push'?'から離れる向きに押す':'の方へ引き寄せる');
 else if(c.effect==='nullify')detail='<br>対象は攻撃・毒・火傷のダメージ';
 else if(c.effect==='manaregen')detail='<br>'+c.duration+'ターン継続';
 const range=c.range?'射程 '+c.range:'自分中心';
 return giftaleIcons.chip(s.core)+' '+esc(s.name)+' · '+range+' · '+learnShapeNames[spell.shape]+c.tiles+'マス'+(detail?'<span class="gt-aim-detail">'+detail+'</span>':'');
}
function giftaleLearnedStats(s,ch){
 const c=learningPerformance(ch.learning,s,ch);
 const rows=[c.attack?'威力 '+c.damage:giftaleArtSummary(c,ch)];
 if(c.core==='crystal')rows.push('範囲内の味方に障壁 '+c.duration+'ターン'+(s.form==='emission'?'（自分は対象外）':'（自分なら最大'+Math.round(ch.hp*.15*c.strength)+'軽減）'));
 if(c.core==='ice')rows.push('凍結 '+Number((c.special.chance*100).toFixed(1))+'%');
 if(!c.attack&&giftaleArtTimed(c))rows.push(c.duration+'ターン');
 if(c.range)rows.push('射程 '+c.range);
 if(c.tiles>1)rows.push(learnShapeNames[s.shape]+c.tiles+'マス');
 rows.push(c.hpCost?'最大HP '+c.hpCost+' 消費':'MP '+c.mp);
 return rows;
}
