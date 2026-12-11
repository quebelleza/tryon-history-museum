import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Never export bearer tokens or auth internals.
const EXCLUDED = new Set(["unsubscribe_hash", "auth_user_id"]);

function csvCell(v) {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Simplified staff-facing state: current members vs lapsed.
function membershipState(status) {
  if (status === "active" || status === "expiring_soon") return "Active";
  if (status === "expired") return "Lapsed";
  return "Pending";
}

export async function GET() {
  const { hasAdminAccess } = await verifyAdmin();
  if (!hasAdminAccess)
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const { data: members, error } = await createAdminClient()
    .from("members")
    .select("*")
    .order("last_name", { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const rows = members || [];
  const columns = [
    "membership_state",
    ...Object.keys(rows[0] || {}).filter((k) => !EXCLUDED.has(k)),
  ];

  const lines = [columns.join(",")];
  for (const m of rows) {
    lines.push(
      columns
        .map((c) => csvCell(c === "membership_state" ? membershipState(m.status) : m[c]))
        .join(",")
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(lines.join("\n") + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="thm-members-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
