import {serviceSnapshot} from "@/lib/memberService.mjs";
import {memberView} from "@/lib/peopleRules.mjs";
import { people, memberRows } from "@/lib/people";
import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request, { params }) {
  const { hasAdminAccess, role, isAdmin, isPrimary } = await verifyAdmin();
  if (!hasAdminAccess) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const supabase = createAdminClient();
  const { id } = await params;

  const row = (await people(supabase,isPrimary)).find(r=>r.member && String(r.member.id)===id);
  if (!row) return NextResponse.json({error:"Member not found."},{status:404});
  const member=memberView(row,isAdmin);
  const meta=row.user?.app_metadata || {};
  const account=isPrimary ? {
    service:serviceSnapshot(row),
    invitation:row.invitation || null,
    id:row.user?.id || null, login:row.user?.email || "", setup:row.setup || null,
    missing:Boolean(row.member.auth_user_id && !row.user),role:meta.role || "member",
    finance:meta.thm_finance===true,live:process.env.VERCEL_ENV==="production",email:row.member.email
  } : null;

  // Board members cannot view payment records
  let payments = [];
  if (isAdmin) {
    const { data } = await supabase
      .from("membership_payments")
      .select("*, payment_allocations(id, designation_id, amount, giving_designations(name, kind))")
      .eq("member_id", id)
      .order("payment_date", { ascending: false });
    payments = data || [];
  }

  // Get board assignments
  const { data: assignments } = await supabase
    .from("board_assignments")
    .select("*")
    .eq("member_id", id)
    .order("assigned_date", { ascending: false });

  return NextResponse.json({
    member,account,
    payments,
    assignments: assignments || [],
    role,
  });
}

export async function PATCH(request, { params }) {
  const { hasAdminAccess, isAdmin, isBoardMember } = await verifyAdmin();
  if (!hasAdminAccess) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const supabase = createAdminClient();
  const { id } = await params;
  const body = await request.json();

  if (!isAdmin) return NextResponse.json({error:"Administrator access required."},{status:403});
  const recordStatus = body.record_status;
  delete body.record_status;
  for (const field of ["id","auth_user_id","status","service","member_label","unsubscribe_hash"]) delete body[field];

  if (["active","expired","expiring_soon","pending"].includes(recordStatus)) body.status=recordStatus;
  const { error } = await supabase
    .from("members")
    .update(body)
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ member: (await memberRows(supabase,true)).find(m=>String(m.id)===id) });
}

export async function DELETE(request, { params }) {
  const { isAdmin } = await verifyAdmin();
  if (!isAdmin) {
    return NextResponse.json(
      { error: "You don't have permission to perform this action. Please contact the Museum Administrator." },
      { status: 403 }
    );
  }

  const supabase = createAdminClient();
  const { id } = await params;

  const { error } = await supabase.from("members").delete().eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ success: true });
}

