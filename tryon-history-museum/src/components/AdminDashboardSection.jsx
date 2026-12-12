"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

const WARM_BLACK = "#1A1311";
const GOLD_ACCENT = "#C4A35A";
const DEEP_RED = "#7B2D26";
const MUTED_RED = "#A8584F";
const PANEL = { background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.08)" };

const money = (v) => `$${Number(v || 0).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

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
    <div className="flex items-baseline justify-between gap-3 mb-4">
      <div className="font-body text-[11px] uppercase font-semibold" style={{ letterSpacing: "0.15em", color: MUTED_RED }}>
        {children}
      </div>
      {extra}
    </div>
  );
}

// Inline editor for Up next / Community impact rows.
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
        <p className="font-body text-xs" style={{ color: DEEP_RED }} role="alert">
          {saveError}
        </p>
      )}
      <div className="flex gap-3 pt-1">
        <button type="submit" disabled={saving} className="font-body text-[11px] uppercase font-semibold border-none cursor-pointer disabled:opacity-50" style={{ letterSpacing: "0.08em", color: "#FFFDF9", background: DEEP_RED, padding: "7px 16px" }}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className="font-body text-[11px] uppercase font-semibold bg-transparent border-none cursor-pointer" style={{ letterSpacing: "0.08em", color: "rgba(26,19,17,0.45)" }}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function EditLink({ onClick }) {
  return (
    <button onClick={onClick} className="font-body text-[11px] uppercase font-semibold bg-transparent border-none cursor-pointer hover:underline" style={{ letterSpacing: "0.08em", color: GOLD_ACCENT }}>
      Edit
    </button>
  );
}

export default function AdminDashboardSection() {
  const [data, setData] = useState(null);
  const [period, setPeriod] = useState("month");
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/overview?period=${period}`);
    if (res.ok) setData(await res.json());
  }, [period]);

  useEffect(() => { load(); }, [load]);

  if (!data) {
    return (
      <div className="p-10">
        <p className="font-body text-[15px]" style={{ color: "rgba(26,19,17,0.5)" }}>Loading dashboard…</p>
      </div>
    );
  }

  const { membership, needsAttention, docent, entries, finance, isAdmin } = data;
  const txHref = finance
    ? `/admin/finances?from=${finance.period.from}&to=${finance.period.to}&source=website&status=all`
    : "#";

  return (
    <div className="p-8 md:p-10 max-w-[1200px]">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-2 mb-8">
        <div>
          <div className="font-body text-[11px] uppercase mb-2" style={{ letterSpacing: "0.25em", color: GOLD_ACCENT }}>
            Admin Dashboard
          </div>
          <h1 className="font-display text-3xl font-light m-0" style={{ color: WARM_BLACK }}>
            Museum overview
          </h1>
        </div>
        <div className="font-body text-[13px]" style={{ color: "rgba(26,19,17,0.45)" }}>
          {new Date(data.today + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
        </div>
      </div>

      {/* Online memberships & donations — admins only, matching the Finances gate */}
      {isAdmin && finance && (
        <div className="mb-6" style={{ ...PANEL, borderColor: "rgba(123,45,38,0.2)" }}>
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4" style={{ background: DEEP_RED }}>
            <div className="font-display text-lg" style={{ color: "#FFFDF9" }}>
              Online memberships &amp; donations
            </div>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="font-body text-[12px] px-3 py-1.5 cursor-pointer border-none outline-none"
              style={{ background: "rgba(250,247,244,0.12)", color: "#FFFDF9" }}
            >
              <option value="month" style={{ color: WARM_BLACK }}>This month to date</option>
              <option value="last_month" style={{ color: WARM_BLACK }}>Last month</option>
              <option value="ytd" style={{ color: WARM_BLACK }}>Year to date</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 px-6 py-6">
            <div>
              <div className="font-body text-[12px] font-semibold mb-1" style={{ color: "rgba(26,19,17,0.65)" }}>Membership dues</div>
              <div className="font-display text-3xl font-semibold" style={{ color: WARM_BLACK }}>{money(finance.dues)}</div>
              <div className="font-body text-[12px] mt-1" style={{ color: "rgba(26,19,17,0.45)" }}>New memberships and renewals</div>
            </div>
            <div className="sm:border-l sm:pl-6" style={{ borderColor: "rgba(123,45,38,0.12)" }}>
              <div className="font-body text-[12px] font-semibold mb-1" style={{ color: "rgba(26,19,17,0.65)" }}>Donations</div>
              <div className="font-display text-3xl font-semibold" style={{ color: WARM_BLACK }}>{money(finance.donations)}</div>
              <div className="font-body text-[12px] mt-1" style={{ color: "rgba(26,19,17,0.45)" }}>Standalone gifts and checkout add-ons</div>
            </div>
            <div className="sm:border-l sm:pl-6" style={{ borderColor: "rgba(123,45,38,0.12)" }}>
              <div className="font-body text-[12px] font-semibold mb-1" style={{ color: "rgba(26,19,17,0.65)" }}>Total received online</div>
              <div className="font-display text-3xl font-semibold" style={{ color: DEEP_RED }}>{money(finance.total)}</div>
              <div className="font-body text-[12px] mt-1" style={{ color: "rgba(26,19,17,0.45)" }}>
                Gross receipts — before refunds{finance.refundedCount > 0 ? ` (${finance.refundedCount} refunded at original amount)` : ""} and processing fees
              </div>
            </div>
          </div>
          {(finance.unallocated > 0 || finance.coverageFrom) && (
            <div className="px-6 pb-3 font-body text-[11px]" style={{ color: "rgba(26,19,17,0.45)" }}>
              {finance.unallocated > 0 && <span>{money(finance.unallocated)} of the total could not be split between dues and donations. </span>}
              {finance.coverageFrom && <span>Verified online records since {fmtLongDate(finance.coverageFrom)}.</span>}
            </div>
          )}
          <div className="px-6 pb-5 text-right">
            <Link href={txHref} className="font-body text-[12px] uppercase font-semibold no-underline hover:underline" style={{ letterSpacing: "0.08em", color: DEEP_RED }}>
              View transactions →
            </Link>
          </div>
        </div>
      )}

      {/* Needs attention + Up next */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 p-6" style={PANEL}>
          <PanelTitle>Needs attention</PanelTitle>
          {needsAttention.length === 0 ? (
            <p className="font-body text-[13px] m-0" style={{ color: "rgba(26,19,17,0.4)" }}>Nothing needs attention right now.</p>
          ) : (
            <div>
              {needsAttention.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-4 py-2.5" style={{ borderBottom: "1px solid rgba(123,45,38,0.06)" }}>
                  <div className="font-body text-[13px]">
                    <strong className="font-display text-base mr-2" style={{ color: item.key === "expired" ? DEEP_RED : item.key === "expiring_soon" ? "#B8860B" : WARM_BLACK }}>
                      {item.count}
                    </strong>
                    <span style={{ color: "rgba(26,19,17,0.6)" }}>{item.label}</span>
                    {item.due && (
                      <span className="ml-2 text-[11px]" style={{ color: "rgba(26,19,17,0.4)" }}>
                        · nearest due {fmtDate(item.due)}
                      </span>
                    )}
                  </div>
                  <Link href={item.href} className="font-body text-[12px] uppercase font-semibold no-underline hover:underline whitespace-nowrap" style={{ letterSpacing: "0.06em", color: GOLD_ACCENT }}>
                    {item.link} →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6" style={{ background: DEEP_RED }}>
          <div className="font-body text-[11px] uppercase font-semibold mb-4" style={{ letterSpacing: "0.15em", color: "rgba(250,247,244,0.6)" }}>
            Up next
          </div>
          {editing === "up_next" ? (
            <EntryEditor kind="up_next" entry={entries.up_next} onSaved={() => { setEditing(null); load(); }} onCancel={() => setEditing(null)} />
          ) : entries.up_next ? (
            <>
              <div className="font-display text-4xl font-light leading-tight mb-1" style={{ color: "#FFFDF9" }}>
                {fmtDate(entries.up_next.entry_date) || "—"}
              </div>
              <div className="font-display text-xl mt-2" style={{ color: "#FFFDF9" }}>{entries.up_next.title}</div>
              <div className="font-body text-[13px] mt-1" style={{ color: "rgba(250,247,244,0.65)" }}>
                {[entries.up_next.detail, entries.up_next.entry_time].filter(Boolean).join(" · ")}
              </div>
              <div className="flex items-center gap-4 mt-4">
                {entries.up_next.url && (
                  <a href={entries.up_next.url} className="font-body text-[12px] uppercase font-semibold no-underline hover:underline" style={{ letterSpacing: "0.08em", color: "rgba(250,247,244,0.85)" }}>
                    Details →
                  </a>
                )}
                <button onClick={() => setEditing("up_next")} className="font-body text-[12px] uppercase font-semibold bg-transparent border-none cursor-pointer hover:underline" style={{ letterSpacing: "0.08em", color: "rgba(250,247,244,0.6)" }}>
                  Edit
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="font-body text-[13px] m-0 mb-4" style={{ color: "rgba(250,247,244,0.6)" }}>
                No upcoming event noted. Add the next board meeting or museum event.
              </p>
              <button onClick={() => setEditing("up_next")} className="font-body text-[12px] uppercase font-semibold border cursor-pointer" style={{ letterSpacing: "0.08em", color: "#FFFDF9", background: "transparent", borderColor: "rgba(250,247,244,0.4)", padding: "7px 16px" }}>
                + Add
              </button>
            </>
          )}
        </div>
      </div>

      {/* Docent coverage + Membership */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 p-6" style={PANEL}>
          <PanelTitle
            extra={
              <a href={docent.calendarHref} target="_blank" rel="noreferrer" className="font-body text-[12px] uppercase font-semibold no-underline hover:underline" style={{ letterSpacing: "0.06em", color: GOLD_ACCENT }}>
                Open docent calendar →
              </a>
            }
          >
            Docent coverage
          </PanelTitle>
          <div className="font-body text-[12px] mb-3" style={{ color: "rgba(26,19,17,0.45)" }}>Upcoming public hours</div>
          <div>
            {docent.openings.map((o) => (
              <div key={o.date} className="flex items-center justify-between gap-4 py-2.5" style={{ borderBottom: "1px solid rgba(123,45,38,0.06)" }}>
                <div className="font-body text-[13px] font-semibold" style={{ color: WARM_BLACK }}>
                  {o.weekday}, {fmtDate(o.date)}
                </div>
                <div className="flex items-center gap-6">
                  <span className="font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>{o.hours}</span>
                  {o.coverage?.status === "covered" ? (
                    <span className="font-body text-[12px] font-semibold" style={{ color: "#2D6A4F" }}>
                      Covered{o.coverage.name ? ` · ${o.coverage.name}` : ""}
                    </span>
                  ) : o.coverage?.status === "needed" ? (
                    <span className="font-body text-[12px] font-semibold" style={{ color: DEEP_RED }}>
                      Docent needed
                    </span>
                  ) : (
                    <a href={docent.calendarHref} target="_blank" rel="noreferrer" className="font-body text-[12px] no-underline hover:underline" style={{ color: MUTED_RED }}>
                      Check calendar
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6" style={PANEL}>
          <PanelTitle
            extra={
              <Link href="/admin/members" className="font-body text-[12px] uppercase font-semibold no-underline hover:underline" style={{ letterSpacing: "0.06em", color: GOLD_ACCENT }}>
                Review all statuses →
              </Link>
            }
          >
            Membership
          </PanelTitle>
          <div>
            {[
              ["Membership records", membership.total, "/admin/members"],
              ["Active", membership.active, "/admin/members?status=active"],
              ["Expiring soon", membership.expiring_soon, "/admin/members?status=expiring_soon"],
              ["Expired", membership.expired, "/admin/members?status=expired"],
              ["Pending", membership.pending, "/admin/members?status=pending"],
            ].map(([label, count, href], i) => (
              <div key={label} className="flex items-center justify-between gap-4 py-2" style={{ borderBottom: "1px solid rgba(123,45,38,0.06)" }}>
                <Link href={href} className="font-body text-[13px] no-underline hover:underline" style={{ color: "rgba(26,19,17,0.65)" }}>
                  {label}
                </Link>
                <span className="font-display text-lg font-semibold" style={{ color: i === 0 ? WARM_BLACK : label === "Expired" ? DEEP_RED : WARM_BLACK }}>
                  {count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Community impact */}
      <div className="p-6" style={PANEL}>
        <PanelTitle extra={editing === "community_impact" ? null : <EditLink onClick={() => setEditing("community_impact")} />}>
          Community impact
        </PanelTitle>
        {editing === "community_impact" ? (
          <EntryEditor kind="community_impact" entry={entries.community_impact} onSaved={() => { setEditing(null); load(); }} onCancel={() => setEditing(null)} />
        ) : entries.community_impact ? (
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="font-display text-3xl font-semibold" style={{ color: DEEP_RED }}>
              {entries.community_impact.title}
            </span>
            <span className="font-body text-[14px]" style={{ color: "rgba(26,19,17,0.6)" }}>
              {entries.community_impact.detail}
              {entries.community_impact.entry_date && ` · ${fmtDate(entries.community_impact.entry_date)}`}
            </span>
            {entries.community_impact.url && (
              <a href={entries.community_impact.url} className="font-body text-[12px] uppercase font-semibold no-underline hover:underline" style={{ letterSpacing: "0.06em", color: GOLD_ACCENT }}>
                Details →
              </a>
            )}
          </div>
        ) : (
          <p className="font-body text-[13px] m-0" style={{ color: "rgba(26,19,17,0.4)" }}>
            No highlight recorded yet — use Edit to add one (a school visit, program milestone, or attendance figure).
          </p>
        )}
      </div>
    </div>
  );
}
