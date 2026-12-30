-- A void and the member status replay must either both commit or both roll back.
begin;

create or replace function public.void_admin_payment(p_payment_id uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  payment record;
begin
  select member_id, source, status, stripe_session_id, stripe_payment_intent_id
  into payment from public.membership_payments
  where id = p_payment_id for update;
  if not found or payment.source <> 'admin' or payment.status <> 'completed'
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
