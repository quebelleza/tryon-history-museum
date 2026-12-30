const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);
const currency = (value) => Number(value || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });

function row(label, value) {
  return `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`;
}

export function receiptDocument(payment, member, { printable = true } = {}) {
  if (payment.status !== "completed") throw new Error("A receipt requires a completed payment");
  const amount = Number(payment.amount || 0);
  const dues = Number(payment.membership_fee || 0);
  const donation = Number(payment.additional_donation || 0);
  const donor = payment.donor_name || [member?.first_name, member?.last_name].filter(Boolean).join(" ") || "Donor name not recorded";
  const email = member?.email || payment.donor_email || "";
  const date = new Date(`${payment.payment_date}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  });
  const funds = (payment.payment_allocations || [])
    .filter((allocation) => Number(allocation.amount) > 0)
    .map((allocation) => `${allocation.giving_designations?.name || "Fund not recorded"}: ${currency(allocation.amount)}`);
  if (donation > 0 && funds.length === 0) funds.push("Fund not recorded");
  const benefit = donation > 0
    ? "No goods or services of substantial value were provided in exchange for this donation. Member benefits, if any, are treated as insubstantial under the Museum's policy."
    : "This payment was recorded as membership dues. No separate donation was recorded.";
  const membershipNote = dues > 0 && donation > 0
    ? "Membership dues and the donation are listed separately above." : "";
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Receipt — Tryon History Museum</title>
  <style>body{margin:0;padding:32px 16px;background:#faf7f4;color:#1a1311;font-family:Georgia,serif}.card{max-width:650px;margin:auto;background:#fffdf9;border:1px solid #e6ded8}.header{background:#1b2a4a;color:#fff;padding:28px 36px;text-align:center;letter-spacing:.08em;text-transform:uppercase}.body{padding:30px 36px}h1{font-size:23px;font-weight:normal;margin:0 0 22px}table{width:100%;border-collapse:collapse;margin-bottom:22px}th,td{border-bottom:1px solid #eee5de;padding:9px 0;font:13px Arial,sans-serif;vertical-align:top}th{text-align:left;color:#665b55;font-weight:normal;width:39%}td{text-align:right;white-space:pre-line}.note{padding:16px;background:#f5f2ee;font:13px/1.6 Arial,sans-serif}.footer{text-align:center;padding:22px;color:#665b55;font:12px/1.6 Arial,sans-serif}.print{text-align:center;padding:16px}.print button{border:0;background:#c4a35a;padding:11px 18px;cursor:pointer;font-weight:bold}@media print{body{background:#fff;padding:0}.print{display:none}.card{border:none}}</style>
  </head><body><div class="card"><div class="header">Tryon History Museum</div>
  ${printable ? '<div class="print"><button type="button" onclick="window.print()">Print / Save as PDF</button></div>' : ""}
  <div class="body"><h1>${donation > 0 ? "Donation acknowledgment" : "Payment receipt"}</h1><table>
  ${row("Organization", "Tryon History Museum")}${row("Federal tax ID (EIN)", "47-1736984")}
  ${row("Donor", donor)}${email ? row("Email", email) : ""}${row("Date received", date)}
  ${row("Receipt number", payment.id)}${row("Total received", currency(amount))}
  ${dues > 0 ? row("Membership dues", currency(dues)) : ""}
  ${donation > 0 ? row("Donation", currency(donation)) : ""}
  ${donation > 0 ? row("Donation fund(s)", funds.join("\n")) : ""}
  ${row("Payment method", String(payment.payment_method || "").replaceAll("_", " "))}
  </table><p class="note">Tryon History Museum is a 501(c)(3) organization. ${escapeHtml(benefit)} ${escapeHtml(membershipNote)}</p></div>
  <div class="footer">Tryon History Museum · 26 Maple Street, Tryon, NC 28782<br>info@tryonhistorymuseum.org</div></div></body></html>`;
}
