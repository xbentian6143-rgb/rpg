import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

// Keep the existing consented first-party funnel and its bounded stage history.
// Distinguish actual UI states, not inferred progress or individual spell names.
export function applyWorkshopFunnel(out){
 const edit=(path,fn)=>{const f=join(out,path);writeFileSync(f,fn(readFileSync(f,'utf8')))};
 const rep=(s,a,b)=>{if(!s.includes(a))throw Error('Missing workshop funnel source: '+a.slice(0,100));return s.replace(a,b)};
 edit('core/funnel.js',s=>{
  s=rep(s,"if(current==='dungeon'&&ui.resultDialog)return 'dungeon:first-result';",
   "if(current==='dungeon'&&ui.resultDialog&&!progress?.tutorialCompleteV2)return 'dungeon:first-result'+suffix(ui.resultButton);\n if(ui.talentShare)return 'book:talent-share';\n if(ui.talentResult)return 'book:talent-result'+suffix(ui.talentButton);\n if(current==='book'&&ui.improvementSaved)return 'book:improvement-saved';\n if(current==='book'&&ui.talentContinued)return 'book:talent-continued';");
  s=rep(s,"if(current==='lab'&&w?.viewed&&!w.tuned)return 'lab:first-improvement';",
   "if(current==='lab'&&w?.viewed&&!w.tuned){\n  if(ui.labState==='choice')return 'lab:improvement-choice'+suffix(ui.labButton);\n  if(ui.labState==='review')return 'lab:improvement-review'+suffix(ui.labButton);\n  if(ui.labState==='save')return 'lab:improvement-save'+suffix(ui.labButton);\n  return 'lab:first-improvement';\n }");
  s=rep(s,"function giftaleDetailCurrent(){\n try{\n const ui={};",
   "let giftaleWorkshopDetailAccount=null,giftaleWorkshopDetailState='';\nfunction giftaleWorkshopDetailMark(state){giftaleWorkshopDetailAccount=accountSave;giftaleWorkshopDetailState=state;giftaleDetailSchedule()}\nfunction giftaleDetailCurrent(){\n try{\n const ui={};\n if(giftaleWorkshopDetailAccount!==accountSave||screen!=='book'){giftaleWorkshopDetailAccount=null;giftaleWorkshopDetailState=''}\n if(screen==='book'&&p.tutorialCompleteV2){\n  const card=document.querySelector('dialog[open].mage-discovery');\n  ui.talentResult=!!card;ui.talentShare=!!card&&!!document.querySelector('dialog[open].giftale-share-dialog');\n  if(card)ui.talentButton=giftaleDetailVisibility(card.querySelector('[data-continue]'));\n  ui.improvementSaved=giftaleWorkshopDetailState==='saved';\n  ui.talentContinued=giftaleWorkshopDetailState==='continued';\n }");
  s=rep(s,"ui.resultDialog=!!document.querySelector('dialog[open] [data-result-close],dialog[open] [data-result-forward]');",
   "const resultButton=document.querySelector('dialog[open] [data-result-close],dialog[open] [data-result-forward]');\n  ui.resultDialog=!!resultButton;ui.resultButton=giftaleDetailVisibility(resultButton);");
  s=rep(s,"return giftaleDetailPoint(screen,introStep,p,b,dungeonIds,ui);",
   "if(screen==='lab'&&p.spellWorkshopV1?.viewed&&!p.spellWorkshopV1.tuned){\n  const editor=document.querySelector('.tune-editor.gt-tune-guide');\n  const saveButton=editor?.querySelector('[data-workshop-save]');\n  const choices=[...editor?.querySelectorAll('[data-workshop-choice]')||[]];\n  const active=choices.some(button=>button.getAttribute('aria-pressed')==='true');\n  if(saveButton&&choices.length){\n   if(!active||saveButton.disabled){ui.labState='choice';ui.labButton=choices.some(button=>giftaleDetailVisibility(button)==='visible')?'visible':giftaleDetailVisibility(choices[0]);}\n   else{const saveVisibility=giftaleDetailVisibility(saveButton);ui.labState=saveVisibility==='visible'?'save':'review';ui.labButton=saveVisibility==='visible'?saveVisibility:giftaleDetailVisibility(editor.querySelector('[data-tune-review]'));}\n  }\n }\n return giftaleDetailPoint(screen,introStep,p,b,dungeonIds,ui);");
  return s;
 });
 edit('game.js',s=>{
  // Candidate selection updates the DOM without a full render.
  s=rep(s,"if(saveButton)saveButton.disabled=!choice.up;\n giftalePersistResume();","if(saveButton)saveButton.disabled=!choice.up;\n giftaleDetailSchedule();\n giftalePersistResume();");
  s=rep(s,"betaTitle=giftaleFinishWorkshop();giftaleWorkshopTrack('saved');","betaTitle=giftaleFinishWorkshop();giftaleWorkshopDetailMark('saved');giftaleWorkshopTrack('saved');");
  return s;
 });
 edit('ui/mage-card.js',s=>{
  s=rep(s,"d.querySelector('[data-continue]').onclick=()=>d.close();","d.querySelector('[data-continue]').onclick=()=>{if(!giftaleReading)giftaleWorkshopDetailMark('continued');d.close()};");
  s=rep(s,"document.body.append(d);d.showModal();d.scrollTop=0;","document.body.append(d);d.showModal();d.scrollTop=0;giftaleDetailSchedule();");
  // Inner scroll must be observed: the talent card and review can exceed the viewport.
  return s;
 });
 edit('core/funnel.js',s=>s+"\n// Nested dialog/editor scrolling can expose the next tutorial action.\ndocument.addEventListener('scroll',giftaleDetailSchedule,{capture:true,passive:true});\n");
}
