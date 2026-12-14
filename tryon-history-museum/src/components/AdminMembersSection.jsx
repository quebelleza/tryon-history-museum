"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

const WARM_BLACK = "#1A1311";
const GOLD_ACCENT = "#C4A35A";
const DEEP_RED = "#7B2D26";
const MUTED_RED = "#A8584F";

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function StatusBadge({ status }) {
  const styles = {
    active: { bg: "rgba(45,106,79,0.1)", color: "#2D6A4F", label: "Active" },
    expiring_soon: { bg: "rgba(184,134,11,0.1)", color: "#B8860B", label: "Expiring Soon" },
    expired: { bg: "rgba(123,45,38,0.1)", color: DEEP_RED, label: "Expired" },
    pending: { bg: "rgba(26,19,17,0.06)", color: "#888", label: "Pending" },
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

function tierLabel(t) {
  if (!t) return "—";
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function donorLevelLabel(dl) {
  if (!dl || dl === "none") return "—";
  const labels = { gillette: "Gillette", simone: "Simone", pacolet: "Pacolet", fitzgerald: "Fitzgerald" };
  return labels[dl] || "—";
}

function fmtShortDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr + "T12:00:00");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${mm}/${dd}/${yy}`;
}

function renewalColor(dateStr) {
  if (!dateStr) return "rgba(26,19,17,0.3)";
  const diff = Math.ceil((new Date(dateStr + "T12:00:00") - new Date()) / 86400000);
  if (diff < 0) return DEEP_RED;
  if (diff <= 60) return "#B8860B";
  return "#2D6A4F";
}

export default function AdminMembersSection() {
  const router = useRouter();
  const [members, setMembers] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [serviceFilter,setServiceFilter] = useState(() => searchParams.get("service") || "");
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get("status") || "");

  const [donorFilter, setDonorFilter] = useState(() => searchParams.get("donorClass") || "");
  const [sendingReminder, setSendingReminder] = useState(null);
  const [sortBy, setSortBy] = useState("last_name");
  const [sortDir, setSortDir] = useState("asc");
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState(null);
  const isAdmin = role === "admin";

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (serviceFilter) params.set("service",serviceFilter);
    if (statusFilter) params.set("status", statusFilter);

    if (donorFilter) params.set("donorClass", donorFilter);
    params.set("sortBy", sortBy);
    params.set("sortDir", sortDir);
    params.set("page", page.toString());

    const res = await fetch(`/api/admin/members?${params}`);
    const data = await res.json();
    setMembers(data.members || []);
    setTotal(data.total || 0);
    setTotalPages(data.totalPages || 1);
    if (data.role) setRole(data.role);
    setLoading(false);
  }, [search, serviceFilter, statusFilter, donorFilter, sortBy, sortDir, page]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [search, serviceFilter, statusFilter, donorFilter]);

  function toggleSort(col) {
    if (sortBy === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir("asc");
    }
  }

  async function handleSendReminder(memberId) {
    setSendingReminder(memberId);
    try {
      const res = await fetch("/api/emails/send-reminder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ member_id: memberId }),
      });
      alert(res.ok ? "Reminder email sent!" : (await res.json()).error || "Failed to send reminder.");
    } catch {
      alert("Failed to send reminder.");
    }
    setSendingReminder(null);
  }

  async function handleDelete(id, name) {
    if (!confirm(`Delete member "${name}"? This cannot be undone.`)) return;
    await fetch(`/api/admin/members/${id}`, { method: "DELETE" });
    fetchMembers();
  }

  const sortArrow = (col) => {
    if (sortBy !== col) return "";
    return sortDir === "asc" ? " ↑" : " ↓";
  };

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
            Member Management
          </div>
          <h1 className="font-display text-3xl font-light m-0" style={{ color: WARM_BLACK }}>
            All Members
            <span className="font-body text-[14px] font-normal ml-3" style={{ color: "rgba(26,19,17,0.4)" }}>
              ({total})
            </span>
          </h1>
        </div>
        <div className="flex gap-3">
          <a
            href="/api/admin/members/export"
            className="inline-block font-body text-[12px] font-semibold uppercase no-underline transition-all hover:brightness-105"
            style={{
              letterSpacing: "0.1em",
              color: DEEP_RED,
              background: "transparent",
              border: "1px solid rgba(123,45,38,0.25)",
              padding: "10px 22px",
            }}
          >
            Export CSV
          </a>
          {isAdmin && <Link
            href="/admin/members/new"
            className="inline-block font-body text-[12px] font-semibold uppercase no-underline transition-all hover:brightness-110"
            style={{
              letterSpacing: "0.1em",
              color: WARM_BLACK,
              background: GOLD_ACCENT,
              padding: "10px 22px",
            }}
          >
            + Add Member
          </Link>}
        </div>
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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="font-body text-[13px] px-3 py-2.5 outline-none cursor-pointer"
          style={selectStyle}
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="expiring_soon">Expiring Soon</option>
          <option value="expired">Expired</option>
          <option value="pending">Pending</option>
        </select>
        <select aria-label="Museum service" className="font-body text-sm px-3 py-2" style={selectStyle}
          value={serviceFilter} onChange={e=>setServiceFilter(e.target.value)}>
          <option value="">All service roles</option>
          <option value="board">Board members</option>
          <option value="volunteer">Active volunteers including board</option>
        </select>
        <select
          value={donorFilter}
          onChange={(e) => setDonorFilter(e.target.value)}
          className="font-body text-[13px] px-3 py-2.5 outline-none cursor-pointer"
          style={selectStyle}
        >
          <option value="">All Donor Classes</option>
          <option value="none">None</option>
          <option value="gillette">Gillette</option>
          <option value="simone">Simone</option>
          <option value="pacolet">Pacolet</option>
          <option value="fitzgerald">Fitzgerald</option>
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
              {[
                { key: "last_name", label: "Name" },
                { key: "email", label: "Email" },
                { key: "membership_tier", label: "Membership" },
                { key: "donor_class", label: "Donor Level" },
                { key: "status", label: "Status" },
                { key: "last_payment_date", label: isAdmin ? "Last Payment" : "Service" },
                { key: "renewal_due_date", label: "Renewal Due" },
                { key: null, label: "Actions" },
              ].map((col) => (
                <th
                  key={col.label}
                  className={`text-left font-body text-[10px] uppercase font-semibold px-4 py-3 ${col.key ? "cursor-pointer select-none" : ""}`}
                  style={{ letterSpacing: "0.12em", color: MUTED_RED }}
                  onClick={() => col.key && toggleSort(col.key)}
                >
                  {col.label}
                  {col.key && sortArrow(col.key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center font-body text-[13px]" style={{ color: "rgba(26,19,17,0.4)" }}>
                  Loading…
                </td>
              </tr>
            ) : members.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center font-body text-[13px]" style={{ color: "rgba(26,19,17,0.4)" }}>
                  No members found.
                </td>
              </tr>
            ) : (
              members.map((m) => (
                <tr
                  key={m.id}
                  className="transition-colors hover:bg-[rgba(196,163,90,0.03)]"
                  style={{ borderBottom: "1px solid rgba(123,45,38,0.04)" }}
                >
                  <td className="px-4 py-3 font-body text-[13px] font-semibold" style={{ color: WARM_BLACK }}>
                    {m.first_name} {m.last_name}
                  </td>
                  <td className="px-4 py-3 font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                    {m.email}
                  </td>
                  <td className="px-4 py-3 font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                    {m.service || "Annual"}
                  </td>
                  <td className="px-4 py-3 font-body text-[13px]" style={{ color: donorLevelLabel(m.donor_class || m.donor_level) !== "—" ? GOLD_ACCENT : "rgba(26,19,17,0.6)" }}>
                    {donorLevelLabel(m.donor_class || m.donor_level)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={m.status} />
                  </td>
                  <td className="px-4 py-3 font-body text-[12px] whitespace-nowrap" style={{ color: "rgba(26,19,17,0.6)" }}>
                    {!isAdmin ? m.service || "—" : m.last_payment_amount != null && m.last_payment_date
                      ? <span>${parseFloat(m.last_payment_amount).toFixed(0)} <span style={{ color: "rgba(26,19,17,0.3)" }}>·</span> {fmtShortDate(m.last_payment_date)}</span>
                      : "—"}
                  </td>
                  <td className="px-4 py-3 font-body text-[13px] font-semibold whitespace-nowrap" style={{ color: renewalColor(m.renewal_due_date || m.expiration_date) }}>
                    {m.service ? "Covered by service" : fmtShortDate(m.renewal_due_date || m.expiration_date) || <span style={{ color: "rgba(26,19,17,0.3)", fontWeight: "normal" }}>—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/admin/members/${m.id}`}
                        className="font-body text-[11px] uppercase font-semibold no-underline hover:underline"
                        style={{ letterSpacing: "0.05em", color: GOLD_ACCENT }}
                      >
                        View
                      </Link>
                      {isAdmin && (m.status === "expiring_soon" || m.status === "expired") && (
                        <button
                          onClick={() => handleSendReminder(m.id)}
                          disabled={sendingReminder === m.id}
                          className="font-body text-[11px] uppercase font-semibold bg-transparent border-none cursor-pointer hover:underline disabled:opacity-40"
                          style={{ letterSpacing: "0.05em", color: "#B8860B" }}
                        >
                          {sendingReminder === m.id ? "…" : "Reminder"}
                        </button>
                      )}
                      {isAdmin && (
                        <Link
                          href={`/admin/members/${m.id}`}
                          className="font-body text-[11px] uppercase font-semibold no-underline hover:underline"
                          style={{ letterSpacing: "0.05em", color: MUTED_RED }}
                        >
                          Edit
                        </Link>
                      )}
                      {isAdmin && (
                        <button
                          onClick={() => handleDelete(m.id, `${m.first_name} ${m.last_name}`)}
                          className="font-body text-[11px] uppercase font-semibold bg-transparent border-none cursor-pointer hover:underline"
                          style={{ letterSpacing: "0.05em", color: DEEP_RED }}
                        >
                          Delete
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
            Page {page} of {totalPages} · {total} total members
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

