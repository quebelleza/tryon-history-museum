import {currentIndex,fullYears,figures} from "./reportImports.mjs";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkReport } from "./boardReport.mjs";

// Immutable cumulative snapshots. Never add different versions together.
export async function reportStore(create = false) {
  const storage = createAdminClient().storage;
  const id = "thm-board-statements";
  let {data,error} = await storage.getBucket(id);
  if (error && create) {
    const result = await storage.createBucket(id, {public:false});
    if (result.error) throw Error("Storage unavailable");
    ({data,error} = await storage.getBucket(id));
  }
  if (error || !data || data.public !== false) throw Error("Private bucket required");
  return storage.from(id);
}

export async function latest(store, year) {
  const index=await currentIndex(store);
  if(index){
    const all=fullYears(index);
    const years=Object.keys(all).sort().reverse();
    const yearKey=year?String(year):years[0];
    const partial=Object.keys(index.months).sort().reverse()
      .filter(p=>!index.months[p].activity||!index.months[p].balance)
      .map(period=>({period,...figures(index.months[period])}));
    if(!years.includes(yearKey))return {partial,years};
    const months=all[yearKey];
    const report=checkReport({year:+yearKey,months});
    const approvedAt=index.documents.filter(d=>d.period?.startsWith(yearKey+"-")&&+d.period.slice(5)>=months.length)
      .map(d=>d.approvedAt).sort().at(-1);
    return {report,years,approvedAt,partial,lines:months.map(m=>m.items)};
  }
  const {data,error} = await store.list("", {limit:1000, sortBy:{column:"name",order:"desc"}});
  if (error) throw Error("Cannot list reports");
  const names = data.map(x => x.name).filter(n => /^\d{4}-\d{2}\.json$/.test(n));
  const file = names.find(n => !year || n.startsWith(year+"-"));
  if (!file) return {};
  const result = await store.download(file);
  if (result.error) throw Error("Report unavailable");
  const record = JSON.parse(await result.data.text());
  const report = checkReport(record);
  return {report, folder:record.folder, approvedAt:record.approvedAt, years:[...new Set(names.map(n=>n.slice(0,4)))]};
}

