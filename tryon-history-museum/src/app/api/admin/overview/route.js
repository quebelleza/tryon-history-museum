import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchCalendarEvents, docentCoverage, isDocentEvent, calendarEnvStatus } from "@/lib/google-calendar";

export const dynamic = "force-dynamic";

const ET = "America/New_York";
const pad = (n) => String(n).padStart(2, "0");

// Museum date boundaries live in America/New_York.
function etToday() {
  return new Date().toLocaleDateString("en-CA", { timeZone: ET });
}

// UTC offset for a given ET date, e.g. "-05:00" in winter, "-04:00" in summer.
function etOffset(dateStr) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: ET, timeZoneName: "longOffset" })
    .formatToParts(new Date(`${dateStr}T12:00:00Z`))
    .find((p) => p.type === "timeZoneName")?.value;
  return (name || "GMT-05:00").replace("GMT", "");
}

function periodRange(key, today) {
  const [y, m] = today.split("-").map(Number);
  if (key === "last_month") {
    const from = `${y}-${pad(m - 1 || 12)}-01`;
    const fy = m === 1 ? y - 1 : y;
    const last = new Date(Date.UTC(fy, m === 1 ? 12 : m - 1, 0)).getUTCDate();
    return { key, from: `${fy}-${pad(m - 1 || 12)}-01`, to: `${fy}-${pad(m - 1 || 12)}-${pad(last)}`, label: "Last month" };
  }
  if (key === "ytd") return { key, from: `${y}-01-01`, to: today, label: "Year to date" };
  return { key: "month", from: `${y}-${pad(m)}-01`, to: today, label: "This month to date" };
}

// Next two scheduled public openings: the museum is open Friday and Saturday,
// 1–4 PM (see /visit). Returns ['YYYY-MM-DD','1–4 pm',weekday] pairs.
function nextOpenings(today) {
  const [y, m, d] = today.split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  const out = [];
  for (let i = 0; out.length < 2 && i < 14; i++) {
    const day = new Date(base.getTime() + i * 86400000);
    const dow = day.getUTCDay();
    if (dow === 5 || dow === 6) {
      out.push({
        date: `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`,
        weekday: dow === 5 ? "Fri" : "Sat",
        hours: "1–4 pm",
      });
    }
  }
  return out;
}

export async function GET(request) {
  const { hasAdminAccess, isAdmin } = await verifyAdmin();
  if (!hasAdminAccess)
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const supabase = createAdminClient();
  const { searchParams } = new URL(request.url);
  const today = etToday();
  const period = periodRange(searchParams.get("period"), today);

  const [statusRows, expSoon, expiredDue, pendingCount, entriesRes] = await Promise.all([
    supabase.from("members").select("status"),
    supabase.from("members").select("renewal_due_date").eq("status", "expiring_soon").order("renewal_due_date", { ascending: true }).limit(1),
    supabase.from("members").select("renewal_due_date").eq("status", "expired").order("renewal_due_date", { ascending: true }).limit(1),
    supabase.from("members").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("admin_dashboard_entries").select("kind, title, detail, entry_date, entry_time, url"),
  ]);

  const byStatus = {};
  for (const r of statusRows.data || []) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
  const membership = {
    total: (statusRows.data || []).length,
    active: byStatus.active || 0,
    expiring_soon: byStatus.expiring_soon || 0,
    expired: byStatus.expired || 0,
    pending: byStatus.pending || 0,
  };

  // Actionable queues ordered by nearest deadline (renewal_due_date is
  // authoritative). pending has no deadline so it sorts last.
  const needsAttention = [
    { key: "expired", label: "expired memberships", count: membership.expired, due: expiredDue.data?.[0]?.renewal_due_date || null, href: "/admin/members?status=expired", link: "View list" },
    { key: "expiring_soon", label: "memberships expiring soon", count: membership.expiring_soon, due: expSoon.data?.[0]?.renewal_due_date || null, href: "/admin/members?status=expiring_soon", link: "Review renewals" },
    { key: "pending", label: "memberships pending", count: pendingCount.count || 0, due: null, href: "/admin/members?status=pending", link: "View list" },
  ]
    .filter((i) => i.count > 0)
    .sort((a, b) => (a.due || "9999") < (b.due || "9999") ? -1 : 1);

  const entries = Object.fromEntries((entriesRes.data || []).map((e) => [e.kind, e]));

  // Google Calendar (service account). Null when not configured or on failure —
  // panels fall back to computed openings and the manual entry.
  let calEvents = null;
  let calError = null;
  try {
    const far = new Date(Date.UTC(...today.split("-").map(Number).map((v, i) => (i === 1 ? v - 1 : v))));
    const timeMax = new Date(far.getTime() + 45 * 86400000).toISOString();
    calEvents = await fetchCalendarEvents(
      `${today}T00:00:00${etOffset(today)}`,
      timeMax,
      request.headers.get("x-vercel-oidc-token")
    );
  } catch (err) {
    calError = err?.message || "unknown";
  }
  const calByDate = new Map();
  for (const e of calEvents || []) {
    if (!calByDate.has(e.date)) calByDate.set(e.date, []);
    calByDate.get(e.date).push(e);
  }

  const openings = nextOpenings(today).map((o) => ({
    ...o,
    coverage: calEvents ? docentCoverage(calByDate.get(o.date) || []) : null,
  }));

  // Up next: the next calendar event wins when calendar data is available;
  // the manual entry remains as fallback and override display.
  const nextCal = (calEvents || []).find((e) => e.date >= today && !isDocentEvent(e));
  const upNext = nextCal
    ? {
        title: nextCal.summary,
        detail: "From the museum calendar",
        entry_date: nextCal.date,
        entry_time: nextCal.allDay
          ? "All day"
          : new Date(nextCal.start).toLocaleTimeString("en-US", { timeZone: ET, hour: "numeric", minute: "2-digit" }).toLowerCase(),
        url: entries.up_next?.url || null,
        source: "calendar",
      }
    : entries.up_next
      ? { ...entries.up_next, source: "manual" }
      : null;

  // Financial snapshot — admin only, matching the Finances page gate.
  let finance = null;
  if (isAdmin) {
    const { data: payments } = await supabase
      .from("membership_payments")
      .select("payment_type, membership_fee, additional_donation, amount, payment_date, status")
      .eq("source", "website")
      .in("status", ["completed", "refunded"])
      .gte("payment_date", period.from)
      .lte("payment_date", period.to)
      .limit(5000);

    const { data: earliest } = await supabase
      .from("membership_payments")
      .select("payment_date")
      .eq("source", "website")
      .order("payment_date", { ascending: true })
      .limit(1);

    let dues = 0, donations = 0, total = 0, refundedCount = 0;
    for (const p of payments || []) {
      const amount = Number(p.amount) || 0;
      total += amount;
      if (p.status === "refunded") refundedCount++;
      // Donation-type payments count fully as donations — including gifts
      // large enough to grant complimentary membership, where the recorded
      // membership_fee is an imputed value, not dues revenue.
      if (p.payment_type === "donation") {
        donations += amount;
      } else {
        const fee = Number(p.membership_fee) || 0;
        dues += fee;
        donations += Number(p.additional_donation ?? amount - fee) || 0;
      }
    }
    const round = (v) => Math.round(v * 100) / 100;
    finance = {
      dues: round(dues),
      donations: round(donations),
      total: round(total),
      unallocated: round(total - dues - donations),
      refundedCount,
      transactionCount: (payments || []).length,
      coverageFrom: earliest?.[0]?.payment_date || null,
      period,
    };
  }

  return NextResponse.json(
    {
      today,
      membership,
      needsAttention,
      docent: {
        openings,
        coverageKnown: Boolean(calEvents),
        calendarHref: "https://calendar.google.com/calendar/u/0?cid=aW5mb0B0cnlvbmhpc3RvcnltdXNldW0ub3Jn",
      },
      entries: { up_next: upNext, community_impact: entries.community_impact || null },
      finance,
      isAdmin,
      ...(searchParams.get("caldebug") ? { calDebug: { calError, env: calendarEnvStatus(request.headers.get("x-vercel-oidc-token")) } } : {}),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
