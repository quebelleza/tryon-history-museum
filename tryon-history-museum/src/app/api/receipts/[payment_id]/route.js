import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { receiptDocument } from "@/lib/receipt";

/** Printable acknowledgment for a completed ledger payment, scoped to its owner or financial staff. */
export async function GET(request, { params }) {
  const { payment_id } = await params;
  const { user, isAdmin, canFinance } = await verifyAdmin();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  const supabase = createAdminClient();
  const { data: payment } = await supabase.from("membership_payments")
    .select("id, member_id, donor_name, donor_email, payment_date, created_at, amount, payment_method, payment_type, membership_fee, additional_donation, status, payment_allocations(amount, giving_designations(name))")
    .eq("id", payment_id).single();
  if (!payment || payment.status !== "completed") return new NextResponse("Receipt not found", { status: 404 });

  const { data: member } = payment.member_id
    ? await supabase.from("members").select("id, auth_user_id, first_name, last_name, email").eq("id", payment.member_id).single()
    : { data: null };
  if (!isAdmin && !canFinance && (!member || member.auth_user_id !== user.id)) {
    return new NextResponse("Forbidden", { status: 403 });
  }
  return new NextResponse(receiptDocument(payment, member), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
