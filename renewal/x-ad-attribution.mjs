import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Only the three allowlisted campaign fields are retained, with no raw URL,
// ad click identifier, or arbitrary value. Existing consent/hosting gates apply.
export function applyXAdAttribution(out) {
  const edit=(path,transform)=>{const f=join(out,path);writeFileSync(f,transform(readFileSync(f,'utf8')))};
  const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Missing expected attribution source: '+a);return s.replace(a,b)};
  edit('core/funnel.js',s=>{
    s=replace(s,'const giftaleFunnelSourceAtEntry=',`function giftaleFunnelAdAttribution(search){
 const p=new URLSearchParams(search);
 // Reject duplicated keys, callback/unknown parameters, and unapproved campaigns.
 const allowed=new Set(['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','twclid']);
 if([...p.keys()].some(k=>!allowed.has(k))||['utm_source','utm_medium','utm_campaign'].some(k=>p.getAll(k).length!==1))return {utm_source:null,utm_medium:null,utm_campaign:null};
 const c=p.get('utm_campaign');
 if(p.get('utm_source')==='x'&&p.get('utm_medium')==='cpc'&&['ad-pay','ad-frontier'].includes(c))return {utm_source:'x',utm_medium:'cpc',utm_campaign:c};
 return {utm_source:null,utm_medium:null,utm_campaign:null};
}
const giftaleFunnelAdAtEntry=location.hash?{utm_source:null,utm_medium:null,utm_campaign:null}:giftaleFunnelAdAttribution(location.search);
const giftaleFunnelSourceAtEntry=`);
    return replace(s,'referrer_host:giftaleFunnelHostAtEntry,stages_seen:', 'referrer_host:giftaleFunnelHostAtEntry,...giftaleFunnelAdAtEntry,stages_seen:');
  });
  edit('core/ga4.js',s=>{
    s=replace(s,"'utm_term','utm_id']);","'utm_term','utm_id','twclid']);");
    return replace(s,"return u.href}","if(src.searchParams.getAll('utm_source').length===1&&src.searchParams.getAll('utm_medium').length===1&&src.searchParams.getAll('utm_campaign').length===1&&src.searchParams.get('utm_source')==='x'&&src.searchParams.get('utm_medium')==='cpc'&&['ad-pay','ad-frontier'].includes(src.searchParams.get('utm_campaign'))){u.searchParams.set('utm_source','x');u.searchParams.set('utm_medium','cpc');u.searchParams.set('utm_campaign',src.searchParams.get('utm_campaign'))}return u.href}");
  });
}
