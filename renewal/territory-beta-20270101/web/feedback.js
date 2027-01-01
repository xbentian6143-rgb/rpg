/* Territory beta feedback is independent of adventure save, combat and billing. */
(()=>{'use strict';
const MAX_TEXT=1000,MAX_IMAGES=2,MAX_INPUT=12*1024*1024,MAX_JPEG=450000;
const categories=new Set(['bug','idea','balance','other']);
let dialog=null;
const identity=()=>{try{return giftaleCloudClient&&giftaleCloudReady&&giftaleCloudUser&&accountSave?.activeCharacterId?{client:giftaleCloudClient,user:giftaleCloudUser,character:String(accountSave.activeCharacterId)}:null}catch{return null}};
const same=(a,b)=>!!a&&!!b&&a.client===b.client&&a.user===b.user&&a.character===b.character;
async function jpeg(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>MAX_INPUT)throw Error('JPEG・PNG・WebP（1枚12MB以下）の画像を選んでください。');
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();await new Promise((ok,no)=>{image.onload=ok;image.onerror=()=>no(Error('画像を読み込めませんでした。'));image.src=url});
  if(!image.naturalWidth||!image.naturalHeight)throw Error('画像を読み込めませんでした。');
  const canvas=document.createElement('canvas');let limit=1400;
  for(let step=0;step<5;step++){
   const scale=Math.min(1,limit/Math.max(image.naturalWidth,image.naturalHeight));
   canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.82,.68,.5]){
    const data=canvas.toDataURL('image/jpeg',quality);
    if(data.startsWith('data:image/jpeg;base64,')&&data.length-23<=MAX_JPEG)return data;
   }
   limit=Math.round(limit*.75);
  }
  throw Error('画像が大きすぎます。もう少し小さい画像を選んでください。');
 }finally{URL.revokeObjectURL(url)}
}
function validate(kind,message,images){
 if(!categories.has(kind)||typeof message!=='string'||Array.from(message).length>MAX_TEXT||!Array.isArray(images)||images.length>MAX_IMAGES||(!message.trim()&&!images.length))throw Error('内容または画像を入力してください（文章1000文字まで・画像2枚まで）。');
 if(images.some(x=>typeof x!=='string'||!x.startsWith('data:image/jpeg;base64,/9j/')||x.length-23>MAX_JPEG))throw Error('画像を選び直してください。');
 return {kind,message:message.trim(),image_1:images[0]?.slice(23)||null,image_2:images[1]?.slice(23)||null};
}
async function submit(start,kind,message,images,source){
 if(!same(start,identity()))throw Error('アカウントが切り替わりました。フォームを開き直してください。');
 const payload=validate(kind,message,images);
 const {data,error}=await start.client.auth.getUser();
 if(error||!data?.user?.id||data.user.id!==start.user||!same(start,identity()))throw Error('アカウントの同期を確認してから送信してください。');
 // The database derives user_id and timestamp from the authenticated request.
 const r=await start.client.from('giftale_territory_feedback').insert({...payload,character_id:start.character,source:source==='live'?'live':'waiting'});
 if(r.error){if(r.error.code==='23505')throw Error('1分に1件まで送信できます。少し待ってからお試しください。');throw Error('送信できませんでした。入力内容は残っています。通信状態を確認して再試行してください。')}
}
function open(source='waiting'){
 if(dialog?.open)return;
 const start=identity(),d=document.createElement('dialog');dialog=d;d.className='guide-dialog tw-feedback-dialog';
 d.innerHTML='<h2>領地戦β フィードバック</h2><p class="muted">不具合や遊びにくい点、バランス調整・改善案をお聞かせください。冒険者アカウントと一緒に運営へ送信されます。</p><form><label>種類<select name="kind" aria-label="種類"><option value="bug">不具合</option><option value="balance">ゲームバランス</option><option value="idea">改善要望</option><option value="other">その他</option></select></label><label>内容<textarea name="message" rows="5" maxlength="1000" placeholder="気になったことを教えてください"></textarea></label><label>画像（任意・2枚まで）<input type="file" name="images" accept="image/jpeg,image/png,image/webp" multiple></label><div data-preview class="tw-feedback-preview"></div><button type="button" data-clear hidden>画像を取り除く</button><p class="muted">個人情報・認証情報が写っていないか確認してください。</p><p role="status" data-status aria-live="polite"></p><button type="submit" data-send class="primary">送信する</button><button type="button" data-close>閉じる</button></form>';
 const form=d.querySelector('form'),kind=form.elements.kind,area=form.elements.message,input=form.elements.images,preview=d.querySelector('[data-preview]'),status=d.querySelector('[data-status]'),send=d.querySelector('[data-send]'),clear=d.querySelector('[data-clear]'),close=d.querySelector('[data-close]');
 let images=[],processing=false,sending=false,sent=false,selection=0;
 const update=()=>{send.disabled=!start||processing||sending||sent||(!area.value.trim()&&!images.length);input.disabled=sending||sent;area.disabled=sending||sent;kind.disabled=sending||sent;clear.disabled=sending||sent;close.disabled=sending;clear.hidden=!images.length};
 function showImages(){preview.replaceChildren();for(const [i,src] of images.entries()){const img=document.createElement('img');img.src=src;img.alt='添付画像 '+(i+1);preview.append(img)}}
 clear.onclick=()=>{selection++;images=[];input.value='';processing=false;status.textContent='';showImages();update()};
 input.onchange=async()=>{const token=++selection,files=Array.from(input.files||[]);images=[];showImages();if(files.length>MAX_IMAGES){input.value='';status.textContent='画像は2枚まで選択できます。';processing=false;update();return}processing=true;status.textContent='画像を準備中…';update();try{const result=[];for(const f of files)result.push(await jpeg(f));if(token!==selection||!d.open)return;images=result;showImages();status.textContent=images.length?images.length+'枚添付しました。':''}catch(e){if(token!==selection||!d.open)return;input.value='';status.textContent=e.message}finally{if(token===selection){processing=false;update()}}};
 area.oninput=update;
 form.addEventListener('submit',async e=>{e.preventDefault();if(send.disabled||sending||sent)return;sending=true;status.textContent='送信中…';update();try{await submit(start,kind.value,area.value,images,source);sent=true;images=[];showImages();input.value='';status.textContent='送信しました。ご協力ありがとうございます！';send.textContent='送信済み';close.textContent='閉じる'}catch(e){status.textContent=e.message||'送信できませんでした。再試行してください。'}finally{sending=false;update()}});
 close.onclick=()=>{if(!sending)d.close()};d.addEventListener('cancel',e=>{if(sending)e.preventDefault()});d.addEventListener('close',()=>{selection++;images=[];d.remove();if(dialog===d)dialog=null});
 document.body.append(d);d.showModal();if(!start)status.textContent='アカウントのクラウド同期が完了してから送信してください。';update();
}
window.GiftaleTerritoryFeedback=Object.freeze({open});
})();
