import AdditionalReports from "@/components/AdditionalReports";
import {redirect} from "next/navigation";
import Link from "next/link";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {reportStore,latest} from "@/lib/boardStorage";
import {expenseItems} from "@/lib/financeArchive";
import {expenseGroups} from "@/lib/boardReport.mjs";
import {change,grouped,history,money,monthName} from "@/lib/financeView.mjs";
import Print from "./Print";
import Trend from "./Trend";
import {createAdminClient} from "@/lib/supabase/admin";
import {transactionSnapshot} from "@/lib/financeSnapshot";

function Breakdown({title,items,total,color,details}){
  return <section className="p-6 bg-[#FFFDF9]">
    <h2 className="font-display text-2xl">{title}</h2>
    {details && <p className="screen-only text-sm text-stone-600 mb-2">Expand a category to see the CPA accounts.</p>}
    {items.sort((a,b)=>b[1]-a[1]).map(([name,value])=>{
      const lines=details?grouped(details.filter(r=>r.group===name)):[];
      const pct=total>0?100*value/total:0;
      const label=<span className="inline-flex w-full items-baseline gap-2 justify-between">
        <span>{name}</span><b className="whitespace-nowrap">{money(value)}</b></span>;
      return <div className="py-2 border-b border-stone-200" key={name}>
        {lines.length?<details>
          <summary className="cursor-pointer flex items-baseline gap-2 text-[#73342B]"><span aria-hidden="true">›</span>{label}</summary>
          <dl className="bg-[#F5F0EB] px-3 py-2 my-2 text-sm">{lines.map(([k,v])=>
            <div key={k} className="flex justify-between gap-2 py-1"><dt>{k}</dt><dd>{money(v)}</dd></div>)}</dl>
        </details>:label}
        {total>0 && <div className="flex items-center gap-3">
          <div aria-hidden="true" className="grow bg-stone-100 h-1.5"><div className="h-full" style={{width:Math.max(0,Math.min(100,pct))+"%",background:color}}/></div>
          <span className="text-xs text-stone-600">{pct>0&&pct<0.1?"<0.1":pct.toFixed(1)}%</span>
        </div>}
      </div>;
    })}
  </section>;
}

export default async function Page({searchParams}){
  const {hasAdminAccess,canFinance}=await verifyAdmin();
  if(!hasAdminAccess)redirect("/admin/dashboard");
  const store=await reportStore().catch(()=>null);
  const {report,years,folder,lines,partial}=store?await latest(store,searchParams.year).catch(()=>({})):{};
  if(!report)return <main className="p-10"><h1 className="font-display text-4xl">Financial overview</h1>
    {partial?.length?<AdditionalReports rows={partial}/>:<p className="my-5">No statement available for this selection.</p>}
    {canFinance && <Link href="/admin/report-import">Import reports →</Link>}</main>;
  const {year,months}=report;
  const index=months[Number(searchParams.m)-1]?Number(searchParams.m)-1:months.length-1;
  const [prior,details]=await Promise.all([
    years.includes(String(year-1))?latest(store,year-1).then(r=>r.report).catch(()=>null):null,
    lines??expenseItems(store,report,folder).catch(()=>null)
  ]);
  const current=months[index],previous=index?months[index-1]:prior?.months[11];
  const prevName=monthName((index+11)%12);
  const ytd=searchParams.period==="ytd";
  const selected=months.slice(ytd?0:index,index+1);
  const sum=key=>selected.reduce((s,m)=>s+m[key],0);
  const net=sum("income")-sum("expenses");
  const period=(ytd&&index?"January – ":"")+monthName(index)+" "+year;
  const receiptPeriod={
    from:`${year}-${String(ytd?1:index+1).padStart(2,"0")}-01`,
    to:`${year}-${String(index+1).padStart(2,"0")}-${String(new Date(year,index+1,0).getDate()).padStart(2,"0")}`,
  };
  const recordedGiving=canFinance?await transactionSnapshot(createAdminClient(),receiptPeriod):null;
  const revenue=[["Donations and annual fund",sum("giving")],["Membership dues",sum("dues")],["PCCF grants",sum("grants")],["Town of Tryon",sum("town")],["Gift shop including tax",sum("shop")],["Sales tax refund",sum("refund")]].sort((a,b)=>b[1]-a[1]);
  const costs=selected.every(m=>m.spending)?expenseGroups.map(k=>[k,selected.reduce((s,m)=>s+m.spending[k],0)]).sort((a,b)=>b[1]-a[1]):[];
  const series=history(report,prior,index);
  const key=year+"-"+index+"-"+ytd;
  return <main id="board-sheet" className="p-5 lg:p-10 space-y-5 tabular-nums text-[#1A1311]">
    <header className="flex justify-between items-end gap-4 flex-wrap">
      <div><p className="uppercase tracking-widest text-xs text-[#7B2D26]">Tryon History Museum · Board report</p>
        <h1 className="font-display text-4xl mt-2">Financial overview</h1></div>
      <form key={key} className="flex gap-2 flex-wrap text-sm">
        <select name="year" aria-label="Year" defaultValue={year} className="p-2">{years.map(y=><option key={y}>{y}</option>)}</select>
        <select name="m" aria-label="Through month" defaultValue={index+1} className="p-2">{months.map((_,i)=><option key={i} value={i+1}>{monthName(i)}</option>)}</select>
        <select name="period" aria-label="Period" defaultValue={ytd?"ytd":"month"} className="p-2"><option value="month">Month only</option><option value="ytd">Year to date</option></select>
        <button className="px-4 py-2 bg-[#7B2D26] text-white">Show report</button><Print/>
      </form>
    </header>
    <AdditionalReports rows={partial}/>
    <section className="bg-[#FFFDF9]">
      <h2 className="font-display bg-[#73342B] text-white text-2xl px-6 py-3">{period}</h2>
      <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x">
        {[["Income",sum("income"),previous?.income],["Expenses",sum("expenses"),previous?.expenses],[net<0?"Shortfall":"Surplus",net,previous&&previous.income-previous.expenses]].map(([label,v,base],i)=>
          <div key={label} className="p-6"><p className="text-sm">{label}</p>
            <p className="text-3xl font-semibold my-1" style={{color:i!==2?"#241B17":net<0?"#903D30":"#256455"}}>{money(i===2?Math.abs(v):v)}</p>
            {!ytd && previous && <p className="text-sm text-stone-600">{i===2 && (v<0||base<0)?prevName+" result "+money(base):change(v,base,prevName)}</p>}
          </div>)}
      </div>
      <p className="border-t px-6 py-3">{net===0?"Income matched expenses.":(net>0?"Income exceeded expenses by ":"Expenses exceeded income by ")+money(Math.abs(net))+"."} {sum("income")>0&&revenue[0][1]<=sum("income")&&revenue[0][0]+" accounted for "+Math.round(revenue[0][1]/sum("income")*100)+"% of income."} {costs[0]?.[1]>0&&"The largest expense category was "+costs[0][0].toLowerCase()+" ("+money(costs[0][1])+")."}</p>
    </section>
    <Trend key={key} rows={series}/>
    {recordedGiving && <section className="p-6 bg-[#FFFDF9]">
      <div className="flex flex-wrap justify-between gap-3"><h2 className="font-display text-2xl">Recorded donations by fund</h2><Link href={`/admin/finances?from=${receiptPeriod.from}&to=${receiptPeriod.to}`} className="underline text-[#73342B]">View transactions →</Link></div>
      <p className="text-sm text-stone-600">Donation ledger entries for {period}; these figures are shown for reconciliation and are not added to the CPA income above.</p>
      <dl className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">{Object.entries(recordedGiving.funds||{}).sort(([a],[b])=>a.localeCompare(b)).map(([name,amount])=>
        <div key={name} className="bg-[#F5F0EB] p-4"><dt className="text-sm">{name}</dt><dd className="text-xl font-semibold">{money(Math.round(amount*100))}</dd></div>)}
      </dl>
      {!Object.keys(recordedGiving.funds||{}).length&&<p className="text-sm">No recorded donations for this period.</p>}
    </section>}
    <div className="grid xl:grid-cols-2 gap-5" key={key}>
      <Breakdown title="Where income came from" items={revenue} total={sum("income")} color="#256455"/>
      {costs.length>0&&<Breakdown title="Where expenses went" items={costs} total={sum("expenses")} color="#A14834" details={details?.slice(ytd?0:index,index+1).flat()}/>}
      <section className="p-6 bg-[#FFFDF9]"><h2 className="font-display text-2xl mb-3">{monthName(index)} closing balances</h2>
        <dl>{[["Operating",current.operating],["Exhibit capital",current.exhibits],["Foundation checking",current.foundation],["Total bank balances",current.bank],["Escrow outside bank total",current.escrow]].map(([k,v],i)=>
          <div key={k} className={"flex justify-between gap-3 border-t py-2 "+(i===3?"font-bold":"")}><dt>{k}</dt><dd>{money(v)}</dd></div>)}</dl>
      </section>
      <section className="p-6 border-l-4 border-[#C4A35A] bg-[#FFFDF9] space-y-3">
        <h2 className="font-display text-2xl">What can we spend?</h2>
        <p className="font-semibold">Operating reserves · Awaiting confirmation</p>
        <p>Before estimating how many months of bills we can cover, confirm spending restrictions, unpaid commitments and essential monthly costs.</p>
        {previous&&<p>Since {prevName}, bank balances changed by {money(current.bank-previous.bank)} and escrow by {money(current.escrow-previous.escrow)}. Moving money between these accounts does not generate income.</p>}
      </section>
    </div>
    {!details&&<p className="screen-only">Expense account details could not be verified. Published totals are unchanged.</p>}
    <p className="text-sm text-stone-600">Source · CPA statements through {monthName(months.length-1)} {year}. Website receipts are tracked separately and never added again.</p>
    {canFinance&&<Link className="screen-only block underline text-[#73342B]" href="/admin/treasurer#questions">Review outstanding CPA questions →</Link>}
    <details className="screen-only"><summary className="cursor-pointer">Month by month · {year}</summary>
      <div className="overflow-auto"><table className="w-full text-right bg-white"><thead><tr>{["Month","Income","Expenses","Surplus / shortfall"].map(k=><th className="p-3" key={k}>{k}</th>)}</tr></thead>
      <tbody>{months.map((m,i)=><tr key={i} className="border-t"><th className="p-3">{monthName(i)}</th>{[m.income,m.expenses,m.income-m.expenses].map((v,k)=><td className="p-3" key={k}>{money(v)}</td>)}</tr>)}</tbody></table></div>
    </details>
  </main>;
}
