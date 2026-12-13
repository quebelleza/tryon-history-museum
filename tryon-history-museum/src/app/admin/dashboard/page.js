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
  const {report} = await reportStore().then(s=>latest(s)).catch(()=>({}));
  if (!report) return null;
  const m = report.months.at(-1);
  const month = new Date(report.year,report.months.length-1,1).toLocaleString("en-US",{month:"long",year:"numeric"});
  const usd = n => (n/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
  return <Link href="/admin/financial-overview" className="mb-6 flex flex-wrap justify-between items-center gap-4 p-5 bg-[#FFFDF9] border-l-4 border-[#C4A35A] text-[#1A1311]">
    <span className="font-display text-xl">CPA report · {month}</span>
    <span>{m.income>=m.expenses ? "Surplus" : "Shortfall"} · {usd(Math.abs(m.income-m.expenses))}</span>
    <span>Year to date · {usd(m.ytdNet)}</span>
    <span className="text-[#7B2D26] font-semibold">Financial overview →</span>
  </Link>;
}
