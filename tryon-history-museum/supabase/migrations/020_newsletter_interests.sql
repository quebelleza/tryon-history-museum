-- Apply before deploying the new admin and newsletter routes.
begin;
alter table public.newsletter_subscribers
  add column interests text[],
  add column interests_updated_at timestamptz,
  add column export_hash text unique;

-- Do not populate new categories on behalf of existing subscribers.
-- Keep member choices separate from member profile fields.
create table public.member_mail_interests (
  email text primary key,
  interests text[] not null,
  updated_at timestamptz not null default now()
);
alter table public.member_mail_interests enable row level security;
revoke all on public.member_mail_interests from public, anon, authenticated;
grant all on public.member_mail_interests to service_role;

-- Preserve the opt-out timestamp until the new website request is confirmed.
-- Clear prior export links when issuing a fresh unsubscribe link.
create or replace function public.newsletter_request(p_email text, p_confirmation_hash text, p_unsubscribe_hash text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare s public.newsletter_subscribers%rowtype;
begin
  insert into public.newsletter_subscribers(email) values (p_email) on conflict (email) do nothing;
  select * into s from public.newsletter_subscribers where email = p_email for update;
  if s.status = 'subscribed' or s.requested_at > now() - interval '10 minutes' then return false; end if;
  if s.request_window_start > now() - interval '24 hours' and s.request_count >= 3 then return false; end if;
  update public.newsletter_subscribers set
    status = 'pending', confirmed_at = null, export_hash = null, interests = null, interests_updated_at = null, confirmation_hash = p_confirmation_hash,
    unsubscribe_hash = p_unsubscribe_hash,
    confirmation_expires_at = now() + interval '24 hours', requested_at = now(),
    request_count = case when s.request_window_start > now() - interval '24 hours' then s.request_count + 1 else 1 end,
    request_window_start = case when s.request_window_start > now() - interval '24 hours' then s.request_window_start else now() end,
    consent_version = 'newsletter-v1'
  where id = s.id;
  return true;
end; $$;

-- A concurrent import cannot replace an existing signup, decline or pending link.
create function public.newsletter_invite(p_email text,p_confirmation_hash text,p_unsubscribe_hash text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if exists(select 1 from public.members where lower(btrim(email))=p_email) then return false; end if;
  insert into public.newsletter_subscribers
    (email, confirmation_hash, unsubscribe_hash, confirmation_expires_at,
     requested_at, request_window_start, request_count, consent_version)
  values (p_email,p_confirmation_hash,p_unsubscribe_hash,now()+interval '24 hours',
          now(),now(),1,'invitation-v2')
  on conflict (email) do nothing;
  return found;
end; $$;

create function public.valid_mail_interests(items text[])
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(cardinality(items) between 1 and 6
    and items <@ array['news','events','history','volunteer','giving','shop']
    and cardinality(items)=(select count(distinct t) from unnest(items) as t),false)
$$;

create function public.newsletter_choose(p_hash text,p_interests text[])
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if not public.valid_mail_interests(p_interests) then return false; end if;
  update public.newsletter_subscribers s set status='subscribed',confirmed_at=now(),
    confirmation_hash=null,confirmation_expires_at=null,unsubscribed_at=null,
    interests=p_interests,interests_updated_at=now(),export_hash=null,
    consent_version=case when consent_version='invitation-v2' then 'invitation-confirmed-v2' else 'website-confirmed-v2' end
  where confirmation_hash=p_hash and status='pending' and confirmation_expires_at>now()
    and not exists(select 1 from public.members m where lower(btrim(m.email))=s.email and m.email_opted_out_at is not null);
  return found;
end; $$;

-- A null selection reads preferences. Never reactivate a suppressed address.
create function public.mail_preferences(p_hash text,p_member_token text,p_interests text[])
returns text[] language plpgsql security invoker set search_path = '' as $$
declare addr text; choices text[]; member_choices text[];
begin
  if p_interests is not null and not public.valid_mail_interests(p_interests) then return null; end if;
  if p_member_token is not null then
    select lower(btrim(email)) into addr from public.members
      where unsubscribe_hash=p_member_token and email_opted_out_at is null for update;
  else
    select email into addr from public.newsletter_subscribers
      where (unsubscribe_hash=p_hash or export_hash=p_hash) and status='subscribed' for update;
  end if;
  if addr is null or exists(select 1 from public.members where lower(btrim(email))=addr and email_opted_out_at is not null)
    or exists(select 1 from public.newsletter_subscribers where email=addr and (status='unsubscribed' or unsubscribed_at is not null))
    then return null; end if;
  select interests into choices from public.newsletter_subscribers where email=addr and status='subscribed';
  select interests into member_choices from public.member_mail_interests where email=addr;
  if p_interests is null then return coalesce(choices,member_choices,'{}'::text[]); end if;
  update public.newsletter_subscribers set interests=p_interests,interests_updated_at=now()
    where email=addr and status='subscribed';
  if p_member_token is not null then
    insert into public.member_mail_interests(email,interests) values(addr,p_interests)
      on conflict(email) do update set interests=excluded.interests,updated_at=now();
  end if;
  return p_interests;
end; $$;

create or replace function public.newsletter_unsubscribe(p_hash text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.newsletter_subscribers set status='unsubscribed',
    unsubscribed_at=coalesce(unsubscribed_at,now()),confirmation_hash=null,confirmation_expires_at=null
  where unsubscribe_hash=p_hash or export_hash=p_hash;
  return found;
end; $$;

revoke all on function public.newsletter_invite(text,text,text), public.valid_mail_interests(text[]),
  public.newsletter_choose(text,text[]), public.mail_preferences(text,text,text[]) from public,anon,authenticated;
grant execute on function public.newsletter_invite(text,text,text), public.valid_mail_interests(text[]),
  public.newsletter_choose(text,text[]), public.mail_preferences(text,text,text[]) to service_role;
commit;
