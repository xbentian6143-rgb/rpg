import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Public campaign identifiers only, never raw URLs, click IDs, or search terms.
// The same parser is embedded in the funnel and GA4 to avoid mismatched labels.
export function parseXAttribution(search, hash='') {
 const empty={utm_source:null,utm_medium:null,utm_campaign:null,utm_content:null,utm_id:null};
 if(hash)return empty;
 const p=new URLSearchParams(search);
 const allowed=new Set(['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','twclid','v']);
 if([...p.keys()].some(k=>!allowed.has(k))||[...allowed].some(k=>p.getAll(k).length>1))return empty;
 const source=(p.get('utm_source')||'').toLowerCase();
 const medium=(p.get('utm_medium')||'').toLowerCase();
 if(!['x','twitter'].includes(source)||!['cpc','paid_social','paid-social','paid','social','organic','organic_social','organic-social','referral','link'].includes(medium))return empty;
 const label=k=>{const v=p.get(k);return v&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(v)?v:null};
 const date=p.get('v');
 if(date!==null&&!/^20\d{6}$/.test(date))return empty;
 const campaign=label('utm_campaign'),explicitContent=label('utm_content'),content=explicitContent||(date?'date-'+date:null),id=label('utm_id');
 if((p.has('utm_campaign')&&!campaign)||(p.has('utm_content')&&!explicitContent)||(p.has('utm_id')&&!id)||!(campaign||content||id))return empty;
 return {utm_source:'x',utm_medium:medium,utm_campaign:campaign,utm_content:content,utm_id:id};
}
// Only a tab-scoped, consented acquisition snapshot; no URL, token or account ID.
export function readFirstTouch(storage, now=Date.now()) {
 try {
  const row=JSON.parse(storage.getItem('giftale-v2-first-touch-v1')||'null');
  if(!row||!Number.isFinite(row.at)||now-row.at<0||now-row.at>7200000)return null;
  if(!['x','google','other_search','social','campaign','other','direct'].includes(row.source))return null;
  const host=row.referrer_host;
  if(host!==null&&(typeof host!=='string'||host.length>253||!/^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host)))return null;
  const params=new URLSearchParams();
  for(const k of ['utm_source','utm_medium','utm_campaign','utm_content','utm_id'])if(row[k]!==null){if(typeof row[k]!=='string')return null;params.set(k,row[k])}
  const a=parseXAttribution(params.toString());
  if([...params].length&&(!a.utm_source||row.source!=='x'||Object.keys(a).some(k=>a[k]!==row[k])))return null;
  return {at:row.at,source:row.source,referrer_host:host,...a};
 }catch{return null}
}
export function writeFirstTouch(storage, entry) {
 try { if(!readFirstTouch(storage))storage.setItem('giftale-v2-first-touch-v1',JSON.stringify(entry));return true }catch{return false}
}
export function isGoogleAuthHost(host) {
 return typeof host==='string'&&/(^|\.)accounts\.google\.com$/.test(host);
}
export function applyXAdAttribution(out) {
 const edit=(path,transform)=>{const f=join(out,path);writeFileSync(f,transform(readFileSync(f,'utf8')))};
 const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Missing expected attribution source: '+a);return s.replace(a,b)};
 const parser=[parseXAttribution,readFirstTouch,writeFirstTouch,isGoogleAuthHost].map(f=>f.toString()).join('\n');
 edit('core/funnel.js',s=>{
  s=replace(s,"if(raw==='google'||","if(isGoogleAuthHost(host)&&!raw)return 'other';\n if(raw==='google'||");
  s=replace(s,'const giftaleFunnelSourceAtEntry=giftaleFunnelSource(location.search,document.referrer);\nconst giftaleFunnelHostAtEntry=giftaleFunnelReferrerHost(document.referrer);',parser+`\nconst giftaleFunnelEntry=(()=>{const current={at:Date.now(),source:giftaleFunnelSource(location.search,document.referrer),referrer_host:giftaleFunnelReferrerHost(document.referrer),...parseXAttribution(location.search,location.hash)};try{if(giftaleHosted()&&giftaleBetaAccepted())return readFirstTouch(sessionStorage)||current}catch{}return current})();
let giftaleFunnelEntrySaved=false;\nfunction giftaleFunnelPreserveEntry(){try{if(!giftaleFunnelEntrySaved&&giftaleHosted()&&giftaleBetaAccepted())writeFirstTouch(sessionStorage,giftaleFunnelEntry)}catch{}}
function giftaleFunnelForgetEntry(){giftaleFunnelEntrySaved=true;try{const stored=readFirstTouch(sessionStorage);if(stored&&stored.at===giftaleFunnelEntry.at)sessionStorage.removeItem('giftale-v2-first-touch-v1')}catch{}}
const {at:giftaleFunnelEntryTime,source:giftaleFunnelSourceAtEntry,referrer_host:giftaleFunnelHostAtEntry,...giftaleFunnelAdAtEntry}=giftaleFunnelEntry;`);
  s=replace(s,"const point=giftaleFunnelPoint(","giftaleFunnelPreserveEntry();\n const point=giftaleFunnelPoint(");
  s=replace(s,"if(q.error)throw q.error;\n  giftaleFunnelLast=","if(q.error)throw q.error;\n  giftaleFunnelForgetEntry();\n  giftaleFunnelLast=");
  return replace(s,'referrer_host:giftaleFunnelHostAtEntry,stages_seen:', 'referrer_host:giftaleFunnelHostAtEntry,...giftaleFunnelAdAtEntry,stages_seen:');
 });
 edit('game.js',s=>replace(s,'giftaleSetAuthFlow(flow);giftaleRestoreGate();','giftaleFunnelPreserveEntry();giftaleSetAuthFlow(flow);giftaleRestoreGate();'));
 edit('core/ga4.js',s=>{
  s=replace(s,"'utm_term','utm_id']);","'utm_term','utm_id','twclid','v']);");
  s=replace(s,"&&!u.hash&&[...u.searchParams.keys()].every(k=>allowedQuery.has(k))","&&!u.hash&&(!u.searchParams.has('v')||/^20\\d{6}$/.test(u.searchParams.get('v')))&&[...u.searchParams.keys()].every(k=>allowedQuery.has(k))");
  s=replace(s,'function pageLocation(){',parser+"\nconst firstTouch=(()=>{try{return PROD&&localStorage.getItem('giftale-v2-consent-v1')==='accepted'?readFirstTouch(sessionStorage):null}catch{return null}})();\nfunction pageLocation(){");
  s=replace(s,"const u=new URL(document.referrer);return /^https?:$/.test(u.protocol)?u.origin+'/':''","if(firstTouch)return firstTouch.referrer_host&&!isGoogleAuthHost(firstTouch.referrer_host)?'https://'+firstTouch.referrer_host+'/':'';const u=new URL(document.referrer);return /^https?:$/.test(u.protocol)&&!isGoogleAuthHost(u.hostname)?u.origin+'/':''");
  return replace(s,"return u.href}","const attribution=firstTouch||parseXAttribution(src.search,src.hash);if(attribution.utm_source){for(const [k,v] of Object.entries(attribution).filter(([k])=>k.startsWith('utm_'))){if(v!==null)u.searchParams.set(k,v);else u.searchParams.delete(k)}}return u.href}");
 });
}
