const giftaleFortPreviewAssets=/* FORT_ASSETS */{};
const giftalePreviewKinds={home:'ホーム',room:'仲間の部屋',fort:'防衛陣地'};
function giftaleThemePreviewAsset(key,kind,thumb=false){
 if(!giftaleWorldThemes.some(([k])=>k===key))return '';
 if(kind==='fort'){const file=giftaleFortPreviewAssets[key];return file?(thumb?file.replace(/\.webp$/,'-thumb.webp'):file):'';}
 if(!['home','room'].includes(kind))return '';
 return 'media/'+(kind==='home'?'hideouts':'rooms')+'/'+key+'-pixel'+(thumb?'-thumb':'')+'.webp';
}
function storeThemePreview(key,compact=false){
 key=giftaleWorldThemes.some(([k])=>k===key)?key:'classic';
 return '<span class="giftale-theme-backgrounds '+(compact?'theme-backgrounds-mini':'theme-backgrounds-full')+'" aria-label="'+esc(storeThemeName(key))+'の背景見本">'+Object.entries(giftalePreviewKinds).map(([kind,label])=>{
  const path=giftaleThemePreviewAsset(key,kind,true);
  if(!path)return '<span class="theme-background-tile theme-background-pending" aria-label="'+label+'の画像は準備中"><span>'+label+'（準備中）</span></span>';
  if(compact)return '<span class="theme-background-tile theme-background-thumbnail"><img src="'+path+'" alt="" loading="lazy"><span>'+label+'</span></span>';
  return '<button type="button" class="theme-background-tile" data-theme-preview-key="'+key+'" data-theme-preview-kind="'+kind+'" onclick="giftaleOpenThemeBackground(this.dataset.themePreviewKey,this.dataset.themePreviewKind)" aria-label="'+esc(storeThemeName(key))+'・'+label+'を拡大"><img src="'+path+'" alt="" loading="lazy"><span>'+label+'</span></button>';
 }).join('')+'</span>';
}
function giftaleOpenThemeBackground(key,kind){
 const path=giftaleThemePreviewAsset(key,kind);
 if(!path)return;
 const existing=document.querySelector('.theme-background-dialog');if(existing)existing.close();
 const d=document.createElement('dialog');
 d.className='theme-background-dialog';
 d.dataset.previewKind=kind;
 d.setAttribute('aria-label',storeThemeName(key)+'・'+giftalePreviewKinds[kind]);
 const art=document.createElement('div');art.className='theme-background-art';
 art.style.backgroundImage='url("'+path+'")';
 const btn=document.createElement('button');btn.type='button';btn.className='theme-background-close';btn.textContent='閉じる';btn.setAttribute('aria-label','背景プレビューを閉じる');btn.onclick=()=>d.close();
 const caption=document.createElement('p');caption.className='theme-background-caption';caption.textContent=storeThemeName(key)+'・'+giftalePreviewKinds[kind];
 d.append(art,caption,btn);d.addEventListener('close',()=>d.remove(),{once:true});
 document.body.append(d);d.showModal();btn.focus();
}
