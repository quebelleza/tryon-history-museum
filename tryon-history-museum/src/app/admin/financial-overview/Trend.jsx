"use client";
import {useState} from "react";
import Link from "next/link";
import {money,monthName} from "@/lib/financeView.mjs";

export default function Trend({rows}){
  const [chosen,setChosen]=useState(rows.length-1);
  const row=rows[chosen]||rows.at(-1);
  const high=Math.max(0,...rows.flatMap(r=>[r.income,r.expenses]));
  const low=Math.min(0,...rows.flatMap(r=>[r.income,r.expenses]));
  const span=high-low||1;
  const colors=["#256455","#A14834"];
  return <section className="screen-only bg-[#FFFDF9] p-5">
    <div className="flex justify-between flex-wrap items-center gap-2">
      <h2 className="font-display text-2xl">Income and expenses</h2>
      <div className="flex gap-4 text-sm">{["Income","Expenses"].map((k,i)=><span key={k}><i className="inline-block w-3 h-3 mr-2" style={{background:colors[i]}}/>{k}</span>)}</div>
    </div>
    <p className="text-sm text-stone-600 mt-1">Select a month to compare amounts · {rows.length} of 12 months available</p>
    <div className="overflow-x-auto">
      <div className="flex items-stretch pt-4" style={{minWidth:rows.length*53}}>
        {rows.map((r,i)=><button key={r.year+"-"+r.m} type="button" onClick={()=>setChosen(i)} aria-pressed={row===r}
          aria-label={monthName(r.m)+" "+r.year+", income "+money(r.income)+", expenses "+money(r.expenses)}
          className={"flex-1 px-1 hover:bg-stone-100 focus-visible:outline-offset-[-3px] "+(row===r?"bg-[#F3EADA]":"")}>
          <span className="block relative h-36 border-b border-stone-300">
            <span className="absolute inset-x-0 border-b border-stone-300" style={{bottom:(-low/span*100)+"%"}}/>
            {[r.income,r.expenses].map((v,j)=><span key={j} className="absolute rounded-sm" style={{
              background:colors[j],width:"22%",left:j?"53%":"25%",bottom:((Math.min(0,v)-low)/span*100)+"%",height:(Math.abs(v)/span*100)+"%"}}/>)}
          </span>
          <span className="block text-sm py-2">{monthName(r.m).slice(0,3)}{r.m===0||i===0?" ’"+String(r.year).slice(2):""}</span>
        </button>)}
      </div>
    </div>
    <div aria-live="polite" className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-3 text-sm">
      <Link prefetch={false} className="underline font-semibold" href={"?year="+row.year+"&m="+(row.m+1)+"&period=month"}>Open {monthName(row.m)} {row.year} →</Link>
      <span>Income {money(row.income)}</span><span>Expenses {money(row.expenses)}</span>
      <b>{row.income>=row.expenses?"Surplus":"Shortfall"} {money(Math.abs(row.income-row.expenses))}</b>
    </div>
  </section>;
}
