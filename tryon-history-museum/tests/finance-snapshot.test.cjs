const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const finance = fs.readFileSync("src/lib/finance.js", "utf8")
  .replaceAll("export function ", "function ");
const snapshot = fs.readFileSync("src/lib/financeSnapshot.js", "utf8")
  .replace(/^import .*\n/m, "")
  .replace("export async function ", "async function ");
const context = { Math, Number, Set, String, Object, result: null };
vm.createContext(context);
vm.runInContext(`${finance}\n${snapshot}\nresult = transactionSnapshot;`, context);

function ledger(rows) {
  return {
    from(table) {
      assert.equal(table, "membership_payments");
      let selected, filtered = [...rows];
      return {
        select(columns) { selected = columns; return this; },
        eq(column, value) { filtered = filtered.filter((row) => row[column] === value); return this; },
        gte(column, value) { filtered = filtered.filter((row) => row[column] >= value); return this; },
        lte(column, value) { filtered = filtered.filter((row) => row[column] <= value); return this; },
        order(column, { ascending }) {
          filtered.sort((a, b) => ascending ? String(a[column]).localeCompare(String(b[column])) : String(b[column]).localeCompare(String(a[column])));
          return this;
        },
        limit(count) { filtered = filtered.slice(0, count); return this; },
        then(resolve) {
          return Promise.resolve(resolve({ data: filtered, error: null }));
        },
      };
    },
  };
}

test("dashboard counts a sample staff-entered payment once alongside website payments", async () => {
  const period = { from: "2026-12-01", to: "2026-12-26" };
  const rows = [
    { id: "staff-1", member_id: "member-1", payment_date: "2026-12-26", amount: 5000, membership_fee: 50, additional_donation: 4950, payment_type: "renewal", source: "admin", status: "completed", deposit_account: "capital_campaign", payment_allocations: [{ id: "a", designation_id: "capital", amount: 4950, giving_designations: { name: "Capital Campaign", kind: "campaign" } }] },
    { id: "online", member_id: "member-other", payment_date: "2026-12-23", amount: 75, membership_fee: 50, additional_donation: 25, payment_type: "new_member", source: "website", status: "completed" },
    { id: "refund", member_id: "member-third", payment_date: "2026-12-20", amount: 200, membership_fee: 50, additional_donation: 150, source: "website", status: "refunded" },
    { id: "old", member_id: "member-fourth", payment_date: "2025-11-01", amount: 20, membership_fee: 0, additional_donation: 20, source: "admin", status: "completed" },
  ];

  const summary = await context.result(ledger(rows), period);
  assert.equal(summary.total, 5075);
  assert.equal(summary.dues, 100);
  assert.equal(summary.donations, 4975);
  assert.equal(summary.transactionCount, 2);
  assert.equal(summary.unallocated, 0);
  assert.equal(summary.coverageFrom, "2025-11-01");
  assert.equal(summary.funds["Capital Campaign"], 4950);
  assert.equal(summary.accounts["Capital Campaign account"], 5000);
});
