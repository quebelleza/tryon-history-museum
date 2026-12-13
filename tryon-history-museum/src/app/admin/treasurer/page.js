import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {verifyAdmin} from "@/lib/supabase/adminAuth";
import {reportStore} from "@/lib/boardStorage";
import {checklist,applyChange,dueDate} from "@/lib/treasurer.mjs";

const path="/admin/treasurer";
const money=v=>(v/100).toLocaleString("en-US",{style:"currency",currency:"USD"});
const button="bg-[#73342B] text-white px-4 py-2";
const block="bg-[#FFFDF9] p-6 space-y-4";
const title="font-display text-2xl";
async function loadWorkspace(store){
  const {data,error}=await store.list("workspace",{limit:1,sortBy:{column:"name",order:"desc"}});
  if(error)throw Error();
  if(!data.length)return {version:0,done:{},bills:[],grants:[]};
  const file=await store.download("workspace/"+data[0].name);
  return JSON.parse(await file.data.text());
}
async function setup(){
  "use server";
  if(!(await verifyAdmin()).isAdmin)redirect("/admin/dashboard");
  try{await reportStore(true);}catch{redirect(path+"?message=failed");}
  revalidatePath(path);
}
async function save(form){
  "use server";
  const {user,isAdmin}=await verifyAdmin();
  if(!isAdmin)redirect("/admin/dashboard");
  const input=Object.fromEntries(form);
  let message="failed";
  try{
    const store=await reportStore(true);
    const state=await loadWorkspace(store);
    if(+input.version!==state.version)message="conflict";
    else{
      const now=new Date().toISOString();
      message="invalid";
      applyChange(state,input,user.id,randomUUID(),now);
      state.version++;state.updatedBy=user.id;state.updatedAt=now;
      message="failed";
      const filename="workspace/"+String(state.version).padStart(10,"0")+".json";
      const result=await store.upload(filename,JSON.stringify(state),{contentType:"application/json",upsert:false});
      if(!result.error)message="saved";
    }
  }catch{ /* Keep private details out of errors. */ }
  revalidatePath(path);
  redirect(path+"?"+new URLSearchParams({month:input.month,message}));
}
function Field({label,name,type="text",value}){
  return <label className="block">{label}<input className="block w-full p-2 border bg-white" required name={name} type={type} defaultValue={value} maxLength={120} step={type==="number"?"0.01":undefined} min={type==="number"?0:undefined}/></label>;
}
export default async function Treasurer({searchParams}){
  if(!(await verifyAdmin()).isAdmin)redirect("/admin/dashboard");
  const today=new Date().toLocaleDateString("sv-SE",{timeZone:"America/New_York"});
  const month=/^20\d\d-(0[1-9]|1[0-2])$/.test(searchParams.month)?searchParams.month:today.slice(0,7);
  const state=await reportStore().then(loadWorkspace).catch(()=>null);
  if(!state)return <main className="p-10"><h1 className={title}>Treasurer’s workspace</h1>
    <p className="my-5">{searchParams.message==="failed"?"Cannot confirm private storage. Ask the site administrator to check Supabase access.":"Private storage must be available before saving shared records."}</p>
    <form action={setup}><button className={button}>Set up private workspace</button></form></main>;
  const hidden=(action,key="")=><>
    <input type="hidden" name="version" value={state.version}/>
    <input type="hidden" name="action" value={action}/>
    <input type="hidden" name="key" value={key}/>
    <input type="hidden" name="month" value={month}/>
  </>;
  function reminder(date){
    const days=Math.round((Date.parse(date)-Date.parse(today))/86400000);
    return <span className={days<=7?"font-semibold text-[#7B2D26]":""}>{date}{days<0?" · Overdue":days===0?" · Today":days<=7?" · Due soon":""}</span>;
  }
  function completion(key,label,date){
    const done=state.done[month+"/"+key];
    return <form key={key} action={save} className="flex flex-wrap justify-between gap-3 items-center border-b pb-3">
      {hidden("complete",key)}
      <div>{label}<br/>{done?<span className="text-green-800">Completed {new Date(done.at).toLocaleDateString("en-US",{timeZone:"America/New_York"})}</span>:date&&reminder(date)}</div>
      <button className="border py-1 px-3">{done?"Undo":date?"Mark paid":"Mark done"}</button>
    </form>;
  }
  function editor(kind,g){
    return <form key={state.version} action={save} className="grid sm:grid-cols-2 gap-4 py-4">
      {hidden(kind,g?.id)}
      <Field name="name" label={kind==="bill"?"Bill name":"Grant or fund"} value={g?.name}/>
      <Field name="owner" label="Responsible person" value={g?.owner}/>
      <Field name="due" type="date" label={kind==="bill"?"First due date":"Next reporting deadline"} value={g?.due}/>
      <Field name="amount" type="number" label={kind==="bill"?"Expected monthly cost ($)":"Award or allocation ($)"} value={g?g.amount/100:""}/>
      {kind==="grant" && <><Field name="received" type="number" label="Total received ($)" value={g?g.received/100:0}/>
        <Field name="spent" type="number" label="Total spent ($)" value={g?g.spent/100:0}/></>}
      <button className={button}>{g?"Save changes":kind==="bill"?"Add monthly bill":"Add fund"}</button>
    </form>;
  }
  const bills=state.bills.filter(b=>b.start.slice(0,7)<=month && (!b.stop||month<b.stop)).sort((a,b)=>dueDate(a,month).localeCompare(dueDate(b,month)));
  const messages=new Map([["saved","Changes saved."],["invalid","Check amounts, dates and duplicate bill names."],["conflict","The workspace changed. Review the latest version and try again."],["failed","Could not confirm the save. Reload before retrying."]]);
  return <main className="p-5 lg:p-10 space-y-5 max-w-5xl">
    <h1 className="font-display text-4xl">Treasurer’s workspace</h1>
    <p>Shared reminders only. Marking a bill paid does not move money or change the CPA reports.</p>
    <p role="status">{messages.get(searchParams.message)}</p>
    <form className="flex flex-wrap gap-4"><input aria-label="Working month" type="month" name="month" defaultValue={month}/><button className={button}>Show month</button></form>
    <section className={block}><h2 className={title}>Monthly bills · {month}</h2>
      {!bills.length && <p>No recurring bills scheduled this month.</p>}
      {bills.map(b=><div key={b.id}>{completion(b.id,b.name+" · "+money(b.amount)+" · "+b.owner,dueDate(b,month))}
        <details><summary className="cursor-pointer text-sm">Manage schedule</summary><form action={save}>{hidden("retire",b.id)}<button className="underline">Stop from {month} onward</button></form></details></div>)}
      <details><summary className="cursor-pointer">Add a recurring bill</summary>{editor("bill")}</details>
    </section>
    <section className={block}><h2 className={title}>Month-end checklist · {month}</h2>
      {checklist.map((label,i)=>completion("task"+i,label))}
    </section>
    <section className={block}><h2 className={title}>Grants and restricted funds · Current balances</h2>
      <p>These running totals apply across all months. Check restrictions against the original award before spending.</p>
      {state.grants.map(g=><div className="border-t py-3" key={g.id}>
        <b>{g.name} · {g.owner}</b><p>Report due {reminder(g.due)}</p>
        <p>Award {money(g.amount)} · Received {money(g.received)} · Spent {money(g.spent)}</p>
        <p>Received funds left {money(g.received-g.spent)} · Award left {money(g.amount-g.spent)}</p>
        <details><summary className="cursor-pointer underline">Update totals or deadline</summary>{editor("grant",g)}</details>
      </div>)}
      <details><summary className="cursor-pointer">Add a grant or restricted fund</summary>{editor("grant")}</details>
    </section>
  </main>;
}
