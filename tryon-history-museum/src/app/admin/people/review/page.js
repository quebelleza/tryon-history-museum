import {createHash} from "node:crypto";
import Link from "next/link";
import {redirect} from "next/navigation";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {createAdminClient} from "@/lib/supabase/admin";
import {reportStore} from "@/lib/boardStorage";
import {loadForImport} from "@/lib/reportImports.mjs";
import {listAccounts} from "@/lib/people";

async function archiveCheck(){
  const store=await reportStore();
  const index=await loadForImport(store);
  const period=index.documents.map(d=>d.period).filter(Boolean).sort().at(-1);
  if(!period)return "No dated reports found.";
  const docs=index.documents.filter(d=>d.period===period);
  for(const d of docs){
    const {data,error}=await store.download(d.path);
    if(error || createHash("sha256").update(Buffer.from(await data.arrayBuffer())).digest("hex")!==d.id)
      throw Error("Archive mismatch");
  }
  return period+" · "+docs.length+" original PDF(s) verified in private storage.";
}

export default async function Review(){
  if(!(await verifyAdmin()).isAdmin)redirect("/admin/dashboard");
  const db=createAdminClient();
  const [accounts,archive]=await Promise.all([listAccounts(db),archiveCheck().catch(()=>"Could not verify the latest report. Check the archive before relying on these figures.")]);
  const elevated=accounts.filter(u=>["admin","board_member"].includes(u.app_metadata?.role));
  const rows=await Promise.all(elevated.map(async u=>{
    const {data:m,error}=await db.from("members").select("id,first_name,last_name,member_label").eq("auth_user_id",u.id).maybeSingle();
    const meta=u.app_metadata;
    const admin=meta.role==="admin";
    return {id:u.id,email:u.email,name:m?[m.first_name,m.last_name].join(" "):error?"Check account link":"No linked member",
      memberId:m?.id, access:admin?"Administrator · full access":meta.thm_finance?"Board + finance":"Board dashboard",
      board:!admin || (meta.thm_board ?? (m?.member_label==="board_member"))};
  }));
  return <main className="p-6 md:p-10 font-body space-y-5">
    <Link className="underline" href="/admin/people">← People &amp; permissions</Link>
    <h1 className="font-display text-4xl">Who can open the dashboard?</h1>
    <p>All {rows.length} logins with dashboard permissions appear here, including accounts without a linked member. Ending board service alone leaves administrator access in place.</p>
    <div className="bg-[#fffdf9] border-t-4 border-[#ba9f58] divide-y">
      {rows.sort((a,b)=>a.name.localeCompare(b.name)).map(r=><article key={r.id} className="p-4 grid gap-3 md:grid-cols-3">
        <span className="break-words"><strong>{r.name}</strong><br/>{r.email}</span>
        <span>{r.access}<br/>{r.board?"Board service":"No board designation"}</span>
        {r.memberId?<Link className="underline" href={"/admin/people?id="+r.memberId}>Review permissions →</Link>:<span>Review this login separately</span>}
      </article>)}
    </div>
    <h2 className="font-display text-2xl">Latest financial report</h2>
    <p>{archive}</p>
    <Link className="underline" href="/admin/report-import">Open report archive →</Link>
  </main>;
}
