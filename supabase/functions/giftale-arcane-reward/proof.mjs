const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const segment=/^[A-Za-z0-9_-]+$/;
const devKey={kty:'EC',crv:'P-256',x:'AWAlpGh_o08lEceOdxw0K6SMNmSInWrzHxmNDhzW2eQ',y:'4jtVJ1RA0gnTw4xpIhM_PAaKqmTpSGQwjyS4tdSgBpE',kid:'arcane-aura-dev-2026-v1',alg:'ES256',use:'sig'};
const prodKey={"kty":"EC","crv":"P-256","x":"uwiCDXlm6Hzo7LDngBee5UOqb8vqncR8rS4-_ZOua9Y","y":"yNNivOPW6G4FB7ZsyAztKkCTD95s0AXdwdt62BSmXpQ","kid":"arcane-aura-2026-v1","alg":"ES256","use":"sig"};
export const environments={
 'https://nzwlwmeqlpbqkkadvuua.supabase.co':{origin:'https://giftale-v2-check.poeticanvil18.chatgpt.site',iss:'giftale-arcane-trials-dev',aud:'giftale-dev',kid:devKey.kid,key:devKey},
 'https://hyofjttopgcaroabclpt.supabase.co':{origin:'https://giftale.games',iss:'giftale-arcane-trials',aud:'giftale',kid:'arcane-aura-2026-v1',key:prodKey}
};
const bytes=s=>{if(!segment.test(s))throw Error('invalid_proof');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0))};
const decode=s=>JSON.parse(new TextDecoder().decode(bytes(s)));
export const isUUID=s=>typeof s==='string'&&UUID.test(s);
export function sessionId(token){const p=decode(token.split('.')[1]);if(!isUUID(p.session_id))throw Error('session_required');return p.session_id}
export async function verifyProof(token,env,fetcher=fetch){
 if(typeof token!=='string'||token.length>2048)throw Error('invalid_proof');
 const parts=token.split('.');if(parts.length!==3||!parts.every(s=>segment.test(s)))throw Error('invalid_proof');
 const header=decode(parts[0]),p=decode(parts[1]);if(!header||!p||header.alg!=='ES256'||header.typ!=='JWT'||header.kid!==env.kid||Object.keys(header).some(k=>!['alg','typ','kid'].includes(k)))throw Error('invalid_proof');
 if(p.iss!==env.iss||p.aud!==env.aud||p.campaign!=='arcane_initial_six_v1'||p.reward!=='arcane_magic_circle_glow_v1'||typeof p.jti!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(p.jti)||!Number.isSafeInteger(p.iat)||p.iat<0||p.iat>Math.floor(Date.now()/1000)+300)throw Error('invalid_proof');
 let key=env.key;
 if(!key){
  const response=await fetcher(env.jwks,{redirect:'error',signal:AbortSignal.timeout(5000)});if(!response.ok)throw Error('verification_unavailable');
  const jwks=await response.json();key=jwks.keys?.find(k=>k.kid===env.kid);
 }
 if(!key||key.kid!==env.kid||key.kty!=='EC'||key.crv!=='P-256'||key.alg!=='ES256'||key.use!=='sig'||!(/^[A-Za-z0-9_-]{43}$/.test(key.x)&&/^[A-Za-z0-9_-]{43}$/.test(key.y))||key.d)throw Error('verification_unavailable');
 const imported=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:key.x,y:key.y},{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
 const sig=bytes(parts[2]);if(sig.length!==64||!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},imported,sig,new TextEncoder().encode(parts[0]+'.'+parts[1])))throw Error('invalid_proof');
 return p.jti;
}
