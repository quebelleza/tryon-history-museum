import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildEmailList, applyEmailListFilters } from "@/lib/email-list";
import { hashToken } from "@/lib/newsletter.mjs";

export const dynamic = "force-dynamic";

const ORIGIN = "https://www.tryonhistorymuseum.org";

function csvCell(v) {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(request) {
  const { hasAdminAccess } = await verifyAdmin();
  if (!hasAdminAccess)
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const supabase = createAdminClient();
  const { searchParams } = new URL(request.url);

  let rows;
  try {
    rows = await buildEmailList(supabase, { includeHashes: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }

  const filtered = applyEmailListFilters(rows, {
    search: searchParams.get("search") || "",
    source: searchParams.get("source") || "",
    status: searchParams.get("status") || "",
  });

  // Newsletter rows store only a hash of the unsubscribe token, so the raw
  // token can't be recovered. Each export mints a fresh token and stores its
  // hash — matching the "use your most recent email" rotation the unsubscribe
  // flow already expects. Member tokens are stored raw, so no rotation needed.
  const newsletters = filtered.filter((r) => r.source === "newsletter" && r.status !== "unsubscribed");
  const unsubUrls = new Map();
  await Promise.all(
    newsletters.map(async (r) => {
      const raw = randomBytes(32).toString("hex");
      const { error } = await supabase
        .from("newsletter_subscribers")
        .update({ unsubscribe_hash: hashToken(raw) })
        .eq("email", r.email);
      if (!error) unsubUrls.set(r.email, `${ORIGIN}/newsletter/unsubscribe#${raw}`);
    })
  );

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

  const lines = [header.join(",")];
  for (const r of filtered) {
    const [first, ...rest] = r.name.split(" ");
    const unsubUrl =
      r.source === "member"
        ? r.member_unsubscribe_hash
          ? `${ORIGIN}/member/unsubscribe#${r.member_unsubscribe_hash}`
          : ""
        : unsubUrls.get(r.email) || "";
    lines.push(
      [
        r.email,
        first,
        rest.join(" "),
        r.source,
        r.status,
        r.member_status || "",
        r.tier || "",
        r.subscribed_at,
        r.opted_out_at || "",
        unsubUrl,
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
