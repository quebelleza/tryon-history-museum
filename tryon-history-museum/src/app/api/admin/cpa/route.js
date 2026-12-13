import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {reportStore} from "@/lib/boardStorage";
import {currentIndex,loadForImport,planImport,commitImport} from "@/lib/reportImports.mjs";
import {revalidatePath} from "next/cache";

export const dynamic="force-dynamic";
function error(message,status=400){return Response.json({error:message},{status});}
export async function POST(request){
  const {user,canFinance}=await verifyAdmin();
  if(!canFinance || request.headers.get("x-thm-import")!=="1")return error("Financial access required.",403);
  if(+request.headers.get("content-length")>4200000)return error("Choose PDFs under 4 MB combined.");
  let inputs,form;
  try{
    form=await request.formData();
    const input=form.getAll("reports");
    if(!input.length||input.reduce((n,f)=>n+f.size,0)>4000000)return error("Choose one or more PDFs under 4 MB combined.");
    inputs=await Promise.all(input.map(async file=>{
      const bytes=Buffer.from(await file.arrayBuffer());
      if(bytes.subarray(0,5).toString()!=="%PDF-"||!bytes.includes("%%EOF"))throw Error();
      return {name:file.name.slice(0,160),bytes};
    }));
  }catch{return error("Choose valid PDF files.");}
  try{
    const store=await reportStore(true);
    const prior=await loadForImport(store);
    const plan=planImport(prior,inputs);
    if(!form.has("approve"))return Response.json(plan.preview);
    if(!plan.preview.count||form.get("approve")!==plan.preview.digest)return error("The archive or selection changed. Review again.",409);
    await commitImport(store,plan,user.id);
    for(const page of ["dashboard","financial-overview","report-import","treasurer"])revalidatePath("/admin/"+page);
    return Response.json({published:true,updated:plan.preview.changes.length});
  }catch(e){
    if(e instanceof RangeError&&e.message.startsWith("The figures for "))return error(e.message,409);
    return error("We couldn’t confirm the archive or verify all totals. Refresh and review before retrying.",503);
  }
}

export async function GET(request){
  if(!(await verifyAdmin()).canFinance)return error("Financial access required.",403);
  const params=new URL(request.url).searchParams;
  const period=params.get("period"),slot=params.get("file"),id=params.get("id");
  try{
    const store=await reportStore();
    let path,filename;
    if(id&&/^[a-f0-9]{64}$/.test(id)){
      const record=(await currentIndex(store))?.documents.find(d=>d.id===id);
      if(!record)throw Error();
      path=record.path;
      filename="THM-"+(record.period||"archive")+"-"+record.kind+"-"+id.slice(0,8);
    }else{
      if(!/^\d{4}-\d{2}$/.test(period)||!/^[012]$/.test(slot))return error("Invalid selection.");
      const source=await store.download(period+".json");
      const {folder}=JSON.parse(await source.data.text());
      if(!folder?.startsWith("originals/"+period+"/"))throw Error();
      path=folder+"/"+slot+".pdf";
      filename="THM-"+period+"-"+slot;
    }
    const original=await store.download(path);
    if(original.error)throw Error();
    return new Response(original.data,{headers:{"Content-Type":"application/pdf","Cache-Control":"private, no-store","Content-Disposition":'attachment; filename="'+filename+'.pdf"'}});
  }catch{return error("Original unavailable.",404);}
}
