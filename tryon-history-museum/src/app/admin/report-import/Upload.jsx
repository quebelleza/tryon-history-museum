"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {money} from "@/lib/financeView.mjs";
export default function Upload(){
  const router=useRouter();
  const [open,setOpen]=useState(false);
  const [files,choose]=useState([]),[preview,setPreview]=useState(null);
  const [busy,setBusy]=useState(false),[message,say]=useState("");
  const large=files.reduce((n,f)=>n+f.size,0)>4000000;
  function select(list){
    if(busy)return;
    choose(list);setPreview(null);say("");
  }
  async function submit(){
    const data=new FormData();
    files.forEach(f=>data.append("reports",f));
    if(preview)data.append("approve",preview.digest);
    setBusy(true);say("");
    try{
      const res=await fetch("/api/admin/cpa",{method:"POST",body:data,headers:{"x-thm-import":"1"}});
      const response=await res.json();
      if(!res.ok){say(response.error);setPreview(null);}
      else if(response.published){
        setOpen(false);choose([]);setPreview(null);
        say(response.updated?"Reports saved. Financial Overview updated.":"Saved to the archive. Dashboard figures are unchanged.");
        router.refresh();
      }else setPreview(response);
    }catch{say("Connection interrupted. Check the archive before retrying.");setPreview(null);}
    finally{setBusy(false);}
  }
  return <>
    <div className="flex flex-wrap items-center gap-4">
      <button type="button" aria-expanded={open} aria-controls="report-upload" disabled={busy}
        onClick={()=>{select([]);setOpen(!open);}}
        className={open?"px-5 py-3 border border-[#73342B] text-[#73342B]":"px-5 py-3 text-white bg-[#73342B]"}>
        {open?"Cancel import":"+ Import new reports"}
      </button>
      {!open && <p role="status">{message}</p>}
    </div>
    <div id="report-upload" hidden={!open}>
    {open && <section className="bg-[#FFFDF9] p-6 space-y-5">
      <h2 className="font-display text-2xl">Add financial reports</h2>
      <p>Select one or more PDFs. We’ll compare them with the archive and published figures before you approve any changes.</p>
      <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();select([...files,...e.dataTransfer.files]);}}
        className="border-2 border-dashed border-[#C4A35A] p-5 space-y-3">
        <p>Drop PDFs here or browse · 4 MB combined per upload</p>
        <label className="inline-block cursor-pointer underline focus-within:ring-2">Browse files
          <input className="sr-only" type="file" accept=".pdf" multiple disabled={busy}
            onChange={e=>{select([...files,...e.target.files]);e.target.value="";}}/>
        </label>
        {files.map((file,i)=><div className="flex gap-4 justify-between" key={i}><span className="break-all">{file.name}</span>
          <button disabled={busy} className="underline" aria-label={"Remove "+file.name} onClick={()=>select(files.filter((_,j)=>i!==j))}>Remove</button></div>)}
      </div>
      {large&&<p role="alert">Remove some files and upload them separately to stay under 4 MB.</p>}
      {preview && <div className="space-y-3" aria-live="polite">
        <h2 className="font-display text-2xl">Review changes</h2>
        {preview.review.map((r,i)=><div className="border-b pb-2 break-all" key={i}>{r.name}<p className="font-semibold">{r.period&&r.period+" · "}{r.status}</p></div>)}
        {preview.changes.length>0?<div className="overflow-x-auto">
          <table className="w-full text-right tabular-nums"><thead><tr>{["Month","Change","Income","Expenses","Net","Bank"].map(k=><th className="p-2" key={k}>{k}</th>)}</tr></thead>
          <tbody>{preview.changes.map(r=><tr key={r.period}><th>{r.period}</th><td>{r.existing?"More detail":"New"}</td>
            {[r.income,r.expenses,r.net,r.bank].map((v,i)=><td className="p-2" key={i}>{v==null?"—":money(v)}</td>)}</tr>)}</tbody></table>
          <p>Missing amounts stay blank. Matching figures are counted once. Only approved summaries are shared with the board.</p>
          {preview.changes.some(r=>r.rounded)&&<p>Some figures come from a summary rounded to whole dollars.</p>}
        </div>:<p>{preview.count?"No figures will change. Only the new documents will be archived.":"Already on file. Nothing to add."}</p>}
        {preview.warnings.map((w,i)=><p key={i} className="bg-amber-50 p-3">{w.period} · {w.text}</p>)}
      </div>}
      {preview?.count!==0&&<button onClick={submit} disabled={busy||!files.length||large} className="bg-[#7B2D26] text-white px-5 py-3 disabled:opacity-50">
        {busy?"Please wait…":!preview?"Check reports":preview.changes.length?"Approve & publish to board":"Save to archive only"}</button>}
      <p role="status">{message}</p>
    </section>}
    </div>
  </>;
}
