// Stable IDs are local to a character and never reused.
function ensureSpellIds(p){let used=new Set(p.spells.map(s=>s.id).filter(Boolean));p.nextSpellId??=1;for(let s of p.spells)if(!s.id){let id;do{id='spell-'+p.nextSpellId++}while(used.has(id));s.id=id;used.add(id)}}
function spellById(p,id){return p.spells.find(s=>s.id===id)}
function migrateSpellIds(p){ensureSpellIds(p);if(p.spellIdsVersion!==1){p.deck=(p.deck||[]).map(i=>typeof i==='number'?p.spells[i]?.id:i).filter(id=>spellById(p,id));p.spellIdsVersion=1}}
