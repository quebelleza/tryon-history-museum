import { keys } from "@/lib/interests.mjs";
import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildEmailList, applyEmailListFilters } from "@/lib/email-list";
import { uniqueEmails, classify } from "@/lib/invitation-import.mjs";
import { inviteNewsletterSubscriber, sendTest } from "@/lib/newsletter-invite";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const maxDuration = 60;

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
    topics: Object.fromEntries(
      keys.map((k) => [k, rows.filter((r) => r.interests.includes(k)).length]),
    ),
    total: rows.length,
    subscribed: rows.filter((r) => r.status === "subscribed").length,
    members: rows.filter((r) => r.source === "member").length,
    newsletter: rows.filter((r) => r.source === "newsletter").length,
    optedOut: rows.filter((r) => r.status === "unsubscribed").length,
  };

  const filtered = applyEmailListFilters(rows, {
    topics: searchParams.get("topics") || "",
    search: searchParams.get("search") || "",
    source: searchParams.get("source") || "",
    status: searchParams.get("status") || "",
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const items = filtered.slice((page - 1) * perPage, page * perPage);

  return NextResponse.json({
    items,
    total: filtered.length,
    totalPages,
    counts,
    role,
  });
}

export async function POST(request) {
  const { hasAdminAccess, user } = await verifyAdmin();
  if (!hasAdminAccess)
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (body?.action === "unsubscribe") return markUnsubscribed(body);
  try {
    if (body?.action === "test" && user?.email) {
      if (!(await sendTest(user.email))) throw Error();
      return NextResponse.json({ recipient: user.email });
    }
    if (!["check", "add"].includes(body?.action) || !Array.isArray(body.emails))
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    const emails = uniqueEmails(body.emails);
    if (!emails.length || emails.length > (body.action === "check" ? 2000 : 10))
      return NextResponse.json(
        { error: "Review up to 2,000 addresses or send up to 10 per batch." },
        { status: 400 },
      );
    const results = classify(await buildEmailList(createAdminClient()), emails);
    if (body.action === "check") return NextResponse.json({ results });
    if (body.approved !== true || !process.env.RESEND_API_KEY)
      return NextResponse.json(
        { error: "Approval and email configuration required." },
        { status: 400 },
      );
    let sent = 0,
      skipped = 0;
    for (const item of results) {
      if (item.status !== "new") {
        skipped++;
        continue;
      }
      try {
        if ((await inviteNewsletterSubscriber(item.email)) === "sent") sent++;
        else skipped++;
      } catch {
        return NextResponse.json(
          {
            sent,
            skipped,
            error:
              "Stopped at " +
              item.email +
              ". Check delivery and pending records before reviewing again.",
          },
          { status: 503 },
        );
      }
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    return NextResponse.json({ sent, skipped });
  } catch {
    return NextResponse.json(
      {
        error:
          "Unable to verify contacts or send email. Check the database and email configuration.",
      },
      { status: 503 },
    );
  }
}

async function markUnsubscribed(body) {
  const email = String(body.email || "")
    .trim()
    .toLowerCase();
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
    .update({
      status: "unsubscribed",
      unsubscribed_at: now,
      confirmation_hash: null,
    })
    .eq("email", email)
    .neq("status", "unsubscribed");

  if (mErr || sErr)
    return NextResponse.json(
      { error: mErr?.message || sErr?.message },
      { status: 500 },
    );

  return NextResponse.json({ success: true });
}
