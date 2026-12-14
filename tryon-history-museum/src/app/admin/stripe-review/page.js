import Stripe from "stripe";
import {redirect} from "next/navigation";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {createAdminClient} from "@/lib/supabase/admin";
import {readCharges} from "@/lib/stripeReview.mjs";

const usd = v=>Number.isInteger(v)?(v/100).toLocaleString("en-US",{style:"currency",currency:"USD"}):"—";
export default async function Page({searchParams}) {
  if (!(await verifyAdmin()).canFinance) redirect("/admin/dashboard");
  const now = new Date().toISOString().slice(0,7);
  const month = /^20\d\d-(0[1-9]|1[0-2])$/.test(searchParams.month) ? searchParams.month : now;
  const start = new Date(month+"-01T00:00:00Z");
  const gte = start.getTime()/1000;
  const lt = start.setUTCMonth(start.getUTCMonth()+1)/1000;
  let report;
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY,{timeout:7000,maxNetworkRetries:1});
    report = await readCharges(stripe,createAdminClient(),{gte,lt});
  } catch { report = null; }
  return <main className="p-6 lg:p-10 space-y-5">
    <h1 className="font-display text-4xl">Stripe review</h1>
    <p>Successful USD charges by Stripe date (UTC) · {month}. The payment ID connects each charge to its website record. Amounts show the original charge before later refunds or disputes.</p>
    <form className="flex gap-3"><input aria-label="Charge month UTC" type="month" name="month" required defaultValue={month}/><button className="bg-[#7B2D26] text-white py-2 px-5">Check payments</button></form>
    {!report ? <p role="alert">Could not read Stripe or website payments. Check server access and monthly volume (under 1,000 website records) and retry.</p> :
      <>
      {report.rows.length ? <div className="overflow-auto"><table className="bg-white w-full text-right whitespace-nowrap">
        <thead className="bg-[#73342B] text-white"><tr>{["Record","Website total","Dues","Website gift","Gross","Fee","Net","Review"].map(k=><th className="p-3" key={k}>{k}</th>)}</tr></thead>
        <tbody>{report.rows.map(r=><tr className="border-t" key={r.id}><th className="p-3">{r.id}</th>
          {[r.website,r.dues,r.gift,r.gross,r.fee,r.net].map((v,i)=><td className="p-3" key={i}>{usd(v)}</td>)}<td className="p-3">{r.status}</td></tr>)}</tbody>
      </table></div> : <p>No qualifying charges found.</p>}
      </>}
    <p>Charge review only. Unmatched website rows use the website creation month (UTC). A match does not verify a payout, bank deposit or QuickBooks entry. Square and QuickBooks are disconnected.</p>
  </main>;
}

