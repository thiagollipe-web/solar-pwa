-- Anonymous installation activity for the next Solar release.
-- The public client can only add its own daily signal; no client can read rows.
create table if not exists public.solar_install_activity (
  installation_id uuid not null,
  activity_day date not null,
  platform text not null check (platform in ('macos', 'windows', 'linux')),
  app_version text not null check (app_version ~ '^[0-9]+\.[0-9]+\.[0-9]+([-.][0-9A-Za-z.-]+)?$'),
  created_at timestamptz not null default now(),
  primary key (installation_id, activity_day)
);

create index if not exists solar_install_activity_day_idx
  on public.solar_install_activity (activity_day desc);

alter table public.solar_install_activity enable row level security;
revoke all on public.solar_install_activity from anon, authenticated;
grant insert on public.solar_install_activity to anon, authenticated;

create policy "Daily anonymous installation signal"
on public.solar_install_activity for insert to anon, authenticated
with check (activity_day = (now() at time zone 'utc')::date);
