"use client";

import MemberService from "./MemberService";
import AccountLogin from "./AccountLogin";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

const WARM_BLACK = "#1A1311";
const GOLD_ACCENT = "#C4A35A";
const DEEP_RED = "#7B2D26";
const MUTED_RED = "#A8584F";
const ACCOUNT_CHOICES = [
  ["unconfirmed", "Account to confirm"],
  ["general_exhibits", "General / Exhibits account"],
  ["capital_campaign", "Capital Campaign account"],
];

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

function formatPhone(value) {
  const digits = (value || "").replace(/\D/g, "").slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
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
      className="inline-block font-body text-[11px] font-semibold uppercase px-2.5 py-1 rounded-sm"
      style={{ background: s.bg, color: s.color, letterSpacing: "0.05em" }}
    >
      {s.label}
    </span>
  );
}

const fieldStyle = {
  background: "#FFFDF9",
  border: "1px solid rgba(123,45,38,0.12)",
  color: WARM_BLACK,
};

const readOnlyStyle = {
  background: "rgba(26,19,17,0.02)",
  border: "1px solid rgba(123,45,38,0.06)",
  color: "rgba(26,19,17,0.55)",
};

const labelCls = "block font-body text-[10px] uppercase mb-1.5 font-semibold";
const labelStyle = { letterSpacing: "0.15em", color: MUTED_RED };

function tierLabel(t) {
  if (!t) return "—";
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function roleLabel(r) {
  if (r === "admin") return "Admin";
  if (r === "board_member") return "Board Member";
  return "Member";
}

export default function AdminMemberDetailSection({ memberId }) {
  const router = useRouter();
  const [member, setMember] = useState(null);
  const [payments, setPayments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [emailReceiptId, setEmailReceiptId] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty,setDirty]=useState(false);
  const [saved, setSaved] = useState(false);
  const [role, setRole] = useState(null);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    payment_date: new Date().toISOString().split("T")[0],
    amount: "",
    payment_method: "check",
    payment_type: "new",
    designation_id: "",
    deposit_account: "unconfirmed",
    reference_number: "",
    notes: "",
  });

  // Payment edit/delete state
  const [editingPaymentId, setEditingPaymentId] = useState(null);
  const [editPaymentForm, setEditPaymentForm] = useState({});
  const [editPaymentSaving, setEditPaymentSaving] = useState(false);
  const [editPaymentMsg, setEditPaymentMsg] = useState(null);
  const [deletingPaymentId, setDeletingPaymentId] = useState(null);
  const [deletePaymentSaving, setDeletePaymentSaving] = useState(false);
  const [deletePaymentMsg, setDeletePaymentMsg] = useState(null);

  const [account,setAccount]=useState(null);
  const isAdmin = role === "admin";
  const isBoardMember = role === "board_member";

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/admin/members/${memberId}`);
      if (!res.ok) {
        setLoading(false);
        return;
      }
      const data = await res.json();
      setMember(data.member);
      setAccount(data.account);
      setPayments(data.payments || []);
      setAssignments(data.assignments || []);
      setRole(data.role || null);
      if (data.role === "admin") {
        const fundResponse = await fetch("/api/admin/designations");
        if (fundResponse.ok) setDesignations((await fundResponse.json()).designations || []);
      }
      setLoading(false);
    }
    load();
  }, [memberId]);

  function handleChange(field, value) {
    setMember((prev) => {
      const updated = { ...prev, [field]: value };
      if (field === "expiration_date") updated.renewal_due_date = value;
      if (field === "renewal_due_date") updated.expiration_date = value;
      if (field === "start_date") updated.membership_start_date = value;
      if (field === "membership_start_date") updated.start_date = value;
      return updated;
    });
    setDirty(true);
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    const dateVal = member.renewal_due_date || member.expiration_date || null;
    const startVal = member.start_date || member.membership_start_date || null;
    const addrVal = [member.street_address, member.city, [member.state, member.zip_code].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null;
    const cleaned = {
      ...member,
      email: member.email?.trim() || null,
      renewal_due_date: dateVal,
      expiration_date: dateVal,
      start_date: startVal,
      membership_start_date: startVal,
      address: addrVal,
    };
    const body = cleaned;
    const res = await fetch(`/api/admin/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      const data = await res.json();
      setMember((prev) => ({ ...prev, ...data.member }));
      if(account && data.member.email!==account.email){
        const refreshed=await fetch("/api/admin/members/"+memberId,{cache:"no-store"});
        setAccount(refreshed.ok?(await refreshed.json()).account:null);
      }
      setDirty(false);
      setSaved(true);
    }
    setSaving(false);
  }

  async function handleAddPayment(e) {
    e.preventDefault();
    setEditPaymentMsg(null);
    const res = await fetch("/api/admin/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        member_id: memberId,
        ...paymentForm,
        amount: parseFloat(paymentForm.amount),
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setPayments((prev) => [data.payment, ...prev]);
      if (data.member) setMember((prev) => ({ ...prev, ...data.member }));
      setShowPaymentForm(false);
      setPaymentForm({
        payment_date: new Date().toISOString().split("T")[0],
        amount: "",
        payment_method: "check",
        payment_type: "new",
        designation_id: "",
        deposit_account: "unconfirmed",
        reference_number: "",
        notes: "",
      });
    } else {
      const data = await res.json();
      setEditPaymentMsg(data.error || "Payment could not be saved.");
    }
  }

  function startEditPayment(p) {
    setEditingPaymentId(p.id);
    setEditPaymentForm({
      payment_date: p.payment_date || "",
      amount: p.amount || "",
      payment_type: p.payment_type || "new_member",
      payment_method: p.payment_method || "check",
      designation_id: p.payment_allocations?.length === 1 ? (p.payment_allocations[0].designation_id || "") : "",
      deposit_account: p.deposit_account || "unconfirmed",
      reference_number: p.reference_number || "",
      notes: p.notes || "",
    });
    setEditPaymentMsg(null);
    setDeletePaymentMsg(null);
    setDeletingPaymentId(null);
  }

  async function handleSaveEditPayment() {
    setEditPaymentSaving(true);
    setEditPaymentMsg(null);
    const res = await fetch(`/api/admin/payments/${editingPaymentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editPaymentForm),
    });
    if (res.ok) {
      const data = await res.json();
      setPayments((prev) => prev.map((p) => (p.id === editingPaymentId ? data.payment : p)));
      if (data.member) setMember((prev) => ({ ...prev, ...data.member }));
      setEditingPaymentId(null);
      setEditPaymentMsg("Payment updated successfully.");
      setTimeout(() => setEditPaymentMsg(null), 4000);
    } else {
      const data = await res.json();
      setEditPaymentMsg(data.error || "Failed to update payment.");
    }
    setEditPaymentSaving(false);
  }

  async function handleDeletePayment(paymentId) {
    setDeletePaymentSaving(true);
    setDeletePaymentMsg(null);
    const res = await fetch(`/api/admin/payments/${paymentId}`, { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      setPayments((prev) => prev.map((p) => p.id === paymentId ? { ...p, status: "voided" } : p));
      if (data.member) setMember((prev) => ({ ...prev, ...data.member }));
      setDeletingPaymentId(null);
      setDeletePaymentMsg("Payment voided; the audit record was kept.");
      setTimeout(() => setDeletePaymentMsg(null), 4000);
    } else {
      const data = await res.json();
      setDeletePaymentMsg(data.error || "Failed to void payment.");
    }
    setDeletePaymentSaving(false);
  }

  async function handleEmailReceipt(paymentId) {
    setEmailReceiptId(paymentId);
    setEditPaymentMsg(null);
    try {
      const response = await fetch(`/api/admin/receipts/${paymentId}/email`, { method: "POST" });
      const result = await response.json();
      setEditPaymentMsg(response.ok
        ? `Receipt sent to ${result.recipient}.${result.auditWarning ? ` ${result.auditWarning}` : ""}`
        : result.error || "Receipt could not be sent.");
    } catch {
      setEditPaymentMsg("Receipt could not be sent. Please try again.");
    } finally {
      setEmailReceiptId(null);
    }
  }

  if (loading) {
    return (
      <div className="p-10">
        <p className="font-body text-[15px]" style={{ color: "rgba(26,19,17,0.5)" }}>Loading member…</p>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="p-10">
        <p className="font-body text-[15px]" style={{ color: DEEP_RED }}>Member not found.</p>
        <Link href="/admin/members" className="font-body text-[13px] no-underline" style={{ color: GOLD_ACCENT }}>
          ← Back to Members
        </Link>
      </div>
    );
  }

  // For board_member: display values read-only
  const ro = isBoardMember;

  return (
    <div className="p-8 md:p-10 max-w-[1000px]">
      {/* Back link + header */}
      <Link
        href="/admin/members"
        className="inline-block font-body text-[12px] uppercase no-underline mb-6 hover:underline"
        style={{ letterSpacing: "0.1em", color: MUTED_RED }}
      >
        ← Back to Members
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 mb-8">
        <div>
          <div className="font-body text-[11px] uppercase mb-2" style={{ letterSpacing: "0.25em", color: GOLD_ACCENT }}>
            Member Detail
          </div>
          <h1 className="font-display text-3xl font-light m-0" style={{ color: WARM_BLACK }}>
            {member.first_name} {member.last_name}
          </h1>
          <div className="mt-2">
            <StatusBadge status={member.status} /> {member.service && "Active through "+member.service.toLowerCase()+" service"}
          </div>
        </div>
        <div className="flex gap-3">
          <button
            hidden={!isAdmin} onClick={handleSave}
            disabled={saving}
            className="font-body text-[12px] font-semibold uppercase cursor-pointer transition-all hover:brightness-110 disabled:opacity-50"
            style={{
              letterSpacing: "0.1em",
              color: WARM_BLACK,
              background: GOLD_ACCENT,
              padding: "10px 24px",
              border: "none",
            }}
          >
            {saving ? "Saving…" : saved ? "Saved ✓" : "Save Changes"}
          </button>
        </div>
      </div>

      {account?.service && <MemberService key={account.email} id={member.id} account={account} dirty={dirty || saving}/>}
      {isAdmin && account && <AccountLogin key={account.email} account={account} id={member.id}
        name={[member.first_name,member.last_name].filter(Boolean).join(" ")} live={account.live}
        blocked={(member.email||"")!==(account.email||"")?"Save the new email address before managing this login.":null}/>}

      {/* Member fields — editable for admin, read-only for board_member */}
      <div className="p-6 md:p-8 mb-6" style={{ background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.08)" }}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div>
            <label className={labelCls} style={labelStyle}>First Name</label>
            <input type="text" readOnly={ro} value={member.first_name || ""} onChange={(e) => handleChange("first_name", e.target.value)} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} />
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>Last Name</label>
            <input type="text" readOnly={ro} value={member.last_name || ""} onChange={(e) => handleChange("last_name", e.target.value)} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} />
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>Email</label>
            <input type="email" readOnly={ro} value={member.email || ""} onChange={(e) => handleChange("email", e.target.value)} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} />
            {member.email_opted_out_at && (
              <div className="font-body text-[11px] mt-1.5" style={{ color: "#7B2D26" }}>
                Opted out of museum emails · {new Date(member.email_opted_out_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
              </div>
            )}
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className={labelCls} style={labelStyle}>Spouse / Partner Name</label>
            <input type="text" readOnly={ro} value={member.spouse_partner_name || ""} onChange={(e) => handleChange("spouse_partner_name", e.target.value)} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} placeholder="Optional" />
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>Phone</label>
            <input type="text" readOnly={ro} value={member.phone || ""} onChange={(e) => handleChange("phone", formatPhone(e.target.value))} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} placeholder="(828) 555-1234" />
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>Membership</label>
            <p>{member.service ? member.service+" service" : "Annual · $50"}</p>
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>{member.service ? "Status outside service" : "Status"}</label>
            {ro ? (
              <input type="text" readOnly value={member.status} className="w-full font-body text-sm px-3 py-2 outline-none" style={readOnlyStyle} />
            ) : (
              <select value={member.record_status || "pending"} onChange={(e) => handleChange("record_status", e.target.value)} className="w-full font-body text-sm px-3 py-2 outline-none cursor-pointer" style={fieldStyle}>
                <option value="active">Active</option>
                <option value="expiring_soon">Expiring Soon</option>
                <option value="expired">Expired</option>
                <option value="pending">Pending</option>
              </select>
            )}
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>Donor Level</label>
            {ro ? (
              <input type="text" readOnly value={({none: "None", gillette: "Gillette", simone: "Simone", pacolet: "Pacolet", fitzgerald: "Fitzgerald"})[member.donor_class] || "None"} className="w-full font-body text-sm px-3 py-2 outline-none" style={readOnlyStyle} />
            ) : (
              <select value={member.donor_class || "none"} onChange={(e) => handleChange("donor_class", e.target.value)} className="w-full font-body text-sm px-3 py-2 outline-none cursor-pointer" style={fieldStyle}>
                <option value="none">None</option>
                <option value="gillette">Gillette ($100–$249)</option>
                <option value="simone">Simone ($250–$499)</option>
                <option value="pacolet">Pacolet ($500–$999)</option>
                <option value="fitzgerald">Fitzgerald ($1,000+)</option>
              </select>
            )}
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>Start Date</label>
            <input type={ro ? "text" : "date"} readOnly={ro} value={ro ? formatDate(member.start_date) : (member.start_date || "")} onChange={(e) => handleChange("start_date", e.target.value)} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} />
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>Expiration Date</label>
            <input type={ro ? "text" : "date"} readOnly={ro} value={ro ? formatDate(member.expiration_date) : (member.expiration_date || "")} onChange={(e) => handleChange("expiration_date", e.target.value)} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className={labelCls} style={labelStyle}>Street Address</label>
            <input type="text" readOnly={ro} value={member.street_address || ""} onChange={(e) => handleChange("street_address", e.target.value)} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} />
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>City</label>
            <input type="text" readOnly={ro} value={member.city || ""} onChange={(e) => handleChange("city", e.target.value)} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} />
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>State</label>
            <input type="text" readOnly={ro} value={member.state || ""} onChange={(e) => handleChange("state", ro ? e.target.value : e.target.value.toUpperCase().slice(0, 2))} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} maxLength={2} placeholder="NC" />
          </div>
          <div>
            <label className={labelCls} style={labelStyle}>Zip Code</label>
            <input type="text" readOnly={ro} value={member.zip_code || ""} onChange={(e) => handleChange("zip_code", ro ? e.target.value : e.target.value.replace(/\D/g, "").slice(0, 5))} className="w-full font-body text-sm px-3 py-2 outline-none" style={ro ? readOnlyStyle : fieldStyle} maxLength={5} placeholder="28782" />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className={labelCls} style={labelStyle}>Notes</label>
            <textarea readOnly={ro} value={member.notes || ""} onChange={(e) => handleChange("notes", e.target.value)} rows={3} className="w-full font-body text-sm px-3 py-2 outline-none resize-y" style={ro ? readOnlyStyle : fieldStyle} />
          </div>
        </div>
      </div>

      {/* Membership Timeline */}
      <div className="p-6 md:p-8 mb-6" style={{ background: "#FFFDF9", border: "1px solid rgba(196,163,90,0.15)" }}>
        <div className="font-body text-[11px] uppercase mb-4 font-semibold" style={{ letterSpacing: "0.15em", color: GOLD_ACCENT }}>
          Membership Timeline
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div>
            <div className="font-body text-[10px] uppercase mb-1" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>Membership Start</div>
            <div className="font-body text-[14px] font-semibold" style={{ color: WARM_BLACK }}>{formatDate(member.start_date || member.membership_start_date)}</div>
          </div>
          <div>
            <div className="font-body text-[10px] uppercase mb-1" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>Last Payment</div>
            <div className="font-body text-[14px] font-semibold" style={{ color: WARM_BLACK }}>
              {member.last_payment_amount != null && member.last_payment_date
                ? `$${parseFloat(member.last_payment_amount).toFixed(2)} · ${formatDate(member.last_payment_date)}`
                : "—"}
            </div>
          </div>
          <div>
            <div className="font-body text-[10px] uppercase mb-1" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>Renewal Due</div>
            <div className="font-body text-[14px] font-semibold" style={{ color: (member.renewal_due_date || member.expiration_date) ? (member.days_until_renewal != null && member.days_until_renewal < 0 ? DEEP_RED : member.days_until_renewal <= 60 ? "#B8860B" : "#2D6A4F") : WARM_BLACK }}>
              {formatDate(member.renewal_due_date || member.expiration_date)}
            </div>
          </div>
          <div>
            <div className="font-body text-[10px] uppercase mb-1" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>Days Until Renewal</div>
            <div className="font-body text-[14px] font-semibold" style={{ color: member.days_until_renewal != null ? (member.days_until_renewal < 0 ? DEEP_RED : member.days_until_renewal <= 60 ? "#B8860B" : "#2D6A4F") : "rgba(26,19,17,0.4)" }}>
              {member.days_until_renewal != null
                ? member.days_until_renewal < 0
                  ? `Overdue by ${Math.abs(member.days_until_renewal)} days`
                  : `${member.days_until_renewal} days`
                : "—"}
            </div>
          </div>
          <div>
            <div className="font-body text-[10px] uppercase mb-1" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>Donor Level</div>
            {member.donor_level && member.donor_level !== "none" ? (
              <span
                className="inline-block font-body text-[12px] font-semibold uppercase px-3 py-1 rounded-sm"
                style={{ letterSpacing: "0.1em", background: "rgba(196,163,90,0.1)", color: GOLD_ACCENT }}
              >
                {({ gillette: "Gillette", simone: "Simone", pacolet: "Pacolet", fitzgerald: "Fitzgerald" })[member.donor_level] || "—"}
              </span>
            ) : (
              <div className="font-body text-[14px]" style={{ color: "rgba(26,19,17,0.4)" }}>None</div>
            )}
          </div>
        </div>
      </div>

      {/* Board assignment (simone+ donor levels) */}
      {(member.donor_class === "simone" || member.donor_class === "pacolet" || member.donor_class === "fitzgerald") && (
        <div className="p-6 md:p-8 mb-6" style={{ background: "#FFFDF9", border: "1px solid rgba(196,163,90,0.15)" }}>
          <div className="font-body text-[11px] uppercase mb-4 font-semibold" style={{ letterSpacing: "0.15em", color: GOLD_ACCENT }}>
            Board Assignment
          </div>
          {assignments.length > 0 ? (
            <div className="space-y-3">
              {assignments.map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-body text-[14px] font-semibold" style={{ color: WARM_BLACK }}>
                      {a.board_member_name}
                    </div>
                    <div className="font-body text-[12px]" style={{ color: "rgba(26,19,17,0.4)" }}>
                      Assigned {formatDate(a.assigned_date)}
                      {a.notes && ` · ${a.notes}`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-body text-[13px]" style={{ color: "rgba(26,19,17,0.4)" }}>
              No board member assigned yet.
            </p>
          )}
        </div>
      )}

      {/* Payment Summary card — admin only */}
      {isAdmin && member.last_payment_amount && (
        <div className="p-6 md:p-8 mb-6" style={{ background: "#FFFDF9", border: "1px solid rgba(196,163,90,0.15)" }}>
          <div className="font-body text-[11px] uppercase mb-4 font-semibold" style={{ letterSpacing: "0.15em", color: GOLD_ACCENT }}>
            Payment Summary
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <div>
              <div className="font-body text-[10px] uppercase mb-1" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>Last Payment</div>
              <div className="font-body text-[14px] font-semibold" style={{ color: WARM_BLACK }}>{formatDate(member.last_payment_date)}</div>
            </div>
            <div>
              <div className="font-body text-[10px] uppercase mb-1" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>Amount Paid</div>
              <div className="font-body text-[14px] font-semibold" style={{ color: WARM_BLACK }}>${parseFloat(member.last_payment_amount).toFixed(2)}</div>
            </div>
            <div>
              <div className="font-body text-[10px] uppercase mb-1" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>Membership Fee</div>
              <div className="font-body text-[14px] font-semibold" style={{ color: WARM_BLACK }}>{member.membership_fee != null ? `$${parseFloat(member.membership_fee).toFixed(2)}` : "—"}</div>
            </div>
            <div>
              <div className="font-body text-[10px] uppercase mb-1" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>Donation</div>
              <div className="font-body text-[14px] font-semibold" style={{ color: member.additional_donation > 0 ? GOLD_ACCENT : "rgba(26,19,17,0.4)" }}>{member.additional_donation != null ? `$${parseFloat(member.additional_donation).toFixed(2)}` : "—"}</div>
            </div>
            <div>
              <div className="font-body text-[10px] uppercase mb-1" style={{ letterSpacing: "0.12em", color: MUTED_RED }}>Valid Through</div>
              <div className="font-body text-[14px] font-semibold" style={{ color: WARM_BLACK }}>{formatDate(member.renewal_due_date || member.expiration_date)}</div>
            </div>
          </div>
        </div>
      )}

      {/* Payment history — admin only */}
      {isAdmin && (
        <div className="p-6 md:p-8 mb-6" style={{ background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.08)" }}>
          <div className="flex items-center justify-between mb-4">
            <div className="font-body text-[11px] uppercase font-semibold" style={{ letterSpacing: "0.15em", color: GOLD_ACCENT }}>
              Payment History
            </div>
            <button
              onClick={() => setShowPaymentForm(!showPaymentForm)}
              className="font-body text-[11px] uppercase font-semibold bg-transparent border-none cursor-pointer"
              style={{ letterSpacing: "0.05em", color: GOLD_ACCENT }}
            >
              {showPaymentForm ? "Cancel" : "+ Add Payment"}
            </button>
          </div>

          {showPaymentForm && (
            <form onSubmit={handleAddPayment} className="mb-6 p-4" style={{ background: "rgba(196,163,90,0.04)", border: "1px solid rgba(196,163,90,0.1)" }}>
              <p className="font-body text-[12px] mt-0 mb-4" style={{ color: "rgba(26,19,17,0.65)" }}>
                $50 records as dues. More than $50 records entirely as a donation and includes a complimentary one-year membership.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                <div>
                  <label className={labelCls} style={labelStyle}>Date</label>
                  <input type="date" required value={paymentForm.payment_date} onChange={(e) => setPaymentForm((p) => ({ ...p, payment_date: e.target.value }))} className="w-full font-body text-sm px-3 py-2 outline-none" style={fieldStyle} />
                </div>
                <div>
                  <label className={labelCls} style={labelStyle}>Amount ($)</label>
                  <input type="number" step="0.01" required value={paymentForm.amount} onChange={(e) => setPaymentForm((p) => ({ ...p, amount: e.target.value }))} className="w-full font-body text-sm px-3 py-2 outline-none" style={fieldStyle} placeholder="0.00" />
                </div>
                <div>
                  <label className={labelCls} style={labelStyle}>Method</label>
                  <select value={paymentForm.payment_method} onChange={(e) => setPaymentForm((p) => ({ ...p, payment_method: e.target.value }))} className="w-full font-body text-sm px-3 py-2 outline-none cursor-pointer" style={fieldStyle}>
                    <option value="cash">Cash</option>
                    <option value="check">Check</option>
                    <option value="stripe">Credit Card</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls} style={labelStyle}>Type</label>
                  <select value={paymentForm.payment_type} onChange={(e) => setPaymentForm((p) => ({ ...p, payment_type: e.target.value }))} className="w-full font-body text-sm px-3 py-2 outline-none cursor-pointer" style={fieldStyle}>
                    <option value="new_membership">New Membership</option>
                    <option value="renewal">Renewal</option>
                    <option value="donation">Donation</option>
                    <option value="upgrade">Upgrade</option>
                  </select>
                </div>
                {Number(paymentForm.amount) > 0 && Number(paymentForm.amount) !== 50 && <div>
                  <label className={labelCls} style={labelStyle}>Donation fund</label>
                  <select required value={paymentForm.designation_id} onChange={(e) => setPaymentForm((p) => ({ ...p, designation_id: e.target.value }))} className="w-full font-body text-sm px-3 py-2" style={fieldStyle}>
                    <option value="">Choose a fund</option>
                    {designations.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </div>}
                <div>
                  <label className={labelCls} style={labelStyle}>Receiving account</label>
                  <select value={paymentForm.deposit_account} onChange={(e) => setPaymentForm((p) => ({ ...p, deposit_account: e.target.value }))} className="w-full font-body text-sm px-3 py-2" style={fieldStyle}>
                    {ACCOUNT_CHOICES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls} style={labelStyle}>Check / deposit reference</label>
                  <input value={paymentForm.reference_number} onChange={(e) => setPaymentForm((p) => ({ ...p, reference_number: e.target.value }))} className="w-full font-body text-sm px-3 py-2" style={fieldStyle} placeholder="Optional reference" />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls} style={labelStyle}>Notes</label>
                  <input type="text" value={paymentForm.notes} onChange={(e) => setPaymentForm((p) => ({ ...p, notes: e.target.value }))} className="w-full font-body text-sm px-3 py-2 outline-none" style={fieldStyle} placeholder="Optional notes" />
                </div>
              </div>
              <button type="submit" className="font-body text-[12px] font-semibold uppercase cursor-pointer transition-all hover:brightness-110" style={{ letterSpacing: "0.1em", color: WARM_BLACK, background: GOLD_ACCENT, padding: "8px 20px", border: "none" }}>
                Save Payment
              </button>
            </form>
          )}

          {editPaymentMsg && (
            <div className="mb-4 p-3 font-body text-[13px]" style={{ background: /success|^Receipt sent/.test(editPaymentMsg) ? "rgba(45,106,79,0.06)" : "rgba(123,45,38,0.06)", color: /success|^Receipt sent/.test(editPaymentMsg) ? "#2D6A4F" : DEEP_RED }}>
              {editPaymentMsg}
            </div>
          )}
          {deletePaymentMsg && (
            <div className="mb-4 p-3 font-body text-[13px]" style={{ background: deletePaymentMsg.startsWith("Payment voided") ? "rgba(45,106,79,0.06)" : "rgba(123,45,38,0.06)", color: deletePaymentMsg.startsWith("Payment voided") ? "#2D6A4F" : DEEP_RED }}>
              {deletePaymentMsg}
            </div>
          )}

          {payments.length === 0 ? (
            <p className="font-body text-[13px]" style={{ color: "rgba(26,19,17,0.4)" }}>
              No payment records.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr style={{ borderBottom: "1px solid rgba(123,45,38,0.08)" }}>
                    {["Date", "Total", "Fee", "Donation", "Fund", "Account", "Method", "Type", "Notes", ""].map((h) => (
                      <th key={h} className="text-left font-body text-[10px] uppercase font-semibold px-3 py-2" style={{ letterSpacing: "0.1em", color: MUTED_RED }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    editingPaymentId === p.id ? (
                      <tr key={p.id} style={{ borderBottom: "1px solid rgba(196,163,90,0.15)", background: "rgba(196,163,90,0.03)" }}>
                        <td className="px-3 py-2" colSpan={10}>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-3">
                            <div>
                              <label className={labelCls} style={labelStyle}>Date</label>
                              <input type="date" value={editPaymentForm.payment_date} onChange={(e) => setEditPaymentForm((f) => ({ ...f, payment_date: e.target.value }))} className="w-full font-body text-sm px-3 py-2 outline-none" style={fieldStyle} />
                            </div>
                            <div>
                              <label className={labelCls} style={labelStyle}>Amount ($)</label>
                              <input type="number" step="0.01" value={editPaymentForm.amount} onChange={(e) => setEditPaymentForm((f) => ({ ...f, amount: e.target.value }))} className="w-full font-body text-sm px-3 py-2 outline-none" style={fieldStyle} />
                            </div>
                            <div>
                              <label className={labelCls} style={labelStyle}>Type</label>
                              <select value={editPaymentForm.payment_type} onChange={(e) => setEditPaymentForm((f) => ({ ...f, payment_type: e.target.value }))} className="w-full font-body text-sm px-3 py-2 outline-none cursor-pointer" style={fieldStyle}>
                                <option value="new_member">New Member</option>
                                <option value="new_membership">New Membership</option>
                                <option value="renewal">Renewal</option>
                                <option value="donation">Donation</option>
                                <option value="upgrade">Upgrade</option>
                              </select>
                            </div>
                            <div>
                              <label className={labelCls} style={labelStyle}>Method</label>
                              <select value={editPaymentForm.payment_method} onChange={(e) => setEditPaymentForm((f) => ({ ...f, payment_method: e.target.value }))} className="w-full font-body text-sm px-3 py-2 outline-none cursor-pointer" style={fieldStyle}>
                                <option value="cash">Cash</option>
                                <option value="check">Check</option>
                                <option value="other">Other</option>
                              </select>
                            </div>
                            {Number(editPaymentForm.amount) !== 50 && <div>
                              <label className={labelCls} style={labelStyle}>Donation fund</label>
                              <select required={p.payment_allocations?.length <= 1} value={editPaymentForm.designation_id} onChange={(e) => setEditPaymentForm((f) => ({ ...f, designation_id: e.target.value }))} className="w-full font-body text-sm px-3 py-2" style={fieldStyle}>
                                <option value="">Choose a fund</option>
                                {designations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                              </select>
                              {p.payment_allocations?.length > 1 && <small>Split allocations are managed in Transactions.</small>}
                            </div>}
                            <div>
                              <label className={labelCls} style={labelStyle}>Receiving account</label>
                              <select value={editPaymentForm.deposit_account} onChange={(e) => setEditPaymentForm((f) => ({ ...f, deposit_account: e.target.value }))} className="w-full font-body text-sm px-3 py-2" style={fieldStyle}>{ACCOUNT_CHOICES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                            </div>
                            <div>
                              <label className={labelCls} style={labelStyle}>Check / deposit reference</label>
                              <input value={editPaymentForm.reference_number} onChange={(e) => setEditPaymentForm((f) => ({ ...f, reference_number: e.target.value }))} className="w-full font-body text-sm px-3 py-2" style={fieldStyle} />
                            </div>
                            <div className="sm:col-span-2">
                              <label className={labelCls} style={labelStyle}>Notes</label>
                              <input type="text" value={editPaymentForm.notes} onChange={(e) => setEditPaymentForm((f) => ({ ...f, notes: e.target.value }))} className="w-full font-body text-sm px-3 py-2 outline-none" style={fieldStyle} placeholder="Optional notes" />
                            </div>
                          </div>
                          <div className="flex gap-3">
                            <button
                              onClick={handleSaveEditPayment}
                              disabled={editPaymentSaving}
                              className="font-body text-[11px] font-semibold uppercase cursor-pointer transition-all hover:brightness-110 disabled:opacity-50"
                              style={{ letterSpacing: "0.08em", color: WARM_BLACK, background: GOLD_ACCENT, padding: "8px 18px", border: "none" }}
                            >
                              {editPaymentSaving ? "Saving…" : "Save Changes"}
                            </button>
                            <button
                              onClick={() => setEditingPaymentId(null)}
                              className="font-body text-[11px] uppercase cursor-pointer"
                              style={{ letterSpacing: "0.08em", color: "rgba(26,19,17,0.5)", background: "transparent", border: "1px solid rgba(26,19,17,0.15)", padding: "8px 18px" }}
                            >
                              Cancel
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : deletingPaymentId === p.id ? (
                      <tr key={p.id} style={{ borderBottom: "1px solid rgba(123,45,38,0.15)", background: "rgba(123,45,38,0.03)" }}>
                        <td className="px-3 py-3" colSpan={10}>
                          <p className="font-body text-[13px] mb-3 mt-0" style={{ color: DEEP_RED }}>
                            Void this staff-entered payment? It will remain in the audit record and no longer count in financial totals.
                          </p>
                          <div className="flex gap-3">
                            <button
                              onClick={() => handleDeletePayment(p.id)}
                              disabled={deletePaymentSaving}
                              className="font-body text-[11px] font-semibold uppercase cursor-pointer disabled:opacity-50"
                              style={{ letterSpacing: "0.08em", color: "#FFFDF9", background: DEEP_RED, padding: "8px 18px", border: "none" }}
                            >
                              {deletePaymentSaving ? "Voiding…" : "Confirm void"}
                            </button>
                            <button
                              onClick={() => setDeletingPaymentId(null)}
                              className="font-body text-[11px] uppercase cursor-pointer"
                              style={{ letterSpacing: "0.08em", color: "rgba(26,19,17,0.5)", background: "transparent", border: "1px solid rgba(26,19,17,0.15)", padding: "8px 18px" }}
                            >
                              Cancel
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      <tr key={p.id} style={{ borderBottom: "1px solid rgba(123,45,38,0.04)" }}>
                        <td className="px-3 py-2 font-body text-[13px] whitespace-nowrap" style={{ color: "rgba(26,19,17,0.6)" }}>{formatDate(p.payment_date)}</td>
                        <td className="px-3 py-2 font-body text-[13px] font-semibold" style={{ color: WARM_BLACK }}>${parseFloat(p.amount).toFixed(2)}</td>
                        <td className="px-3 py-2 font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>{p.membership_fee != null ? `$${parseFloat(p.membership_fee).toFixed(2)}` : "—"}</td>
                        <td className="px-3 py-2 font-body text-[13px]" style={{ color: p.additional_donation > 0 ? GOLD_ACCENT : "rgba(26,19,17,0.4)" }}>{p.additional_donation != null ? `$${parseFloat(p.additional_donation).toFixed(2)}` : "—"}</td>
                        <td className="px-3 py-2 font-body text-[12px]">{p.payment_allocations?.map((a) => a.giving_designations?.name || "Fund not recorded").join(", ") || (Number(p.additional_donation) > 0 ? "Fund not recorded" : "—")}</td>
                        <td className="px-3 py-2 font-body text-[12px]">{ACCOUNT_CHOICES.find(([value]) => value === p.deposit_account)?.[1] || "Account to confirm"}</td>
                        <td className="px-3 py-2 font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>{p.payment_method}</td>
                        <td className="px-3 py-2 font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>{p.payment_type}{p.status !== "completed" ? ` · ${p.status}` : ""}</td>
                        <td className="px-3 py-2 font-body text-[12px]" style={{ color: "rgba(26,19,17,0.4)" }}>{p.notes || "—"}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {p.status === "completed" && <a href={`/api/receipts/${p.id}`} target="_blank" rel="noopener noreferrer" className="font-body text-[11px] uppercase mr-3" style={{ color: GOLD_ACCENT }}>Print receipt</a>}
                          {p.status === "completed" && (member.email || p.donor_email) && <button type="button" disabled={emailReceiptId === p.id} onClick={() => handleEmailReceipt(p.id)} className="font-body text-[11px] uppercase bg-transparent border-none cursor-pointer mr-3" style={{ color: GOLD_ACCENT }}>{emailReceiptId === p.id ? "Sending…" : "Email receipt"}</button>}
                          {p.status === "completed" && p.source === "admin" && p.payment_method !== "stripe" && <>
                          <button
                            onClick={() => startEditPayment(p)}
                            className="font-body text-[11px] uppercase font-semibold bg-transparent border-none cursor-pointer mr-3"
                            style={{ letterSpacing: "0.05em", color: GOLD_ACCENT }}
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => { setDeletingPaymentId(p.id); setEditingPaymentId(null); setDeletePaymentMsg(null); }}
                            className="font-body text-[11px] uppercase font-semibold bg-transparent border-none cursor-pointer"
                            style={{ letterSpacing: "0.05em", color: DEEP_RED }}
                          >
                            Void
                          </button>
                          </>}
                        </td>
                      </tr>
                    )
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}


    </div>
  );
}

