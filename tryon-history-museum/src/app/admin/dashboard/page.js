import AdditionalReports from "@/components/AdditionalReports";
import {money} from "@/lib/financeView.mjs";
import { Suspense } from "react";
import Link from "next/link";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {reportStore,latest} from "@/lib/boardStorage";
import AdminDashboardSection from "@/components/AdminDashboardSection";

export const metadata = {
  title: "Museum Overview | Admin | Tryon History Museum",
};

export default function AdminDashboardPage() {
  return <AdminDashboardSection><Suspense fallback={null}><Snapshot /></Suspense></AdminDashboardSection>;
}

async function Snapshot() {
  const {hasAdminAccess} = await verifyAdmin();
  if (!hasAdminAccess) return null;
  const {report,approvedAt,partial} = await reportStore().then(s=>latest(s)).catch(()=>({}));
  if (!report) return <AdditionalReports rows={partial} compact/>;
  const m = report.months.at(-1);
  const month = new Date(report.year,report.months.length-1,1).toLocaleString("en-US",{month:"long",year:"numeric"});
  const cards=[
    ["Operating balance",m.operating,`HomeTrust · ${month} month-end`],
    [m.income>=m.expenses?"Monthly surplus":"Monthly shortfall",Math.abs(m.income-m.expenses),month],
    [m.ytdNet>=0?"Year-to-date surplus":"Year-to-date shortfall",Math.abs(m.ytdNet),"Through "+month],
    ["Total bank balances",m.bank,`Including designated accounts · ${month} month-end`]
  ];
  const last=report.year+"-"+String(report.months.length).padStart(2,"0");
  return <><AdditionalReports rows={partial?.filter(m=>m.period>last)} compact/><section className="mb-5 bg-[#FFFDF9] text-[#1A1311] border-t-4 border-[#BC994D]">
    <div className="px-6 py-4 flex flex-wrap justify-between items-center gap-3">
      <div><h2 className="font-display text-2xl">Latest CPA statement</h2>
      <p className="text-sm text-stone-600">CPA report · {month}{approvedAt && " · Published "+new Date(approvedAt).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"America/New_York"})}</p></div>
      <Link prefetch={false} className="text-[#7B2D26] font-semibold" href="/admin/financial-overview">View CPA report →</Link>
    </div>
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 border-t">
      {cards.map(([label,value,hint],i)=><div key={label} className="px-6 py-4 border-r border-stone-200">
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-2xl tabular-nums font-semibold my-1" style={{color:i===1||i===2?(label.includes("shortfall")?"#903D30":"#246353"):"#291F1C"}}>{money(value)}</p>
        <p className="text-sm text-stone-600">{hint}</p>
      </div>)}
    </div>
  </section></>;
}
