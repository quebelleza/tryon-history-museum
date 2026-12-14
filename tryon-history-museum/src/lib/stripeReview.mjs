const cents = value => value == null ? null : Math.round(Number(value)*100);
export function matchCharge(charge, payments) {
  const tx = charge.balance_transaction;
  const gross = charge.amount;
  const row = {id:charge.id,gross,fee:tx?.currency==="usd"?tx.fee:null,net:tx?.currency==="usd"?tx.net:null};
  const matches = payments.filter(p=>charge.payment_intent && p.stripe_payment_intent_id===charge.payment_intent);
  if (matches.length !== 1) return {...row,status:matches.length?"Duplicate website records":"No website match"};
  const p = matches[0];
  const dues = p.payment_type==="donation" ? 0 : cents(p.membership_fee);
  const gift = p.payment_type==="donation" ? cents(p.amount) : cents(p.additional_donation);
  let status = "Matched · bank unverified";
  if (charge.disputed || charge.amount_refunded || p.status==="refunded") status="Review refund or dispute";
  else if (!charge.paid || !charge.captured || p.status!=="completed" || cents(p.amount)!==gross ||
    !Number.isInteger(dues) || !Number.isInteger(gift) || dues<0 || gift<0 || dues+gift!==gross) status="Check amount or split";
  else if (!tx || tx.currency!=="usd" || tx.amount!==gross || gross-tx.fee!==tx.net) status="Check Stripe balance entry";
  else if (tx.status!=="available") status="Matched · funds pending";
  return {...row,website:cents(p.amount),dues,gift,status};
}

export async function readCharges(stripe,db,created) {
  const charges = [];
  // Fail visibly instead of showing incomplete results as a complete month.
  for await (const c of stripe.charges.list({created,limit:100,expand:["data.balance_transaction"]})) {
    if (c.status==="succeeded" && c.currency==="usd") charges.push(c);
    if (charges.length>1000) throw Error("Review limit exceeded");
  }
  const query = () => db.from("membership_payments")
    .select("id,amount,membership_fee,additional_donation,payment_type,status,stripe_payment_intent_id")
    .eq("source","website");
  const {data,error} = await query().gte("created_at",new Date(created.gte*1000).toISOString())
    .lt("created_at",new Date(created.lt*1000).toISOString()).in("status",["completed","refunded"]).limit(1000);
  if (error || data.length>=1000) throw Error("Website payments unavailable");
  // Exact IDs also catch website writes outside the Stripe charge month.
  const payments = new Map(data.map(p=>[p.id,p]));
  const ids = [...new Set(charges.map(c=>c.payment_intent).filter(Boolean))];
  for (let i=0;i<ids.length;i+=50) {
    const result = await query().in("stripe_payment_intent_id",ids.slice(i,i+50));
    if (result.error || result.data.length>=1000) throw Error("Match query unavailable");
    for (const p of result.data) payments.set(p.id,p);
  }
  const rows = charges.map(c=>matchCharge(c,[...payments.values()]));
  for (const p of data) {
    if (!ids.includes(p.stripe_payment_intent_id)) {
      rows.push({id:"Website "+p.id,website:cents(p.amount),status:"No charge this month · check timing or ID"});
    }
  }
  return {rows};
}
