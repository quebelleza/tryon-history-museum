import Link from "next/link";
import {money} from "@/lib/financeView.mjs";
export default function AdditionalReports({rows,compact=false}){
  if(!rows?.length)return null;
  return <section id="additional" className="bg-[#FFFDF9] mb-5 p-6 border-t-4 border-[#BC994D] space-y-3">
    <h2 className="font-display text-2xl">Monthly summaries</h2>
    <p className="text-sm">These months have partial reports. Missing figures are blank. The detailed dashboard updates when both income and balance details are available.</p>
    <div className="overflow-auto"><table className="w-full tabular-nums text-right whitespace-nowrap">
      <thead><tr>{["Period","Income","Expenses","Surplus / shortfall","Bank","Year-to-date result"].map(k=><th key={k} className="p-2">{k}</th>)}</tr></thead>
      <tbody>{(compact?rows.slice(0,1):rows).map(r=><tr id={"summary-"+r.period} key={r.period} className="border-t"><th className="p-2">{r.period}{r.rounded?" *":""}</th>
        {[r.income,r.expenses,r.net,r.bank,r.ytdNet].map((v,i)=><td key={i} className="p-2">{v==null?"—":money(v)}</td>)}</tr>)}</tbody>
    </table></div>
    {(compact?rows.slice(0,1):rows).some(r=>r.rounded)&&<p className="text-sm">* Includes whole-dollar figures from the monthly statement.</p>}
    {compact&&<Link className="underline" href="/admin/financial-overview">Financial overview →</Link>}
  </section>;
}
