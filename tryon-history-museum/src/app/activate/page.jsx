"use client";
import {useState} from "react";
import {createClient} from "@/lib/supabase/client";

export default function Activate(){
  const [state,setState]=useState("ready");
  function readLink(){
    const params=new URLSearchParams(window.location.hash.slice(1));
    const type=["setup","invite","recovery"].find(k=>params.has(k));
    return {type,uid:params.get("uid"),token:params.get(type),memberId:params.get("memberId"),proof:params.get("proof")};
  }
  async function exchange(action){
    const response=await fetch("/api/member/invitation",{
      method:"POST",headers:{"Content-Type":"application/json","x-thm-activate":"1"},
      body:JSON.stringify({...readLink(),action})
    });
    if(!response.ok)throw Error();
    return response.json();
  }
  async function replace(){
    setState("requesting");
    try{await exchange("replace");setState("sent");}
    catch{setState("help");}
  }
  async function activate(){
    setState("checking");
    try {
      const input=readLink();
      let {type,token:token_hash,proof}=input;
      if(!token_hash)throw Error();
      const client=createClient();
      const {data:existing}=await client.auth.getSession();
      if(existing?.session) {setState("signed-in");return;}
      if(type==="setup"){
        const result=await exchange("open");
        token_hash=result.token;
        proof=result.proof;
        type="email";
      }
      const {data,error}=await client.auth.verifyOtp({type,token_hash});
      if(error || !data?.session) throw new Error();
      const link=await fetch("/api/member/activate",{
        method:"POST",headers:{"Content-Type":"application/json","x-thm-activate":"1"},
        body:JSON.stringify({memberId:input.memberId,proof,token:token_hash})
      }).catch(()=>null);
      window.location.replace("/member/set-password"+(link?.ok?"":"?link=review"));
    }catch{setState("expired");}
  }
  return <main className="max-w-xl mx-auto my-24 p-8 bg-[#fffdf9] border-t-4 border-[#ba9f58] font-body">
    <p className="uppercase tracking-widest text-sm text-[#73342b]">Tryon History Museum</p>
    <h1 className="font-display my-5 text-4xl">Set up your login</h1>
    {state==="signed-in"?<p role="alert">You’re already signed in. Open the invitation in a private browser window to set up the invited account.</p>:state==="sent"?
      <p role="status">Check your inbox for a new 24-hour link from the Museum. Use the newest email.</p>:
      state==="help"?<p role="alert">We couldn’t send a replacement. Check your newest invitation or try <a href="/login" className="underline">signing in</a> if you already set a password. If you need help, contact <a className="underline" href="mailto:info@tryonhistorymuseum.org">info@tryonhistorymuseum.org</a>.</p>:
      state==="expired" || state==="requesting"?<>
        <p role="alert">We couldn’t verify this link. It may have expired, been replaced or already been used.</p>
        <p className="mt-3">Use your newest invitation or request another one at the original email address.</p>
        <button className="mt-5 bg-[#73342b] px-6 py-3 text-white" disabled={state==="requesting"} onClick={replace}>{state==="requesting"?"Requesting…":"Request a new link"}</button>
        <a href="/login" className="block underline mt-5">Already set a password? Sign in</a>
      </>:
    <><p>Continue to verify your email and choose a password for your museum account.</p>
    <button className="mt-6 bg-[#73342b] px-6 py-3 text-white" onClick={activate} disabled={state==="checking"}>{state==="checking"?"Verifying…":"Continue"}</button></>}
  </main>;
}
