import {sendLoginInvitation} from "@/lib/sendSetup";
import {holdReason,inAudience} from "@/lib/invitations.mjs";
import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { people } from "@/lib/people";

const fail=(error,status=409)=>NextResponse.json({error},{status});
export async function POST(request) {
  const viewer=await verifyAdmin();
  if(!viewer.isPrimary || request.headers.get("x-thm-access")!=="1") return fail("Administrator access required.",403);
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
  if(!process.env.RESEND_API_KEY)return fail("Invitation email is unavailable.",503);
  try{
    const result=opt.id?await db.auth.admin.getUserById(opt.id):
      await db.auth.admin.createUser({email:opt.email,email_confirm:false});
    if(result.error || !result.data?.user)return fail("Refresh and check the email address.");
    const invitation=await sendLoginInvitation(db,result.data.user,m);
    return NextResponse.json({invitation,message:"Invitation sent. The link expires on "+invitation.expires+"."});
  }catch{return fail("We couldn’t confirm this invitation. Refresh the account before trying again.",502);}
}
