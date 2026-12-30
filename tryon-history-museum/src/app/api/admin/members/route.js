import { memberRows } from "@/lib/people";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import {sendSetup} from "@/lib/setupWindow.mjs";
import { welcomeEmail } from "@/lib/emails/welcomeEmail";

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const date = new Date(dateStr + "T12:00:00");
  return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export async function GET(request) {
  const { hasAdminAccess, role } = await verifyAdmin();
  if (!hasAdminAccess) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const supabase = createAdminClient();
  const { searchParams } = new URL(request.url);

  const search = searchParams.get("search") || "";
  const status = searchParams.get("status") || "";
  const service = searchParams.get("service");
  const tier = searchParams.get("tier") || "";
  const donorClass = searchParams.get("donorClass") || "";
  const sortBy = searchParams.get("sortBy") || "last_name";
  const sortDir = searchParams.get("sortDir") || "asc";
  const page = parseInt(searchParams.get("page") || "1", 10);
  const perPage = 25;

  const admin = role === "admin";
  const rows = (await memberRows(supabase,admin)).filter(m =>
    (!search || [m.first_name,m.last_name,m.email].some(x=>x?.toLowerCase().includes(search.toLowerCase()))) &&
    (!service || (service==="board" ? m.service==="Board" : service==="volunteer" && !!m.service)) &&
    (!status || m.status===status) && (!tier || m.membership_tier===tier) &&
    (!donorClass || m.donor_class===donorClass));
  const count = rows.length;
  rows.sort((a,b)=>String(a[sortBy]??"").localeCompare(String(b[sortBy]??""),"en",{numeric:true,sensitivity:"base"})*(sortDir==="asc"?1:-1));
  const members = rows.slice((page-1)*perPage,page*perPage);
  const needBackfill = members.filter(
    (m) => m.last_payment_date == null || m.last_payment_amount == null
  );
  if (admin && needBackfill.length > 0) {
    const ids = needBackfill.map((m) => m.id);
    const { data: payments } = await supabase
      .from("membership_payments")
      .select("member_id, payment_date, amount")
      .in("member_id", ids)
      .order("payment_date", { ascending: false });

    if (payments && payments.length > 0) {
      // Keep only the most recent payment per member
      const latestByMember = {};
      for (const p of payments) {
        if (!latestByMember[p.member_id]) latestByMember[p.member_id] = p;
      }
      for (const m of members) {
        const lp = latestByMember[m.id];
        if (lp) {
          if (m.last_payment_date == null) m.last_payment_date = lp.payment_date;
          if (m.last_payment_amount == null) m.last_payment_amount = lp.amount;
        }
      }
    }
  }

  return NextResponse.json({
    members,
    total: count || 0,
    page,
    perPage,
    totalPages: Math.ceil((count || 0) / perPage),
    role,
  });
}

export async function POST(request) {
  const { isAdmin:hasAdminAccess } = await verifyAdmin();
  if (!hasAdminAccess) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const supabase = createAdminClient();
  const body = await request.json();

  const {
    payment_amount,
    payment_date,
    payment_method,
    payment_type,
    designation_id,
    deposit_account,
    reference_number,
    membership_fee: _mf,
    additional_donation: _ad,
    pricing_year: _py,
    effective_access_tier: _eat,
    send_welcome_email,
    ...memberFields
  } = body;
  delete memberFields.auth_user_id;
  delete memberFields.member_label;

  const amt = parseFloat(payment_amount) || 0;
  const pDate = payment_date || new Date().toISOString().split("T")[0];
  const pType = payment_type || "new_member";
  if (amt > 0 && (!/^\d{4}-\d{2}-\d{2}$/.test(pDate) || pDate > new Date().toISOString().split("T")[0] ||
    !["check", "cash", "other"].includes(payment_method) ||
    !["general_exhibits", "capital_campaign", "unconfirmed"].includes(deposit_account) ||
    (amt !== 50 && !designation_id))) {
    return NextResponse.json({ error: "Choose a donation fund and receiving account, and enter a valid payment date and method." }, { status: 400 });
  }

  if (send_welcome_email === true) {
    if(process.env.VERCEL_ENV!=="production")return NextResponse.json({error:"Welcome emails are available only on the live site."},{status:403});
    if (typeof memberFields.email !== "string" || !memberFields.email.trim()) {
      return NextResponse.json({ error: "An email address is required to send the welcome email and receipt." }, { status: 400 });
    }
    if (amt < 50) {
      return NextResponse.json({ error: "A payment of at least $50 is required to send the welcome email and receipt." }, { status: 400 });
    }
    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json({ error: "Email delivery is temporarily unavailable. The member was not created." }, { status: 503 });
    }
  }

  // Always ensure donor_class has a valid new-enum value
  if (!memberFields.donor_class) memberFields.donor_class = "none";

  if (amt > 0) {
    const { computePayment } = await import("@/lib/membershipPricing");
    const computed = computePayment(amt, pDate, pType);

    if (computed.appliesMembership) {
      memberFields.membership_tier = computed.membershipTier;
      memberFields.donor_level = computed.donorLevel;
      memberFields.donor_class = computed.donorLevel;
      memberFields.member_label = computed.memberLabel;
      memberFields.status = computed.status;
      memberFields.renewal_due_date = computed.renewalDueDate;
      memberFields.expiration_date = computed.renewalDueDate;
      memberFields.last_payment_date = pDate;
      memberFields.last_payment_amount = amt;
      memberFields.membership_fee = computed.membershipFee;
      memberFields.additional_donation = computed.additionalDonation;

      if (computed.membershipStartDate) {
        memberFields.start_date = computed.membershipStartDate;
        memberFields.membership_start_date = computed.membershipStartDate;
      }

      if (computed.belowMinimum) {
        memberFields.notes = [memberFields.notes, computed.note].filter(Boolean).join(" | ");
      }
    } else {
      delete memberFields.start_date;
      delete memberFields.membership_start_date;
      memberFields.last_payment_date = pDate;
      memberFields.last_payment_amount = amt;
    }
  }

  // Sync deprecated ↔ authoritative start columns
  if (memberFields.start_date && !memberFields.membership_start_date) memberFields.membership_start_date = memberFields.start_date;
  if (memberFields.membership_start_date && !memberFields.start_date) memberFields.start_date = memberFields.membership_start_date;

  const { data, error } = await supabase.from("members").insert(memberFields).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (amt > 0) {
    const { error: paymentError } = await supabase.rpc("record_admin_payment", {
      p_member_id: data.id,
      p_donor_name: null,
      p_donor_email: null,
      p_payment_date: pDate,
      p_amount: amt,
      p_payment_method: payment_method,
      p_payment_type: pType,
      p_designation_id: designation_id || null,
      p_deposit_account: deposit_account,
      p_reference_number: reference_number || null,
      p_notes: null,
    });
    if (paymentError) {
      // Payment creation is atomic inside the database; remove the new, unpaid record.
      const { error: cleanupError } = await supabase.from("members").delete().eq("id", data.id);
      return NextResponse.json({ error: cleanupError
        ? `Payment was not recorded; member ${data.id} needs manual review.`
        : paymentError.message }, { status: 400 });
    }
  }

  let welcomeEmailSent = false;
  let warning = null;

  if (send_welcome_email === true) {
    try {
      const email=memberFields.email.trim().toLowerCase();
      const resend=new Resend(process.env.RESEND_API_KEY);
      let sendData,sendError;
      async function deliver(setupLink,setupDeadline){
        const {subject,html}=welcomeEmail({
          firstName:data.first_name,expirationDate:formatDate(data.expiration_date || data.renewal_due_date),
          amount:amt,paymentDate:formatDate(pDate),setupLink,setupDeadline,
          complimentary:amt>50
        });
        ({data:sendData,error:sendError}=await resend.emails.send({
          from:"Tryon History Museum <info@tryonhistorymuseum.org>",to:email,subject,html
        }));
        return sendData?.id;
      }
      const created=await supabase.auth.admin.createUser({email,email_confirm:false,
        user_metadata:{first_name:data.first_name,last_name:data.last_name}});
      if(created.data?.user && !created.error){
        await sendSetup(supabase,created.data.user,data,deliver);
      }else{
        // Preserve the receipt without resetting an existing login.
        await deliver(null,null);
        warning="Review the member’s existing login before sending a setup invitation.";
      }
      welcomeEmailSent=Boolean(sendData?.id);
      if (sendError) warning = "The member was created, but the welcome email and receipt could not be sent.";
      await supabase.from("email_log").insert({
        member_id: data.id,
        email_type: "welcome",
        sent_to: memberFields.email.trim(),
        status: sendError ? "failed" : "sent",
        resend_id: sendData?.id || null,
      });
    } catch (error) {
      console.error("[admin-members] Welcome email error:", error.message);
      warning = "The member was created, but the welcome email and receipt could not be sent.";
      await supabase.from("email_log").insert({
        member_id: data.id,
        email_type: "welcome",
        sent_to: memberFields.email.trim(),
        status: "error",
        resend_id: null,
      });
    }
  }

  return NextResponse.json({ member: data, welcomeEmailSent, warning });
}

