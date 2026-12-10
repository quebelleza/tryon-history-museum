import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildEmailList, applyEmailListFilters } from "@/lib/email-list";
import { inviteNewsletterSubscriber } from "@/lib/newsletter-invite";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_INVITES = 100;

export async function GET(request) {
  const { hasAdminAccess, role } = await verifyAdmin();
  if (!hasAdminAccess)
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const supabase = createAdminClient();
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const perPage = 25;

  let rows;
  try {
    rows = await buildEmailList(supabase);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }

  const counts = {
    total: rows.length,
    subscribed: rows.filter((r) => r.status === "subscribed").length,
    members: rows.filter((r) => r.source === "member").length,
    newsletter: rows.filter((r) => r.source === "newsletter").length,
    optedOut: rows.filter((r) => r.status === "unsubscribed").length,
  };

  const filtered = applyEmailListFilters(rows, {
    search: searchParams.get("search") || "",
    source: searchParams.get("source") || "",
    status: searchParams.get("status") || "",
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const items = filtered.slice((page - 1) * perPage, page * perPage);

  return NextResponse.json({ items, total: filtered.length, totalPages, counts, role });
}

export async function POST(request) {
  const { hasAdminAccess } = await verifyAdmin();
  if (!hasAdminAccess)
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (body.action === "add") {
    return addSubscribers(body);
  }
  if (body.action === "unsubscribe") {
    return markUnsubscribed(body);
  }
  return NextResponse.json({ error: "Invalid request" }, { status: 400 });
}

// Bulk invite — used for transcribing event sign-in sheets. Each address
// goes through the same double opt-in as the public form.
async function addSubscribers(body) {
  const raw = Array.isArray(body.emails) ? body.emails : [];
  const emails = [...new Set(raw.map((e) => String(e).trim().toLowerCase()).filter(Boolean))];
  if (emails.length === 0 || emails.length > MAX_INVITES)
    return NextResponse.json({ error: `Provide 1–${MAX_INVITES} email addresses.` }, { status: 400 });

  const invalid = emails.filter((e) => e.length > 254 || !EMAIL_RE.test(e));
  const candidates = emails.filter((e) => !invalid.includes(e));

  let sent = 0, existing = 0, failed = 0;
  for (const email of candidates) {
    const result = await inviteNewsletterSubscriber(email);
    if (result === "sent") sent++;
    else if (result === "existing") existing++;
    else failed++;
  }

  return NextResponse.json({ success: true, sent, existing, invalid, failed });
}

async function markUnsubscribed(body) {
  const email = String(body.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email))
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const supabase = createAdminClient();
  const now = new Date().toISOString();

  // Suppress in both streams — same rule as the member unsubscribe RPC.
  const { error: mErr } = await supabase
    .from("members")
    .update({ email_opted_out_at: now })
    .eq("email", email)
    .is("email_opted_out_at", null);

  const { error: sErr } = await supabase
    .from("newsletter_subscribers")
    .update({ status: "unsubscribed", unsubscribed_at: now, confirmation_hash: null })
    .eq("email", email)
    .neq("status", "unsubscribed");

  if (mErr || sErr)
    return NextResponse.json(
      { error: mErr?.message || sErr?.message },
      { status: 500 }
    );

  return NextResponse.json({ success: true });
}
