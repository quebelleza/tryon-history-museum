-- Member marketing-email opt-out, parallel to newsletter_subscribers.
-- Transactional mail (receipts, renewals, password resets) still sends —
-- this flag only governs the optional museum email list.
begin;

alter table public.members
  add column if not exists email_opted_out_at timestamptz,
  add column if not exists unsubscribe_hash text;

-- Backfill unsubscribe tokens for existing members.
-- 64 hex chars, same shape as newsletter hashes.
update public.members
  set unsubscribe_hash = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
  where unsubscribe_hash is null;

alter table public.members
  alter column unsubscribe_hash
    set default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

create unique index if not exists members_unsubscribe_hash_key
  on public.members(unsubscribe_hash);

-- Token-gated unsubscribe. One click stops ALL museum marketing mail for
-- the address: the member flag is stamped and any newsletter_subscribers
-- row with the same email is suppressed too, so a member who also signed
-- up for the newsletter cannot slip through either stream.
create or replace function public.member_email_unsubscribe(p_hash text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare m public.members%rowtype;
begin
  update public.members
    set email_opted_out_at = coalesce(email_opted_out_at, now())
  where unsubscribe_hash = p_hash
  returning * into m;
  if not found then return false; end if;

  update public.newsletter_subscribers
    set status = 'unsubscribed',
        unsubscribed_at = coalesce(unsubscribed_at, now()),
        confirmation_hash = null,
        confirmation_expires_at = null
  where email = m.email;

  return true;
end; $$;

revoke all on function public.member_email_unsubscribe(text) from public, anon, authenticated;
grant execute on function public.member_email_unsubscribe(text) to service_role;

commit;
