const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function load(file, names) {
  const source = fs.readFileSync(file, "utf8").replaceAll("export function ", "function ").replaceAll("export const ", "const ") + `\nresult = { ${names.join(", ")} };`;
  const context = { result: null, Date, Intl, Math, Number, Object, String, Set };
  vm.createContext(context);
  vm.runInContext(source, context);
  return context.result;
}

const pricing = load("src/lib/membershipPricing.js", ["computePayment", "isMembershipDue", "replayMembershipPayments"]);
const finance = load("src/lib/finance.js", ["buildFinanceReport", "filterFinancePayments", "financeDetailCsv", "financeSummaryCsv"]);
const receipt = load("src/lib/receipt.js", ["receiptDocument"]);

test("standalone gifts below $50 remain donations only", () => {
  const result = pricing.computePayment(25, "2026-01-15", "donation");
  assert.equal(result.isDonation, true);
  assert.equal(result.membershipFee, 0);
  assert.equal(result.additionalDonation, 25);
});

test("new gifts over $50 are entirely donations with complimentary membership", () => {
  assert.deepEqual(
    [50, 50.01, 125, 5000].map((amount) => {
      const result = pricing.computePayment(amount, "2026-12-26", "donation");
      return [result.membershipFee, result.additionalDonation, result.appliesMembership];
    }),
    [[50, 0, true], [0, 50.01, true], [0, 125, true], [0, 5000, true]]
  );
});

test("an existing member's gift includes at least one year and never shortens their term", () => {
  const active = pricing.computePayment(125, "2026-12-26", "donation", { existing: true, renewalDueDate: "2027-01-01" });
  const extended = pricing.computePayment(125, "2026-12-26", "donation", { existing: true, renewalDueDate: "2028-01-01" });
  assert.deepEqual([active.membershipFee, active.additionalDonation, active.renewalDueDate], [0, 125, "2027-12-26"]);
  assert.equal(extended.renewalDueDate, "2028-01-01");
});

test("chronological replay does not charge dues again during an active year", () => {
  const replay = pricing.replayMembershipPayments([
    { id: "1", payment_date: "2026-01-10", amount: 100, payment_type: "new_member" },
    { id: "2", payment_date: "2026-03-10", amount: 200, payment_type: "donation" },
    { id: "3", payment_date: "2026-12-15", amount: 75, payment_type: "renewal" },
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(replay.payments.map((payment) => [payment.membershipFee, payment.additionalDonation]))), [[50, 50], [0, 200], [50, 25]]);
  assert.equal(replay.renewalDueDate, "2027-12-15");
  assert.equal(replay.membershipStartDate, "2026-01-10");
});

test("finance totals reconcile dues, gifts, contributors, and designations", () => {
  const report = finance.buildFinanceReport([
    { id: "1", member_id: "m1", payment_date: "2026-01-05", amount: 125, membership_fee: 50, additional_donation: 75, payment_method: "stripe", payment_type: "new_member", source: "website", status: "completed", donor_name: "Ada", donor_email: "ada@example.com", payment_allocations: [{ id: "a1", designation_id: "d1", amount: 50, giving_designations: { name: "Exhibits", kind: "fund" } }, { id: "a2", designation_id: null, amount: 25, giving_designations: null }] },
    { id: "2", member_id: null, payment_date: "2026-02-02", amount: 20, membership_fee: 0, additional_donation: 20, payment_method: "cash", payment_type: "donation", source: "admin", status: "completed", donor_name: "Guest", donor_email: "", payment_allocations: [] },
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(report.summary)), { total: 145, membership: 50, donations: 95, transactionCount: 2, uniqueContributors: 2 });
  assert.equal(report.breakdowns.designation.Exhibits, 50);
  assert.equal(report.breakdowns.designation["Fund not recorded"], 45);
  assert.equal(report.summary.total, report.summary.membership + report.summary.donations);
  assert.equal(report.breakdowns.account["Account to confirm"], 145);
});

test("fund filter counts only the chosen portion of a split gift", () => {
  const input = [{ id: "p", payment_date: "2026-04-01", amount: 1000, membership_fee: 0,
    additional_donation: 1000, payment_method: "check", payment_type: "donation", status: "completed",
    deposit_account: "capital_campaign", payment_allocations: [
      { designation_id: "capital", amount: 600, giving_designations: { name: "Capital Campaign", kind: "campaign" } },
      { designation_id: "exhibit", amount: 400, giving_designations: { name: "Exhibits", kind: "fund" } },
    ] }];
  const report = finance.buildFinanceReport(finance.filterFinancePayments(input, "capital"));
  assert.equal(report.summary.total, 600);
  assert.equal(report.summary.donations, 600);
  assert.equal(report.breakdowns.designation["Capital Campaign"], 600);
  assert.equal(report.breakdowns.designation.Exhibits, undefined);
  assert.equal(report.breakdowns.account["Capital Campaign account"], 600);
});

test("voided gifts remain visible in ledger but do not raise receipt totals", () => {
  const report = finance.buildFinanceReport([{ id: "void", payment_date: "2026-04-01", amount: 1000,
    membership_fee: 0, additional_donation: 1000, status: "voided" }]);
  assert.equal(report.payments.length, 1);
  assert.equal(report.summary.total, 0);
  assert.equal(report.summary.transactionCount, 0);
});

test("receipt gives a donation acknowledgment with escaped donor fields and fund", () => {
  const html = receipt.receiptDocument({ id: "p-1", member_id: "m", status: "completed",
    donor_name: "Pat <script>alert(1)</script>", payment_date: "2026-04-01",
    created_at: "2026-12-30T18:00:00Z", amount: 1000, membership_fee: 0,
    additional_donation: 1000, payment_method: "check",
    payment_allocations: [{ amount: 1000, giving_designations: { name: "Capital Campaign" } }] },
  { email: "pat@example.com" });
  assert.match(html, /Capital Campaign: \$1,000\.00/);
  assert.match(html, /benefits, if any, are treated as insubstantial/i);
  assert.doesNotMatch(html, /complimentary one-year membership/i);
  assert.match(html, /Pat &lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /Pat <script>/);
  assert.throws(() => receipt.receiptDocument({ status: "voided" }, null), /completed payment/);
});

test("detail export emits separate membership and allocation rows", () => {
  const report = finance.buildFinanceReport([{ id: "1", member_id: "m1", payment_date: "2026-01-05", amount: 75, membership_fee: 50, additional_donation: 25, payment_method: "check", payment_type: "renewal", source: "admin", status: "completed", donor_name: "Ada", donor_email: "ada@example.com", payment_allocations: [] }]);
  const csv = finance.financeDetailCsv(report);
  assert.match(csv, /Membership,,,50/);
  assert.match(csv, /Donation,Fund not recorded,unassigned,25/);
});

test("summary export includes the selected calendar-year period", () => {
  const report = finance.buildFinanceReport([]);
  const csv = finance.financeSummaryCsv(report, "2026-01-01", "2026-12-31");
  assert.match(csv, /2026-01-01 through 2026-12-31/);
});

test("finance routes require an explicit finance permission", () => {
  for (const route of ["finances", "designations", "payment-allocations", "donations"]) {
    const source = fs.readFileSync(`src/app/api/admin/${route}/route.js`, "utf8");
    assert.match(source, /\{ canFinance \} = await verifyAdmin\(\)/);
    assert.match(source, /if \(!canFinance\)|return canFinance;/);
  }
  const page = fs.readFileSync("src/app/admin/finances/page.js", "utf8");
  assert.match(page, /if \(!canFinance\) redirect/);
});

test("finance migration preserves records and restricts finance tables", () => {
  const migration = fs.readFileSync("supabase/migrations/016_finance_reporting.sql", "utf8");
  assert.match(migration, /on delete set null/i);
  assert.match(migration, /designation_id uuid references/i);
  assert.match(migration, /revoke all on public\.giving_designations, public\.payment_allocations from anon, authenticated/i);
  assert.match(migration, /app_metadata'.*role.*= 'admin'/i);
  assert.doesNotMatch(migration, /role.*board_member/i);
  assert.match(migration, /additional_donation = amount - case/i);
  const correction = fs.readFileSync("supabase/migrations/017_date_aware_membership_fees.sql", "utf8");
  assert.match(correction, /renewal_date <= payment\.payment_date \+ 30/i);
  assert.match(correction, /payment\.payment_date \+ interval '1 year'/i);
  assert.match(correction, /replay_member_payment_history/i);
});
