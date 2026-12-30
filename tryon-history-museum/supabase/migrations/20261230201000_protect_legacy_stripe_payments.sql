-- Legacy Stripe rows may have source=admin and no session ID.
-- Their payment method still identifies them as online payments.
begin;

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
  if not found or old_payment.source <> 'admin' or old_payment.status <> 'completed'
     or old_payment.payment_method::text = 'stripe' or old_payment.stripe_session_id is not null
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

create or replace function public.void_admin_payment(p_payment_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  payment record;
begin
  select member_id, source, status, payment_method, stripe_session_id, stripe_payment_intent_id
  into payment from public.membership_payments
  where id = p_payment_id for update;
  if not found or payment.source <> 'admin' or payment.status <> 'completed'
     or payment.payment_method::text = 'stripe'
     or payment.stripe_session_id is not null or payment.stripe_payment_intent_id is not null then
    raise exception 'Only completed staff-entered payments can be voided here';
  end if;

  update public.membership_payments set status = 'voided' where id = p_payment_id;
  if payment.member_id is not null then
    perform public.replay_member_payment_history(payment.member_id);
  end if;
end; $$;

revoke all on function public.void_admin_payment(uuid) from public, anon, authenticated;
grant execute on function public.void_admin_payment(uuid) to service_role;

commit;
