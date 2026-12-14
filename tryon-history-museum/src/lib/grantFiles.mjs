import {createHash,randomUUID} from "node:crypto";

const formats={
  pdf:[37,80,68,70,45], jpg:[255,216,255], png:[137,80,78,71,13,10,26,10]
};
export const maxBytes=4000000;
export class InvalidFile extends Error {}
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
function folder(grant){
  if(!/^[a-f0-9-]{36}$/i.test(grant))throw new InvalidFile("Unknown grant.");
  return "grant-files/"+grant;
}

// Independent per-grant snapshots keep document activity out of financial totals.
export async function listFiles(store,grant){
  const path=folder(grant)+"/index";
  const {data,error}=await store.list(path,{limit:1,sortBy:{column:"name",order:"desc"}});
  if(error)throw Error();
  if(!data.length)return [];
  const file=await store.download(path+"/"+data[0].name);
  if(file.error)throw Error();
  const list=JSON.parse(await file.data.text());
  if(!Array.isArray(list))throw Error();
  return list;
}

export async function attach(store,grant,form,user){
  const file=form.get("file"),kind=form.get("kind");
  const note=String(form.get("note")||"").trim();
  if(!["award","receipt","support","report"].includes(kind) || note.length>120)
    throw new InvalidFile("Choose a document type and limit the note to 120 characters.");
  if(!file?.size || file.size>maxBytes || typeof file.arrayBuffer!=="function")
    throw new InvalidFile("Choose a file up to 4 MB.");
  const bytes=Buffer.from(await file.arrayBuffer());
  const ext=Object.keys(formats).find(k=>formats[k].every((byte,i)=>bytes[i]===byte));
  if(!ext || !file.name.toLowerCase().replace(/\.jpeg$/,".jpg").endsWith("."+ext))
    throw new InvalidFile("Use a PDF, JPG or PNG file.");
  const hash=digest(bytes);
  const list=await listFiles(store,grant);
  if(list.some(d=>d.hash===hash))throw new InvalidFile("This file is already on this grant.");
  const id=randomUUID();
  const name=file.name.replace(/[\x00-\x1f/\\]/g,"_").slice(0,180);
  const doc={id,hash,kind,name,ext,note,user,at:new Date().toISOString()};
  const path=folder(grant)+"/originals/"+id;
  const upload=await store.upload(path,bytes,{contentType:"application/octet-stream",upsert:false});
  if(upload.error)throw Error();
  const next=[doc,...list];
  const index=folder(grant)+"/index/"+String(next.length).padStart(10,"0")+".json";
  const saved=await store.upload(index,JSON.stringify(next),{contentType:"application/json",upsert:false});
  if(saved.error){
    // Only remove our own unreferenced object on a confirmed version collision.
    if(Number(saved.error.statusCode)===409)await store.remove([path]);
    throw Error();
  }
  return next;
}

export async function downloadFile(store,grant,id){
  const doc=(await listFiles(store,grant)).find(d=>d.id===id);
  if(!doc || !/^[a-f0-9-]{36}$/.test(id))throw new InvalidFile("Document unavailable.");
  const original=await store.download(folder(grant)+"/originals/"+id);
  if(original.error)throw Error();
  const bytes=Buffer.from(await original.data.arrayBuffer());
  if(digest(bytes)!==doc.hash)throw Error();
  return new Response(bytes,{headers:{
    "Content-Type":"application/octet-stream","X-Content-Type-Options":"nosniff",
    "Cache-Control":"private, no-store",
    "Content-Disposition":"attachment; filename*=UTF-8''"+encodeURIComponent(doc.name).replace(/'/g,"%27")
  }});
}
