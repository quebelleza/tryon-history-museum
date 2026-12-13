"use client";
import {useState} from "react";

export function accessLabel(a){
  if(!a) return "";
  if(a.missing || a.setup?.error) return "Check login";
  if(a.setup?.action==="link") return "Login found";
  if(!a.id) return a.setup?.action==="resend"?"Awaiting sign-in":"No login";
  if(a.role==="admin") return "Administrator";
  if(a.role==="board_member") return a.finance?"Board + finance":"Board dashboard";
  return "Member login";
}

export default function AccountLogin({id,name,account,live,blocked,onDone}){
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [done,setDone]=useState(false);
  const setup=account.setup;
  const link=setup?.action==="link";
  const pending=setup?.action==="resend";
  const label=link?"Link existing login":pending?"Resend login invitation":"Send login invitation";
  async function submit(){
    if(busy || done || blocked || (!live && !link)) return;
    const message=link?"Link "+setup.email+" to "+name+"? This updates the shared record immediately. Existing permissions stay the same.":
      label+" to "+name+" at "+setup.email+"? This sends an email now. Dashboard access stays unchanged.";
    if(!window.confirm(message))return;
    setBusy(true);
    try{
      const response=await fetch("/api/admin/member-login",{method:"POST",
        headers:{"Content-Type":"application/json","x-thm-access":"1"},
        body:JSON.stringify({id,action:setup.action,email:setup.email,target:setup.id || null,role:setup.role || null})});
      const result=await response.json();
      if(!response.ok){setNotice(result.error || "Refresh to check this account.");return;}
      setDone(true);
      setNotice(result.message);
      onDone?.(result.message);
    }catch{setNotice("Couldn’t confirm the result. Refresh before trying again.");setDone(true);}
    finally{setBusy(false);}
  }
  return <section className="bg-white border-l-4 border-[#ba9f58] p-5 space-y-2 mb-5 font-body">
    <h2 className="font-display text-2xl">Website login</h2>
    {!done && (account.missing?<p>Login unavailable. Check the linked account before making changes.</p>:
      setup?.error?<p>{setup.error}</p>:
      !setup?<p className="break-words">Linked · {account.login} · {accessLabel(account)}</p>:
      <>
        <p className="break-words"><strong>{link?"Verified login found":pending?"Waiting for first sign-in":"No login yet"}</strong> · {setup.email}</p>
        <p>{link?"Confirm this login belongs to "+name+". Current access · "+accessLabel(setup):
          pending?"Refresh after the first sign-in to finish linking this account.":"An invitation lets this person set a password. Dashboard permissions are managed separately."}</p>
        {blocked?<p>{blocked}</p>:<>
          <button type="button" disabled={busy || (!live && !link)} className="bg-[#73342b] text-white px-4 py-2 disabled:opacity-50" onClick={submit}>{busy?"Working…":label}</button>
          {!link && !live && <p className="text-sm">Invitations are available only on the live site.</p>}
        </>}
      </>)}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
