import {dayHref} from "@/lib/museumMonth.mjs";
import { people } from "@/lib/people";
import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/supabase/adminAuth";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchCalendarEvents, shiftCoverage, isDocentEvent, getCalendarSyncedAt, calendarEnvStatus } from "@/lib/google-calendar";
import { transactionSnapshot } from "@/lib/financeSnapshot";
import { buildAdminChecklist } from "@/lib/adminChecklist.mjs";
import { reportStore } from "@/lib/boardStorage";
import { loadWorkspace } from "@/lib/loadWorkspace.mjs";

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
    const fy = m === 1 ? y - 1 : y;
    const last = new Date(Date.UTC(fy, m === 1 ? 12 : m - 1, 0)).getUTCDate();
    return { key, from: `${fy}-${pad(m - 1 || 12)}-01`, to: `${fy}-${pad(m - 1 || 12)}-${pad(last)}`, label: "Last month" };
  }
  if (key === "ytd") return { key, from: `${y}-01-01`, to: today, label: "Year to date" };
  return { key: "month", from: `${y}-${pad(m)}-01`, to: today, label: "This month to date" };
}

// The museum's approved public operating schedule — Friday & Saturday 1–4 PM
// (see /visit), approved for the coverage forecast through February 2027.
// Reconfirm the end of winter hours before extending this further.
const OPERATING_SCHEDULE = {
  days: [5, 6],
  label: "1–4 pm",
  startHour: 13,
  endHour: 16,
  through: "2027-02-28",
};
const CLOSED_DATES = new Set(["2027-01-01"]); // New Year's Day

// Upcoming scheduled public openings (up to `count`), stopping at the
// schedule's approved end date.
function nextShifts(today, count = 6) {
  const [y, m, d] = today.split("-").map(Number);
  const base = new Date(Date.UTC(y, m - 1, d));
  const out = [];
  for (let i = 0; out.length < count && i < 120; i++) {
    const day = new Date(base.getTime() + i * 86400000);
    const date = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
    if (date > OPERATING_SCHEDULE.through) break;
    const dow = day.getUTCDay();
    if (OPERATING_SCHEDULE.days.includes(dow) && !CLOSED_DATES.has(date)) {
      out.push({
        date,
        weekday: dow === 5 ? "Fri" : "Sat",
        hours: OPERATING_SCHEDULE.label,
      });
    }
  }
  return out;
}

export async function GET(request) {
  const { hasAdminAccess, canFinance } = await verifyAdmin();
  if (!hasAdminAccess)
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const supabase = createAdminClient();
  const { searchParams } = new URL(request.url);
  const today = etToday();
  const period = periodRange(searchParams.get("period"), today);
  const currentMonth = today.slice(0, 7);
  const [year, number] = currentMonth.split("-").map(Number);
  const nextMonth = new Date(Date.UTC(year, number, 1)).toISOString().slice(0, 7);
  const checklistMonth = searchParams.get("checklistMonth") === nextMonth ? nextMonth : currentMonth;

  const [directory, entriesRes] = await Promise.all([
    people(supabase),
    supabase.from("admin_dashboard_entries").select("kind, title, detail, entry_date, entry_time, url"),
  ]);

  const rows=directory.filter(r=>r.member || r.service).map(r=>({status:r.status,renewal_due_date:r.member?.renewal_due_date}));
  const byStatus = {};
  for (const r of rows) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
  const membership = {
    total: (rows).length,
    board: directory.filter(r=>r.board).length,
    volunteers: directory.filter(r=>r.service).length,
    active: byStatus.active || 0,
    expiring_soon: byStatus.expiring_soon || 0,
    expired: byStatus.expired || 0,
    pending: byStatus.pending || 0,
  };

  const entries = Object.fromEntries((entriesRes.data || []).map((e) => [e.kind, e]));

  // Google Calendar (service account). Null when not configured or on failure —
  // panels fall back to computed openings and the manual entry.
  let calEvents = null;
  let calError = null;
  try {
    const far = new Date(Date.UTC(...today.split("-").map(Number).map((v, i) => (i === 1 ? v - 1 : v))));
    const [selectedYear, selectedNumber] = checklistMonth.split("-").map(Number);
    const nextMonthStart = new Date(Date.UTC(selectedYear, selectedNumber, 1)).toISOString().slice(0, 10);
    const timeMax = new Date(Math.max(far.getTime() + 45 * 86400000, Date.parse(`${nextMonthStart}T00:00:00${etOffset(nextMonthStart)}`))).toISOString();
    const monthStart = `${today.slice(0, 7)}-01`;
    calEvents = await fetchCalendarEvents(
      `${monthStart}T00:00:00${etOffset(monthStart)}`,
      timeMax,
      request.headers.get("x-vercel-oidc-token"),
      Boolean(searchParams.get("refresh"))
    );
  } catch (err) {
    calError = err?.message || "unknown";
  }
  const calByDate = new Map();
  for (const e of calEvents || []) {
    if (!calByDate.has(e.date)) calByDate.set(e.date, []);
    calByDate.get(e.date).push(e);
  }

  const openings = nextShifts(today).map((o) => ({
    ...o,
    coverage: calEvents
      ? shiftCoverage(
          calByDate.get(o.date) || [],
          `${o.date}T${pad(OPERATING_SCHEDULE.startHour)}:00:00${etOffset(o.date)}`,
          `${o.date}T${pad(OPERATING_SCHEDULE.endHour)}:00:00${etOffset(o.date)}`
        )
      : { status: "unavailable", names: [], fraction: 0 },
  }));
  const coveredCount = openings.filter((o) => o.coverage.status === "covered").length;
  const activeCount = openings.filter((o) => o.coverage.status !== "closed").length;

  // Up next: the museum calendar is authoritative — next three non-docent
  // events. Docent rota entries have their own card. When the calendar can't
  // be reached, status "error" so the card can say so explicitly.
  const fmtTime = (iso) =>
    new Date(iso).toLocaleTimeString("en-US", { timeZone: ET, hour: "numeric", minute: "2-digit" }).toLowerCase();
  const upNext = calEvents === null
    ? { status: "error", events: [] }
    : {
        status: "ok",
        events: calEvents
          .filter((e) => e.date >= today && !isDocentEvent(e))
          .slice(0, 3)
          .map((e) => ({
            title: e.summary,
            date: e.date,
            time: e.allDay ? "All day" : e.end ? `${fmtTime(e.start)}–${fmtTime(e.end)}` : fmtTime(e.start),
            location: e.location || null,
            url: dayHref(e.date),
          })),
      };

  const [finance, workspace] = await Promise.all([
    canFinance ? transactionSnapshot(supabase, period) : Promise.resolve(null),
    reportStore().then(loadWorkspace).catch(() => null),
  ]);
  const adminChecklist = buildAdminChecklist({ today, month: checklistMonth, events: calEvents, openings, state: workspace, canFinance });

  // Recent activity: newest member records, volunteer signups, and completed
  // online payments only — staff-entered ledger entries remain in financial
  // totals and the transaction ledger, but are not news in this activity feed.
  const [recentMembers, recentPayments, recentVolunteers] = await Promise.all([
    supabase.from("members").select("first_name, last_name, created_at").order("created_at", { ascending: false }).limit(5),
    canFinance
      ? supabase.from("membership_payments").select("donor_name, amount, payment_type, source, created_at").eq("status", "completed").or("source.eq.website,payment_method.eq.stripe").order("created_at", { ascending: false }).limit(5)
      : Promise.resolve({ data: [] }),
    supabase.from("volunteers").select("full_name, created_at").order("created_at", { ascending: false }).limit(5),
  ]);
  const activity = [
    ...(recentMembers.data || []).map((m) => ({
      kind: "member",
      text: `New member record — ${`${m.first_name || ""} ${m.last_name || ""}`.trim()}`,
      at: m.created_at,
    })),
    ...(recentPayments.data || []).map((p) => ({
      kind: "payment",
      text: `Online ${p.payment_type === "donation" ? "donation" : "membership payment"} — $${Number(p.amount || 0).toLocaleString("en-US")}${p.donor_name ? ` from ${p.donor_name}` : ""}`,
      at: p.created_at,
    })),
    ...(recentVolunteers.data || []).map((v) => ({
      kind: "volunteer",
      text: `Volunteer signup — ${v.full_name}`,
      at: v.created_at,
    })),
  ]
    .filter((a) => a.at)
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, 5);

  return NextResponse.json(
    {
      today,
      membership,
      adminChecklist,
      docent: {
        openings,
        covered: coveredCount,
        total: activeCount,
        coverageKnown: Boolean(calEvents),
        scheduleThrough: OPERATING_SCHEDULE.through,
        calendarHref: "/admin/calendar",
      },
      upNext,
      activity,
      calendarSyncedAt: getCalendarSyncedAt() ? new Date(getCalendarSyncedAt()).toISOString() : null,
      entries: { community_impact: entries.community_impact || null },
      finance,
      canFinance,
      ...(searchParams.get("caldebug") ? { calDebug: { calError, env: calendarEnvStatus(request.headers.get("x-vercel-oidc-token")) } } : {}),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

