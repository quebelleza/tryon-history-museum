import {redirect} from "next/navigation";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {checkReport} from "@/lib/boardReport.mjs";
import {reportStore,latest} from "@/lib/boardStorage";

async function publish(form) {
  "use server";
  if (!(await verifyAdmin()).isAdmin) redirect("/admin/dashboard");
  let status = "invalid";
  try {
    const file = form.get("report");
    if (!file.size || file.size > 64000 || !form.has("approved")) throw Error();
    const report = checkReport(JSON.parse(await file.text()));
    status = "storage";
    const store = await reportStore(true);
    const prior = (await latest(store, report.year)).report;
    status = "conflict";
    checkReport(report,prior);
    if (prior?.months.length === report.months.length) status = "duplicate";
    else {
      status = "storage";
      const name = report.year+"-"+String(report.months.length).padStart(2,"0")+".json";
      const result = await store.upload(name,JSON.stringify(report),{contentType:"application/json",upsert:false});
      if (!result.error) status = "saved";
    }
  } catch { /* Show only safe messages. */ }
  redirect("/admin/report-import?result="+status);
}

export default async function Page({searchParams}) {
  if (!(await verifyAdmin()).isAdmin) redirect("/admin/dashboard");
  const messages = new Map([
    ["saved","Published to Financial Overview."], ["duplicate","Already imported. Nothing changed."],
    ["invalid","Check the THM JSON format, monthly totals and balances."],
    ["conflict","An earlier month changed or is missing. Review with the CPA before replacing a report."],
    ["storage","Could not confirm publication. Check private storage and the latest overview."]
  ]);
  return <main className="p-6 lg:p-12 max-w-3xl">
    <h1 className="font-display text-4xl">Import reports</h1>
    <form action={publish} className="bg-white p-6 mt-6 space-y-6">
      <p>Choose a THM year-to-date JSON file starting in January. Convert CPA statements to this format first. Existing months must match exactly.</p>
      <input type="file" name="report" accept=".json" required className="max-w-full" aria-label="Financial report"/>
      <label className="block"><input type="checkbox" name="approved" required/> I checked the figures against the statements and approve board access.</label>
      <button className="bg-[#7B2D26] text-white py-3 px-5">Publish to board</button>
      <p role="status">{messages.get(searchParams.result)}</p>
    </form>
  </main>;
}
