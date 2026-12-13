"use client";
import {useState} from "react";
import {createClient} from "@/lib/supabase/client";

export default function Activate(){
  const [state,setState]=useState("ready");
  async function activate(){
    setState("checking");
    try {
      const params=new URLSearchParams(window.location.hash.slice(1));
      const type=params.has("invite")?"invite":"recovery";
      const token_hash=params.get(type);
      if(!token_hash) throw new Error();
      const client=createClient();
      const {data:existing}=await client.auth.getSession();
      if(existing?.session) {setState("signed-in");return;}
      const {data,error}=await client.auth.verifyOtp({type,token_hash});
      if(error || !data?.session) throw new Error();
      const link=await fetch("/api/member/activate",{
        method:"POST",headers:{"Content-Type":"application/json","x-thm-activate":"1"},
        body:JSON.stringify({memberId:params.get("memberId"),proof:params.get("proof"),token:token_hash})
      }).catch(()=>null);
      window.location.replace("/member/set-password"+(link?.ok?"":"?link=review"));
    }catch{setState("expired");}
  }
  return <main className="max-w-xl mx-auto my-24 p-8 bg-[#fffdf9] border-t-4 border-[#ba9f58] font-body">
    <p className="uppercase tracking-widest text-sm text-[#73342b]">Tryon History Museum</p>
    <h1 className="font-display my-5 text-4xl">Set up your login</h1>
    {state==="signed-in"?<p role="alert">You’re already signed in. Open the invitation in a private browser window to set up the invited account.</p>:state==="expired"?<p role="alert">This link could not be verified. Use the latest invitation or ask the museum for a new one.</p>:
    <><p>Continue to verify your email and choose a password for your museum account.</p>
    <button className="mt-6 bg-[#73342b] px-6 py-3 text-white" onClick={activate} disabled={state==="checking"}>{state==="checking"?"Verifying…":"Continue"}</button></>}
  </main>;
}
