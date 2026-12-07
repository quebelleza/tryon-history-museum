import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

function csvCell(v) {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request) {
  const { hasAdminAccess } = await verifyAdmin();
  if (!hasAdminAccess)
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const supabase = createAdminClient();

  const [{ data: members }, { data: subscribers }] = await Promise.all([
    supabase
      .from("members")
      .select("first_name, last_name, email, status, membership_tier, email_opted_out_at, unsubscribe_hash, created_at")
      .order("email", { ascending: true }),
    supabase
      .from("newsletter_subscribers")
      .select("email, status, confirmed_at, unsubscribed_at, unsubscribe_hash, created_at")
      .order("email", { ascending: true }),
  ]);

  const subByEmail = new Map((subscribers || []).map((s) => [s.email, s]));
  const memberEmails = new Set((members || []).map((m) => m.email));

  const header = [
    "email",
    "first_name",
    "last_name",
    "source",
    "list_status",
    "member_status",
    "membership_tier",
    "subscribed_at",
    "opted_out_at",
    "unsubscribe_url",
  ];

  const unsubUrl = (path, hash) =>
    hash ? `https://www.tryonhistorymuseum.org${path}#${hash}` : "";

  const lines = [header.join(",")];

  for (const m of members || []) {
    const nl = subByEmail.get(m.email);
    const optedOut = Boolean(m.email_opted_out_at) || nl?.status === "unsubscribed";
    lines.push(
      [
        m.email,
        m.first_name,
        m.last_name,
        "member",
        optedOut ? "unsubscribed" : "subscribed",
        m.status,
        m.membership_tier,
        nl?.confirmed_at || m.created_at,
        m.email_opted_out_at || nl?.unsubscribed_at || "",
        unsubUrl("/member/unsubscribe", m.unsubscribe_hash),
      ]
        .map(csvCell)
        .join(",")
    );
  }

  for (const s of subscribers || []) {
    if (memberEmails.has(s.email)) continue;
    lines.push(
      [
        s.email,
        "",
        "",
        "newsletter",
        s.status,
        "",
        "",
        s.confirmed_at || s.created_at,
        s.unsubscribed_at || "",
        unsubUrl("/newsletter/unsubscribe", s.unsubscribe_hash),
      ]
        .map(csvCell)
        .join(",")
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(lines.join("\n") + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="museum-email-list-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
