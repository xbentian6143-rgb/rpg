import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const hash=s=>createHash('sha256').update(s).digest('hex');

// Apply only to the already-verified active notice delivery script.
export function patchPopupTracking(source){
 const swap=(a,b)=>{if(source.split(a).length!==2)throw Error('Popup tracking baseline mismatch: '+a.slice(0,100));source=source.replace(a,b)};
 swap('let poll=null;', 'let poll=null,noticeIds=[];');
 swap('shown=new Set();sending=new Set();\n document', 'shown=new Set();sending=new Set();noticeIds=[];\n document');
 swap("const task=(async()=>{const x=await call(op,arg);if(same(u,c)){",`const task=(async()=>{
  let x,ids=[];
  try{
   const r=await c.rpc('giftale_notice_popup',{op:'summary',arg:{}});
   if(!r.error&&r.data?.supported===true&&Array.isArray(r.data.notice_ids)&&r.data.notice_ids.length===Number(r.data.unread)){
    x=r.data;ids=x.notice_ids.slice();
   }
  }catch{}
  if(!x)x=await call(op,arg);
  if(same(u,c)){
   noticeIds=ids;`);
 swap("function button(text,primary,fn)",`// No notice is marked read by these requests. Never block the player's action.
async function recordPopup(u,c,ids,pid,op){
 if(!pid||!ids.length||!same(u,c))return;
 for(let i=0;i<ids.length;i+=100){
  if(!same(u,c))return;
  try{
   const r=await c.rpc('giftale_notice_popup',{op,arg:{notice_ids:ids.slice(i,i+100),popup_id:pid}});
   if(r.error)console.warn('notice popup telemetry',r.error.message);
  }catch(e){console.warn('notice popup telemetry',e)}
 }
}
function button(text,primary,fn)`);
 swap("const u=owner,c=client;const d=document.createElement('dialog');",`const u=owner,c=client,ids=noticeIds.slice();
  let pid=null;try{pid=crypto.randomUUID()}catch{}
  const d=document.createElement('dialog');`);
 swap("button('お知らせを確認する',true,()=>{d.close();if(same(u,c))void storeOpen('inbox')}),button('あとで',false,()=>d.close())",`button('お知らせを確認する',true,()=>{if(d.open&&same(u,c))void recordPopup(u,c,ids,pid,'open');d.close();if(same(u,c))void storeOpen('inbox')}),button('あとで',false,()=>{if(d.open&&same(u,c))void recordPopup(u,c,ids,pid,'dismiss');d.close()})`);
 swap("requestAnimationFrame(()=>void impression('popup',d))",`requestAnimationFrame(()=>{if(d.open&&same(u,c)&&inView(d))void recordPopup(u,c,ids,pid,'shown');void impression('popup',d)})`);
 return source;
}

export function applyNoticePopupTracking(out){
 const src='core/notice-delivery-20261226-v1-home-20261228-v1.js',dest='core/notice-popup-tracking-20261228-v1.js';
 const read=f=>readFileSync(join(out,f),'utf8'),put=(f,s)=>writeFileSync(join(out,f),s);
 const code=patchPopupTracking(read(src));put(dest,code);
 let version;
 for(const f of ['index.html','notice-check-20261225-v3.html']){
  let h=read(f);const re=new RegExp(src.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\?v=[a-f0-9]+','g');
  if(h.match(re)?.length!==1)throw Error('Popup tracking script reference mismatch '+f);
  h=h.replace(re,dest+'?v='+hash(code).slice(0,12));
  if(!version)version=hash(h).slice(0,16);
  h=h.replace(/(<meta name="giftale-release-version" content=")[a-f0-9]+"/,'$1'+version+'"');
  put(f,h);
 }
 put('release-version.json',JSON.stringify({version})+'\n');
}
