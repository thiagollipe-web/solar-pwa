-- Run in the Solar Supabase SQL editor. Counts are installations, not people.
-- An installation is counted when it first opens a release containing telemetry.
with today as (select (now() at time zone 'utc')::date as day)
select
  count(distinct installation_id) as installations_observed,
  count(*) filter (where activity_day = today.day) as active_today,
  count(distinct installation_id) filter (where activity_day >= today.day - 6) as active_7_days,
  count(distinct installation_id) filter (where activity_day >= today.day - 29) as active_30_days,
  count(distinct installation_id) filter (where platform = 'macos') as macos_installations,
  count(distinct installation_id) filter (where platform = 'windows') as windows_installations
from today left join public.solar_install_activity on true
group by today.day;

-- Version adoption. An installation can appear in more than one version.
select app_version, platform, count(distinct installation_id) as installations
from public.solar_install_activity
group by app_version, platform
order by app_version desc, platform;

-- Daily activity over the last 30 UTC days.
select activity_day, count(*) as active_installations
from public.solar_install_activity
where activity_day >= (now() at time zone 'utc')::date - 29
group by activity_day
order by activity_day;
