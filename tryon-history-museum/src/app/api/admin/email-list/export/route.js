import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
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
    topics: searchParams.get("topics") || "",
    search: searchParams.get("search") || "",
    source: searchParams.get("source") || "",
    status: searchParams.get("status") || "",
  });

  // Separate export links keep the original invitation/decline link valid.
  // Bind each URL to the current subscription so another export is idempotent.
  const newsletters = filtered.filter(
    (r) => r.source === "newsletter" && r.status === "subscribed",
  );
  const unsubUrls = new Map();
  for (let i = 0; i < newsletters.length; i += 15) {
    const saved = await Promise.all(
      newsletters.slice(i, i + 15).map(async (r) => {
        if (!r.newsletter_hash) return false;
        const raw = createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY)
          .update("mail-export:" + r.newsletter_hash)
          .digest("hex");
        const { data, error } = await supabase
          .from("newsletter_subscribers")
          .update({ export_hash: hashToken(raw) })
          .eq("email", r.email)
          .eq("unsubscribe_hash", r.newsletter_hash)
          .eq("status", "subscribed")
          .select("email")
          .single();
        if (error || !data) return false;
        unsubUrls.set(r.email, ORIGIN + "/newsletter/unsubscribe#" + raw);
        return true;
      }),
    );
    if (saved.includes(false))
      return NextResponse.json(
        {
          error:
            "Could not create all unsubscribe links. Refresh the list and try again.",
        },
        { status: 503 },
      );
  }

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
    "interests",
    "preferences_url",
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
        r.interests.join("|"),
        r.status === "subscribed" && unsubUrl
          ? ORIGIN +
            "/newsletter/preferences#" +
            unsubUrl.split("#")[1] +
            (r.source === "member" ? ".member" : "")
          : "",
      ]
        .map(csvCell)
        .join(","),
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
