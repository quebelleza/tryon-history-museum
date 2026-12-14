"use client";
import {useState} from "react";

const categories={award:"Award letter or agreement",receipt:"Receipt or invoice",support:"Supporting document",report:"Submitted report"};
const field="block mt-1 w-full border bg-white p-2";

export default function GrantFiles({grant}){
  const [files,setFiles]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,say]=useState("");
  const url="/api/admin/grant-files?grant="+encodeURIComponent(grant);
  async function request(form){
    if(busy)return;
    const data=form?new FormData(form):null;
    if(data && data.get("file")?.size>4000000){say("Choose a file up to 4 MB.");return;}
    setBusy(true);
    say(form?"Uploading…":"Loading documents…");
    try{
      const response=await fetch(url,form?{method:"POST",headers:{"x-thm-grant":"1"},body:data}:{cache:"no-store"});
      const result=await response.json();
      if(!response.ok){say(result.error);return;}
      setFiles(result.files);
      if(form){
        form.reset();
        form.elements.namedItem("kind").value=result.files.some(f=>f.kind==="award")?"receipt":"award";
      }
      say(form?"Document saved. Financial totals are unchanged.":"");
    }catch{say("Couldn’t confirm the files. Refresh the list before retrying.");}
    finally{setBusy(false);}
  }
  return <details onToggle={e=>{if(e.currentTarget.open && !files)request();}}>
    <summary className="cursor-pointer underline py-1">Documents{files && " ("+files.length+")"}</summary>
    <div className="mt-2 p-4 bg-[#f7f3ec] border-l-4 border-[#b79d58] space-y-3">
      <div className="flex flex-wrap gap-3 justify-between">
        <p>Only people with financial access can upload and download files.</p>
        <button type="button" disabled={busy} className="underline" onClick={()=>request()}>Refresh list</button>
      </div>
      {files?.length===0 && <p>No documents on file yet.</p>}
      {Object.entries(categories).map(([key,label])=>{
        const group=files?.filter(f=>f.kind===key);
        return group?.length?<div key={key}>
          <h4 className="font-semibold text-[#73342b]">{label}</h4>
          {group.map(f=><div key={f.id} className="flex flex-wrap gap-2 justify-between border-b py-2">
            <div className="min-w-0 break-words">
              <a className="underline" download href={url+"&file="+f.id}>{f.name} ↓</a>
              {f.note && <p>{f.note}</p>}
            </div>
            <span className="text-sm">Added {new Date(f.at).toLocaleDateString("en-US",{timeZone:"America/New_York"})}</span>
          </div>)}
        </div>:null;
      })}
      {files && <form onSubmit={e=>{e.preventDefault();request(e.currentTarget);}}>
        <fieldset disabled={busy} className="grid sm:grid-cols-2 gap-3">
          <label>Document type<select name="kind" className={field} defaultValue={files.some(f=>f.kind==="award")?"receipt":"award"}>
            {Object.entries(categories).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Note (optional)<input className={field} name="note" maxLength={120} placeholder="Vendor, event or purpose"/></label>
          <label>PDF, JPG or PNG · up to 4 MB<input name="file" type="file" required accept=".pdf,.jpg,.jpeg,.png" className={field}/></label>
          <button className="self-end bg-[#73342b] text-white py-3 px-4 disabled:opacity-50">Upload document</button>
        </fieldset>
        <p className="text-sm mt-2">Save receipts here for reporting. Update Total spent separately.</p>
      </form>}
      <p role="status">{message}</p>
    </div>
  </details>;
}
