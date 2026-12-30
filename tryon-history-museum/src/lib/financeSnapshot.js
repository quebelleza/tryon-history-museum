import { buildFinanceReport } from "@/lib/finance";

// The dashboard uses the same completed ledger rows and fee split as Finances.
// One admin or website payment is one receipt, regardless of its source.
export async function transactionSnapshot(supabase, period) {
  const { data: payments, error } = await supabase
    .from("membership_payments")
    .select("id, member_id, payment_type, membership_fee, additional_donation, amount, payment_date, status, deposit_account, payment_allocations(id, designation_id, amount, giving_designations(name, kind))")
    .eq("status", "completed")
    .gte("payment_date", period.from)
    .lte("payment_date", period.to)
    .limit(5000);

  if (error) return null;

  const { data: earliest } = await supabase
    .from("membership_payments")
    .select("payment_date")
    .eq("status", "completed")
    .order("payment_date", { ascending: true })
    .limit(1);

  const { summary, breakdowns } = buildFinanceReport(payments || []);
  const round = (value) => Math.round(value * 100) / 100;
  return {
    dues: summary.membership,
    donations: summary.donations,
    funds: breakdowns.designation,
    accounts: breakdowns.account,
    total: summary.total,
    unallocated: round(summary.total - summary.membership - summary.donations),
    transactionCount: summary.transactionCount,
    coverageFrom: earliest?.[0]?.payment_date || null,
    period,
  };
}
