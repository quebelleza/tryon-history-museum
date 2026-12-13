import Link from "next/link";
import {redirect} from "next/navigation";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {reportStore} from "@/lib/boardStorage";
import {currentIndex,titles} from "@/lib/reportImports.mjs";
import Upload from "./Upload";

function displayPeriod(period){
  return new Date(period+"-01T12:00:00Z").toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"});
}

export default async function Page(){
  if(!(await verifyAdmin()).canFinance)redirect("/admin/dashboard");
  const archive=await reportStore().then(async s=>{
    const index=await currentIndex(s);
    if(!index)return s.list("",{limit:1000,sortBy:{column:"name",order:"desc"}});
    const docs=index.documents;
    return {docs,months:index.months,data:[...new Set(docs.map(d=>d.period).filter(Boolean))].sort().reverse().map(period=>({name:period+".json"}))};
  }).catch(()=>null);
  const periods=(archive?.data||[]).map(f=>f.name).filter(n=>/^\d{4}-(0[1-9]|1[0-2])\.json$/.test(n)).map(n=>n.slice(0,7));
  return <main className="p-6 lg:p-10 max-w-[1440px] space-y-6">
    <header>
      <p className="text-xs uppercase tracking-widest text-[#73342B]">Financial access required</p>
      <h1 className="font-display text-4xl mt-2">Financial reports</h1>
    </header>
    <Upload/>
    <section className="bg-[#FFFDF9] border-t-4 border-[#BC994D]">
      <h2 className="font-display text-2xl px-6 py-4">Report archive</h2>
      {!periods.length && <p className="px-6 pb-6">{archive?.data?"No financial summaries published yet.":"The archive is unavailable. Check private storage or refresh this page."}</p>}
      {periods.map((period,i)=><article key={period} className="border-t px-6 py-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-xl">{displayPeriod(period)}</h3>
          {i===0&&<span className="text-sm text-[#256455]">Latest published report</span>}
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          {archive.docs?archive.docs.filter(d=>d.period===period).map(d=>
            <a key={d.id} className="underline underline-offset-4" href={"/api/admin/cpa?id="+d.id}>{titles[d.kind]} ↓</a>):[0,1,2].map(slot=><a key={slot} className="underline underline-offset-4" aria-label={"Download "+displayPeriod(period)+" PDF "+(slot+1)} href={"/api/admin/cpa?period="+period+"&file="+slot}>PDF {slot+1} ↓</a>)}
        </div>
        <Link prefetch={false} href={archive.months&&(!archive.months[period]?.activity||!archive.months[period]?.balance)?"/admin/financial-overview#summary-"+period:"/admin/financial-overview?year="+period.slice(0,4)+"&m="+Number(period.slice(5))+"&period=month"} className="font-semibold text-[#73342B]">View summary →</Link>
      </article>)}
      {archive?.docs?.some(d=>!d.period)&&<div className="p-6 border-t">
        <h3 className="font-display text-xl">Supporting documents · Archive only</h3>
        {archive.docs.filter(d=>!d.period).map(d=><a className="block underline py-2 break-all" key={d.id} href={"/api/admin/cpa?id="+d.id}>{d.name} ↓</a>)}
      </div>}
    </section>
  </main>;
}
