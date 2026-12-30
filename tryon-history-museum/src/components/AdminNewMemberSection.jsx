"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { computeMembership, DONOR_LEVEL_LABELS } from "@/lib/membershipPricing";

const WARM_BLACK = "#1A1311";
const GOLD_ACCENT = "#C4A35A";
const MUTED_RED = "#A8584F";
const DEEP_RED = "#7B2D26";

const fieldStyle = {
  background: "#FFFDF9",
  border: "1px solid rgba(123,45,38,0.12)",
  color: WARM_BLACK,
};

const labelCls = "block font-body text-[10px] uppercase mb-1.5 font-semibold";
const labelStyle = { letterSpacing: "0.15em", color: MUTED_RED };

function tierLabel(t) {
  if (!t) return "—";
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function fmtDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr + "T12:00:00");
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}
function fmtCurrency(v) {
  const n = parseFloat(v) || 0;
  return "$" + n.toFixed(2);
}

function formatPhone(value) {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

const PAYMENT_TYPE_LABELS = {
  new_member: "New Member",
  renewal: "Renewal",
  donation: "Donation",
};

const defaultForm = {
  first_name: "",
  last_name: "",
  email: "",
  spouse_partner_name: "",
  phone: "",
  street_address: "",
  city: "",
  state: "",
  zip_code: "",
  notes: "",
};

export default function AdminNewMemberSection({live}) {
  const router = useRouter();
  const [form, setForm] = useState(defaultForm);
  const [paymentType, setPaymentType] = useState("new_member");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [paymentMethod, setPaymentMethod] = useState("check");
  const [designationId, setDesignationId] = useState("");
  const [depositAccount, setDepositAccount] = useState("unconfirmed");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [designations, setDesignations] = useState([]);
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch("/api/admin/designations").then((response) => response.ok ? response.json() : null)
      .then((result) => setDesignations(result?.designations || [])).catch(() => {});
  }, []);

  const computed = useMemo(() => {
    const amt = parseFloat(paymentAmount) || 0;
    if (amt <= 0) return null;
    return computeMembership(amt, paymentDate, paymentType);
  }, [paymentAmount, paymentDate, paymentType]);

  function handleChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const amt = parseFloat(paymentAmount) || 0;

    const payload = {
      ...form,
      email: form.email?.trim() || null,
      start_date: paymentDate,
      membership_start_date: paymentDate,
      payment_amount: amt > 0 ? amt : undefined,
      payment_date: amt > 0 ? paymentDate : undefined,
      payment_method: amt > 0 ? paymentMethod : undefined,
      payment_type: amt > 0 ? paymentType : undefined,
      designation_id: amt > 0 && amt !== 50 ? designationId : null,
      deposit_account: amt > 0 ? depositAccount : undefined,
      reference_number: amt > 0 ? referenceNumber : undefined,
      send_welcome_email: canSendWelcome && sendWelcomeEmail,
    };

    const res = await fetch("/api/admin/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      const data = await res.json();
      if (data.warning) window.alert(data.warning);
      router.push(`/admin/members/${data.member.id}`);
    } else {
      const data = await res.json();
      setError(data.error || "Failed to create member.");
      setSaving(false);
    }
  }

  const hasPayment = (parseFloat(paymentAmount) || 0) > 0;
  const isDonation = computed && !computed.appliesMembership;
  const canSendWelcome = live && computed?.appliesMembership && Boolean(form.email.trim());

  const summaryColor = computed
    ? computed.isDonation ? GOLD_ACCENT
      : computed.belowMinimum ? DEEP_RED
      : computed.donorLevel === "fitzgerald" || computed.donorLevel === "pacolet" ? "#6B4F1D"
      : computed.donorLevel === "simone" || computed.donorLevel === "gillette" ? GOLD_ACCENT
      : "#2D6A4F"
    : null;

  return (
    <div className="p-8 md:p-10 max-w-[900px]">
      <Link
        href="/admin/members"
        className="inline-block font-body text-[12px] uppercase no-underline mb-6 hover:underline"
        style={{ letterSpacing: "0.1em", color: MUTED_RED }}
      >
        ← Back to Members
      </Link>

      <div className="mb-8">
        <div
          className="font-body text-[11px] uppercase mb-2"
          style={{ letterSpacing: "0.25em", color: GOLD_ACCENT }}
        >
          New Member
        </div>
        <h1
          className="font-display text-3xl font-light m-0"
          style={{ color: WARM_BLACK }}
        >
          Add Member
        </h1>
      </div>

      {/* Info note */}
      <div
        className="p-4 mb-6"
        style={{
          background: "rgba(27,42,74,0.04)",
          border: "1px solid rgba(27,42,74,0.1)",
        }}
      >
        <p className="font-body text-[13px] m-0" style={{ color: "rgba(26,19,17,0.6)" }}>
          Save the member record first. You can invite them later from Website login on their record.
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Personal info */}
        <div
          className="p-6 md:p-8 mb-6"
          style={{ background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.08)" }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <div>
              <label className={labelCls} style={labelStyle}>First Name *</label>
              <input
                type="text"
                required
                value={form.first_name}
                onChange={(e) => handleChange("first_name", e.target.value)}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
              />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Last Name *</label>
              <input
                type="text"
                required
                value={form.last_name}
                onChange={(e) => handleChange("last_name", e.target.value)}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
              />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => handleChange("email", e.target.value)}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className={labelCls} style={labelStyle}>Spouse / Partner Name</label>
              <input
                type="text"
                value={form.spouse_partner_name}
                onChange={(e) => handleChange("spouse_partner_name", e.target.value)}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
                placeholder="Optional"
              />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => handleChange("phone", formatPhone(e.target.value))}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
                placeholder="(828) 555-1234"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className={labelCls} style={labelStyle}>Street Address</label>
              <input
                type="text"
                value={form.street_address}
                onChange={(e) => handleChange("street_address", e.target.value)}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
              />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => handleChange("city", e.target.value)}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
              />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>State</label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => handleChange("state", e.target.value.toUpperCase().slice(0, 2))}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
                maxLength={2}
                placeholder="NC"
              />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Zip Code</label>
              <input
                type="text"
                value={form.zip_code}
                onChange={(e) => handleChange("zip_code", e.target.value.replace(/\D/g, "").slice(0, 5))}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
                maxLength={5}
                placeholder="28782"
              />
            </div>
          </div>
        </div>

        {/* Payment & Membership Calculation */}
        <div
          className="p-6 md:p-8 mb-6"
          style={{ background: "#FFFDF9", border: `1px solid ${hasPayment && computed && !computed.belowMinimum ? "rgba(196,163,90,0.2)" : "rgba(123,45,38,0.08)"}` }}
        >
          <div
            className="font-body text-[11px] uppercase mb-4 font-semibold"
            style={{ letterSpacing: "0.15em", color: GOLD_ACCENT }}
          >
            Payment & Membership
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-5">
            <div>
              <label className={labelCls} style={labelStyle}>Payment Type *</label>
              <select
                value={paymentType}
                onChange={(e) => setPaymentType(e.target.value)}
                className="w-full font-body text-sm px-3 py-2 outline-none cursor-pointer"
                style={fieldStyle}
              >
                <option value="new_member">New Member</option>
                <option value="renewal">Renewal</option>
                <option value="donation">Donation</option>
              </select>
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Payment Date</label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
              />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Payment Amount ($)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                className="w-full font-body text-sm px-3 py-2 outline-none"
                style={fieldStyle}
                placeholder="0.00"
              />
            </div>
            <div>
              <label className={labelCls} style={labelStyle}>Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full font-body text-sm px-3 py-2 outline-none cursor-pointer"
                style={fieldStyle}
              >
                <option value="cash">Cash</option>
                <option value="check">Check</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          {computed?.additionalDonation > 0 && <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div><label className={labelCls} style={labelStyle}>Donation fund *</label>
              <select required value={designationId} onChange={(e) => setDesignationId(e.target.value)} className="w-full font-body text-sm px-3 py-2" style={fieldStyle}>
                <option value="">Choose a fund</option>
                {designations.filter((d) => d.active).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select></div>
          </div>}
          {hasPayment && <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div><label className={labelCls} style={labelStyle}>Receiving account</label>
              <select value={depositAccount} onChange={(e) => setDepositAccount(e.target.value)} className="w-full font-body text-sm px-3 py-2" style={fieldStyle}>
                <option value="unconfirmed">Account to confirm</option><option value="general_exhibits">General / Exhibits account</option><option value="capital_campaign">Capital Campaign account</option>
              </select></div>
            <div><label className={labelCls} style={labelStyle}>Check / deposit reference</label>
              <input value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} className="w-full font-body text-sm px-3 py-2" style={fieldStyle} placeholder="Optional reference" /></div>
          </div>}

          {/* Live Calculation Summary */}
          {computed && (
            <div
              className="p-5 md:p-6 mb-5"
              style={{
                background: computed.belowMinimum ? "rgba(123,45,38,0.03)" : isDonation ? "rgba(196,163,90,0.03)" : "rgba(196,163,90,0.04)",
                border: `1px solid ${summaryColor}18`,
                borderLeft: `3px solid ${summaryColor}`,
              }}
            >
              <div className="font-body text-[11px] uppercase mb-3 font-semibold" style={{ letterSpacing: "0.12em", color: summaryColor }}>
                {isDonation ? "Donation Summary" : computed.additionalDonation > 0 ? "Donation + Complimentary Membership" : "Membership Summary"}
              </div>

              <div className="space-y-1.5 mb-3">
                <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                  <span>Payment Type</span>
                  <span className="font-semibold" style={{ color: WARM_BLACK }}>{PAYMENT_TYPE_LABELS[paymentType]}</span>
                </div>
                <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                  <span>Payment Date</span>
                  <span style={{ color: WARM_BLACK }}>{fmtDate(paymentDate)}</span>
                </div>
                <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                  <span>Amount Paid</span>
                  <span className="font-semibold" style={{ color: WARM_BLACK }}>{fmtCurrency(paymentAmount)}</span>
                </div>
              </div>

              <div className="my-3" style={{ borderTop: "1px solid rgba(26,19,17,0.08)" }} />

              {isDonation ? (
                <div className="space-y-1.5">
                  <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                    <span>Recorded as</span>
                    <span className="font-semibold" style={{ color: GOLD_ACCENT }}>Pure Donation</span>
                  </div>
                  <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                    <span>Full Amount</span>
                    <span className="font-semibold" style={{ color: WARM_BLACK }}>{fmtCurrency(paymentAmount)}</span>
                  </div>
                  <div className="mt-2">
                    <p className="font-body text-[12px] m-0" style={{ color: "rgba(26,19,17,0.4)" }}>
                      No membership tier change · No renewal date update
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5 mb-3">
                    <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                      <span>{computed.membershipFee === 0 ? "Complimentary Membership" : `Membership Fee (${tierLabel(computed.membershipTier)})`}</span>
                      <span style={{ color: WARM_BLACK }}>{fmtCurrency(computed.membershipFee)}</span>
                    </div>
                    <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                      <span>Donation Amount</span>
                      <span style={{ color: computed.additionalDonation > 0 ? GOLD_ACCENT : "rgba(26,19,17,0.4)" }}>{fmtCurrency(computed.additionalDonation)}</span>
                    </div>
                  </div>

                  <div className="my-3" style={{ borderTop: "1px solid rgba(26,19,17,0.08)" }} />

                  <div className="space-y-1.5">
                    <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                      <span>Membership Tier</span>
                      <span className="font-semibold" style={{ color: WARM_BLACK }}>{tierLabel(computed.membershipTier)}</span>
                    </div>
                    <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                      <span>Donor Level</span>
                      <span className="font-semibold" style={{ color: computed.donorLevelLabel ? GOLD_ACCENT : "rgba(26,19,17,0.4)" }}>
                        {computed.donorLevelLabel || "None"}
                      </span>
                    </div>
                    <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                      <span>Member Label</span>
                      <span className="font-semibold" style={{ color: computed.memberLabel && computed.memberLabel !== "member" ? GOLD_ACCENT : WARM_BLACK }}>
                        {computed.memberLabel ? computed.memberLabel.charAt(0).toUpperCase() + computed.memberLabel.slice(1) : "Member"}
                      </span>
                    </div>
                    <div className="flex justify-between font-body text-[13px]" style={{ color: "rgba(26,19,17,0.6)" }}>
                      <span>Renewal Due</span>
                      <span style={{ color: WARM_BLACK }}>{fmtDate(computed.renewalDueDate)}</span>
                    </div>
                  </div>
                </>
              )}

              {computed.belowMinimum && (
                <div className="mt-3 p-3" style={{ background: "rgba(123,45,38,0.05)" }}>
                  <p className="font-body text-[13px] m-0" style={{ color: DEEP_RED }}>{computed.note}</p>
                </div>
              )}
            </div>
          )}

          <label
            className={`flex items-start gap-3 p-4 ${canSendWelcome ? "cursor-pointer" : "cursor-not-allowed"}`}
            style={{
              background: sendWelcomeEmail && canSendWelcome ? "rgba(196,163,90,0.08)" : "rgba(27,42,74,0.03)",
              border: `1px solid ${sendWelcomeEmail && canSendWelcome ? "rgba(196,163,90,0.35)" : "rgba(27,42,74,0.1)"}`,
              opacity: canSendWelcome ? 1 : 0.6,
            }}
          >
            <input
              type="checkbox"
              checked={sendWelcomeEmail && canSendWelcome}
              disabled={!canSendWelcome}
              onChange={(e) => setSendWelcomeEmail(e.target.checked)}
              className="mt-0.5 w-4 h-4 flex-shrink-0"
              style={{ accentColor: GOLD_ACCENT }}
            />
            <span>
              <span className="block font-body text-[13px] font-semibold" style={{ color: WARM_BLACK }}>
                Send welcome email and membership receipt
              </span>
              <span className="block font-body text-[12px] leading-relaxed mt-1" style={{ color: "rgba(26,19,17,0.55)" }}>
                {live?"Includes a login setup link. Requires an email address and a payment of at least $50.":"Welcome emails and login invitations are available only on the live site."}
              </span>
            </span>
          </label>
        </div>

        {/* Notes */}
        <div
          className="p-6 md:p-8 mb-6"
          style={{ background: "#FFFDF9", border: "1px solid rgba(123,45,38,0.08)" }}
        >
          <div>
            <label className={labelCls} style={labelStyle}>Notes</label>
            <textarea
              value={form.notes}
              onChange={(e) => handleChange("notes", e.target.value)}
              rows={3}
              className="w-full font-body text-sm px-3 py-2 outline-none resize-y"
              style={fieldStyle}
              placeholder="Optional notes about this member"
            />
          </div>
        </div>

        {error && (
          <p className="font-body text-sm mb-4" style={{ color: "#c53030" }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="font-body text-[13px] font-semibold uppercase cursor-pointer transition-all hover:brightness-110 disabled:opacity-50"
          style={{
            letterSpacing: "0.12em",
            color: WARM_BLACK,
            background: GOLD_ACCENT,
            padding: "14px 36px",
            border: "none",
          }}
        >
          {saving ? "Creating…" : "Create Member"}
        </button>
      </form>
    </div>
  );
}

