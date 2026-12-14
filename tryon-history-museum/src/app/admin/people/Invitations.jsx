"use client";
import Link from "next/link";
import {useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {audiences,inAudience} from "@/lib/invitations.mjs";

export default function Invitations({rows,live}){
  const [scope,group]=useState("board");
  const [excluded,exclude]=useState([]);
  const [results,report]=useState({});
  const [sending,busy]=useState(false);
  const stop=useRef(false);
  const router=useRouter();
  const audience=rows.filter(p=>inAudience(p,scope));
  const ready=audience.filter(p=>!p.hold && !results[p.id]);
  const selected=ready.filter(p=>!excluded.includes(p.id));
  const held=audience.filter(p=>p.hold && !results[p.id]);
  const completed=Object.values(results);
  async function send(){
    if(!live || sending || !selected.length || !window.confirm("Send "+selected.length+" individual login invitation(s) now? Group · "+audiences[scope]+". No dashboard privileges will be granted."))return;
    stop.current=false;
    busy(true);
    try{
      for(const p of selected){
        if(stop.current)break;
        let status="Check delivery before retrying";
        try{
          const response=await fetch("/api/admin/member-login",{method:"POST",
            headers:{"Content-Type":"application/json","x-thm-access":"1"},
            body:JSON.stringify({id:p.id,action:"invite",email:p.account.setup.email,target:null,role:null,scope})});
          const result=await response.json();
          if(response.ok) status="Sent";
          else {status=result.error || status;stop.current=true;}
        }catch{stop.current=true;}
        report(prev=>({...prev,[p.id]:{name:p.name,email:p.email,status}}));
        if(!stop.current)await new Promise(done=>setTimeout(done,1000));
      }
    }finally{busy(false);router.refresh();}
  }
  return <main className="max-w-3xl mx-auto my-6 bg-[#fffdf9] border-t-4 border-[#ba9f58] p-6 md:p-10 font-body">
    {!sending && <Link className="underline text-[#73342b]" href="/admin/people">← People &amp; permissions</Link>}
    <h1 className="font-display text-4xl mt-5">Invite a group</h1>
    <div className="space-y-4 mt-4">
      <p>Each person gets a private link to verify their email and choose a password. Board and financial permissions stay unchanged.</p>
      <label className="block">Invitation group
        <select className="block p-3 mt-1 border max-w-full" value={scope} disabled={sending}
          onChange={e=>{group(e.target.value);exclude([]);}}>
          {Object.entries(audiences).map(([key,label])=><option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <p>{selected.length} selected · {ready.length} eligible · {held.length} skipped</p>
      {ready.length>0 && <>
        <label className="flex gap-3 font-semibold"><input type="checkbox" disabled={sending}
          checked={selected.length===ready.length} onChange={e=>exclude(e.target.checked?[]:ready.map(p=>p.id))}/> Select all eligible people</label>
        <div className="max-h-72 overflow-y-auto border divide-y">
          {ready.map(p=><label key={p.id} className="flex gap-3 p-3 items-center break-all">
            <input type="checkbox" checked={!excluded.includes(p.id)} disabled={sending}
              onChange={e=>exclude(e.target.checked?excluded.filter(id=>id!==p.id):[...excluded,p.id])}/>
            <span>{p.name} · {p.account.setup.email}</span></label>)}
        </div>
      </>}
      {held.length>0 && <details><summary className="cursor-pointer">Why people were skipped ({held.length})</summary>
        <ul className="max-h-64 overflow-y-auto">{held.map((p,i)=><li key={i} className="py-2">{p.name} · {p.hold}</li>)}</ul>
      </details>}
      {!live?<p className="text-[#73342b] font-semibold">Preview only. Send from the live site so everyone can open their invitation.</p>:
        sending?<button className="underline" onClick={()=>{stop.current=true;}}>Stop after this email</button>:
        <button className="bg-[#73342b] text-white p-3 disabled:opacity-50" disabled={!selected.length} onClick={send}>Send {selected.length} invitation{selected.length===1?"":"s"}</button>}
      <p role="status">{sending?"Sending one at a time. Keep this page open. ":""}{completed.length>0 && completed.filter(r=>r.status==="Sent").length+" sent this session."}</p>
      {completed.length>0 && <ul className="max-h-48 overflow-y-auto">{completed.map(r=><li key={r.email}>{r.name} · {r.email} · {r.status}</li>)}</ul>}
    </div>
  </main>;
}
