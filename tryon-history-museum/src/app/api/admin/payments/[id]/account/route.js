import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";

const ACCOUNTS = new Set(["general_exhibits", "capital_campaign", "unconfirmed"]);

export async function PATCH(request, { params }) {
  const { canFinance } = await verifyAdmin();
  if (!canFinance) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  const body = await request.json();
  if (!ACCOUNTS.has(body.deposit_account) ||
      (body.reference_number != null && (typeof body.reference_number !== "string" || body.reference_number.length > 120))) {
    return NextResponse.json({ error: "Choose a valid receiving account and reference." }, { status: 400 });
  }
  const { id } = await params;
  const { data, error } = await createAdminClient().from("membership_payments")
    .update({ deposit_account: body.deposit_account, reference_number: body.reference_number?.trim() || null })
    .eq("id", id).select("id").single();
  if (error || !data) return NextResponse.json({ error: error?.message || "Payment not found." }, { status: 400 });
  return NextResponse.json({ success: true });
}
