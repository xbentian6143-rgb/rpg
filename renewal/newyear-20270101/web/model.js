(function(root){
 const START=Date.parse('2027-01-01T12:00:00+09:00'),END=Date.parse('2027-01-08T00:00:00+09:00'),DAY=86400000;
 const open=t=>t>=START&&t<END;
 const initial=()=>({tickets:0,limited:false,trialUsed:false,trialUntil:0,expiryRead:false,paid:false,owned:{},read:false,transactions:[]});
 function apply(s,op,arg,t){
  const n=JSON.parse(JSON.stringify(s));
  if(op==='buy'){
   if(!open(t))throw Error('販売期間外です');
   if(![3,4].includes(arg))throw Error('商品が無効です');
   if(arg===4&&n.limited)throw Error('初回限定セットは購入済みです');
   if(arg===4)n.limited=true;
   n.tickets+=arg;n.transactions.push({kind:'buy',amount:1000,tickets:arg});
  }else if(op==='trial'){
   if(!open(t)||n.trialUsed||n.paid)throw Error('無料体験対象外です');
   n.trialUsed=true;n.trialUntil=t+7*DAY;n.transactions.push({kind:'trial',amount:0,tickets:0});
  }else if(op==='ack'){if(!n.trialUsed||t<n.trialUntil)throw Error('無料体験期間中です');n.expiryRead=true;
  }else if(op==='redeem'){
   if(n.tickets<1)throw Error('チケットが不足しています');
   if(typeof arg!=='string'||! /^(set|theme)-[a-z0-9-]+$/.test(arg)||arg==='theme-classic')throw Error('対象外です');
   if(arg.startsWith('theme-')&&n.owned[arg])throw Error('テーマは入手済みです');
   n.tickets--;n.owned[arg]=(n.owned[arg]||0)+1;
   n.transactions.push({kind:'redeem',product:arg,tickets:-1});
  }else if(op==='read')n.read=true;else throw Error('操作が無効です');
  return n;
 }
 const active=(s,t)=>s.paid||s.trialUntil>t;
 const expired=(s,t)=>s.trialUsed&&s.trialUntil<=t&&!s.expiryRead;
 const api={START,END,DAY,open,initial,apply,active,expired};if(typeof module!=='undefined')module.exports=api;else root.GiftaleNewYearModel=api;
})(globalThis);
