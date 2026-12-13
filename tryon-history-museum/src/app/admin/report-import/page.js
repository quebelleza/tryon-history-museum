import {redirect} from "next/navigation";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {reportStore} from "@/lib/boardStorage";
import Upload from "./Upload";

export default async function Page(){
  if(!(await verifyAdmin()).isAdmin)redirect("/admin/dashboard");
  const archive=await reportStore().then(s=>s.list("",{limit:1000,sortBy:{column:"name",order:"desc"}})).catch(()=>null);
  const periods=archive?.data?.map(f=>f.name).filter(n=>/^\d{4}-\d\d\.json$/.test(n))||[];
  return <main className="p-6 lg:p-12 max-w-4xl space-y-6">
    <h1 className="font-display text-4xl">Import financial reports</h1>
    <Upload/>
    <h2 className="font-display text-2xl">Original reports · Administrators only</h2>
    {!periods.length && <p>No archived packets available.</p>}
    {periods.map(f=><div className="flex flex-wrap gap-5" key={f}>{f.slice(0,7)}
      {[0,1,2].map(i=><a key={i} className="underline" href={"/api/admin/cpa?period="+f.slice(0,7)+"&file="+i}>PDF {i+1}</a>)}</div>)}
  </main>;
}
