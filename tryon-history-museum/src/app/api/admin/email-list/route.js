import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

async function buildEmailList(supabase) {
  const [{ data: members, error: mErr }, { data: subscribers, error: sErr }] =
    await Promise.all([
      supabase
        .from("members")
        .select("id, first_name, last_name, email, status, membership_tier, email_opted_out_at, created_at")
        .order("email", { ascending: true }),
      supabase
        .from("newsletter_subscribers")
        .select("email, status, confirmed_at, unsubscribed_at, created_at")
        .order("email", { ascending: true }),
    ]);

  if (mErr) throw new Error(mErr.message);
  if (sErr) throw new Error(sErr.message);

  const subByEmail = new Map((subscribers || []).map((s) => [s.email, s]));
  const rows = [];

  for (const m of members || []) {
    const nl = subByEmail.get(m.email);
    // Any opt-out signal in either stream suppresses the address entirely.
    const optedOut = Boolean(m.email_opted_out_at) || nl?.status === "unsubscribed";
    rows.push({
      email: m.email,
      name: `${m.first_name || ""} ${m.last_name || ""}`.trim(),
      source: "member",
      member_id: m.id,
      member_status: m.status,
      tier: m.membership_tier,
      status: optedOut ? "unsubscribed" : "subscribed",
      subscribed_at: nl?.confirmed_at || m.created_at,
      opted_out_at: m.email_opted_out_at || nl?.unsubscribed_at || null,
    });
  }

  const memberEmails = new Set((members || []).map((m) => m.email));
  for (const s of subscribers || []) {
    if (memberEmails.has(s.email)) continue;
    rows.push({
      email: s.email,
      name: "",
      source: "newsletter",
      member_id: null,
      member_status: null,
      tier: null,
      status: s.status,
      subscribed_at: s.confirmed_at || s.created_at,
      opted_out_at: s.unsubscribed_at || null,
    });
  }

  return rows;
}

function applyFilters(rows, { search, source, status }) {
  const q = search.trim().toLowerCase();
  return rows.filter((r) => {
    if (source && r.source !== source) return false;
    if (status && r.status !== status) return false;
    if (q && !r.email.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q))
      return false;
    return true;
  });
}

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

  const filtered = applyFilters(rows, {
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

  const email = String(body.email || "").trim().toLowerCase();
  if (body.action !== "unsubscribe" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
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
