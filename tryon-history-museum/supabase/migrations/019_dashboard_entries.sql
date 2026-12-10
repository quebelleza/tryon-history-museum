-- Admin-editable dashboard content: the "Up next" and "Community impact"
-- panels on /admin/dashboard. One row per kind, edited in place by staff.
begin;

create table if not exists public.admin_dashboard_entries (
  kind text primary key check (kind in ('up_next', 'community_impact')),
  title text not null default '',
  detail text not null default '',
  entry_date date,
  entry_time text,
  url text,
  updated_at timestamptz not null default now()
);

alter table public.admin_dashboard_entries enable row level security;
revoke all on public.admin_dashboard_entries from public, anon, authenticated;

commit;
