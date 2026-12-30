import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";

const PAYMENT_METHODS = new Set(["check", "cash", "other"]);
const PAYMENT_TYPES = new Set(["new_member", "renewal", "donation", "upgrade"]);
const ACCOUNTS = new Set(["general_exhibits", "capital_campaign", "unconfirmed"]);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(request) {
  const { isAdmin } = await verifyAdmin();
  if (!isAdmin) {
    return NextResponse.json(
      { error: "You don't have permission to perform this action. Please contact the Museum Administrator." },
      { status: 403 }
    );
  }

  const body = await request.json();
  const amount = Number(body.amount);
  const paymentType = body.payment_type === "new" || body.payment_type === "new_membership"
    ? "new_member"
    : body.payment_type;

  if (!body.member_id || !DATE.test(body.payment_date || "") || !Number.isFinite(amount) || amount <= 0 ||
      Math.abs(Math.round(amount * 100) - amount * 100) > 1e-6 || !PAYMENT_METHODS.has(body.payment_method) ||
      !PAYMENT_TYPES.has(paymentType) || !ACCOUNTS.has(body.deposit_account)) {
    return NextResponse.json({ error: "Please provide a valid member, date, amount, method, type and receiving account." }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: paymentId, error } = await supabase.rpc("record_admin_payment", {
    p_member_id: body.member_id,
    p_donor_name: null,
    p_donor_email: null,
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
  const [{ data: payment, error: fetchError }, { data: updatedMember }] = await Promise.all([
    supabase.from("membership_payments")
      .select("*, payment_allocations(id, designation_id, amount, giving_designations(name, kind))")
      .eq("id", paymentId).single(),
    supabase.from("members").select("*").eq("id", body.member_id).single(),
  ]);
  if (fetchError) return NextResponse.json({ error: "Payment saved; refresh the page to see it." }, { status: 500 });
  return NextResponse.json({ payment, member: updatedMember });
}
