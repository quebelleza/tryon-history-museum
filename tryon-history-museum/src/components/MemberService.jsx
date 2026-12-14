"use client";

import {useState} from "react";

export default function MemberService({id,account,dirty}) {
  const expected=account.service;
  const [kind,setKind]=useState(expected.kind);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const ending=expected.kind==="board" && kind!=="board";
  const revoking=ending && account.role==="board_member";
  async function save(){
    if (revoking && !window.confirm("End board service and remove this person’s board dashboard and finance access?")) return;
    setBusy(true);
    setError("");
    try {
      const response=await fetch("/api/admin/members/"+id+"/service",{
        method:"POST",headers:{"Content-Type":"application/json","x-thm-access":"1"},
        body:JSON.stringify({kind,expected})
      });
      if (!response.ok) throw Error((await response.json()).error);
      window.location.reload();
    } catch(e) {
      setError(e.message || "Refresh to check whether service was saved.");
      setBusy(false);
    }
  }
  return <section id="service" className="mb-6 bg-[#fffdf9] border-l-4 border-[#ba9f58] p-6 space-y-3">
    <h2 className="font-display text-2xl">Museum service</h2>
    <div className="flex flex-wrap gap-3 items-center">
      <select aria-label="Museum service" value={kind} disabled={busy} className="border p-3 bg-white"
        onChange={e=>{setKind(e.target.value);setError("");}}>
        {(!expected.volunteers.length || expected.kind==="none") && <option value="none">Member only</option>}
        <option value="active">Active volunteer</option>
        <option value="inactive">Inactive volunteer</option>
        <option value="board">Board member · active volunteer</option>
      </select>
      <button type="button" disabled={dirty || busy || kind===expected.kind} onClick={save}
        className="bg-[#73342b] text-white px-5 py-3 disabled:opacity-50">{busy?"Saving…":"Save service"}</button>
    </div>
    <p>{kind==="board"?"Board members appear on both lists and have active membership.":kind==="active"?
      "Active volunteers appear in Volunteers and have active membership.":"Membership follows the regular membership record."}
      {" "}Payments and renewal dates stay unchanged.</p>
    {dirty && <p>Save your other member edits before changing service.</p>}
    {revoking && <p role="alert">Ending board service removes board dashboard and finance access.</p>}
    {ending && account.role==="admin" && <p>Administrator access will remain in place.</p>}
    {error && <p role="alert" className="text-[#73342b]">{error}</p>}
    <p>To grant dashboard access separately, open <a className="underline text-[#73342b]" href={"/admin/people?id="+id}>People &amp; Permissions</a>.</p>
  </section>;
}
