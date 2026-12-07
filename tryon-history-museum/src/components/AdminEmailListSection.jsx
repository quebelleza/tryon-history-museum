"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";

const WARM_BLACK = "#1A1311";
const GOLD_ACCENT = "#C4A35A";
const DEEP_RED = "#7B2D26";
const MUTED_RED = "#A8584F";

function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function ListStatusBadge({ status }) {
  const styles = {
    subscribed: { bg: "rgba(45,106,79,0.1)", color: "#2D6A4F", label: "Subscribed" },
    pending: { bg: "rgba(184,134,11,0.1)", color: "#B8860B", label: "Pending" },
    unsubscribed: { bg: "rgba(123,45,38,0.1)", color: DEEP_RED, label: "Unsubscribed" },
  };
  const s = styles[status] || styles.pending;
  return (
    <span
      className="inline-block font-body text-[10px] font-semibold uppercase px-2 py-0.5 rounded-sm whitespace-nowrap"
      style={{ background: s.bg, color: s.color, letterSpacing: "0.05em" }}
    >
      {s.label}
    </span>
  );
}

export default function AdminEmailListSection() {
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ total: 0, subscribed: 0, members: 0, newsletter: 0, optedOut: 0 });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState("");

  const fetchList = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (sourceFilter) params.set("source", sourceFilter);
    if (statusFilter) params.set("status", statusFilter);
    params.set("page", page.toString());

    const res = await fetch(`/api/admin/email-list?${params}`);
    const data = await res.json();
    setItems(data.items || []);
    setTotal(data.total || 0);
    setTotalPages(data.totalPages || 1);
    if (data.counts) setCounts(data.counts);
    setLoading(false);
  }, [search, sourceFilter, statusFilter, page]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    setPage(1);
  }, [search, sourceFilter, statusFilter]);

  async function markUnsubscribed(email) {
    if (!confirm(`Mark ${email} as unsubscribed from all museum emails?`)) return;
    setWorking(email);
    await fetch("/api/admin/email-list", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "unsubscribe", email }),
    });
    setWorking("");
    fetchList();
  }

  function exportCsv() {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (sourceFilter) params.set("source", sourceFilter);
    if (statusFilter) params.set("status", statusFilter);
    window.location.href = `/api/admin/email-list/export?${params}`;
  }

  const selectStyle = {
    background: "#FFFDF9",
    border: "1px solid rgba(123,45,38,0.12)",
    color: WARM_BLACK,
  };

  return (
    <div className="p-8 md:p-10 max-w-[1400px]">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <div
            className="font-body text-[11px] uppercase mb-2"
            style={{ letterSpacing: "0.25em", color: GOLD_ACCENT }}
          >
            Communications
          </div>
          <h1 className="font-display text-3xl font-light m-0" style={{ color: WARM_BLACK }}>
            Email List
            <span className="font-body text-[14px] font-normal ml-3" style={{ color: "rgba(26,19,17,0.4)" }}>
              ({counts.subscribed} subscribed)
            </span>
          </h1>
        </div>
        <button
          onClick={exportCsv}
          className="inline-block font-body text-[12px] font-semibold uppercase border-none cursor-pointer transition-all hover:brightness-110"
          style={{
            letterSpacing: "0.1em",
            color: WARM_BLACK,
            background: GOLD_ACCENT,
            padding: "10px 22px",
          }}
        >
          Export CSV
        </button>
      </div>

      {/* Summary counts */}
      <div className="flex flex-wrap gap-6 mb-6 font-body text-[12px]" style={{ color: "rgba(26,19,17,0.55)" }}>
        <span>
          <strong style={{ color: WARM_BLACK }}>{counts.members}</strong> members
        </span>
        <span>
          <strong style={{ color: WARM_BLACK }}>{counts.newsletter}</strong> newsletter-only
        </span>
        <span>
          <strong style={{ color: DEEP_RED }}>{counts.optedOut}</strong> unsubscribed
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-6">
        <input
          type="text"
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="font-body text-sm px-4 py-2.5 outline-none flex-1 min-w-[200px]"
          style={{ ...selectStyle }}
        />
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="font-body text-[13px] px-3 py-2.5 outline-none cursor-pointer"
          style={selectStyle}
        >
          <option value="">All Sources</option>
          <option value="member">Members</option>
          <option value="newsletter">Newsletter Only</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="font-body text-[13px] px-3 py-2.5 outline-none cursor-pointer"
          style={selectStyle}
        >
          <option value="">All Statuses</option>
          <option value="subscribed">Subscribed</option>
          <option value="pending">Pending Confirmation</option>
          <option value="unsubscribed">Unsubscribed</option>
        </select>
      </div>

      {/* Table */}
      <div
        className="overflow-x-auto"
        style={{ background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.08)" }}
      >
        <table className="w-full border-collapse">
          <thead>
            <tr style={{ borderBottom: "1px solid rgba(123,45,38,0.08)" }}>
              {["Email", "Name", "Source", "List Status", "Since", "Opted Out", "Actions"].map(
                (label) => (
                  <th
                    key={label}
                    className="text-left font-body text-[10px] uppercase font-semibold px-4 py-3"
                    style={{ letterSpacing: "0.12em", color: MUTED_RED }}
                  >
                    {label}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center font-body text-[13px]" style={{ color: "rgba(26,19,17,0.4)" }}>
                  Loading…
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center font-body text-[13px]" style={{ color: "rgba(26,19,17,0.4)" }}>
                  No addresses found.
                </td>
              </tr>
            ) : (
              items.map((r) => (
                <tr
                  key={r.email}
                  className="transition-colors hover:bg-[rgba(196,163,90,0.03)]"
                  style={{ borderBottom: "1px solid rgba(123,45,38,0.04)" }}
                >
                  <td className="px-4 py-3 font-body text-[13px] font-semibold" style={{ color: WARM_BLACK }}>
                    {r.email}
                  </td>
                  <td className="px-4 py-3 font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                    {r.name || "—"}
                  </td>
                  <td className="px-4 py-3 font-body text-[12px] uppercase" style={{ color: r.source === "member" ? GOLD_ACCENT : "rgba(26,19,17,0.45)", letterSpacing: "0.05em" }}>
                    {r.source === "member" ? "Member" : "Newsletter"}
                  </td>
                  <td className="px-4 py-3">
                    <ListStatusBadge status={r.status} />
                  </td>
                  <td className="px-4 py-3 font-body text-[12px] whitespace-nowrap" style={{ color: "rgba(26,19,17,0.6)" }}>
                    {fmtDate(r.subscribed_at)}
                  </td>
                  <td className="px-4 py-3 font-body text-[12px] whitespace-nowrap" style={{ color: "rgba(26,19,17,0.6)" }}>
                    {fmtDate(r.opted_out_at)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {r.member_id && (
                        <Link
                          href={`/admin/members/${r.member_id}`}
                          className="font-body text-[11px] uppercase font-semibold no-underline hover:underline"
                          style={{ letterSpacing: "0.05em", color: GOLD_ACCENT }}
                        >
                          View
                        </Link>
                      )}
                      {r.status !== "unsubscribed" && (
                        <button
                          onClick={() => markUnsubscribed(r.email)}
                          disabled={working === r.email}
                          className="font-body text-[11px] uppercase font-semibold bg-transparent border-none cursor-pointer hover:underline disabled:opacity-40"
                          style={{ letterSpacing: "0.05em", color: DEEP_RED }}
                        >
                          {working === r.email ? "…" : "Unsubscribe"}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6">
          <div className="font-body text-[12px]" style={{ color: "rgba(26,19,17,0.4)" }}>
            Page {page} of {totalPages} · {total} addresses
          </div>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="font-body text-[12px] uppercase font-semibold px-4 py-2 cursor-pointer disabled:opacity-30 disabled:cursor-default"
              style={{ background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.12)", color: WARM_BLACK, letterSpacing: "0.05em" }}
            >
              ← Prev
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="font-body text-[12px] uppercase font-semibold px-4 py-2 cursor-pointer disabled:opacity-30 disabled:cursor-default"
              style={{ background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.12)", color: WARM_BLACK, letterSpacing: "0.05em" }}
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
