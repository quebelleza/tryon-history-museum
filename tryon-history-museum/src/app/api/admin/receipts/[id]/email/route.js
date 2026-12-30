import { NextResponse } from "next/server";
import { Resend } from "resend";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { receiptDocument } from "@/lib/receipt";

export async function POST(request, { params }) {
  const { user, canFinance } = await verifyAdmin();
  if (!canFinance) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  if (process.env.VERCEL_ENV !== "production" || !process.env.RESEND_API_KEY) {
    return NextResponse.json({ error: "Email receipts are available only on the live site." }, { status: 503 });
  }
  const { id } = await params;
  const supabase = createAdminClient();
  const { data: payment } = await supabase.from("membership_payments")
    .select("id, member_id, donor_name, donor_email, payment_date, created_at, amount, payment_method, payment_type, membership_fee, additional_donation, status, payment_allocations(amount, giving_designations(name))")
    .eq("id", id).single();
  if (!payment || payment.status !== "completed") return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
  const { data: member } = payment.member_id
    ? await supabase.from("members").select("first_name, last_name, email").eq("id", payment.member_id).single()
    : { data: null };
  const recipient = member?.email || payment.donor_email;
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return NextResponse.json({ error: "Add a valid donor email address before sending a receipt." }, { status: 400 });
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send({
    from: "Tryon History Museum <info@tryonhistorymuseum.org>",
    to: recipient,
    subject: `Your Tryon History Museum receipt · ${payment.payment_date}`,
    html: receiptDocument(payment, member, { printable: false }),
  });
  if (error || !data?.id) return NextResponse.json({ error: "Receipt email could not be sent." }, { status: 502 });
  const { error: auditError } = await supabase.from("receipt_deliveries").insert({
    payment_id: id, sent_to: recipient, sent_by: user.id, provider_message_id: data.id,
  });
  return NextResponse.json({ sent: true, recipient, auditWarning: auditError ? "Receipt sent; delivery log could not be saved." : null });
}
