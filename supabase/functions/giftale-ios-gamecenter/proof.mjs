import {Buffer} from 'node:buffer';
import {createHash,createHmac,verify,X509Certificate} from 'node:crypto';
const BUNDLE='games.giftale.app';
const MAX_AGE=120_000, MAX_FUTURE=10_000;
const fail=()=>{throw Error('invalid_gamecenter_proof')};
const sha=b=>createHash('sha256').update(b).digest('hex');
const strict64=(x,max)=>{
 if(typeof x!=='string'||x.length>max*2||!(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/).test(x))fail();
 const b=Buffer.from(x,'base64');if(!b.length||b.length>max||b.toString('base64')!==x)fail();return b;
};
export function fields(p,now=Date.now()){
 if(!p||p.bundleID!==BUNDLE||typeof p.teamPlayerID!=='string'||!/^[A-Za-z0-9:_+\-/=.]{1,256}$/.test(p.teamPlayerID)||
    typeof p.timestamp!=='string'||!/^\d{13}$/.test(p.timestamp))fail();
 const timestamp=Number(p.timestamp);
 if(!Number.isSafeInteger(timestamp)||timestamp<now-MAX_AGE||timestamp>now+MAX_FUTURE)fail();
 if(typeof p.publicKeyURL!=='string'||p.publicKeyURL.length>512)fail();
 let u;try{u=new URL(p.publicKeyURL)}catch{fail()}
 // Apple's current key URL is returned by GameKit. Do not follow redirects,
 // accept arbitrary hosts, query strings, credentials or path traversal.
 if(u.protocol!=='https:'||u.hostname!=='static.gc.apple.com'||u.port||u.username||u.password||u.search||u.hash||
    !/^\/public-key\/gc-[A-Za-z0-9_-]+\.cer$/.test(u.pathname)||u.href!==p.publicKeyURL)fail();
 const salt=strict64(p.salt,128),signature=strict64(p.signature,1024),time=Buffer.alloc(8);
 time.writeBigUInt64BE(BigInt(timestamp));
 const signed=Buffer.concat([Buffer.from(p.teamPlayerID,'utf8'),Buffer.from(BUNDLE,'utf8'),time,salt]);
 return {url:u.href,signed,signature,proofHash:sha(Buffer.concat([signed,signature])),timestamp};
}
// Development pilot: verify the actual certificate fingerprint independently
// before allowing it. Never trust a certificate only because its URL says Apple.
// A production launch requires automatic signing-chain / rotation validation.
export function createProofVerifier({loadCertificate,trustedFingerprints,subjectSecret,clock=Date.now}){
 if(!Array.isArray(trustedFingerprints)||!trustedFingerprints.length||trustedFingerprints.some(x=>!/^[a-f0-9]{64}$/.test(x))||
    typeof subjectSecret!=='string'||subjectSecret.length<32)throw Error('gamecenter_disabled');
 const pins=new Set(trustedFingerprints);
 return async p=>{
  const now=clock(),f=fields(p,now),bytes=Buffer.from(await loadCertificate(f.url));
  if(bytes.length>16384||!pins.has(sha(bytes)))fail();
  const cert=new X509Certificate(bytes);
  if(!Number.isFinite(Date.parse(cert.validFrom))||!Number.isFinite(Date.parse(cert.validTo))||now<Date.parse(cert.validFrom)||now>Date.parse(cert.validTo)||
    cert.publicKey.asymmetricKeyType!=='rsa'||!verify('RSA-SHA256',f.signed,cert.publicKey,f.signature))fail();
  // Scope the stored pseudonymous identifier to Giftale, not a global Apple ID.
  return {subject:createHmac('sha256',subjectSecret).update(BUNDLE+'\0'+p.teamPlayerID).digest('hex'),proofHash:f.proofHash};
 };
}
