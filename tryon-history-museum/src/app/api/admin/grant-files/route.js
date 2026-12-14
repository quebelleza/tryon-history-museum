import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {reportStore} from "@/lib/boardStorage";
import {loadWorkspace} from "@/lib/loadWorkspace.mjs";
import {attach,downloadFile,listFiles,InvalidFile} from "@/lib/grantFiles.mjs";

export const dynamic="force-dynamic";
const json=(value,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
async function handle(req,upload){
  const {canFinance,user}=await verifyAdmin();
  if(!canFinance || (upload && req.headers.get("x-thm-grant")!=="1"))
    return json({error:"Financial access required."},403);
  const params=new URL(req.url).searchParams;
  const grant=params.get("grant");
  try{
    const store=await reportStore();
    const state=await loadWorkspace(store);
    if(!state.grants.some(g=>g.id===grant))return json({error:"Grant unavailable."},404);
    if(!upload && params.has("file"))return await downloadFile(store,grant,params.get("file"));
    const list=upload?await attach(store,grant,await req.formData(),user.id):await listFiles(store,grant);
    return json({files:list.map(({id,kind,name,note,at})=>({id,kind,name,note,at}))});
  }catch(e){
    if(e instanceof InvalidFile)return json({error:e.message},400);
    return json({error:"Couldn’t confirm the files. Refresh the list before retrying."},503);
  }
}
export const GET=req=>handle(req,false);
export const POST=req=>handle(req,true);
