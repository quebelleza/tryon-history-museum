import {currentIndex} from "./reportImports.mjs";
import {extract} from "./cpaReport.mjs";
import {verifiedDetails} from "./financeView.mjs";
import {createHash} from "node:crypto";

// Read only the packet already associated with this published snapshot.
// Never pass the documents, folder, or raw statement text to client components.
export async function expenseItems(store,report,folder){
  const prefix="originals/"+report.year+"-"+String(report.months.length).padStart(2,"0")+"/";
  if(!folder?.startsWith(prefix))return null;
  const bytes=await Promise.all([0,1,2].map(async i=>{
    const file=await store.download(folder+"/"+i+".pdf");
    if(file.error)throw Error("Archive unavailable");
    return new Uint8Array(await file.data.arrayBuffer());
  }));
  return verifiedDetails(report,extract(bytes,true));
}

// Admin-only. Keep earlier questions open when a new month is published.
export async function questions(store){
  const index=await currentIndex(store);
  if(index)return index.warnings.map(({period,text})=>({period,text,
    id:createHash("sha256").update(period+".json|"+text).digest("hex")}));
  const {data,error}=await store.list("",{limit:1000,sortBy:{column:"name",order:"desc"}});
  if(error)throw Error("Archive unavailable");
  const files=data.map(x=>x.name).filter(n=>/^\d{4}-\d{2}\.json$/.test(n));
  const result=[];
  for(let start=0;start<files.length;start+=6){
    const packets=await Promise.all(files.slice(start,start+6).map(async name=>{
      const response=await store.download(name);
      const {warnings=[]}=JSON.parse(await response.data.text());
      return warnings.map(text=>({period:name.slice(0,7),text,
        id:createHash("sha256").update(name+"|"+text).digest("hex")}));
    }));
    result.push(...packets.flat());
  }
  return result;
}
