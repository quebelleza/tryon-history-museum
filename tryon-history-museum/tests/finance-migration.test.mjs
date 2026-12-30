import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

test('finance migration applies and backfills a valid allocation', async () => {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create function auth.jwt() returns jsonb language sql immutable as $$ select '{}'::jsonb $$;
    create type payment_method as enum ('stripe', 'check', 'cash', 'other');
    create type payment_type as enum ('new_membership', 'renewal', 'donation', 'upgrade');
    create type member_status as enum ('active', 'expiring_soon', 'expired', 'pending');
    create table public.members(
      id uuid primary key default gen_random_uuid(), first_name text, last_name text, email text,
      start_date date, membership_start_date date, renewal_due_date date, expiration_date date,
      status member_status not null default 'pending', last_payment_date date, last_payment_amount numeric,
      membership_fee numeric, additional_donation numeric
    );
    create table public.membership_payments(
      id uuid primary key default gen_random_uuid(), created_at timestamptz default now(),
      member_id uuid not null references public.members(id) on delete cascade,
      payment_date date not null, amount numeric(10,2) not null,
      payment_method payment_method not null, payment_type payment_type not null,
      stripe_payment_id text, notes text, membership_fee numeric,
      additional_donation numeric, payment_year integer
    );
    insert into public.members(first_name, last_name, email) values ('Ada', 'Lovelace', 'ada@example.com');
    insert into public.membership_payments(member_id, payment_date, amount, payment_method, payment_type, membership_fee, additional_donation)
    select id, date '2026-01-10', 100, 'check'::payment_method, 'new_membership'::payment_type, 100, 0 from public.members
    union all select id, date '2026-03-10', 200, 'check'::payment_method, 'donation'::payment_type, 0, 200 from public.members
    union all select id, date '2026-12-15', 75, 'check'::payment_method, 'renewal'::payment_type, 50, 25 from public.members;
  `);
  await db.exec(await fs.readFile('supabase/migrations/016_finance_reporting.sql', 'utf8'));
  await db.exec(await fs.readFile('supabase/migrations/017_date_aware_membership_fees.sql', 'utf8'));
  const { rows } = await db.query(`
    select p.payment_date, p.payment_type, p.membership_fee, p.additional_donation, p.donor_name,
           a.amount allocation_amount, a.designation_id
    from public.membership_payments p join public.payment_allocations a on a.payment_id = p.id
    order by p.payment_date
  `);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((row) => [Number(row.membership_fee), Number(row.additional_donation), Number(row.allocation_amount)]), [[50, 50, 50], [0, 200, 200], [50, 25, 25]]);
  assert.equal(rows[0].payment_type, 'new_member');
  assert.equal(rows[0].designation_id, null);
  assert.equal(rows[0].donor_name, 'Ada Lovelace');
  const member = await db.query('select membership_start_date, renewal_due_date from public.members');
  assert.equal(new Date(member.rows[0].membership_start_date).toISOString().slice(0, 10), '2026-01-10');
  assert.equal(new Date(member.rows[0].renewal_due_date).toISOString().slice(0, 10), '2027-12-15');

  await db.exec(`update public.membership_payments set created_at = timestamptz '2026-12-01 13:00:00-05'`);
  await db.exec(`
    insert into public.membership_payments(member_id, payment_date, created_at, amount, payment_method, payment_type, membership_fee, additional_donation)
    select id, date '2026-12-26', timestamptz '2026-12-26 13:00:00-05', 5000, 'check'::payment_method, 'donation', 50, 4950 from public.members
    union all select id, date '2026-12-29', timestamptz '2026-12-25 13:00:00-05', 80, 'check'::payment_method, 'donation', 0, 80 from public.members
    union all select id, date '2027-01-01', timestamptz '2027-01-01 13:00:00-05', 100, 'check'::payment_method, 'donation', 50, 50 from public.members
    union all select id, date '2027-02-01', timestamptz '2027-02-01 13:00:00-05', 50, 'check'::payment_method, 'renewal', 0, 50 from public.members
    union all select id, date '2027-03-01', timestamptz '2027-03-01 13:00:00-05', 25, 'check'::payment_method, 'donation', 0, 25 from public.members;
  `);
  await db.exec(await fs.readFile('supabase/migrations/021_complimentary_membership_gifts.sql', 'utf8'));
  const corrected = await db.query(`
    select p.payment_date, p.amount, p.membership_fee, p.additional_donation,
           coalesce(sum(a.amount), 0) as allocation
    from public.membership_payments p
    left join public.payment_allocations a on a.payment_id = p.id
    group by p.id
    order by p.payment_date
  `);
  assert.deepEqual(corrected.rows.map((row) => [Number(row.amount), Number(row.membership_fee), Number(row.additional_donation), Number(row.allocation)]), [
    [100, 50, 50, 50], [200, 0, 200, 200], [75, 50, 25, 25],
    [5000, 0, 5000, 5000], [80, 0, 80, 80], [100, 0, 100, 100], [50, 50, 0, 0], [25, 0, 25, 25],
  ]);
  const after = await db.query('select renewal_due_date, membership_fee, additional_donation from public.members');
  assert.equal(new Date(after.rows[0].renewal_due_date).toISOString().slice(0, 10), '2028-02-01');
  assert.equal(Number(after.rows[0].membership_fee), 0);
  assert.equal(Number(after.rows[0].additional_donation), 25);

  await db.exec(await fs.readFile('supabase/migrations/20261230180817_fund_account_receipts.sql', 'utf8'));
  // Production inherited this trigger from the original payments schema.
  await db.exec(`
    create function public.sync_last_payment_to_member() returns trigger language plpgsql as $$
    begin
      update members set last_payment_date = new.payment_date,
        last_payment_amount = new.amount where id = new.member_id;
      return new;
    end; $$;
    create trigger sync_payment_on_insert after insert on public.membership_payments
      for each row execute function public.sync_last_payment_to_member();
  `);
  await db.exec(await fs.readFile('supabase/migrations/20261230200000_fix_payment_sync_search_path.sql', 'utf8'));
  const fund = await db.query("select id from public.giving_designations where name = 'Capital Campaign'");
  const memberId = (await db.query('select id from public.members limit 1')).rows[0].id;
  const donation = await db.query(`select public.record_admin_payment(
    $1::uuid, null, null, '2026-04-01'::date, 1000, 'check', 'donation',
    $2::uuid, 'capital_campaign', 'check 123', 'Board gift') as id`, [memberId, fund.rows[0].id]);
  const paymentId = donation.rows[0].id;
  const recorded = await db.query(`select p.amount, p.membership_fee, p.additional_donation,
    p.deposit_account, p.reference_number, a.amount as allocated, d.name as fund
    from public.membership_payments p join public.payment_allocations a on a.payment_id = p.id
    join public.giving_designations d on d.id = a.designation_id where p.id = $1`, [paymentId]);
  assert.equal(recorded.rows.length, 1);
  assert.deepEqual([Number(recorded.rows[0].amount), Number(recorded.rows[0].membership_fee),
    Number(recorded.rows[0].additional_donation), Number(recorded.rows[0].allocated),
    recorded.rows[0].deposit_account, recorded.rows[0].fund],
  [1000, 0, 1000, 1000, 'capital_campaign', 'Capital Campaign']);

  await assert.rejects(db.query(`select public.record_admin_payment(
    null, 'Other Donor', null, '2026-04-01'::date, 1000, 'check', 'donation',
    null, 'capital_campaign', null, null)`), /Choose a fund/i);
  const count = await db.query("select count(*)::integer as n from public.membership_payments where donor_name = 'Other Donor'");
  assert.equal(count.rows[0].n, 0, 'failed transaction does not leave an unallocated gift');

  await db.query(`select public.correct_admin_payment($1::uuid, '2026-04-01'::date,
    900, 'check', 'donation', $2::uuid, 'capital_campaign', 'check 123', 'Corrected')`, [paymentId, fund.rows[0].id]);
  const correctedGift = await db.query(`select p.amount, a.amount as allocated
    from public.membership_payments p join public.payment_allocations a on a.payment_id = p.id
    where p.id = $1`, [paymentId]);
  assert.equal(Number(correctedGift.rows[0].amount), 900);
  assert.equal(Number(correctedGift.rows[0].allocated), 900);
  await db.exec(await fs.readFile('supabase/migrations/20261230183000_void_admin_payment.sql', 'utf8'));
  await db.query('select public.void_admin_payment($1::uuid)', [paymentId]);
  const voided = await db.query('select status from public.membership_payments where id = $1', [paymentId]);
  assert.equal(voided.rows[0].status, 'voided');
  await assert.rejects(db.query('select public.void_admin_payment($1::uuid)', [paymentId]), /completed staff-entered/i);

  // A gift entered now with an April date must preserve an October legacy dues
  // payment and the October renewal date.
  const legacyMember = await db.query(`insert into public.members(first_name,last_name,email)
    values ('Legacy','Member','legacy@example.com') returning id`);
  const legacyStripe = await db.query(`insert into public.membership_payments(
    member_id,payment_date,created_at,amount,payment_method,payment_type,membership_fee,additional_donation)
    values ($1,'2026-10-16','2026-10-16 12:00:00-04',50,'stripe','donation',50,0)
    returning id`, [legacyMember.rows[0].id]);
  await db.exec(await fs.readFile('supabase/migrations/20261230194500_preserve_legacy_dues_on_backdated_gifts.sql', 'utf8'));
  await db.exec(await fs.readFile('supabase/migrations/20261230201000_protect_legacy_stripe_payments.sql', 'utf8'));
  await assert.rejects(db.query('select public.void_admin_payment($1::uuid)', [legacyStripe.rows[0].id]),
    /Only completed staff-entered payments/);
  await assert.rejects(db.query(`select public.correct_admin_payment($1::uuid,'2026-10-16'::date,
    50,'check','donation',null,'unconfirmed',null,null)`, [legacyStripe.rows[0].id]),
  /Only staff-entered payments/);
  await db.query(`select public.record_admin_payment(
    $1::uuid,null,null,'2026-04-01'::date,1000,'check','donation',
    $2::uuid,'capital_campaign',null,null)`, [legacyMember.rows[0].id, fund.rows[0].id]);
  const legacyPayments = await db.query(`select payment_date,membership_fee,additional_donation
    from public.membership_payments where member_id=$1 order by payment_date`, [legacyMember.rows[0].id]);
  assert.deepEqual(legacyPayments.rows.map((row) => [Number(row.membership_fee), Number(row.additional_donation)]),
    [[0, 1000], [50, 0]]);
  const legacyStatus = await db.query('select renewal_due_date from public.members where id=$1', [legacyMember.rows[0].id]);
  assert.equal(new Date(legacyStatus.rows[0].renewal_due_date).toISOString().slice(0, 10), '2027-10-16');
  await db.close();
});
