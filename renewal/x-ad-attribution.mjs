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
export function applyXAdAttribution(out) {
 const edit=(path,transform)=>{const f=join(out,path);writeFileSync(f,transform(readFileSync(f,'utf8')))};
 const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Missing expected attribution source: '+a);return s.replace(a,b)};
 const parser=parseXAttribution.toString();
 edit('core/funnel.js',s=>{
  s=replace(s,'const giftaleFunnelSourceAtEntry=',parser+'\nconst giftaleFunnelAdAtEntry=parseXAttribution(location.search,location.hash);\nconst giftaleFunnelSourceAtEntry=');
  return replace(s,'referrer_host:giftaleFunnelHostAtEntry,stages_seen:', 'referrer_host:giftaleFunnelHostAtEntry,...giftaleFunnelAdAtEntry,stages_seen:');
 });
 edit('core/ga4.js',s=>{
  s=replace(s,"'utm_term','utm_id']);","'utm_term','utm_id','twclid','v']);");
  s=replace(s,"&&!u.hash&&[...u.searchParams.keys()].every(k=>allowedQuery.has(k))","&&!u.hash&&(!u.searchParams.has('v')||/^20\\d{6}$/.test(u.searchParams.get('v')))&&[...u.searchParams.keys()].every(k=>allowedQuery.has(k))");
  s=replace(s,'function pageLocation(){',parser+'\nfunction pageLocation(){');
  return replace(s,"return u.href}","const attribution=parseXAttribution(src.search,src.hash);if(attribution.utm_source){for(const [k,v] of Object.entries(attribution)){if(v!==null)u.searchParams.set(k,v);else u.searchParams.delete(k)}}return u.href}");
 });
}
