"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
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

// Tab presets set the (source, status) filter pair. A tab is active only when
// the current pair matches exactly — refining the status dropdown within a
// tab deselects it.
const TABS = [
  { id: "all", label: "All contacts", set: { source: "", status: "" }, match: (so, st) => !so && !st },
  { id: "members", label: "Members", set: { source: "member", status: "" }, match: (so, st) => so === "member" && !st },
  { id: "newsletter", label: "Newsletter only", set: { source: "newsletter", status: "" }, match: (so, st) => so === "newsletter" && !st },
  { id: "unsubscribed", label: "Unsubscribed", set: { source: "", status: "unsubscribed" }, match: (so, st) => !so && st === "unsubscribed" },
];

function CheckLine({ color, label, emails }) {
  return (
    <div>
      <span className="font-semibold" style={{ color }}>{label}:</span>{" "}
      <span style={{ color: "rgba(26,19,17,0.6)" }}>{emails.join(", ")}</span>
    </div>
  );
}

function parseEmails(text) {
  return [...new Set(
    text
      .split(/[\n,;\s]+/)
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  )];
}

export default function AdminEmailListSection() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({ total: 0, subscribed: 0, members: 0, newsletter: 0, optedOut: 0 });
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [sourceFilter, setSourceFilter] = useState(() => searchParams.get("source") || "");
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get("status") || "");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [addText, setAddText] = useState("");
  const [addResult, setAddResult] = useState(null);
  const [adding, setAdding] = useState(false);
  const [checkResult, setCheckResult] = useState(null);
  const [importNote, setImportNote] = useState("");
  const fileRef = useRef(null);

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

  // Keep the URL in sync so filtered views are bookmarkable.
  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (sourceFilter) params.set("source", sourceFilter);
    if (statusFilter) params.set("status", statusFilter);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [search, sourceFilter, statusFilter, pathname, router]);

  function applyTab(tab) {
    setSourceFilter(tab.set.source);
    setStatusFilter(tab.set.status);
  }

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

  // Live duplicate check — debounced classify of whatever is pasted so staff
  // see which addresses already exist before sending anything.
  useEffect(() => {
    const emails = parseEmails(addText);
    if (emails.length === 0) { setCheckResult(null); return; }
    const t = setTimeout(async () => {
      const res = await fetch("/api/admin/email-list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check", emails }),
      });
      if (res.ok) setCheckResult(await res.json());
    }, 400);
    return () => clearTimeout(t);
  }, [addText]);

  async function submitAdds() {
    const emails = parseEmails(addText);
    if (emails.length === 0) return;
    setAdding(true);
    setAddResult(null);
    const res = await fetch("/api/admin/email-list", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add", emails }),
    });
    const data = await res.json();
    setAdding(false);
    if (!res.ok) {
      setAddResult({ error: data.error || "Could not add subscribers." });
    } else {
      setAddResult(data);
      setAddText("");
      setCheckResult(null);
      setImportNote("");
      fetchList();
    }
  }

  // CSV import — scan the file for anything email-shaped and stage it in the
  // textarea, so the same duplicate-check + confirm flow applies. Column
  // layout doesn't matter; this handles Excel/Sheets exports, quotes, and
  // plain text files alike. The API caps batches at 100.
  async function importCsv(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    const found = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
    const emails = [...new Set(found.map((x) => x.toLowerCase()))];
    if (emails.length === 0) {
      setImportNote(`No email addresses found in ${file.name}.`);
      return;
    }
    const merged = [...new Set([...parseEmails(addText), ...emails])];
    setAddText(merged.slice(0, 100).join("\n"));
    setImportNote(
      `${emails.length} address${emails.length === 1 ? "" : "es"} imported from ${file.name}` +
        (merged.length > 100 ? " — capped at 100" : "")
    );
  }

  // Group the checked emails by status for the preview breakdown.
  const checkGroups = (() => {
    if (!checkResult) return null;
    const g = { member: [], subscribed: [], pending: [], unsubscribed: [], member_opted_out: [], new: [], invalid: checkResult.invalid || [] };
    for (const [email, cls] of Object.entries(checkResult.results || {})) g[cls]?.push(email);
    return g;
  })();
  const inviteCount = checkGroups ? checkGroups.new.length + checkGroups.pending.length + checkGroups.unsubscribed.length : null;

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

  const tabCount = { all: counts.total, members: counts.members, newsletter: counts.newsletter, unsubscribed: counts.optedOut };
  const activeTab = TABS.find((t) => t.match(sourceFilter, statusFilter))?.id;

  return (
    <div className="p-8 md:p-10 max-w-[1400px]">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <div
            className="font-body text-[11px] uppercase mb-2"
            style={{ letterSpacing: "0.25em", color: GOLD_ACCENT }}
          >
            Emails &amp; Contacts
          </div>
          <h1 className="font-display text-3xl font-light m-0" style={{ color: WARM_BLACK }}>
            Email List
            <span className="font-body text-[14px] font-normal ml-3" style={{ color: "rgba(26,19,17,0.4)" }}>
              ({counts.subscribed} subscribed)
            </span>
          </h1>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="inline-block font-body text-[12px] font-semibold uppercase border cursor-pointer transition-all hover:brightness-105"
            style={{
              letterSpacing: "0.1em",
              color: DEEP_RED,
              background: "transparent",
              borderColor: "rgba(123,45,38,0.25)",
              padding: "10px 22px",
            }}
          >
            Add Subscribers
          </button>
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
      </div>

      {/* Add subscribers — transcribing event sign-in sheets */}
      {showAdd && (
        <div className="mb-8 p-6" style={{ background: "#FFFDF9", border: "1px solid rgba(196,163,90,0.25)" }}>
          <h2 className="font-display text-xl font-light m-0 mb-2" style={{ color: WARM_BLACK }}>
            Add subscribers
          </h2>
          <p className="font-body text-[13px] m-0 mb-4" style={{ color: "rgba(26,19,17,0.55)", maxWidth: 640 }}>
            Paste emails from an event sign-in sheet — one per line or comma-separated. Each address
            gets a confirmation email and stays <em>Pending</em> until the person confirms. Nobody is
            subscribed without clicking the link themselves.
          </p>
          <textarea
            value={addText}
            onChange={(e) => setAddText(e.target.value)}
            rows={4}
            placeholder={"jane@example.com\njohn@example.com, sally@example.com"}
            className="w-full font-body text-sm px-4 py-3 outline-none mb-3"
            style={{ ...selectStyle, resize: "vertical" }}
          />
          <div className="flex items-center gap-3 mb-4">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              className="hidden"
              onChange={importCsv}
            />
            <button
              onClick={() => fileRef.current?.click()}
              className="font-body text-[11px] font-semibold uppercase border cursor-pointer"
              style={{
                letterSpacing: "0.08em",
                color: WARM_BLACK,
                background: "transparent",
                borderColor: "rgba(26,19,17,0.25)",
                padding: "7px 16px",
              }}
            >
              Import CSV
            </button>
            <span className="font-body text-[12px]" style={{ color: "rgba(26,19,17,0.45)" }}>
              {importNote || "Every email address in the file is picked up automatically"}
            </span>
          </div>
          {checkGroups && (
            <div className="mb-4 space-y-1.5 font-body text-[12px]">
              {checkGroups.new.length > 0 && <CheckLine color="#2D6A4F" label="New — will be invited" emails={checkGroups.new} />}
              {checkGroups.member.length > 0 && <CheckLine color={GOLD_ACCENT} label="Already on the list as members — skipped" emails={checkGroups.member} />}
              {checkGroups.subscribed.length > 0 && <CheckLine color={GOLD_ACCENT} label="Already subscribed — skipped" emails={checkGroups.subscribed} />}
              {checkGroups.pending.length > 0 && <CheckLine color="#B8860B" label="Pending confirmation — invite will resend" emails={checkGroups.pending} />}
              {checkGroups.unsubscribed.length > 0 && <CheckLine color="#B8860B" label="Previously unsubscribed — invite lets them rejoin" emails={checkGroups.unsubscribed} />}
              {checkGroups.member_opted_out.length > 0 && <CheckLine color={DEEP_RED} label="Opted-out member — skipped" emails={checkGroups.member_opted_out} />}
              {checkGroups.invalid.length > 0 && <CheckLine color={DEEP_RED} label="Invalid — skipped" emails={checkGroups.invalid} />}
            </div>
          )}
          <div className="flex items-center gap-4">
            <button
              onClick={submitAdds}
              disabled={adding || !addText.trim() || inviteCount === 0}
              className="font-body text-[12px] font-semibold uppercase border-none cursor-pointer disabled:opacity-50"
              style={{ letterSpacing: "0.1em", color: "#FFFDF9", background: DEEP_RED, padding: "10px 22px" }}
            >
              {adding ? "Sending…" : `Send ${inviteCount ?? parseEmails(addText).length} confirmation${(inviteCount ?? parseEmails(addText).length) === 1 ? "" : "s"}`}
            </button>
            {addResult && !addResult.error && (
              <span className="font-body text-[12px]" style={{ color: "#2D6A4F" }}>
                {addResult.sent} confirmation{addResult.sent === 1 ? "" : "s"} sent
                {addResult.existing ? ` · ${addResult.existing} already on the list` : ""}
                {addResult.optedOut ? ` · ${addResult.optedOut} opted-out member${addResult.optedOut === 1 ? "" : "s"} skipped` : ""}
                {addResult.invalid?.length ? ` · ${addResult.invalid.length} invalid skipped` : ""}
                {addResult.failed ? ` · ${addResult.failed} failed` : ""}
              </span>
            )}
            {addResult?.error && (
              <span className="font-body text-[12px]" style={{ color: DEEP_RED }}>{addResult.error}</span>
            )}
          </div>
        </div>
      )}

      {/* View tabs */}
      <div className="flex flex-wrap gap-0 mb-6" style={{ borderBottom: "1px solid rgba(123,45,38,0.12)" }}>
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => applyTab(t)}
              className="font-body text-[12px] uppercase font-semibold bg-transparent border-none cursor-pointer px-4 py-2.5 -mb-px"
              style={{
                letterSpacing: "0.08em",
                color: active ? DEEP_RED : "rgba(26,19,17,0.45)",
                borderBottom: active ? `2px solid ${DEEP_RED}` : "2px solid transparent",
              }}
            >
              {t.label}
              <span className="ml-1.5 font-normal" style={{ color: active ? MUTED_RED : "rgba(26,19,17,0.3)" }}>
                {tabCount[t.id]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + status refinement */}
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
