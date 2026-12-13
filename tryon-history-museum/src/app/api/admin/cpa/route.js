import {createHash,randomUUID} from "node:crypto";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {reportStore,latest} from "@/lib/boardStorage";
import {checkReport,fields,expenseGroups} from "@/lib/boardReport.mjs";
import {extract} from "@/lib/cpaReport.mjs";
import {revalidatePath} from "next/cache";

export const dynamic="force-dynamic";
function error(message,status=400){return Response.json({error:message},{status});}
export async function POST(request){
  const {user,isAdmin}=await verifyAdmin();
  if(!isAdmin || request.headers.get("x-thm-import")!=="1")return error("Administrator access required.",403);
  if(+request.headers.get("content-length")>4200000)return error("Choose three PDFs under 4 MB combined.");
  let report, files, form;
  try{
    form=await request.formData();
    const input=form.getAll("reports");
    if(input.length!==3 || input.reduce((n,f)=>n+f.size,0)>4000000)return error("Choose three PDFs under 4 MB combined.");
    files=await Promise.all(input.map(async f=>Buffer.from(await f.arrayBuffer())));
    report=extract(files);
  }catch{
    return error("We couldn’t verify the totals or layout. Choose the original financial statements, P&L by month and balance sheet by month for the same period. Scans and password-protected files aren’t supported.");
  }
  const digest=createHash("sha256").update(JSON.stringify(report)).digest("hex");
  const period=report.year+"-"+String(report.months.length).padStart(2,"0");
  try{
    const store=await reportStore(true);
    const prior=(await latest(store,report.year)).report;
    try{checkReport(report,prior);}
    catch{
      const changed=prior.months.findIndex((m,i)=>{
        const next=report.months[i];
        return !next || fields.some(k=>m[k]!==next[k]) || (m.spending && expenseGroups.some(k=>m.spending[k]!==next.spending[k]));
      });
      return error("A previously published month is missing or changed ("+(changed+1)+"/"+report.year+"). Review with the CPA. No figures were replaced.",409);
    }
    if(prior?.months.length===report.months.length)return error("This period is already published. No changes made.",409);
    if(!form.has("approve"))return Response.json({report,digest,previous:prior?.months.length||0});
    if(form.get("approve")!==digest)return error("The figures changed. Review again.");
    const folder="originals/"+period+"/"+randomUUID();
    for(const [i,file] of files.entries()){
      const saved=await store.upload(folder+"/"+i+".pdf",file,{contentType:"application/pdf",upsert:false});
      if(saved.error)throw Error();
    }
    const record={...report,folder,approvedBy:user.id,approvedAt:new Date().toISOString()};
    const result=await store.upload(period+".json",JSON.stringify(record),{contentType:"application/json",upsert:false});
    if(result.error)throw Error();
    revalidatePath("/admin/dashboard");
    revalidatePath("/admin/financial-overview");
    revalidatePath("/admin/report-import");
    return Response.json({published:true});
  }catch{return error("Couldn’t confirm private storage. Check the latest published month before retrying.",503);}
}

export async function GET(request){
  if(!(await verifyAdmin()).isAdmin)return error("Administrator access required.",403);
  const params=new URL(request.url).searchParams;
  const period=params.get("period"), slot=params.get("file");
  if(!/^\d{4}-\d{2}$/.test(period)||!/^[012]$/.test(slot))return error("Invalid selection.");
  try{
    const store=await reportStore();
    const source=await store.download(period+".json");
    const {folder}=JSON.parse(await source.data.text());
    if(!folder?.startsWith("originals/"+period+"/"))throw Error();
    const original=await store.download(folder+"/"+slot+".pdf");
    if(original.error)throw Error();
    return new Response(original.data,{headers:{"Content-Type":"application/pdf","Cache-Control":"private, no-store","Content-Disposition":'attachment; filename="THM-'+period+'-'+slot+'.pdf"'}});
  }catch{return error("Original unavailable.",404);}
}
