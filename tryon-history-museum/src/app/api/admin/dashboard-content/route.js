import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const KINDS = ["up_next", "community_impact"];

export async function GET() {
  const { hasAdminAccess } = await verifyAdmin();
  if (!hasAdminAccess)
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  const { data } = await createAdminClient()
    .from("admin_dashboard_entries")
    .select("kind, title, detail, entry_date, entry_time, url");
  return NextResponse.json({ entries: data || [] });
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

  const kind = String(body.kind || "");
  if (!KINDS.includes(kind) || !String(body.title || "").trim())
    return NextResponse.json({ error: "A kind and title are required." }, { status: 400 });
  if (body.entry_date && !/^\d{4}-\d{2}-\d{2}$/.test(body.entry_date))
    return NextResponse.json({ error: "Date must be YYYY-MM-DD." }, { status: 400 });

  const { error } = await createAdminClient()
    .from("admin_dashboard_entries")
    .upsert(
      {
        kind,
        title: String(body.title || "").trim(),
        detail: String(body.detail || "").trim(),
        entry_date: body.entry_date || null,
        entry_time: String(body.entry_time || "").trim() || null,
        url: String(body.url || "").trim() || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "kind" }
    );

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
