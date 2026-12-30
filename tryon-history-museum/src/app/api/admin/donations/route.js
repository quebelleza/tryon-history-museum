import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";

const ACCOUNTS = new Set(["general_exhibits", "capital_campaign", "unconfirmed"]);
const METHODS = new Set(["check", "cash", "other"]);

// Standalone donor gifts; linked members use their payment history instead.
export async function POST(request) {
  const { canFinance } = await verifyAdmin();
  if (!canFinance) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  const body = await request.json();
  const amount = Number(body.amount);
  if (typeof body.donor_name !== "string" || !body.donor_name.trim() || body.donor_name.length > 180 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(body.payment_date || "") ||
      !Number.isFinite(amount) || amount <= 0 || Math.abs(Math.round(amount * 100) - amount * 100) > 1e-6 ||
      !body.designation_id || !ACCOUNTS.has(body.deposit_account) || !METHODS.has(body.payment_method) ||
      (body.donor_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.donor_email))) {
    return NextResponse.json({ error: "Enter a donor, date, amount, fund, method and receiving account." }, { status: 400 });
  }
  const supabase = createAdminClient();
  const { data: paymentId, error } = await supabase.rpc("record_admin_payment", {
    p_member_id: null, p_donor_name: body.donor_name.trim(), p_donor_email: body.donor_email?.trim() || null,
    p_payment_date: body.payment_date, p_amount: amount, p_payment_method: body.payment_method,
    p_payment_type: "donation", p_designation_id: body.designation_id,
    p_deposit_account: body.deposit_account, p_reference_number: body.reference_number || null,
    p_notes: body.notes || null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ paymentId });
}
