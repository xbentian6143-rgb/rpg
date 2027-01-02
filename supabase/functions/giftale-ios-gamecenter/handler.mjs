const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const denied=()=>{throw Error('gamecenter_request_rejected')};
export const durableUser=user=>!!user&&UUID.test(user.id)&&!user.is_anonymous&&!!user.email_confirmed_at&&typeof user.email==='string'&&(
 user.app_metadata?.giftale_gamecenter_v1===true||user.identities?.some(x=>['apple','google'].includes(x.provider)));
export function createGameCenterHandler({verifyProof,consumeProof,lookup,insertBinding,authenticate,createBrokerUser,getUser,resolveOwner,issueToken}){
 return async(body,bearer)=>{
  if(!body||!['resume','bind'].includes(body.op)||typeof body.create!=='boolean'&&body.op==='resume')denied();
  const {subject,proofHash}=await verifyProof(body.proof);
  // Atomic, unique replay protection BEFORE user creation, binding or token issuance.
  if(!await consumeProof(proofHash))denied();
  let binding=await lookup(subject);
  if(body.op==='bind'){
   const user=await authenticate(bearer);
   // Never replace another account or mutate a guest's Auth email/owner ID.
   if(!durableUser(user))return {status:'needsApple'};
   // Refuse aliased/rebound logins in the pilot. A future canonical-owner
   // GC migration must be reviewed alongside the existing Web transfer RPC.
   if(await resolveOwner(user.id)!==user.id)return {status:'conflict'};
   if(binding)return {status:binding.user_id===user.id?'linked':'conflict'};
   const inserted=await insertBinding(subject,user.id);
   return {status:inserted?'linked':'conflict'};
  }
  if(!binding){
   if(!body.create)return {status:'notLinked'};
   // A fresh Game Center player receives a separate Auth user, never somebody
   // else's existing guest account. Email is an internal non-deliverable alias.
   const user=await createBrokerUser();
   if(!durableUser(user)||user.app_metadata?.giftale_gamecenter_v1!==true||await resolveOwner(user.id)!==user.id)denied();
   if(!await insertBinding(subject,user.id))return {status:'retry'};
   binding={user_id:user.id};
  }
  const user=await getUser(binding.user_id);
  if(!durableUser(user)||user.id!==binding.user_id||await resolveOwner(user.id)!==user.id)denied();
  // Admin creates a one-use token, no email is sent. Require the returned ID
  // to match the verified binding; no client-supplied email or raw user ID.
  const token=await issueToken(user);
  if(!token||token.userId!==user.id||typeof token.hash!=='string'||!token.hash)denied();
  return {status:'credential',tokenHash:token.hash,authUserId:user.id};
 };
}
