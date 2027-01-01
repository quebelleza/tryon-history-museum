-- Keep the nightly membership status job available to postgres, while removing
-- the elevated function from the public Data API. Its business rules are
-- unchanged here; renewal-date logic needs a separate review.
begin;

revoke execute on function public.fn_update_membership_statuses()
  from public, anon, authenticated;

-- The function's existing unqualified table reference resolves only in public.
-- pg_temp is explicitly last to prevent a temporary object taking precedence.
alter function public.fn_update_membership_statuses()
  set search_path = public, pg_temp;

-- The old policy applied to every role despite its service-role name. All
-- application email_log writes use the server-side service role, which bypasses
-- RLS. The existing is_admin() policy still governs direct reads and updates.
drop policy if exists "Service role can insert email_log" on public.email_log;
revoke insert on table public.email_log from public, anon, authenticated;

commit;
