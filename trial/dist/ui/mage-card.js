// The first two elements are fixed; new spells, titles and clear times don't redefine the card.
function giftaleMageCard(ch){
 const state=ch.learning,second=giftaleSecondSpell(ch);
 const first=state.spells.find(s=>s.level===1&&s.core===state.renewalPrimary);
 if(!first||!second||first.core===second.core)return null;
 const elements=[first,second].map(s=>({
  id:s.core,name:giftaleIcons.name(s.core),color:giftaleIcons.color(s.core),spell:learnName(s,state)
 }));
 const [a,b]=elements;
 const name=a.name+'×'+b.name+'の魔法使い';
 // The private test address and character/account names never go into the post.
 const text=['「'+name+'」になりました！',
  '最初の魔法は「'+a.spell+'」。',
  'ピンチで目覚めたのは「'+b.spell+'」！',
  '', 'あなたはどんな魔法使い？','#Giftale #ギフテイル'].join('\n');
 return {name,text,mage:{elements,portrait:avatarSVG(ch.avatarAppearance||playerAvatar())}};
}

// The first card is also a reading scene. Only play offers the share sheet.
// The roster and its unpublished stats never enter the image or post payload.
function giftaleMageFirstMarkup(data,state,reading){
 const [a,b]=data.mage.elements,counts=giftaleDiversityCounts();
 const icon=e=>'<span class="mage-element" style="--element:'+e.color+'">'+giftaleIcons.icon(e.id)+'</span>';
 const talents=giftaleTalentPanel(state,{hero:true,heading:false,compact:true});
 return '<section class="mage-main">'+
  '<h2 tabindex="-1" autofocus>チュートリアル完了！</h2>'+
  '<div class="mage-portrait" aria-hidden="true"><canvas></canvas>'+
   icon(a)+'<span class="mage-actor">'+data.mage.portrait+'</span>'+icon(b)+'</div>'+
  '<strong class="mage-title">'+esc(data.name)+'</strong>'+
  '<p>属性の組み合わせは<strong>'+counts.attributes.toLocaleString('ja-JP')+'通り</strong>。<br>同じ属性でも、得意な魔法は人それぞれ。</p>'+
  '</section><section class="mage-actions">'+
  (talents||'<p>「'+esc(a.spell)+'」と「'+esc(b.spell)+'」を使い分けて、得意な戦い方を見つけよう。</p>')+
  '<button data-diversity aria-haspopup="dialog">才能の組み合わせをもっと見る</button>'+
  '<button class="mage-primary" data-continue>冒険を続ける</button>'+
  (reading?'':'<button data-share-card aria-haspopup="dialog">魔法使いカードを保存・共有</button>')+
  '</section>';
}
function giftaleMageDiversity(){
 const info=document.createElement('dialog');
 giftaleDiversityPage(info,()=>info.close(),'カードに戻る');
 info.addEventListener('close',()=>info.remove(),{once:true});
 document.body.append(info);info.showModal();
}
function giftaleMageDialog(d,data,complete){
 guideOpen=true;
 d.addEventListener('close',()=>{d.remove();guideOpen=false;showNextGuide()},{once:true});
 if(!complete)return giftaleMageShareDialog(d,data);
 d.className='guide-dialog mage-dialog mage-discovery';
 d.setAttribute('aria-label',data.name);
 d.innerHTML=giftaleMageFirstMarkup(data,p.learning,giftaleReading);
 giftaleHorizon(d.querySelector('canvas'));
 d.querySelector('[data-diversity]').onclick=giftaleMageDiversity;
 d.querySelector('[data-continue]').onclick=()=>d.close();
 const share=d.querySelector('[data-share-card]');
 if(share)share.onclick=()=>giftaleMageShareDialog(document.createElement('dialog'),data);
 document.body.append(d);d.showModal();d.scrollTop=0;
}
// Secondary dialogs return to the same card. They never advance the story queue.
function giftaleMageShareDialog(d,data){
 d.className='guide-dialog giftale-share-dialog mage-dialog';
 d.setAttribute('aria-label',data.name);
 d.innerHTML='<div class="mage-main">'+
  '<h2 tabindex="-1" autofocus>わたしの魔法使いカード</h2>'+
  '<div class="giftale-share-preview" aria-live="polite">カードを描いています…</div>'+
  '</div><div class="mage-actions">'+
  '<button data-native class="mage-primary" hidden disabled>画像付きでSNS共有</button>'+
  '<div class="mage-row"><button data-save disabled>画像を保存</button><button data-x>Xで投稿文を開く</button></div>'+
  '<p data-share-help role="status">画像を準備しています。</p>'+
  '<details><summary>投稿文を確認・コピー</summary><p class="mage-copy"></p><button data-copy>投稿文をコピー</button></details>'+
  '<button data-diversity aria-haspopup="dialog">才能の組み合わせをもっと見る</button>'+
  '<button data-close>閉じる</button></div>';
 d.querySelector('.mage-copy').textContent=data.text;
 d.querySelector('[data-diversity]').onclick=giftaleMageDiversity;
 giftaleBindShare(d,data);
}

async function giftaleMagePng(data){
 const {elements,portrait}=data.mage;
 const [a,b]=elements;
 const [actor,...sprites]=await Promise.all([giftaleShareSvgImage(portrait,464,528),
  ...elements.map(e=>giftaleShareSvgImage(giftaleIcons.icon(e.id),180,180))]);
 if(!actor||sprites.some(s=>!s))throw Error('Could not draw the character or an element');
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1080;
 const c=canvas.getContext('2d'),sky=document.createElement('canvas');
 giftaleHorizon(sky);
 c.imageSmoothingEnabled=false;
 c.fillStyle='#0b172b';c.fillRect(0,0,1080,1080);
 c.drawImage(sky,-36,0,1152,648);
 const fade=c.createLinearGradient(0,0,0,655);
 fade.addColorStop(0,'#071325aa');fade.addColorStop(.44,'#08152800');
 fade.addColorStop(.76,'#07173135');fade.addColorStop(1,'#0b172b');
 c.fillStyle=fade;c.fillRect(0,0,1080,656);
 function glow(x,y,r,color,alpha){
  const halo=c.createRadialGradient(x,y,0,x,y,r);
  halo.addColorStop(0,color);halo.addColorStop(1,color+'00');
  c.save();c.globalAlpha=alpha;c.fillStyle=halo;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
 }
 const gold='#f5d999',white='#fff6df',px=(x,y,w,h,color)=>{
  c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);
 };
 function spark(x,y,r,color){
  px(x-r,y-2,2*r,4,color);px(x-2,y-r,4,2*r,color);
  if(r>=10)px(x-5,y-5,10,10,color);
 }
 // Compose the portrait in the same moonlit meadow as the first awakening.
 glow(540,399,264,'#ffd18a',.32);
 for(const [i,e] of elements.entries()){
  const side=i?1:-1,x=540+side*313,y=345;
  glow(x,y,205,e.color,.46);
  glow(x,y,98,e.color,.6);
  for(let j=0;j<36;j++){
   const t=j/35,z=1-t,u=x-side*(t*224),v=y+53+137*t-82*t*t;
   const r=j%5===0?5:2;
   const dy=Math.sin(j*3.76+i*2)*z*101;
   px(u, v+dy, r,r, j%5?e.color:white);
  }
  c.drawImage(sprites[i],x-90,y-90);
  spark(x+side*84,y-55,11,white);spark(x-side*68,y+81,7,e.color);
 }
 c.fillStyle='#030b1bbf';c.beginPath();c.ellipse(540,570,140,20,0,0,Math.PI*2);c.fill();
 c.drawImage(actor,308,92);
 // The identity, including long pairs, is drawn as one centered headline.
 c.textAlign='center';c.fillStyle=gold;c.font='bold 82px Georgia,serif';
 c.fillText('Giftale',540,131);
 const font='"Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif';
 const parts=[[a.name,96,a.color],[' × ',74,gold],[b.name,96,b.color],['の魔法使い',74,white]];
 const widths=parts.map(([s,n])=>{c.font='bold '+n+'px '+font;return c.measureText(s).width});
 const total=widths.reduce((x,y)=>x+y,0);
 c.save();c.translate(540,738);const scale=Math.min(1,947/total);c.scale(scale,scale);
 let start=-total/2;c.textAlign='left';
 parts.forEach(([s,n,color],i)=>{c.font='bold '+n+'px '+font;c.fillStyle=color;c.fillText(s,start,0);start+=widths[i]});
 c.restore();
 // Keep both actual starting spell names readable at phone size.
 c.font='500 36px '+font;c.fillStyle=gold;c.fillText('はじまりの魔法',540,848);
 for(const dir of [-1,1]){
  px(dir<0?130:714,833,236,2,'#a48c60');spark(540+dir*177,834,8,gold);
 }
 c.font='bold 49px '+font;
 elements.forEach((e,i)=>{c.fillStyle=white;c.fillText(e.spell,310+i*460,946,422)});
 // Stepped brass corners, aligned to the pixel grid.
 for(const x of [-1,1])for(const y of [-1,1]){
  c.save();c.translate(x===1?0:1080,y===1?0:1080);c.scale(x,y);
  px(30,30,510,3,'#a9905f');px(30,31,3,510,'#a9905f');
  px(30,52,25,4,gold);px(52,30,4,25,gold);spark(54,54,10,gold);
  c.restore();
 }
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('image unavailable')),'image/png'));
}
