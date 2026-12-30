"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  HeartHandshake,
  Briefcase,
  UserPlus,
  Landmark,
  RefreshCw,
  MapPin,
} from "lucide-react";

const WARM_BLACK = "#1A1311";
const GOLD_ACCENT = "#C4A35A";
const DEEP_RED = "#7B2D26";
const MUTED_RED = "#A8584F";
const SAGE = "#2D6A4F";
const AMBER = "#9A6A00";
const PANEL = { background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.08)" };

const money = (v) => `$${Number(v || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function fmtDate(iso) {
  if (!iso) return "";
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function fmtLongDate(iso) {
  if (!iso) return "";
  return new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

function PanelTitle({ children, extra }) {
  return (
    <div className="flex items-baseline justify-between gap-3 mb-5">
      <div className="font-body text-[15px] uppercase font-semibold" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>
        {children}
      </div>
      {extra}
    </div>
  );
}

// Inline editor for the Community impact row.
function EntryEditor({ kind, entry, onSaved, onCancel }) {
  const [form, setForm] = useState({
    title: entry?.title || "",
    detail: entry?.detail || "",
    entry_date: entry?.entry_date || "",
    entry_time: entry?.entry_time || "",
    url: entry?.url || "",
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const field = { background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.14)", color: WARM_BLACK };

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    const res = await fetch("/api/admin/dashboard-content", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, ...form }),
    });
    setSaving(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setSaveError(body.error || `Save failed (${res.status})`);
      return;
    }
    onSaved();
  }

  return (
    <form onSubmit={save} className="space-y-2">
      <input required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Title" className="w-full px-3 py-2 font-body text-sm" style={field} />
      <input value={form.detail} onChange={(e) => setForm((f) => ({ ...f, detail: e.target.value }))} placeholder="Detail (optional)" className="w-full px-3 py-2 font-body text-sm" style={field} />
      <div className="flex gap-2">
        <input type="date" value={form.entry_date} onChange={(e) => setForm((f) => ({ ...f, entry_date: e.target.value }))} className="flex-1 px-3 py-2 font-body text-sm" style={field} aria-label="Date" />
        <input value={form.entry_time} onChange={(e) => setForm((f) => ({ ...f, entry_time: e.target.value }))} placeholder="Time (e.g. 5:30 pm)" className="flex-1 px-3 py-2 font-body text-sm" style={field} />
      </div>
      <input value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} placeholder="Link URL (optional)" className="w-full px-3 py-2 font-body text-sm" style={field} />
      {saveError && (
        <p className="font-body text-sm" style={{ color: DEEP_RED }} role="alert">
          {saveError}
        </p>
      )}
      <div className="flex gap-3 pt-1">
        <button type="submit" disabled={saving} className="font-body text-[12px] uppercase font-semibold border-none cursor-pointer disabled:opacity-50" style={{ letterSpacing: "0.08em", color: "#FFFDF9", background: DEEP_RED, padding: "8px 18px" }}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className="font-body text-[12px] uppercase font-semibold bg-transparent border-none cursor-pointer" style={{ letterSpacing: "0.08em", color: "rgba(26,19,17,0.5)" }}>
          Cancel
        </button>
      </div>
    </form>
  );
}

const ALERT_COLORS = {
  docent_uncovered: DEEP_RED,
  docent_partial: AMBER,
  expired: DEEP_RED,
  expiring_soon: AMBER,
  pending: WARM_BLACK,
};

const COVERAGE_BADGE = {
  covered: { label: "Covered", bg: "rgba(45,106,79,0.11)", fg: SAGE },
  partial: { label: "Partial", bg: "rgba(184,134,11,0.13)", fg: AMBER },
  uncovered: { label: "Uncovered", bg: "rgba(123,45,38,0.09)", fg: DEEP_RED },
  closed: { label: "Closed", bg: "rgba(26,19,17,0.07)", fg: "rgba(26,19,17,0.5)" },
  unavailable: { label: "Unavailable", bg: "rgba(26,19,17,0.05)", fg: "rgba(26,19,17,0.42)" },
};

const AUDIENCES = [
  { label: "All Contacts", icon: Users },
  { label: "Members Only", icon: UserCheck },
  { label: "Volunteers", icon: HeartHandshake },
  { label: "Board Members", icon: Briefcase },
];

const ACTIVITY_ICON = { member: UserPlus, payment: Landmark, volunteer: HeartHandshake };

function relDate(iso) {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function AdminDashboardSection({ children }) {
  const [data, setData] = useState(null);
  const [period, setPeriod] = useState("month");
  const [editing, setEditing] = useState(null);

  const [retrying,setRetrying]=useState(false);
  const load = useCallback(async (refresh=false) => {
    const res = await fetch(`/api/admin/overview?period=${period}${refresh===true?"&refresh=1":""}`);
    if (res.ok) setData(await res.json());
  }, [period]);

  useEffect(() => { load(); }, [load]);

  if (!data) {
    return (
      <div className="p-10">
        <p className="font-body text-base" style={{ color: "rgba(26,19,17,0.5)" }}>Loading dashboard…</p>
      </div>
    );
  }

  const { membership, needsAttention, docent, upNext, activity, entries, finance, canFinance } = data;
  const txHref = finance
    ? `/admin/finances?from=${finance.period.from}&to=${finance.period.to}`
    : "#";

  return (
    <div className="p-6 md:p-10 max-w-[1440px]">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-2 mb-8">
        <div>
          <div className="font-body text-[12px] uppercase mb-2" style={{ letterSpacing: "0.22em", color: GOLD_ACCENT }}>
            Admin Dashboard
          </div>
          <h1 className="font-display text-[38px] font-light m-0" style={{ color: WARM_BLACK }}>
            Museum overview
          </h1>
        </div>
        <div className="text-right">
          <div className="font-body text-[15px]" style={{ color: "rgba(26,19,17,0.6)" }}>
            {new Date(data.today + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
          </div>
          {data.calendarSyncedAt && (
            <div className="font-body text-[13px] mt-0.5 flex items-center justify-end gap-1.5" style={{ color: "rgba(26,19,17,0.4)" }}>
              <RefreshCw size={12} />
              Calendar synced at{" "}
              {new Date(data.calendarSyncedAt).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).toLowerCase()}
            </div>
          )}
        </div>
      </div>

      {/* Put current receipts first so a new payment appears above the CPA statement. */}
      {canFinance && finance && (
        <div className="mb-6" style={{ ...PANEL, borderColor: "rgba(123,45,38,0.2)" }}>
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4" style={{ background: DEEP_RED }}>
            <div className="font-display text-xl" style={{ color: "#FFFDF9" }}>
              Current receipts · memberships &amp; donations
              <p className="font-body text-sm mt-1">Website and staff entries · {fmtLongDate(finance.period.from)} – {fmtLongDate(finance.period.to)}</p>
            </div>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="font-body text-[13px] px-3 py-2 cursor-pointer outline-none"
              style={{ background: "rgba(250,247,244,0.14)", color: "#FFFDF9", border: "1px solid rgba(250,247,244,0.35)" }}
            >
              <option value="month" style={{ color: WARM_BLACK }}>This month to date</option>
              <option value="last_month" style={{ color: WARM_BLACK }}>Last month</option>
              <option value="ytd" style={{ color: WARM_BLACK }}>Year to date</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 px-6 py-5">
            <div>
              <div className="font-body text-[14px] font-semibold mb-1" style={{ color: "rgba(26,19,17,0.7)" }}>Membership dues</div>
              <div className="font-body tabular-nums text-2xl font-semibold" style={{ color: WARM_BLACK }}>{money(finance.dues)}</div>
              <div className="font-body text-[14px] mt-1" style={{ color: "rgba(26,19,17,0.55)" }}>New memberships and renewals</div>
            </div>
            <div className="sm:border-l sm:pl-6" style={{ borderColor: "rgba(123,45,38,0.12)" }}>
              <div className="font-body text-[14px] font-semibold mb-1" style={{ color: "rgba(26,19,17,0.7)" }}>Donations</div>
              <div className="font-body tabular-nums text-2xl font-semibold" style={{ color: WARM_BLACK }}>{money(finance.donations)}</div>
              <div className="font-body text-[14px] mt-1" style={{ color: "rgba(26,19,17,0.55)" }}>Gifts and amounts beyond membership dues</div>
            </div>
            <div className="sm:border-l sm:pl-6" style={{ borderColor: "rgba(123,45,38,0.12)" }}>
              <div className="font-body text-[14px] font-semibold mb-1" style={{ color: "rgba(26,19,17,0.7)" }}>Total recorded</div>
              <div className="font-body tabular-nums text-2xl font-semibold" style={{ color: DEEP_RED }}>{money(finance.total)}</div>
              <div className="font-body text-[14px] mt-1" style={{ color: "rgba(26,19,17,0.55)" }}>
                Completed receipts before processing fees · CPA reports are published separately
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 px-6 pb-5 font-body text-[13px]">
            <div><strong className="block mb-2" style={{ color: DEEP_RED }}>Donations by fund</strong>
              {Object.entries(finance.funds || {}).sort(([a], [b]) => a.localeCompare(b)).map(([name, amount]) =>
                <div key={name} className="flex justify-between gap-3"><span>{name}</span><span className="tabular-nums">{money(amount)}</span></div>)}
              {!Object.keys(finance.funds || {}).length && <span>No donations this period.</span>}
            </div>
            <div><strong className="block mb-2" style={{ color: DEEP_RED }}>Recorded receiving accounts</strong>
              {Object.entries(finance.accounts || {}).sort(([a], [b]) => a.localeCompare(b)).map(([name, amount]) =>
                <div key={name} className="flex justify-between gap-3"><span>{name}</span><span className="tabular-nums">{money(amount)}</span></div>)}
              {!Object.keys(finance.accounts || {}).length && <span>No receipts this period.</span>}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 pb-5">
            <div className="font-body text-[13px]" style={{ color: "rgba(26,19,17,0.5)" }}>
              {finance.unallocated > 0 && <span>{money(finance.unallocated)} of the total could not be split between dues and donations. </span>}
              {finance.coverageFrom && <span>Records on file since {fmtLongDate(finance.coverageFrom)}.</span>}
            </div>
            <Link
              href={txHref}
              className="font-body text-[14px] font-semibold no-underline hover:brightness-110"
              style={{ color: "#FFFDF9", background: DEEP_RED, padding: "8px 18px" }}
            >
              View transactions →
            </Link>
          </div>
        </div>
      )}

      {children}

      {/* Main grid: left column (2/3) + right column (1/3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6 items-start">
        {/* Needs attention */}
        <div className="lg:col-span-2 p-6" style={PANEL}>
          <PanelTitle>Needs attention</PanelTitle>
          {needsAttention.length === 0 ? (
            <p className="font-body text-[15px] m-0" style={{ color: "rgba(26,19,17,0.45)" }}>
              All clear — nothing needs attention right now.
            </p>
          ) : (
            <div>
              {needsAttention.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-4 py-3" style={{ borderBottom: "1px solid rgba(123,45,38,0.06)" }}>
                  <div className="font-body text-[15px] flex items-baseline gap-2.5 flex-wrap">
                    <strong className="font-display text-[22px] font-semibold" style={{ color: ALERT_COLORS[item.key] || WARM_BLACK }}>
                      {item.count}
                    </strong>
                    <span style={{ color: "rgba(26,19,17,0.7)" }}>{item.label}</span>
                    {item.due && (
                      <span className="text-[13px]" style={{ color: "rgba(26,19,17,0.45)" }}>
                        · nearest {fmtDate(item.due)}
                      </span>
                    )}
                  </div>
                  <Link href={item.href} className="font-body text-[14px] font-semibold no-underline hover:underline whitespace-nowrap" style={{ color: GOLD_ACCENT }}>
                    {item.link} →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Up next — museum calendar is authoritative */}
        <div className="p-6" style={{ background: DEEP_RED }}>
          <div className="font-body text-[15px] uppercase font-semibold mb-4" style={{ letterSpacing: "0.12em", color: "rgba(250,247,244,0.6)" }}>
            Up next
          </div>
          {upNext.status === "error" ? (
            <p className="font-body text-[15px] m-0" style={{ color: "rgba(250,247,244,0.75)" }}>
              Calendar unavailable. Try again to check events and docent coverage.
              <button type="button" disabled={retrying} className="block underline mt-3 text-white" onClick={async()=>{
                setRetrying(true);
                try{await load(true);}catch{/* Keep the fallback visible. */}
                finally{setRetrying(false);}
              }}>{retrying?"Checking…":"Retry calendar"}</button>
            </p>
          ) : upNext.events.length === 0 ? (
            <p className="font-body text-[15px] m-0" style={{ color: "rgba(250,247,244,0.75)" }}>
              No upcoming Museum events are scheduled.
            </p>
          ) : (
            <div>
              {upNext.events.map((ev, i) => {
                const inner = (
                  <>
                    <div className="font-body text-[12px] uppercase font-semibold" style={{ letterSpacing: "0.1em", color: GOLD_ACCENT }}>
                      {new Date(ev.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                    </div>
                    <div className="font-display text-[21px] mt-1 leading-snug" style={{ color: "#FFFDF9" }}>{ev.title}</div>
                    <div className="font-body text-[14px] mt-1 flex items-center gap-1.5" style={{ color: "rgba(250,247,244,0.75)" }}>
                      {ev.time}
                    </div>
                    {ev.location && (
                      <div className="font-body text-[13px] mt-0.5 flex items-center gap-1.5" style={{ color: "rgba(250,247,244,0.55)" }}>
                        <MapPin size={12} /> {ev.location}
                      </div>
                    )}
                  </>
                );
                const style = { borderTop: i > 0 ? "1px solid rgba(250,247,244,0.16)" : "none" };
                return ev.url ? (
                  <a key={i} href={ev.url} className="block no-underline pt-3 pb-2" style={style}>
                    {inner}
                  </a>
                ) : (
                  <div key={i} className="pt-3 pb-2" style={style}>{inner}</div>
                );
              })}
            </div>
          )}
          <div className="mt-5">
            <a
              href={docent.calendarHref}
              className="font-body text-[14px] uppercase font-semibold no-underline hover:underline"
              style={{ letterSpacing: "0.08em", color: GOLD_ACCENT }}
            >
              View museum calendar →
            </a>
          </div>
        </div>

        {/* Docent coverage */}
        <div className="lg:col-span-2 p-6" style={PANEL} id="docent-coverage">
          <PanelTitle
            extra={
              <a href={docent.calendarHref} className="font-body text-[14px] font-semibold no-underline hover:underline" style={{ color: GOLD_ACCENT }}>
                Open docent calendar →
              </a>
            }
          >
            Docent coverage
          </PanelTitle>
          {docent.total > 0 && docent.coverageKnown && (
            <>
              <div className="font-body text-[14px] font-semibold mb-2" style={{ color: "rgba(26,19,17,0.7)" }}>
                {docent.covered} of {docent.total} upcoming shifts covered
              </div>
              <div className="h-[5px] rounded-full mb-4" style={{ background: "rgba(123,45,38,0.08)" }}>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.round((docent.covered / docent.total) * 100)}%`, background: SAGE }}
                />
              </div>
            </>
          )}
          {docent.openings.length === 0 ? (
            <p className="font-body text-[15px] m-0" style={{ color: "rgba(26,19,17,0.45)" }}>
              No upcoming openings on the approved schedule (Fri–Sat, 1–4 pm, through {fmtLongDate(docent.scheduleThrough)}).
            </p>
          ) : (
            <div>
              {docent.openings.map((o) => {
                const badge = COVERAGE_BADGE[o.coverage.status] || COVERAGE_BADGE.unavailable;
                return (
                  <div key={o.date} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-4 py-3" style={{ borderBottom: "1px solid rgba(123,45,38,0.06)" }}>
                    <div className="font-body text-[15px] font-semibold" style={{ color: WARM_BLACK }}>
                      {o.weekday}, {fmtDate(o.date)}
                    </div>
                    <div className="font-body text-[14px]" style={{ color: "rgba(26,19,17,0.6)" }}>{o.hours}</div>
                    <div className="font-body text-[14px] text-right" style={{ color: "rgba(26,19,17,0.65)" }}>
                      {o.coverage.names?.length ? o.coverage.names.join(" · ") : "—"}
                    </div>
                    <span className="font-body text-[12px] font-semibold uppercase px-2.5 py-1 rounded" style={{ letterSpacing: "0.05em", background: badge.bg, color: badge.fg }}>
                      {badge.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Membership snapshot */}
        <div className="p-6" style={PANEL}>
          <PanelTitle
            extra={
              <Link href="/admin/members" className="font-body text-[14px] font-semibold no-underline hover:underline" style={{ color: GOLD_ACCENT }}>
                Review all statuses →
              </Link>
            }
          >
            Membership snapshot
          </PanelTitle>
          <div>
            {[
              ["Membership records", membership.total, "/admin/members", WARM_BLACK],
              ["Active", membership.active, "/admin/members?status=active", SAGE],
              ["Board members", membership.board, "/admin/members?service=board", WARM_BLACK],
              ["Active volunteers incl. board", membership.volunteers, "/admin/volunteers?status=active", WARM_BLACK],
              ["Expiring soon", membership.expiring_soon, "/admin/members?status=expiring_soon", AMBER],
              ["Expired", membership.expired, "/admin/members?status=expired", DEEP_RED],
              ["Pending", membership.pending, "/admin/members?status=pending", "rgba(26,19,17,0.5)"],
            ].map(([label, count, href, color]) => (
              <div key={label} className="flex items-center justify-between gap-4 py-2.5" style={{ borderBottom: "1px solid rgba(123,45,38,0.06)" }}>
                <Link href={href} className="font-body text-[15px] no-underline hover:underline" style={{ color: "rgba(26,19,17,0.7)" }}>
                  {label}
                </Link>
                <span className="font-display text-[23px] font-semibold" style={{ color }}>{count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Email communications — placeholder */}
        <div className="lg:col-span-2 p-6" style={PANEL}>
          <PanelTitle
            extra={
              <span className="font-body text-[11px] uppercase font-semibold px-2.5 py-1 rounded" style={{ letterSpacing: "0.08em", color: GOLD_ACCENT, background: "rgba(196,163,90,0.14)" }}>
                Coming soon
              </span>
            }
          >
            Email communications
          </PanelTitle>
          <p className="font-body text-[15px] m-0 mb-4" style={{ color: "rgba(26,19,17,0.6)" }}>
            Send an email to a specific Museum audience.
          </p>
          <div>
            {AUDIENCES.map(({ label, icon: Icon }) => (
              <div key={label} className="flex items-center gap-4 py-3" style={{ borderBottom: "1px solid rgba(123,45,38,0.06)" }}>
                <Icon size={19} strokeWidth={1.7} style={{ color: MUTED_RED }} />
                <span className="font-body text-[15px] flex-1" style={{ color: "rgba(26,19,17,0.75)" }}>{label}</span>
                <span
                  className="font-body text-[14px] font-semibold select-none"
                  style={{ color: "rgba(196,163,90,0.45)", cursor: "not-allowed" }}
                  aria-disabled="true"
                >
                  Compose →
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent activity */}
        <div className="p-6" style={PANEL}>
          <PanelTitle>Recent activity</PanelTitle>
          {activity.length === 0 ? (
            <p className="font-body text-[15px] m-0" style={{ color: "rgba(26,19,17,0.45)" }}>No recent activity.</p>
          ) : (
            <div>
              {activity.map((a, i) => {
                const Icon = ACTIVITY_ICON[a.kind] || UserPlus;
                return (
                  <div key={i} className="flex items-center gap-3 py-2.5" style={{ borderBottom: "1px solid rgba(123,45,38,0.06)" }}>
                    <Icon size={16} strokeWidth={1.8} style={{ color: MUTED_RED, flexShrink: 0 }} />
                    <span className="font-body text-[14px] flex-1 leading-snug" style={{ color: "rgba(26,19,17,0.7)" }}>{a.text}</span>
                    <span className="font-body text-[13px] whitespace-nowrap" style={{ color: "rgba(26,19,17,0.4)" }}>{relDate(a.at)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Community impact */}
      <div className="p-6" style={PANEL}>
        <PanelTitle extra={editing === "community_impact" ? null : (
          <button onClick={() => setEditing("community_impact")} className="font-body text-[12px] uppercase font-semibold bg-transparent border-none cursor-pointer hover:underline" style={{ letterSpacing: "0.08em", color: GOLD_ACCENT }}>
            Edit
          </button>
        )}>
          Community impact
        </PanelTitle>
        {editing === "community_impact" ? (
          <EntryEditor kind="community_impact" entry={entries.community_impact} onSaved={() => { setEditing(null); load(); }} onCancel={() => setEditing(null)} />
        ) : entries.community_impact ? (
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="font-display text-3xl font-semibold" style={{ color: DEEP_RED }}>
              {entries.community_impact.title}
            </span>
            <span className="font-body text-[15px]" style={{ color: "rgba(26,19,17,0.6)" }}>
              {entries.community_impact.detail}
              {entries.community_impact.entry_date && ` · ${fmtDate(entries.community_impact.entry_date)}`}
            </span>
            {entries.community_impact.url && (
              <a href={entries.community_impact.url} className="font-body text-[14px] font-semibold no-underline hover:underline" style={{ color: GOLD_ACCENT }}>
                Details →
              </a>
            )}
          </div>
        ) : (
          <p className="font-body text-[15px] m-0" style={{ color: "rgba(26,19,17,0.45)" }}>
            No highlight recorded yet — use Edit to add one (a school visit, program milestone, or attendance figure).
          </p>
        )}
      </div>
    </div>
  );
}

