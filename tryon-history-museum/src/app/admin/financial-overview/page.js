import Print from "./Print";
import {expenseGroups} from "@/lib/boardReport.mjs";
import {redirect} from "next/navigation";
import Link from "next/link";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {reportStore,latest} from "@/lib/boardStorage";

const usd = cents => (cents/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
const month = i => new Date(2000,i,1).toLocaleString("en-US",{month:"long"});
function List({title,items,total}) {
  return <section className="p-6 bg-[#FFFDF9]">
    <h2 className="font-display text-2xl mb-4">{title}</h2>
    <dl>{items.map(([key,value])=><div key={key} className="flex justify-between gap-3 border-t py-2"><dt className="flex-1">{key}{total>0 && <div aria-hidden="true" className="mt-1 h-1 bg-[#C4A35A]" style={{width:Math.min(100,100*Math.abs(value)/total)+"%"}}/>}</dt><dd>{usd(value)}</dd></div>)}</dl>
  </section>;
}
export default async function Page({searchParams}) {
  const {hasAdminAccess,isAdmin} = await verifyAdmin();
  if (!hasAdminAccess) redirect("/admin/dashboard");
  const {report,years} = await reportStore().then(s=>latest(s,searchParams.year)).catch(()=>({}));
  if (!report) return <main className="p-10"><p className="uppercase tracking-widest text-sm text-[#7B2D26]">Tryon History Museum · Board report</p>
    <h1 className="font-display text-4xl">Financial overview</h1>
    <p className="my-5">No statement available for this selection.</p>
    {isAdmin && <Link href="/admin/report-import">Import reports →</Link>}</main>;
  const {year,months} = report;
  const index = months[Number(searchParams.m)-1] ? Number(searchParams.m)-1 : months.length-1;
  const current = months[index], previous = months[index-1];
  const ytd = searchParams.period === "ytd";
  const sum = key => ytd ? months.slice(0,index+1).reduce((s,m)=>s+m[key],0) : current[key];
  const selected = months.slice(ytd?0:index,index+1);
  const net = sum("income")-sum("expenses");
  const period = (ytd && index ? "January – " : "")+month(index)+" "+year;
  return <main id="board-sheet" className="p-5 lg:p-10 space-y-6 tabular-nums text-[#1A1311]">
    <p className="uppercase tracking-widest text-sm text-[#7B2D26]">Tryon History Museum · Board report</p>
    <h1 className="font-display text-4xl">Financial overview</h1>
    <form className="flex flex-wrap gap-3">
      <select name="year" aria-label="Year" defaultValue={year}>{years.map(y=><option key={y}>{y}</option>)}</select>
      <select name="m" aria-label="Through month" defaultValue={index+1}>{months.map((_,i)=><option key={i} value={i+1}>{month(i)}</option>)}</select>
      <select name="period" aria-label="Period" defaultValue={ytd?"ytd":"month"}><option value="month">Month only</option><option value="ytd">Year to date</option></select>
      <button className="px-5 py-2 bg-[#7B2D26] text-white">Show report</button><Print/>
    </form>
    <section className="bg-[#FFFDF9]"><h2 className="font-display bg-[#73342B] text-white text-2xl px-6 py-4">{period}</h2>
      <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x">
      {[["Income",sum("income")],["Expenses",sum("expenses")],[net<0?"Shortfall":"Surplus",Math.abs(net)]].map(([k,v])=>
        <div key={k} className="p-6">{k}<p className="text-3xl font-display">{usd(v)}</p></div>)}</div>
    </section>
    <div className="grid xl:grid-cols-2 gap-5">
      <List title="Where income came from" total={sum("income")} items={[["Giving incl. annual fund",sum("giving")],["Memberships",sum("dues")],["PCCF grants",sum("grants")],["Town support",sum("town")],["Shop incl. reported tax",sum("shop")],["Tax refund",sum("refund")]]}/>
      {selected.every(m=>m.spending) && <List title="Where expenses went" total={sum("expenses")} items={expenseGroups.map(k=>[k,selected.reduce((s,m)=>s+m.spending[k],0)])}/>}
      <List title={month(index)+" closing balances"} items={[["Operating",current.operating],["Exhibit capital",current.exhibits],["Foundation checking",current.foundation],["Total in bank",current.bank],["Escrow outside bank total",current.escrow]]}/>
    <section className="p-6 border-l-4 border-[#C4A35A] bg-[#FFFDF9] space-y-2">
      <h2 className="font-display text-2xl">What can we spend?</h2>
      <p>Confirm restrictions and outstanding commitments before using bank balances for everyday bills.</p>
      {previous && <p>Change since {month(index-1)} · Bank {usd(current.bank-previous.bank)} · Escrow {usd(current.escrow-previous.escrow)}. Transfers between these balances do not generate income.</p>}
    </section>
    </div>
    <p>Source · Imported CPA statements through {month(months.length-1)} {year}. Online payments are reviewed separately and never added to these totals.</p>
    <details><summary className="cursor-pointer">Month by month · {year}</summary>
      <div className="overflow-auto"><table className="w-full text-right bg-white"><thead><tr>{["Month","Income","Expenses","Surplus / shortfall"].map(k=><th className="p-3" key={k}>{k}</th>)}</tr></thead>
      <tbody>{months.map((m,i)=><tr key={i} className="border-t"><th className="p-3">{month(i)}</th>{[m.income,m.expenses,m.income-m.expenses].map((v,k)=><td className="p-3" key={k}>{usd(v)}</td>)}</tr>)}</tbody></table></div>
    </details>
  </main>;
}

