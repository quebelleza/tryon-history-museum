"use client";
import Link from "next/link";
import {useState} from "react";
import {useRouter} from "next/navigation";

const donors = {gillette:"Gillette Circle",simone:"Nina Simone Circle",pacolet:"Pacolet Society",fitzgerald:"Fitzgerald Society"};
const action="bg-[#73342b] text-white px-5 py-3 font-semibold disabled:opacity-50";
const field="bg-white border border-[#d8cec1] p-3 max-w-full";
const link="text-[#73342b] font-semibold underline underline-offset-4";
const active=p=>["active","expiring_soon"].includes(p.status);
const volunteer=p=>p.board || p.volunteers.some(v=>v.status==="active");
const access=a=>!a?"":a.missing?"Check login":!a.id?"No linked login":a.role==="admin"?"Administrator":a.role==="board_member"?(a.finance?"Board + finance":"Board dashboard"):"No dashboard";

function Editor({p,close}) {
  const a=p.account;
  const router=useRouter();
  const [board,setBoard]=useState(p.board);
  const [level,setLevel]=useState(a?.finance?"finance":a?.role);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const role=level==="finance"?"board_member":level;
  const next={id:p.id,role,board,finance:level==="finance",expected:{id:a?.id,updated:a?.updated}};
  async function save(url,method,body,message){
    if(!window.confirm(message))return;
    setBusy(true);
    try{
      const response=await fetch(url,{method,headers:{"Content-Type":"application/json","x-thm-access":"1"},body:JSON.stringify(body)});
      if(!response.ok)throw new Error((await response.json()).error);
      router.refresh();
      close("Saved changes for "+p.name+".");
    }catch(e){setError(e.message || "Could not save changes.");setBusy(false);}
  }
  return <div className="bg-[#faf6ee] p-5 border-l-4 border-[#b69b53] space-y-5">
    <div className="flex gap-5 flex-wrap">
      {p.id && <Link className={link} href={"/admin/members/"+p.id}>Member record →</Link>}
      {!p.volunteers.length && a && <Link className={link} href="/admin/volunteers/new">Add volunteer record →</Link>}
    </div>
    {p.volunteers.map(v=><div key={v.id} className="flex flex-wrap items-center gap-4">
      <Link className={link} href={"/admin/volunteers/"+v.id}>{v.docent?"Docent":"Volunteer"} record →</Link>
      <span>Volunteer status · {v.status}</span>
      {<button disabled={busy} className={link} onClick={()=>{
        const status=v.status==="active"?"inactive":"active";
        save("/api/admin/volunteers/"+v.id,"PATCH",{status},"Mark "+p.name+" "+status+" as a volunteer on the shared record? "+(p.board?"Board membership stays active.":"Membership will be recalculated."));
      }}>Mark {v.status==="active"?"inactive":"active"}</button>}
    </div>)}
    {!p.id && <p>No linked member record. Check for an existing member before adding anyone. Service is shown here until the records are linked.</p>}
    {a && !a.missing && <fieldset className="space-y-4" disabled={busy}>
      <legend className="font-display text-2xl">Board service &amp; dashboard access</legend>
      <p>{a.id?"Login · "+a.login:"No linked login. Board service can be recorded without granting access."}</p>
      <label className="flex gap-2 items-center"><input type="checkbox" checked={board} onChange={e=>{
        setBoard(e.target.checked);
        if(!e.target.checked && role==="board_member")setLevel("member");
      }}/> Current board member · includes active volunteer and membership status</label>
      {a.id && <label className="block">Dashboard access
        <select className={field+" block mt-2"} value={level} disabled={a.self} onChange={e=>setLevel(e.target.value)}>
          <option value="member">No dashboard access</option>
          {board && <option value="board_member">Board dashboard and financial overview</option>}
          {board && <option value="finance">Board dashboard + financial tools</option>}
          <option value="admin">Administrator · full control</option>
        </select>
      </label>}
      {a.self && <p>Another administrator must change your access.</p>}
      {role==="admin" && <p>Administrators keep full access even when board service ends.</p>}
      {level==="finance" && <p>Includes transactions, Stripe review, the treasurer’s workspace and publishing CPA reports.</p>}
      <button className={action} disabled={board===p.board && role===a.role && next.finance===a.finance}
        onClick={()=>save("/api/admin/promote","POST",next,"Save for "+p.name+" ("+(a.login||p.email)+")?\nBoard service · "+(board?"Yes":"No")+"\nAccess · "+access({...a,...next,id:a.id})+"\nThis changes the shared record immediately.")}>Review changes</button>
    </fieldset>}
    {a?.missing && <p>Unable to verify this login. Access changes are disabled.</p>}
    {error && <p role="alert">{error}</p>}
    <button className={link} onClick={()=>close("")}>Close</button>
  </div>;
}

export default function People({rows,admin,initial}){
  const [search,setSearch]=useState("");
  const [filter,setFilter]=useState("Everyone");
  const [selected,select]=useState(initial);
  const [message,notify]=useState("");
  const [limit,show]=useState(30);
  const filters={"Everyone":()=>true,"Active members":active,"Board":p=>p.board,"Active volunteers":volunteer,
    "Inactive volunteers":p=>!volunteer(p)&&p.volunteers.some(v=>v.status==="inactive"),
    "Docents":p=>p.volunteers.some(v=>v.docent),"Donor circles":p=>!!donors[p.donor],
    "Unlinked volunteers":p=>!p.id,...(admin?{"Administrators":p=>p.account?.role==="admin","Financial access":p=>p.account?.finance||p.account?.role==="admin"}:{})};
  const matches=rows.filter(p=>filters[filter](p) && [p.name,p.email,donors[p.donor],p.account?.login].join(" ").toLowerCase().includes(search.toLowerCase().trim()));
  const key=p=>p.id || "v-"+p.volunteers[0].id;
  if(selected)matches.sort((a,b)=>Number(key(b)===selected)-Number(key(a)===selected));
  return <main className="p-5 md:p-10 font-body text-[#281d18] max-w-7xl mx-auto">
    <p className="uppercase tracking-widest text-xs text-[#73342b]">Museum administration</p>
    <h1 className="font-display text-4xl my-4">People &amp; permissions</h1>
    <p className="mb-6">Board members and active volunteers have active membership throughout their service. Giving and dashboard access are tracked separately.</p>
    <div className="grid grid-cols-2 md:grid-cols-4 bg-[#fffdf9] border-t-4 border-[#ba9f58]">
      {["Active members","Board","Active volunteers","Donor circles"].map(f=><button key={f} aria-pressed={filter===f}
        className={"text-left border-r p-5 "+(filter===f?"bg-[#73342b] text-white":"")} onClick={()=>{setFilter(f);setSearch("");select("");show(30);}}>
        {f}<span className="block text-3xl mt-2 font-display">{rows.filter(filters[f]).length}</span></button>)}
    </div>
    <div className="flex flex-wrap gap-3 items-center my-6">
      <input type="search" className={field+" flex-1 min-w-0"} aria-label="Find a person" placeholder="Name, email or donor circle" value={search} onChange={e=>{setSearch(e.target.value);select("");show(30);}}/>
      <select className={field} aria-label="Filter directory" value={filter} onChange={e=>{setFilter(e.target.value);select("");show(30);}}>
        {Object.keys(filters).map(f=><option key={f}>{f}</option>)}
      </select>
      {admin && <Link className={action} href="/admin/members/new">+ Add member</Link>}
    </div>
    <p role="status" className="mb-3">{message} {matches.length} results</p>
    {matches.slice(0,limit).map(p=><section key={key(p)} className="bg-[#fffdf9] border-b border-[#e3dbce]">
      <button className="w-full p-5 text-left grid md:grid-cols-4 gap-3 items-center hover:bg-[#faf6ee]" aria-expanded={selected===key(p)}
        onClick={()=>{select(selected===key(p)?"":key(p));notify("");}}>
        <span className="break-words"><strong>{p.name}</strong><span className="block text-sm text-stone-600">{p.email}</span></span>
        <span className="capitalize">{p.status.replaceAll("_"," ")}<small className="block normal-case text-[#436353]">{p.service?"Through "+p.service.toLowerCase()+" service":""}</small></span>
        <span className="flex gap-1 flex-wrap">{[p.board&&"Board",volunteer(p)?"Active volunteer":p.volunteers.length?"Volunteer · "+p.volunteers[0].status:null,p.volunteers.some(v=>v.docent)&&"Docent",donors[p.donor]].filter(Boolean).map(x=><span key={x} className="text-xs bg-[#efe8d8] px-2 py-1">{x}</span>)}</span>
        <span className="text-[#73342b] text-right">{p.account?access(p.account):"Details"} {selected===key(p)?"−":"+"}</span>
      </button>
      {selected===key(p) && <Editor p={p} close={msg=>{select("");notify(msg);}}/>}
    </section>)}
    {matches.length>limit && <button className={action+" mt-4"} onClick={()=>show(limit+30)}>Show more</button>}
  </main>;
}
