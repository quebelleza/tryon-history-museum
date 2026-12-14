import {invitationProof} from "@/lib/invitedMember.mjs";
import {holdReason,inAudience} from "@/lib/invitations.mjs";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { people } from "@/lib/people";

const fail=(error,status=409)=>NextResponse.json({error},{status});
export async function POST(request) {
  const viewer=await verifyAdmin();
  if(!viewer.isAdmin || request.headers.get("x-thm-access")!=="1") return fail("Administrator access required.",403);
  const body=await request.json().catch(()=>null);
  if(!body?.id) return fail("Choose a member.",400);
  if(process.env.VERCEL_ENV!=="production" && body.action!=="link")
    return fail("Invitations are available only on the live site.",403);
  const db=createAdminClient();
  const row=(await people(db,true)).find(r=>r.member?.id===body.id);
  const opt=row?.setup;
  if(!opt?.action || body.action!==opt.action || body.email!==opt.email || body.target!== (opt.id || null) ||
    body.role!== (opt.role || null)) return fail("The record has changed. Refresh before continuing.");
  if ("scope" in body) {
    if(process.env.VERCEL_ENV!=="production")return fail("Bulk sending is available on the live site only.",403);
    if(opt.action!=="invite" || !inAudience(row,body.scope) || holdReason(row))
      return fail("Eligibility has changed. Refresh and review the group.");
  }
  const m=row.member;
  if(opt.action==="link"){
    const {data,error}=await db.from("members").update({auth_user_id:opt.id})
      .eq("id",m.id).eq("email",m.email).is("auth_user_id",null).select("id").single();
    if(error || !data)return fail("Could not link this login. Refresh and review the record.");
    return NextResponse.json({message:"Login linked. Open the record again to review access."});
  }
  const host="www.tryonhistorymuseum.org";
  if(!process.env.RESEND_API_KEY)
    return fail("Email setup is unavailable on this deployment.",503);
  const type=opt.action==="invite"?"invite":"recovery";
  const {data,error}=await db.auth.admin.generateLink({type,email:opt.email});
  const token=data?.properties?.hashed_token;
  if(error || !token || !data?.user?.id || (opt.id && data.user.id!==opt.id))
    return fail("Could not prepare an invitation. Refresh and check the login.");
  const proof=invitationProof(m.id,data.user.id,opt.email,token);
  const url="https://"+host+"/activate#"+new URLSearchParams({[type]:token,memberId:String(m.id),proof});
  const result=await new Resend(process.env.RESEND_API_KEY).emails.send({
    from:"Tryon History Museum <info@tryonhistorymuseum.org>",to:opt.email,
    subject:"Set up your Tryon History Museum login",
    text:"The museum has invited you to set up your login. Open this one-time link to verify your email and choose a password.\n\n"+url+"\n\nIf you weren’t expecting this invitation, please contact the museum."
  }).catch(()=>null);
  if(!result?.data?.id) return fail("Email delivery could not be confirmed. Refresh before retrying.",502);
  return NextResponse.json({message:"Invitation sent. After email verification, refresh to review the linked account and permissions."});
}
