import {unlinkSync} from 'node:fs';
import {join} from 'node:path';

// Storage keys are namespaced only for a fresh developer slot. Auth, cloud
// revision, backups, recovery archives and the reader bookmark all follow it.
const slotKeys=/(['"])(giftale-v2-(?:unused|save-v1|recovery-v1|auth-v1|cloud-marker|switch-auth-v1|oauth-pending-v2|oauth-restore|consent-v1|rune-claim-v1|stripe-return)|giftale-story-bookmark-1)\1/g;
export const slotStorage=js=>js.replace(slotKeys,(_,q,key)=>'v2DevKey('+q+key+q+')');
export function previewTools({release},out,put,get,replace,web){
 let html=get('index.html'),game=get('game.js'),js=get('core/release.js');
 if(release){
  // Remove both the entry point and executable reader. Do not rely on hiding UI.
  html=replace(html,/<script src="ui\/reader\.js\?[^"]+"><\/script>/,'');
  game=replace(game,/const giftaleReading=typeof location!=='undefined'&&new URLSearchParams\(location.search\)\.get\('story'\)==='1';/,'const giftaleReading=false;');
  js=replace(js,/'<a class="aw-entry read-link" href="\.\/\?story=1">物語を読む（戦闘なし）<\/a>'\+/,'');
  unlinkSync(join(out,'ui/reader.js'));
 }else{
  const helper=web('dev-slot.js');
  put('journey.html',web('journey.html'));
  put('storage/account.js',helper+'\n'+slotStorage(get('storage/account.js')));
  put('ui/reader.js',slotStorage(get('ui/reader.js')));
  put('core/store.js',slotStorage(get('core/store.js')));
  js=slotStorage(js)+ '\n'+web('dev-reset-ui.js');
  js=replace(js,"return google+'<a class=", "return google+v2DevResetButton()+'<a class=");
  html=replace(html,'<div class="header-tools">','<div class="header-tools"><span id="v2-dev-reset-header"></span>');
  html=replace(html,'</head>','<style>.v2-dev-reset{min-height:36px;color:#f9d580;border-color:#ac8d52}.v2-dev-reset-dialog label,.v2-dev-reset-dialog select{display:block;width:100%;margin:10px 0}.v2-dev-reset-dialog button{min-height:44px;margin-block:5px}</style></head>');
  html=replace(html,'giftaleAudio.updateButton()</script>','giftaleAudio.updateButton();document.getElementById("v2-dev-reset-header").innerHTML=v2DevResetButton()</script>');
  game=slotStorage(game);
  game=replace(game,"link.href='./recovery.html';","link.href=v2DevRecoveryHref();");
  game=replace(game,'href="./recovery.html" target="_blank"', 'href="'+ "'+v2DevRecoveryHref()+'" +'" target="_blank"');
  put('recovery.html',replace(slotStorage(get('recovery.html')),'<script>','<script>'+helper+'\n'));
 }
 put('core/release.js',js);put('game.js',game);put('index.html',html);
}
