"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
const usd=v=>(v/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
export default function Upload(){
  const router=useRouter();
  const [open,setOpen]=useState(false);
  const [files,choose]=useState([]),[preview,setPreview]=useState(null);
  const [busy,setBusy]=useState(false),[message,say]=useState("");
  function select(list){
    if(busy)return;
    choose(Array.from(list));setPreview(null);say("");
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
      else if(response.published){setOpen(false);choose([]);setPreview(null);say("Published to Financial Overview. The original PDFs are archived below.");router.refresh();}
      else setPreview(response);
    }catch{say("Connection interrupted. Check Financial Overview before retrying.");setPreview(null);}
    finally{setBusy(false);}
  }
  const months=preview?.report.months,last=months?.at(-1);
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
    <h2 className="font-display text-2xl">1. Choose the three original PDFs</h2>
    <p>Financial statements, profit and loss by month, and balance sheet by month. Use the same closing month for all three.</p>
    <div onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();select(e.dataTransfer.files);}}
      className="border-2 border-dashed border-[#C4A35A] p-5 space-y-3">
      <p>Drop all three here or select them together · 4 MB combined</p>
      <input aria-label="Select three CPA PDFs" className="max-w-full" type="file" accept=".pdf" multiple disabled={busy}
        onChange={e=>{select(e.target.files);e.target.value="";}}/>
      {files.map((file,i)=><p className="break-all" key={i}>{i+1}. {file.name}</p>)}
    </div>
    {files.length>0 && files.length!==3 && <p>Select three files together to continue.</p>}
    {preview && <div className="space-y-3">
      <h2 className="font-display text-2xl">2. Review {new Date(preview.report.year,months.length-1,1).toLocaleDateString("en-US",{month:"long",year:"numeric"})}</h2>
      <p>Monthly and year-to-date totals checked. {months.length-preview.previous} new month(s). Earlier published figures stay unchanged.</p>
      {[["Income",last.income],["Expenses",last.expenses],["Surplus / shortfall",last.income-last.expenses],["Bank balances",last.bank],["Year-to-date result",last.ytdNet]].map(([k,v])=>
        <div key={k} className="flex justify-between border-b py-1">{k}<b>{usd(v)}</b></div>)}
      {preview.report.warnings.length>0 && <div className="bg-amber-50 p-4 space-y-2">
        <b>Questions to review · No adjustments made</b>
        {preview.report.warnings.map((w,i)=><p key={i}>{w}</p>)}
      </div>}
      <details><summary className="cursor-pointer">Check every month</summary>{months.map((m,i)=><p key={i}>{i+1}/{preview.report.year} · Income {usd(m.income)} · Expenses {usd(m.expenses)} · Bank {usd(m.bank)}</p>)}</details>
      <p>Approval shares summaries with the board. Original files remain in the administrator archive.</p>
    </div>}
    <button onClick={submit} disabled={busy||files.length!==3} className="bg-[#7B2D26] text-white px-5 py-3 disabled:opacity-50">
      {busy?"Please wait…":preview?"Approve & publish to board":"Review figures"}</button>
    <p role="status">{message}</p>
  </section>}
    </div>
  </>;
}
