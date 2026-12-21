function giftaleHosted(){return false /* isolated redesign: no network features */}
function giftaleBetaProduction(){return false}
function giftaleBetaAccepted(){try{return localStorage.getItem('giftale-beta-terms-v2')==='accepted'}catch{return false}}
function giftaleBetaTrackingAllowed(){return giftaleHosted()&&(!giftaleBetaProduction()||giftaleBetaAccepted())}
function giftaleBetaGate(next){
 if(!giftaleBetaProduction()||giftaleBetaAccepted())return true;
 if(document.querySelector('.giftale-beta-consent'))return false;
 let d=document.createElement('dialog');d.className='guide-dialog giftale-beta-consent';d.innerHTML='<h2 style="color:#79551f">Giftale βテスト版</h2><p>現在は無料のテスト版です。仕様変更・不具合・セーブの変更やリセットが発生する場合があります。</p><p>セーブ・プレイ状況・魔法使用状況・エラー件数・任意の不具合報告を、運営と品質改善のため記録します。同意後は、流入元の分類・参照元サイトのドメイン名（URLのパスや検索語句は含めない）・最終画面・操作の到達段階も記録します。ゲーム開始前に匿名認証IDを発行する場合があります。Google連携は任意です。</p><p><a href="beta-info.html" target="_blank" rel="noopener">利用規約・プライバシーポリシー</a></p><button class="primary" style="color:#35291b!important;-webkit-text-fill-color:#35291b!important;background:#e8d09a!important;border-color:#b99a60!important" data-accept>規約を確認し、同意して続ける</button><button data-close>閉じる</button>';
 d.querySelector('[data-accept]').onclick=()=>{try{localStorage.setItem('giftale-beta-terms-v2','accepted')}catch{alert('端末の保存設定を確認してください');return}d.close();if(next)next()};
 d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();return false
}
function giftaleBetaInfoLink(){return !giftaleHosted()?'<div class="giftale-beta-footer"><strong>新開発版・端末内保存</strong><a href="beta-info.html" target="_blank" rel="noopener">検証版の利用について</a></div>':giftaleHosted()?'<div class="giftale-beta-footer"><strong>βテスト版・無料</strong><a href="beta-info.html" target="_blank" rel="noopener">利用規約・プライバシーポリシー</a><button type="button" onclick="giftaleGAPreferences()">アクセス解析設定</button></div>':''}

// Official X: optional links and consent-gated analytics. No follow verification.
const giftaleOfficialXHandle='GiftaleGames';
const giftaleOfficialXPlaces=['home','chapter1','story'];
const giftaleOfficialXSent=new Set();
let giftaleOfficialXObserver=null;
function giftaleOfficialXUrl(){return 'https://x.com/'+giftaleOfficialXHandle}
function giftaleOfficialXTrack(place,action){
 if(!giftaleOfficialXPlaces.includes(place)||!['view','click'].includes(action))return false;
 if(action==='click')giftaleOfficialXTrack(place,'view');
 const key='official_x_'+place+'_'+action;
 if(giftaleOfficialXSent.has(key))return true;
 if(window.giftaleGAEvent?.(key)===true){giftaleOfficialXSent.add(key);return true}
 return false
}
function giftaleOfficialXLink(place,label='公式Xを見る',preview=false){
 if(!giftaleOfficialXPlaces.includes(place))return '';
 return '<a class="giftale-official-x-link" href="'+giftaleOfficialXUrl()+'" target="_blank" rel="noopener noreferrer" '+(preview?'':'data-official-x="'+place+'" onclick="giftaleOfficialXTrack(\''+place+'\',\'click\')"')+'><span aria-hidden="true">𝕏</span> '+esc(label)+' <span aria-hidden="true">↗</span></a>'
}
function giftaleOfficialXWatch(){
 giftaleOfficialXObserver?.disconnect();giftaleOfficialXObserver=null;
 const nodes=document.querySelectorAll('[data-official-x]');if(!nodes.length||!('IntersectionObserver' in window))return;
 giftaleOfficialXObserver=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.isIntersecting&&entry.intersectionRatio>=.5&&entry.target.isConnected){
   if(giftaleOfficialXTrack(entry.target.dataset.officialX,'view'))giftaleOfficialXObserver?.unobserve(entry.target)
  }
 },{threshold:.5});
 nodes.forEach(el=>giftaleOfficialXObserver.observe(el))
}
window.addEventListener('giftale-ga-consent-change',giftaleOfficialXWatch);
function giftaleOfficialXHome(){
 return '<section class="giftale-official-x-home"><div><strong>Giftale 公式X</strong><small>アップデートや開発のお知らせ</small></div>'+giftaleOfficialXLink('home')+'</section>'
}
function giftaleOfficialXPromptEligible(){
 return (!giftaleHosted()||giftaleBetaTrackingAllowed())&&!giftaleRestorePending()&&!giftaleResetting&&!accountSave.officialXPromptV1&&!!p.records?.[dungeonIds[2]]&&!p.records?.['world-tree']
}
function giftaleOfficialXPromptCheck(){
 if(screen!=='home'||!giftaleOfficialXPromptEligible()||guideQueue.some(x=>x[1]?.officialXPrompt&&x[1].owner===accountSave))return;
 queueGuide('冒険を楽しんでいただけていますか？',{officialXPrompt:true,owner:accountSave})
}
function giftaleOfficialXPromptPreview(){
 if(MVP_DEBUG&&!giftaleBetaProduction())queueGuide('冒険を楽しんでいただけていますか？',{officialXPrompt:true,owner:accountSave,preview:true})
}
function giftaleOfficialXPromptDialog(d,body){
 if(body.owner!==accountSave||(!body.preview&&!giftaleOfficialXPromptEligible())){showNextGuide();return}
 d.className='guide-dialog giftale-official-x-dialog';
 d.innerHTML='<div class="giftale-official-x-emblem" aria-hidden="true">𝕏</div><h2>冒険を楽しんでいただけていますか？</h2><p>Giftaleは現在、個人で開発を続けています。</p><p>公式Xでは、新コンテンツやアップデート情報をお届けしています。フォローして応援いただけると、開発の励みになります！</p>'+giftaleOfficialXLink('chapter1','公式Xを見る',!!body.preview)+'<button type="button" data-x-dismiss>今はしない</button>';
 d.querySelector('[data-x-dismiss]').onclick=()=>d.close();
 d.querySelector('.giftale-official-x-link').addEventListener('click',()=>setTimeout(()=>{if(d.open)d.close()},0));
 d.addEventListener('close',()=>{d.remove();guideOpen=false;giftaleOfficialXWatch();showNextGuide()});
 document.body.append(d);guideOpen=true;d.showModal();
 if(!body.preview){accountSave.officialXPromptV1=true;save()}
 giftaleOfficialXWatch()
}

// v153: explicit, user-initiated sharing and bounded release feedback. GA4 is separately opt-in via ga4.js.
function giftaleShareUrl(){return ''}
function giftaleAchievementTheme(card){
 if(card.kind==='milestone'&&card.name==='物語クリア')return 'story';
 if(card.kind==='title'&&(card.titleId==='bond-story'||/^(?:始まり|はじまり)の[3３三4４四]人$/.test(card.name)))return 'party';
 return '';
}
function giftaleAchievementNested(markup,x,y,w,h){
 let m=markup.match(/<svg\b[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>/);return m?'<svg x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" viewBox="'+m[1]+'" shape-rendering="crispEdges">'+m[2]+'</svg>':'';
}
function giftaleMilestoneArt(card){
 if(card.aura===24)return giftaleAuraPreview(true);
 let id=card.dungeonId,stage=Number.isInteger(id)?endgameStage(id):null;
 let tower=stage?.type==='tower'||/^(ソロ塔|共闘塔)/.test(card.name);
 let gold='#e8d09a',frame='<circle cx="160" cy="150" r="122" fill="#b99a60" fill-opacity=".12" stroke="'+gold+'" stroke-width="3"/>';
 let art='';
 if(tower){
 let floor=stage?.last||Number(card.name.match(/(\d+)F/)?.[1])||10,party=stage?.mode==='party'||card.name.startsWith('共闘塔');
 art='<g fill="#4b5364" stroke="'+gold+'" stroke-width="4" stroke-linejoin="round"><path d="M94 225L105 79H91V48H111V64H130V48H150V64H170V48H190V64H209V48H229V79H215L226 225Z"/><path d="M145 225V185Q160 163 175 185V225M145 100H175V132H145Z"/><path d="M90 225H230"/></g>';
 let members=[playerAvatar(),...(party?roster().slice(0,2).map(c=>c.appearance||avatarData(c.seed)):[])];let w=members.length===1?95:70;art+=members.map((a,i)=>giftaleAchievementNested(avatarSVG(a),160-members.length*w/2+i*w,190,w,105)).join('');
 let count=floor>=100?5:floor>=50?3:floor>=20?2:1;for(let i=0;i<count;i++)art+='<circle cx="'+(160+(i-(count-1)/2)*22)+'" cy="25" r="6" fill="'+gold+'"/>';
 }else{
 let boss=stage?.boss&&typeof stage.boss==='string'?stage.boss:Number.isInteger(id)?D[id]?.[2]?.at(-1)?.[0]?.[0]:null;
 if(!boss)return '';art=giftaleAchievementNested(monsterArt(boss),38,30,244,244);
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320">'+frame+art+'</svg>';
}
function giftaleTitleArt(card){
 let id=card.titleId||'',style=id.match(/(?:^|-)(single|area|balanced|heavy|control|heal|guard|support|efficient|finish|position)(?:-|$)/)?.[1]||'';
 let paths={single:'M160 65V255M65 160H255M160 105A55 55 0 1 0 160 215A55 55 0 1 0 160 105',area:'M160 75V245M75 160H245M100 100L220 220M220 100L100 220',balanced:'M160 70V240M85 115H235M85 115L55 190H115ZM235 115L205 190H265ZM120 240H200',heavy:'M95 220L210 105M175 70L245 140L215 170L145 100Z',control:'M80 100H240M80 160H240M80 220H240M120 80V120M200 140V180M140 200V240',heal:'M135 80H185V135H240V185H185V240H135V185H80V135H135Z',guard:'M160 65L230 95V165Q220 220 160 250Q100 220 90 165V95Z',support:'M160 65L180 140L255 160L180 180L160 255L140 180L65 160L140 140Z',efficient:'M175 65L100 175H155L145 255L225 135H170Z',finish:'M85 240L220 105M185 70L250 135M65 220L100 255',position:'M65 160H255M65 160L100 125M65 160L100 195M255 160L220 125M255 160L220 195'};
 const mark=typeof titleEntry==='function'&&titleEntry(id)?.style;
 paths.melee='M90 75L210 195M215 150L160 205M190 180L237 227M90 75L98 121L177 199M90 75L136 83L210 160';
 paths.ranged=paths.single;
 paths.emission='M72 160H248L197 112M248 160L197 208M135 129L75 91M135 191L75 229';
 paths.aura='M160 88A72 72 0 1 0 161 88ZM160 124L172 148L196 160L172 172L160 196L148 172L124 160L148 148Z';
 paths.arts=paths.support;paths.sweep=paths.area;
 let d=paths[mark||style]||'M160 75L230 105V170Q220 225 160 250Q100 225 90 170V105ZM160 110L175 145L215 150L185 175L195 215L160 195L125 215L135 175L105 150L145 145Z';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320" fill="none" stroke="#e8d09a" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><circle cx="160" cy="160" r="135" fill="#b99a60" fill-opacity=".12" stroke-width="3"/><path d="'+d+'"/></svg>';
}
function giftaleAchievementArt(card){
 let theme=giftaleAchievementTheme(card);
 if(!theme&&card.kind==='milestone')return giftaleMilestoneArt(card);
 if(!theme&&card.kind==='title')return giftaleTitleArt(card);
 if(theme==='story')return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs><radialGradient id="storySun"><stop stop-color="#fff7d4"/><stop offset="1" stop-color="#d8a84e" stop-opacity=".05"/></radialGradient></defs><circle cx="160" cy="125" r="118" fill="url(#storySun)"/><circle cx="160" cy="125" r="98" fill="none" stroke="#f5d68a" stroke-width="2"/><path d="M15 273 Q160 235 305 273 M40 284 Q160 254 280 284" fill="none" stroke="#d8b56a" stroke-width="3"/><path d="M160 268 Q148 203 160 125 M160 210 L90 147 M160 183 L229 120 M160 150 L125 74 M160 150 L190 67 M160 225 L245 178" fill="none" stroke="#eac778" stroke-width="12" stroke-linecap="round"/><g fill="#f5d68a" stroke="#fff0ba" stroke-width="2"><circle cx="88" cy="136" r="34"/><circle cx="122" cy="79" r="38"/><circle cx="190" cy="75" r="38"/><circle cx="229" cy="125" r="36"/><circle cx="244" cy="177" r="25"/><circle cx="160" cy="125" r="42"/></g><path d="M160 20 L166 35 L181 41 L166 47 L160 62 L154 47 L139 41 L154 35Z" fill="#fff8df"/></svg>';
 if(theme==='party'){
 let members=[playerAvatar(),...roster().slice(0,2).map(c=>c.appearance||avatarData(c.seed))];
 let art=members.map((a,i)=>avatarSVG(a).replace(/<svg\b[^>]*>/, '<svg x="'+(160-members.length*44+i*88)+'" y="'+(i===(members.length-1)/2?77:94)+'" width="88" height="122" viewBox="-5 -5 58 66" shape-rendering="crispEdges">')).join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><circle cx="160" cy="145" r="120" fill="#e8d5a0" opacity=".10"/><circle cx="160" cy="145" r="111" fill="none" stroke="#e8d5a0" stroke-width="2"/><path d="M18 235 Q160 270 302 235 M42 250 Q160 282 278 250" fill="none" stroke="#e8d5a0" stroke-width="2"/>'+art+'<path d="M160 30 L166 44 L180 50 L166 56 L160 70 L154 56 L140 50 L154 44Z" fill="#e8d5a0"/></svg>';
 }
 return '';
}
function giftaleSharePayload(title,card,art){
 // Sharing exports one portrait. Keep the newly earned glow on it.
 if(card.kind==='milestone'&&card.aura===24)art=avatarSVG({...playerAvatar(),aura:24});
 let achievementTheme=giftaleAchievementTheme(card); art=achievementTheme?giftaleAchievementArt(card):art;
 return {title:String(title),name:String(card.name||''),sub:String(card.sub||''),description:String(card.description||''),owner:String(card.owner||''),achievementTheme,art:art||'',text:[title,card.name,card.sub,'#Giftale #ギフテイル','検証版',giftaleShareUrl()].filter(Boolean).join('\n')};
}
async function giftaleShareSvgImage(markup,width=320,height=320){
 let parsed=new DOMParser().parseFromString(markup,'text/html'),svg=parsed.querySelector('svg');
 if(!svg)return Promise.resolve(null);
 svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.setAttribute('width',width);svg.setAttribute('height',height);
 svg.style.removeProperty('width');svg.style.removeProperty('height');svg.style.removeProperty('max-width');
 if(svg.classList.contains('giftale-fx-art')){let c=svg.style.getPropertyValue('--art-color')||'#e6d3a3';svg.setAttribute('color',c);svg.setAttribute('stroke',c)}
 // SVGs drawn from a data URL cannot fetch external PNGs. Embed only the
 // local monster assets that actually occur in this share card.
 for(const image of svg.querySelectorAll('image[href]')){
  const file=image.getAttribute('href');
  if(!/^media\/monsters\/[a-z0-9_]+\.png$/.test(file))continue;
  try{
   // The trial has connect-src 'none'. Load the sprite as a same-origin
   // image, keeping that policy intact even when sharing the achievement.
   const sprite=new Image();
   sprite.src=file;
   await sprite.decode();
   const tile=document.createElement('canvas');
   tile.width=sprite.naturalWidth;
   tile.height=sprite.naturalHeight;
   tile.getContext('2d').drawImage(sprite,0,0);
   image.setAttribute('href',tile.toDataURL('image/png'));
  }catch{return null}
 }
 let source=new XMLSerializer().serializeToString(svg);
 return new Promise(resolve=>{let img=new Image();img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source)});
}
async function giftaleSharePng(data){
 if(data.mage)return giftaleMagePng(data);
 let canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1080;let c=canvas.getContext('2d');if(!c)throw Error('canvas unavailable');
 let colors=getComputedStyle(document.body),theme=(key,fallback)=>({story:{'--page':'#25283d','--surface':'#55452e','--ink':'#fff8e8','--accent':'#f5d68a','--muted':'#f4e5c2','--panel-border':'#b99758'},party:{'--page':'#163b36','--surface':'#284e40','--ink':'#fff8e8','--accent':'#e8d5a0','--muted':'#d4e5d8','--panel-border':'#a79b6b'}}[data.achievementTheme]?.[key]||colors.getPropertyValue(key).trim()||fallback),ink=theme('--ink','#f7f0df'),accent=theme('--accent','#e9d2a1'),muted=theme('--muted','#cbd9ec');let grad=c.createLinearGradient(0,0,1080,1080);grad.addColorStop(0,theme('--page','#161c30'));grad.addColorStop(1,theme('--surface','#35465b'));c.fillStyle=grad;c.fillRect(0,0,1080,1080);c.strokeStyle=accent;c.lineWidth=3;c.strokeRect(38,38,1004,1004);c.strokeStyle=theme('--panel-border','#c4aa75');c.strokeRect(50,50,980,980);c.textAlign='center';c.fillStyle=accent;c.font='bold 76px Georgia,serif';c.fillText('Giftale',540,145);c.font='32px sans-serif';c.fillText(data.title,540,214,900);
 let img=await giftaleShareSvgImage(data.art);if(img)c.drawImage(img,380,245,320,320);else{c.fillStyle=accent;c.font='156px serif';c.fillText('✦',540,475)}
 c.fillStyle=ink;c.font='bold 56px sans-serif';c.fillText(data.name,540,640,900);c.font='32px sans-serif';c.fillStyle=muted;c.fillText(data.sub,540,705,900);c.fillText(data.owner,540,758,900);
 c.font='28px sans-serif';let lines=[],line='';for(let ch of Array.from(data.description).slice(0,100)){if(c.measureText(line+ch).width>860){lines.push(line);line=''}line+=ch}if(line)lines.push(line);lines.slice(0,3).forEach((l,i)=>c.fillText(l,540,811+i*36));c.fillStyle=accent;c.fillText('自分の才能を見つける旅。',540,968,900);c.font='24px sans-serif';c.fillText('Giftale  /  #ギフテイル',540,1009);
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('image unavailable')),'image/png'));
}
// Use the native file share sheet for image posts; X Web Intent is text-only.
function giftaleFileShareSupported(nav,file){
 try{return !!file&&typeof nav.share==='function'&&typeof nav.canShare==='function'&&nav.canShare({files:[file]})}catch{return false}
}
function giftaleShareFileData(data,file){return {files:[file],text:data.text}}

function giftaleShareOpen(data){
 let d=document.createElement('dialog');d.className='guide-dialog giftale-share-dialog';d.innerHTML='<h2 style="color:var(--ink,#f0e4c9)">冒険の記録を共有</h2><p class="muted">投稿は自動では行われません。画像と公開用テキストを確認してから共有できます。</p><div class="giftale-share-preview">画像を準備中…</div><button class="primary" style="color:#35291b!important;-webkit-text-fill-color:#35291b!important;background:#e8d09a!important;border-color:#b99a60!important" data-native disabled>画像付きでSNS共有（Xなど）</button><p class="muted" data-share-help role="status">画像を準備しています。</p><button data-save disabled>画像を保存</button><button data-x>Xで投稿文を開く（画像は手動添付）</button><button data-copy>投稿文をコピー</button><button data-close>閉じる</button>';
 giftaleBindShare(d,data);
}
function giftaleBindShare(d,data){
 let preview=d.querySelector('.giftale-share-preview'),native=d.querySelector('[data-native]'),download=d.querySelector('[data-save]'),help=d.querySelector('[data-share-help]'),url='',file=null;
 d.querySelector('[data-x]').onclick=()=>window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(data.text),'_blank','noopener,noreferrer');
 d.querySelector('[data-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(data.text);d.querySelector('[data-copy]').textContent='コピーしました'}catch{prompt('投稿文をコピーしてください',data.text)}};
 d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>{if(url)URL.revokeObjectURL(url);d.remove()});document.body.append(d);d.showModal();
 giftaleSharePng(data).then(blob=>{if(!d.open)return;url=URL.createObjectURL(blob);let img=document.createElement('img');img.src=url;img.alt=data.name+'の共有カード';preview.replaceChildren(img);file=new File([blob],'giftale-card.png',{type:'image/png'});download.disabled=false;native.disabled=!giftaleFileShareSupported(navigator,file);if(data.mage)native.hidden=native.disabled;help.textContent=native.disabled?'このブラウザでは画像共有に非対応です。画像を保存し、Xの投稿画面で添付してください。':'共有先の一覧でXを選択してください。Xが投稿文を受け取らない場合は、投稿文をコピーして貼り付けてください。';const mobile=/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);const canPhotoShare=mobile&&giftaleFileShareSupported(navigator,file);
 if(data.mage){
  help.textContent=native.disabled?'Xの投稿画面で、保存した画像を添付してください。':'共有先に投稿文が渡らないときは、コピーして貼り付けてください。';
  if(native.disabled)download.classList.add('mage-primary');
 }
 download.textContent=mobile?'写真に保存':'画像を保存';download.onclick=async()=>{if(canPhotoShare){try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')help.textContent='画像を長押しして写真に保存してください。'}return}if(mobile){help.textContent='上の画像を長押しして「写真に保存」または「画像を保存」を選択してください。';return}let a=document.createElement('a');a.href=url;a.download=file.name;a.click()};native.onclick=async()=>{try{await navigator.share(giftaleShareFileData(data,file))}catch(e){if(e.name!=='AbortError')help.textContent='画像共有ができませんでした。画像保存とXの投稿文を開く機能をご利用ください。'}}}).catch(()=>{preview.textContent='画像を生成できませんでした。投稿文は共有できます。';help.textContent='投稿文コピーまたはXの投稿画面をご利用ください。'});
}
function giftaleInitialShare(){let spell=p.learning.spells[0],a=spell&&learnDef(spell);if(a)giftaleShareOpen(giftaleSharePayload('最初に目覚めた魔法',{name:learnName(spell),sub:a.name+'属性',description:'自分の才能を見つける旅が始まる。'},giftaleFxSvg(a.id)))}
function giftaleProfileShare(){
 let names=Object.entries(p.achievementStats?.styleV1?.byCore||{}).sort((a,b)=>(b[1].casts||0)-(a[1].casts||0)).slice(0,3).map(([k])=>[...learningAttributes,...learningArts].find(a=>a.id===k)?.name).filter(Boolean);
 let title=titleName(p)||'冒険者',solo=p.soloTowerBest||0,party=0;
 for(let [id,v] of endgameStages)if(v.type==='tower'&&v.mode==='party'&&p.records?.[dungeonIds[id]])party=Math.max(party,v.last);
 giftaleShareOpen(giftaleSharePayload('冒険者プロフィール',{name:giftalePlayerName(p.avatarName),sub:'Lv.'+p.level+' / '+title,description:'ソロ塔 '+solo+'F・共闘塔 '+party+'F'+(names.length?' / 愛用魔法：'+names.join('・'):'' )},avatarSVG(playerAvatar())));
}
function giftaleMilestoneCard(id,first){
 if(!first)return null;let stage=endgameStage(id);
 if(stage?.type==='tower'&&stage.last%10===0)return {kind:'milestone',dungeonId:id,name:(stage.mode==='solo'?'ソロ塔':'共闘塔')+' '+stage.last+'F踏破',sub:'初回クリア',description:'新たな階層への挑戦を乗り越えた。',rare:true};
 if(stage?.type==='raid')return {kind:'milestone',dungeonId:id,name:'高難度探索 初回クリア',sub:'強敵への挑戦',description:'仲間とともに試練を乗り越えた。',rare:true};
 // This shared chapter reward is announced once here, never in one popup per character.
 if(!stage&&dungeonIds[id]==='silver-city')return {kind:'milestone',dungeonId:id,name:'冒険者の輝き',sub:giftaleAuraIntro,description:giftaleAuraHint,aura:24,rare:true};
 if(!stage&&id<endgameStoryCount&&(id+1)%3===0)return {kind:'milestone',dungeonId:id,name:id===endgameStoryCount-1?'物語クリア':'第'+((id+1)/3)+'章クリア',sub:'初回踏破',description:'自分の才能を見つける旅は続く。',rare:true};
 return null;
}
// Feedback is stored in the existing private cloud-save channel; no account tokens, URLs or stack traces are included.
function giftaleFeedbackStore(a){let r=a.releaseFeedbackV1??={reports:[],errors:{}};r.reports??=[];r.errors??={};return r}
function giftaleFeedbackAdd(a,kind,message,context){
 let r=giftaleFeedbackStore(a);if(r.reports.length>=30)return false;
 let text=String(message||'').trim().slice(0,1000);if(!text||!['bug','idea','other'].includes(kind))return false;
 r.reports.push({kind,message:text,at:new Date().toISOString(),context});return true;
}
function giftaleReleaseError(kind){
 if(!giftaleBetaTrackingAllowed()||typeof accountSave==='undefined'||!accountSave)return;
 let r=giftaleFeedbackStore(accountSave);if(!['script','promise','cloud','resume'].includes(kind))return;
 r.errors[kind]=Math.min(100000,(r.errors[kind]||0)+1);
 // Persist on the next normal save; do not recurse from error handlers.
}
function giftaleFeedbackOpen(){
 let d=document.createElement('dialog');d.className='guide-dialog';d.innerHTML='<h2>不具合報告・要望</h2><p class="muted">この検証版では内容とゲームの画面・バージョン・レベルを端末内に保存します。運営への送信は未接続です。個人情報や認証情報は入力しないでください。</p><select aria-label="種類"><option value="bug">不具合</option><option value="idea">改善要望</option><option value="other">その他</option></select><textarea maxlength="1000" rows="5" placeholder="何が起きたか、どのような改善を希望するか"></textarea><p data-status role="status"></p><button data-send>報告を保存する</button><button data-close>閉じる</button>';
 let status=d.querySelector('[data-status]'),send=d.querySelector('[data-send]');d.querySelector('[data-close]').onclick=()=>d.close();send.onclick=async()=>{if(giftaleFlowActive||giftaleCloudConflict||giftaleResetting){status.textContent='戦闘終了・同期再開後に送信してください。';return}let message=d.querySelector('textarea').value,kind=d.querySelector('select').value;if(!giftaleFeedbackAdd(accountSave,kind,message,{screen,level:p.level,version:document.getElementById('giftale-version')?.textContent||'v160',online:navigator.onLine})){status.textContent='内容を入力してください（保存上限30件）。';return}send.disabled=true;try{save();if(giftaleCloudReady&&!giftaleCloudBusy&&!giftaleCloudConflict){clearTimeout(giftaleCloudTimer);await giftaleCloudFlush();status.textContent=giftaleCloudLastOK?'報告を送信しました。':'端末に保存しました。この検証版では送信されません。'}else status.textContent='端末に保存しました。この検証版では送信されません。'}catch{status.textContent='保存できませんでした。端末容量や通信状態を確認してください。';} };d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();
}
function giftaleReleaseInstall(){if(!giftaleHosted())return;window.addEventListener('error',()=>giftaleReleaseError('script'));window.addEventListener('unhandledrejection',()=>giftaleReleaseError('promise'))}
function giftaleSyncStatus(){return giftaleCloudConflict?'別端末との競合':!navigator.onLine?'オフライン・端末保存':giftaleCloudBusy?'同期中':giftaleCloudReady&&giftaleCloudLastOK?'クラウド同期済み':'端末保存・同期待ち'}

function giftaleBetaRecruitText(){return '【βテスター募集】\n自分だけの才能・魔法で冒険する無料ブラウザRPG「Giftale（ギフテイル）」を個人開発中！\n魔法を使い分け、仲間と探索するターン制RPGです。\n参加希望の方はリプ・DMでお知らせください！\n#Giftale #個人開発 #ゲーム制作'}
function giftaleBetaRecruitOpen(){
 if(!MVP_DEBUG||screen!=='debug')return;
 let d=document.createElement('dialog');d.className='guide-dialog giftale-beta-dialog';d.innerHTML='<h2>βテスター募集投稿</h2><p class="muted">スクリーンショットを写真から最大4枚選択。個人情報や開発者情報が写っていないか確認してください。</p><label>スクリーンショット<input data-images type="file" accept="image/*" multiple></label><div class="beta-image-grid" data-preview></div><label>投稿文<textarea rows="9" data-text></textarea></label><p data-status class="muted" role="status"></p><button class="primary" style="color:#35291b!important;-webkit-text-fill-color:#35291b!important;background:#e8d09a!important;border-color:#b99a60!important" data-share disabled>画像付きでSNS共有（Xなど）</button><button data-copy>投稿文をコピー</button><button data-x>Xで投稿文を開く（手動で画像添付）</button><button data-close>閉じる</button>';
 let files=[],urls=[],input=d.querySelector('[data-images]'),preview=d.querySelector('[data-preview]'),area=d.querySelector('[data-text]'),status=d.querySelector('[data-status]'),share=d.querySelector('[data-share]');
 area.value=giftaleBetaRecruitText();
 function clear(){for(let url of urls)URL.revokeObjectURL(url);urls=[];preview.replaceChildren()}
 input.onchange=()=>{clear();files=Array.from(input.files||[]).filter(f=>f.type.startsWith('image/')).slice(0,4);for(let f of files){let url=URL.createObjectURL(f);urls.push(url);let img=document.createElement('img');img.src=url;img.alt=f.name;preview.append(img)}let supported=false;try{supported=!!files.length&&!!navigator.share&&!!navigator.canShare?.({files})}catch{}share.disabled=!supported;status.textContent=!files.length?'画像を選択してください。':supported?files.length+'枚選択済み。共有先でXを選択してください。':'画像を共有できない環境です。投稿文を開き、Xで写真を添付してください。'};
 share.onclick=async()=>{if(!MVP_DEBUG||!files.length)return;try{await navigator.share({files,text:area.value})}catch(e){if(e.name!=='AbortError')status.textContent='共有できませんでした。Xで画像を手動添付してください。'}};
 d.querySelector('[data-copy]').onclick=async()=>{if(!MVP_DEBUG)return;try{await navigator.clipboard.writeText(area.value);status.textContent='投稿文をコピーしました。'}catch{area.select();status.textContent='選択した投稿文をコピーしてください。'}};
 d.querySelector('[data-x]').onclick=()=>{if(MVP_DEBUG)window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(area.value),'_blank','noopener,noreferrer')};
 d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>{clear();d.remove()});document.body.append(d);d.showModal();
}
