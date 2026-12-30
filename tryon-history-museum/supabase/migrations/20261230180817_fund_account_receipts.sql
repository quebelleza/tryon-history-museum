-- Fund purpose and receiving bank account are separate facts. Existing gifts
-- remain unclassified until a human checks the original deposit records.
begin;

alter table public.membership_payments
  add column if not exists deposit_account text not null default 'unconfirmed',
  add column if not exists reference_number text;

alter table public.membership_payments
  add constraint membership_payments_deposit_account_check
    check (deposit_account in ('general_exhibits', 'capital_campaign', 'unconfirmed'));

comment on column public.membership_payments.deposit_account is
  'Bank account that received the payment; not the donor-designated purpose. Unconfirmed until reconciled.';
comment on column public.membership_payments.reference_number is
  'Optional check or deposit reference for later bank/QuickBooks matching.';

insert into public.giving_designations(name, kind, description)
values
  ('Capital Campaign', 'campaign', 'Capital campaign gifts; verify their restrictions against donor records.'),
  ('Exhibits', 'fund', 'Gifts designated for Museum exhibits.'),
  ('General / Operations', 'fund', 'Gifts available for general Museum operations.')
on conflict (name, kind) do nothing;

-- Admin-issued emails are recorded only after the provider accepts the send.
create table if not exists public.receipt_deliveries (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.membership_payments(id) on delete cascade,
  sent_at timestamptz not null default now(),
  sent_to text not null,
  sent_by uuid not null,
  provider_message_id text
);
create index if not exists receipt_deliveries_payment_idx on public.receipt_deliveries(payment_id, sent_at desc);
alter table public.receipt_deliveries enable row level security;
revoke all on public.receipt_deliveries from anon, authenticated;
grant all on public.receipt_deliveries to service_role;

-- One transaction commits the payment, allocation, and member replay together.
create or replace function public.record_admin_payment(
  p_member_id uuid, p_donor_name text, p_donor_email text,
  p_payment_date date, p_amount numeric, p_payment_method text,
  p_payment_type text, p_designation_id uuid, p_deposit_account text,
  p_reference_number text, p_notes text
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  result_id uuid;
  person record;
  person_name text;
  person_email text;
  gift numeric(10,2);
begin
  if p_payment_date is null or p_payment_date > current_date or
     p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) or
     p_payment_type not in ('new_member', 'renewal', 'donation', 'upgrade') or
     p_payment_method not in ('check', 'cash', 'other') or
     p_deposit_account not in ('general_exhibits', 'capital_campaign', 'unconfirmed') then
    raise exception 'Invalid payment information';
  end if;

  if p_member_id is not null then
    select id, first_name, last_name, email into person
    from public.members where id = p_member_id for update;
    if not found then raise exception 'Member not found'; end if;
    person_name := nullif(btrim(concat_ws(' ', person.first_name, person.last_name)), '');
    person_email := person.email;
  elsif p_payment_type <> 'donation' or nullif(btrim(p_donor_name), '') is null then
    raise exception 'A standalone gift requires a donor name';
  end if;

  if p_designation_id is not null and not exists (
    select 1 from public.giving_designations where id = p_designation_id and active
  ) then raise exception 'Choose an active fund or campaign'; end if;

  insert into public.membership_payments(
    member_id, donor_name, donor_email, payment_date, amount,
    payment_method, payment_type, membership_fee, additional_donation,
    payment_year, source, status, deposit_account, reference_number, notes
  ) values (
    p_member_id,
    coalesce(nullif(btrim(p_donor_name), ''), person_name),
    coalesce(nullif(btrim(p_donor_email), ''), person_email),
    p_payment_date, p_amount, p_payment_method::public.payment_method, p_payment_type,
    0, p_amount, extract(year from p_payment_date)::integer,
    'admin', 'completed', p_deposit_account, nullif(btrim(p_reference_number), ''), nullif(btrim(p_notes), '')
  ) returning id into result_id;

  if p_member_id is not null then
    perform public.replay_member_payment_history(p_member_id);
  end if;
  select additional_donation into gift from public.membership_payments where id = result_id;
  if gift > 0 then
    if p_designation_id is null then raise exception 'Choose a fund or campaign for this donation'; end if;
    perform public.set_payment_allocations(result_id,
      jsonb_build_array(jsonb_build_object('designation_id', p_designation_id, 'amount', gift)));
  elsif p_designation_id is not null then
    raise exception 'Membership dues have no donation to designate';
  end if;
  return result_id;
end; $$;

revoke all on function public.record_admin_payment(uuid,text,text,date,numeric,text,text,uuid,text,text,text)
  from public, anon, authenticated;
grant execute on function public.record_admin_payment(uuid,text,text,date,numeric,text,text,uuid,text,text,text)
  to service_role;

-- Corrections keep the same payment ID, so bank/QuickBooks matching remains stable.
create or replace function public.correct_admin_payment(
  p_payment_id uuid, p_payment_date date, p_amount numeric,
  p_payment_method text, p_payment_type text, p_designation_id uuid,
  p_deposit_account text, p_reference_number text, p_notes text
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  old_payment record;
  gift numeric(10,2);
  allocation_count integer;
begin
  select * into old_payment from public.membership_payments
  where id = p_payment_id for update;
  if not found or old_payment.source <> 'admin' or old_payment.stripe_session_id is not null
     or old_payment.stripe_payment_intent_id is not null then
    raise exception 'Only staff-entered payments can be corrected here';
  end if;
  if p_payment_date is null or p_payment_date > current_date or
     p_amount is null or p_amount <= 0 or p_amount <> round(p_amount, 2) or
     p_payment_type not in ('new_member', 'renewal', 'donation', 'upgrade') or
     p_payment_method not in ('check', 'cash', 'other') or
     p_deposit_account not in ('general_exhibits', 'capital_campaign', 'unconfirmed') then
    raise exception 'Invalid payment information';
  end if;
  if p_designation_id is not null and not exists (
    select 1 from public.giving_designations where id = p_designation_id
  ) then raise exception 'Unknown fund or campaign'; end if;
  select count(*) into allocation_count from public.payment_allocations where payment_id = p_payment_id;
  if allocation_count > 1 and (p_amount <> old_payment.amount or p_payment_date <> old_payment.payment_date)
  then raise exception 'Adjust the split allocations before changing the amount or date'; end if;
  if allocation_count <= 1 then
    delete from public.payment_allocations where payment_id = p_payment_id;
  end if;
  update public.membership_payments set payment_date = p_payment_date, amount = p_amount,
    payment_method = p_payment_method::public.payment_method, payment_type = p_payment_type,
    deposit_account = p_deposit_account, reference_number = nullif(btrim(p_reference_number), ''),
    notes = nullif(btrim(p_notes), '')
  where id = p_payment_id;
  if old_payment.member_id is not null then
    perform public.replay_member_payment_history(old_payment.member_id);
  else
    update public.membership_payments set membership_fee = 0,
      additional_donation = p_amount, payment_year = extract(year from p_payment_date)::integer
    where id = p_payment_id;
  end if;
  select additional_donation into gift from public.membership_payments where id = p_payment_id;
  if allocation_count <= 1 then
    if gift > 0 then
      if p_designation_id is null then raise exception 'Choose a fund or campaign for this donation'; end if;
      perform public.set_payment_allocations(p_payment_id,
        jsonb_build_array(jsonb_build_object('designation_id', p_designation_id, 'amount', gift)));
    elsif p_designation_id is not null then
      raise exception 'Membership dues have no donation to designate';
    end if;
  end if;
end; $$;

revoke all on function public.correct_admin_payment(uuid,date,numeric,text,text,uuid,text,text,text)
  from public, anon, authenticated;
grant execute on function public.correct_admin_payment(uuid,date,numeric,text,text,uuid,text,text,text)
  to service_role;

commit;
