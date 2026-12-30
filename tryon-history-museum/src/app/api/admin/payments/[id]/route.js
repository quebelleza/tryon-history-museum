import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
const PAYMENT_METHODS = new Set(["check", "cash", "other"]);
const PAYMENT_TYPES = new Set(["new_member", "renewal", "donation", "upgrade"]);
const ACCOUNTS = new Set(["general_exhibits", "capital_campaign", "unconfirmed"]);

async function requireAdmin() {
  const { isAdmin } = await verifyAdmin();
  return isAdmin;
}

export async function PATCH(request, { params }) {
  if (!await requireAdmin()) {
    return NextResponse.json(
      { error: "You don't have permission to perform this action. Please contact the Museum Administrator." },
      { status: 403 }
    );
  }

  const supabase = createAdminClient();
  const { id } = await params;
  const body = await request.json();
  const amount = Number(body.amount);
  const paymentType = body.payment_type === "new" || body.payment_type === "new_membership"
    ? "new_member"
    : body.payment_type;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.payment_date || "") || !Number.isFinite(amount) || amount <= 0 ||
      Math.abs(Math.round(amount * 100) - amount * 100) > 1e-6 || !PAYMENT_TYPES.has(paymentType) ||
      !PAYMENT_METHODS.has(body.payment_method) || !ACCOUNTS.has(body.deposit_account)) {
    return NextResponse.json({ error: "Please provide a valid date, amount, method, type and receiving account." }, { status: 400 });
  }

  const { data: original, error: originalError } = await supabase
    .from("membership_payments")
    .select("member_id, payment_method, source, status")
    .eq("id", id)
    .single();
  if (originalError) return NextResponse.json({ error: originalError.message }, { status: 404 });
  if (original.payment_method === "stripe" || original.source !== "admin" || original.status !== "completed") {
    return NextResponse.json({ error: "Only completed staff-entered payments can be edited here." }, { status: 400 });
  }

  const { error } = await supabase.rpc("correct_admin_payment", {
    p_payment_id: id,
    p_payment_date: body.payment_date,
    p_amount: amount,
    p_payment_method: body.payment_method,
    p_payment_type: paymentType,
    p_designation_id: body.designation_id || null,
    p_deposit_account: body.deposit_account,
    p_reference_number: body.reference_number || null,
    p_notes: body.notes || null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const [{ data: payment }, { data: updatedMember }] = await Promise.all([
    supabase.from("membership_payments").select("*, payment_allocations(id, designation_id, amount, giving_designations(name, kind))").eq("id", id).single(),
    original.member_id ? supabase.from("members").select("*").eq("id", original.member_id).single() : Promise.resolve({ data: null }),
  ]);
  return NextResponse.json({ payment, member: updatedMember });
}

export async function DELETE(request, { params }) {
  if (!await requireAdmin()) {
    return NextResponse.json(
      { error: "You don't have permission to perform this action. Please contact the Museum Administrator." },
      { status: 403 }
    );
  }

  const supabase = createAdminClient();
  const { id } = await params;
  const { data: payment, error: fetchError } = await supabase
    .from("membership_payments")
    .select("member_id, payment_method")
    .eq("id", id)
    .single();
  if (fetchError) return NextResponse.json({ error: fetchError.message }, { status: 404 });
  if (payment.payment_method === "stripe") {
    return NextResponse.json({ error: "Online payments cannot be voided here." }, { status: 400 });
  }
  const { error } = await supabase.rpc("void_admin_payment", { p_payment_id: id });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  let updatedMember = null;
  if (payment.member_id) {
    const { data } = await supabase.from("members").select("*").eq("id", payment.member_id).single();
    updatedMember = data;
  }

  return NextResponse.json({ success: true, member: updatedMember });
}
