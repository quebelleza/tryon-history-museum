import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { accessChange } from "@/lib/peopleRules.mjs";

const fail = (error,status=400) => NextResponse.json({error},{status});

export async function POST(request) {
  const { user, isPrimary } = await verifyAdmin();
  if (!isPrimary || request.headers.get("x-thm-access") !== "1") return fail("Administrator access required.",403);
  const body = await request.json().catch(()=>null);
  if (!body?.id || !body.expected) return fail("Select a person first.");
  const db = createAdminClient();
  const { data:m } = await db.from("members").select("id,auth_user_id,member_label").eq("id",body.id).single();
  if (!m) return fail("Member unavailable.",404);
  if (m.auth_user_id !== body.expected.id) return fail("Account changed. Refresh and review.",409);
  if (!m.auth_user_id) {
    if (body.role !== "member" || body.finance !== false || typeof body.board !== "boolean")
      return fail("Link a login before granting access.");
    const {error,data} = await db.from("members").update({member_label:body.board?"board_member":"member"})
      .eq("id",m.id).is("auth_user_id",null).select("id").single();
    return error || !data ? fail("Refresh and try again.",409) : NextResponse.json({success:true});
  }
  const {data,error} = await db.auth.admin.getUserById(m.auth_user_id);
  if (error || !data?.user) return fail("Check the linked account.",409);
  const meta = data.user.app_metadata || {};
  if (body.expected.updated !== data.user.updated_at) return fail("Account changed. Refresh and review.",409);
  const change = accessChange(meta,body,user.id === m.auth_user_id);
  if (!change) return fail("Check the selected permissions. You cannot change your own access.");
  if (change.role!=="member" && (!data.user.last_sign_in_at || !data.user.email_confirmed_at) &&
      (change.role!==meta.role || (change.thm_finance && !meta.thm_finance)))
    return fail("Wait for the first verified sign-in before granting access.",409);
  const saved = await db.auth.admin.updateUserById(m.auth_user_id,{app_metadata:change});
  if (saved.error) return fail("Could not update permissions.",500);
  return NextResponse.json({success:true});
}
