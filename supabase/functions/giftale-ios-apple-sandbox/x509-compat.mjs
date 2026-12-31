// Compatibility for missing X509Certificate APIs in Supabase's Deno 2.1.
// The Apple verifier still performs all chain, signature, date, OID and OCSP checks.
// No trust anchor, identity, signature or revocation policy is relaxed.
export function installX509Compatibility({crypto, X509, KEYUTIL, Buffer, rootDer}) {
  const Native=crypto.X509Certificate, probe=new Native(rootDer);
  const isUnimplemented=e=>e instanceof Error&&/not implemented/i.test(e.message);
  const unsupported=fn=>{try{fn();return false}catch(e){if(!isUnimplemented(e))throw e;return true}};
  const missing=['raw','infoAccess','toString'].map(k=>unsupported(()=>k==='toString'?probe.toString():probe[k]));
  missing.push(unsupported(()=>probe.verify(probe.publicKey)));
  if(!missing.some(Boolean)){
    if(probe.verify(probe.publicKey)!==true||!probe.raw.equals(Buffer.from(rootDer)))throw Error('x509_native_selfcheck_failed');
    return false;
  }
  // Capture the DER at construction (Deno also lacks raw and toString).
  // Apple imports the CommonJS crypto object; replacing only its constructor
  // keeps the original native parser, key type, names, CA flag and dates.
  const decode=input=>{
    if(typeof input==='string'){
      const m=input.trim().match(/^-----BEGIN CERTIFICATE-----\s+([A-Za-z0-9+/=\r\n]+)\s+-----END CERTIFICATE-----$/);
      if(!m)throw Error('invalid_certificate_pem');
      const body=m[1].replace(/\s/g,''), bytes=Buffer.from(body,'base64');
      if(!bytes.length||bytes.toString('base64')!==body)throw Error('invalid_certificate_der');
      return bytes;
    }
    const bytes=Buffer.from(input);
    if(!bytes.length)throw Error('invalid_certificate_der');
    if(bytes.subarray(0,27).toString('ascii').startsWith('-----BEGIN CERTIFICATE'))return decode(bytes.toString('ascii'));
    return bytes;
  };
  class CompatibleCertificate extends Native {
    #der;
    constructor(input){const bytes=decode(input);super(bytes);this.#der=bytes}
    get raw(){return Buffer.from(this.#der)}
    toString(){const lines=this.#der.toString('base64').match(/.{1,64}/g);return '-----BEGIN CERTIFICATE-----\n'+lines.join('\n')+'\n-----END CERTIFICATE-----\n'}
    #parsed(){const x=new X509();x.readCertHex(this.#der.toString('hex'));return x}
    verify(key){return this.#parsed().verifySignature(KEYUTIL.getKey(key.export({type:'spki',format:'pem'})))===true}
    get infoAccess(){
      const aia=this.#parsed().getExtAIAInfo();if(!aia)return undefined;
      const uri=v=>{if(typeof v!=='string'||!/^https?:\/\/[^\s"\\]+$/.test(v))throw Error('invalid_certificate_aia');return v};
      return [...(aia.ocsp||[]).map(x=>'OCSP - URI:'+uri(x)),...(aia.caissuer||[]).map(x=>'CA Issuers - URI:'+uri(x))].join('\n')||undefined;
    }
  }
  const check=new CompatibleCertificate(rootDer);
  if(check.verify(check.publicKey)!==true||!check.raw.equals(Buffer.from(rootDer)))throw Error('x509_compat_selfcheck_failed');
  // Deno reports WebCrypto curve names rather than OpenSSL names expected
  // by jsonwebtoken. Translate only exact equivalent names, never allow an
  // algorithm/key mismatch or override the native key type.
  const aliases=Object.freeze({p256:'prime256v1',p384:'secp384r1',p521:'secp521r1'});
  let owner=Object.getPrototypeOf(check.publicKey);
  while(owner&&!Object.getOwnPropertyDescriptor(owner,'asymmetricKeyDetails'))owner=Object.getPrototypeOf(owner);
  const details=owner&&Object.getOwnPropertyDescriptor(owner,'asymmetricKeyDetails');
  if(details?.get&&Object.hasOwn(aliases,check.publicKey.asymmetricKeyDetails?.namedCurve)){
    if(!details.configurable)throw Error('x509_curve_compat_unavailable');
    const get=details.get;
    Object.defineProperty(owner,'asymmetricKeyDetails',{...details,get:function(){
      const result=get.call(this);
      if(this.asymmetricKeyType==='ec'&&result&&Object.hasOwn(aliases,result.namedCurve))return {...result,namedCurve:aliases[result.namedCurve]};
      return result;
    }});
  }
  crypto.X509Certificate=CompatibleCertificate;
  if(crypto.X509Certificate!==CompatibleCertificate)throw Error('x509_compat_install_failed');
  return true;
}
