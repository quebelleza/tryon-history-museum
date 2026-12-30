-- The payment trigger ran inside record_admin_payment, whose search path is
-- intentionally empty. Qualify the members table so staff-entered gifts work.
begin;

create or replace function public.sync_last_payment_to_member()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.member_id is not null then
    update public.members
    set last_payment_date = new.payment_date,
        last_payment_amount = new.amount
    where id = new.member_id;
  end if;
  return new;
end; $$;

commit;
