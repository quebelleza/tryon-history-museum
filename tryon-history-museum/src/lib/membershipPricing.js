/**
 * Membership pricing utility — payment type aware with donor levels.
 * Used server-side (API routes) and can be imported client-side for live preview.
 *
 * Payment types: "new_member", "renewal", "donation"
 *
 * New payments: $50 is dues; amounts above $50 are entirely donations
 * with a complimentary one-year Individual membership. Smaller gifts do
 * not create a membership. Older ledger entries retain their original split.
 */

const INDIVIDUAL_FEE = 50;

function donorDetails(amount) {
  if (amount >= 1000) return { donorLevel: "fitzgerald", donorLevelLabel: "Fitzgerald", memberLabel: "fitzgerald" };
  if (amount >= 500) return { donorLevel: "pacolet", donorLevelLabel: "Pacolet", memberLabel: "pacolet" };
  if (amount >= 250) return { donorLevel: "simone", donorLevelLabel: "Simone", memberLabel: "simone" };
  if (amount >= 100) return { donorLevel: "gillette", donorLevelLabel: "Gillette", memberLabel: "gillette" };
  return { donorLevel: "none", donorLevelLabel: null, memberLabel: "member" };
}

function donationOnly(amount) {
  return {
    isDonation: true,
    appliesMembership: false,
    membershipTier: null,
    membershipFee: 0,
    additionalDonation: amount,
    ...donorDetails(amount),
    renewalDueDate: null,
    membershipStartDate: null,
    status: null,
    belowMinimum: amount < INDIVIDUAL_FEE,
    note: null,
  };
}

/**
 * Compute membership details from a payment amount, date, and type.
 *
 * @param {number} paymentAmount - Total payment amount
 * @param {string} paymentDate - ISO date string (YYYY-MM-DD)
 * @param {string} [paymentType="new_member"] - "new_member" | "renewal" | "donation"
 * @returns {object} Computed membership fields
 */
export function computeMembership(paymentAmount, paymentDate, paymentType = "new_member") {
  const amt = parseFloat(paymentAmount) || 0;
  const date = paymentDate ? new Date(paymentDate + "T12:00:00") : new Date();
  const renewalDueDate = formatDatePlusYear(date);

  if (amt < INDIVIDUAL_FEE) return donationOnly(amt);

  const { donorLevel, donorLevelLabel, memberLabel } = donorDetails(amt);

  // A gift over $50 includes membership at no additional charge.
  const membershipTier = "individual";
  const membershipFee = amt === INDIVIDUAL_FEE ? INDIVIDUAL_FEE : 0;
  const additionalDonation = Math.round((amt - membershipFee) * 100) / 100;

  return {
    isDonation: additionalDonation > 0,
    appliesMembership: true,
    membershipTier,
    membershipFee,
    additionalDonation,
    donorLevel,
    donorLevelLabel,
    memberLabel,
    renewalDueDate,
    membershipStartDate: paymentType === "new_member" ? paymentDate : null,
    status: "active",
    belowMinimum: false,
    note: null,
  };
}

function formatDatePlusYear(date) {
  const exp = new Date(date);
  exp.setFullYear(exp.getFullYear() + 1);
  return exp.toISOString().split("T")[0];
}

/** Donor level display labels */
export const DONOR_LEVEL_LABELS = {
  none: null,
  gillette: "Gillette",
  simone: "Simone",
  pacolet: "Pacolet",
  fitzgerald: "Fitzgerald",
};

/**
 * Get the static fee schedule (for display).
 */
export function getFeeSchedule() {
  return { individual: INDIVIDUAL_FEE };
}

export function isMembershipDue(renewalDueDate, paymentDate) {
  if (!renewalDueDate) return true;
  const due = new Date(renewalDueDate + "T12:00:00");
  const payment = new Date(paymentDate + "T12:00:00");
  payment.setDate(payment.getDate() + 30);
  return due <= payment;
}

export function computePayment(paymentAmount, paymentDate, paymentType = "new_member", member = {}) {
  const amount = parseFloat(paymentAmount) || 0;
  if (amount < INDIVIDUAL_FEE) return donationOnly(amount);
  const computed = computeMembership(amount, paymentDate, !member.existing ? "new_member" : "renewal");
  if (member.existing && member.renewalDueDate && member.renewalDueDate > computed.renewalDueDate) {
    computed.renewalDueDate = member.renewalDueDate;
  }
  return computed;
}

// Used only when replaying records that predate the new accounting policy.
function legacyPayment(paymentAmount, paymentDate, paymentType, member) {
  const amount = parseFloat(paymentAmount) || 0;
  if (amount < INDIVIDUAL_FEE || (member.existing && !isMembershipDue(member.renewalDueDate, paymentDate))) {
    return donationOnly(amount);
  }
  const computed = computeMembership(amount, paymentDate, paymentType);
  return { ...computed, isDonation: false, membershipFee: INDIVIDUAL_FEE, additionalDonation: Math.round((amount - INDIVIDUAL_FEE) * 100) / 100 };
}

export const GIVING_POLICY_CUTOFF = "2026-12-26T05:00:00Z"; // Midnight Eastern on December 26.

export function replayMembershipPayments(payments) {
  let renewalDueDate = null;
  let membershipStartDate = null;
  const replayed = [...payments]
    .sort((a, b) => String(a.payment_date).localeCompare(String(b.payment_date)) || String(a.created_at || a.id).localeCompare(String(b.created_at || b.id)))
    .map((payment) => {
      const member = { existing: true, renewalDueDate };
      const newPolicy = payment.created_at
        ? new Date(payment.created_at).getTime() >= new Date(GIVING_POLICY_CUTOFF).getTime()
        : payment.payment_date >= "2026-12-26";
      const computed = newPolicy
        ? computePayment(payment.amount, payment.payment_date, payment.payment_type, member)
        : legacyPayment(payment.amount, payment.payment_date, payment.payment_type, member);
      if (computed.appliesMembership) {
        renewalDueDate = computed.renewalDueDate;
        membershipStartDate ||= payment.payment_date;
      }
      return { ...payment, ...computed };
    });
  return { payments: replayed, renewalDueDate, membershipStartDate };
}

/** Fair-market value needs review before making any tax-deductibility claim. */
export const MEMBER_BENEFIT_FMV = "not_assessed";

/**
 * A qualifying gift includes a complimentary membership, even when the
 * member was already active. A smaller gift remains donation only.
 */
export function computeDonationMembership(paymentAmount, paymentDate, member = {}) {
  const computed = computePayment(paymentAmount, paymentDate, "donation", member);
  return {
    ...computed,
    createsMembership: computed.appliesMembership,
  };
}
