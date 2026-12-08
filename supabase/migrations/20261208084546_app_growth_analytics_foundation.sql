create table if not exists public.app_activity_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  event_type text not null check (event_type in ('page_view','mixtape_play','community_post','community_follow','share_click','booking_view')),
  page_key text not null check (page_key in ('home','mixtapes','discover','community','profile','about','booking','messagesPanelPage','notificationsPanelPage','savedMusicPanelPage','settingsPanelPage','supportPanelPage','transactionsPanelPage','updatePanelPage','searchPanelPage','memberProfilePanelPage','followListPanelPage','creatorPanelPage')),
  created_at timestamptz not null default now(),
  constraint app_activity_events_session_event_page_key unique (user_id,session_id,event_type,page_key)
);
create index if not exists app_activity_events_created_at_idx on public.app_activity_events (created_at desc);
create index if not exists app_activity_events_user_created_at_idx on public.app_activity_events (user_id,created_at desc);
alter table public.app_activity_events enable row level security;
revoke all on public.app_activity_events from anon;
grant insert, select on public.app_activity_events to authenticated;
grant usage, select on sequence public.app_activity_events_id_seq to authenticated;
drop policy if exists "Members can record their own app activity" on public.app_activity_events;
create policy "Members can record their own app activity"
on public.app_activity_events for insert to authenticated
with check ((select auth.uid()) = user_id and event_type in ('page_view','mixtape_play','community_post','community_follow','share_click','booking_view'));
drop policy if exists "Administrators can read app activity with PIN" on public.app_activity_events;
create policy "Administrators can read app activity with PIN"
on public.app_activity_events for select to authenticated
using (private.admin_pin_session_valid() and exists (select 1 from public.admin_users au where au.user_id = (select auth.uid())));
create or replace view public.admin_growth_summary with (security_invoker = true) as
select
 (select count(*) from public.profiles) as total_members,
 (select count(distinct user_id) from public.app_activity_events where event_type='page_view' and created_at >= now()-interval '7 days') as active_users_7d,
 (select count(distinct user_id) from public.app_activity_events where event_type='page_view' and created_at >= now()-interval '30 days') as active_users_30d,
 (select count(distinct user_id) from public.app_activity_events where event_type='page_view' and created_at >= now()-interval '30 days' and user_id in (select user_id from public.app_activity_events where event_type='page_view' and created_at < now()-interval '30 days')) as returning_users_30d,
 (select count(*) from public.profiles where created_at >= now()-interval '30 days') as new_members_30d,
 (select count(*) from public.app_activity_events where event_type='page_view' and created_at >= now()-interval '30 days') as page_views_30d,
 (select count(distinct user_id) from public.app_activity_events where event_type='mixtape_play' and created_at >= now()-interval '30 days') as listeners_30d;
create or replace view public.admin_growth_daily with (security_invoker = true) as
select date_trunc('day', created_at)::date as activity_day,
 count(distinct user_id) filter (where event_type='page_view') as active_users,
 count(*) filter (where event_type='page_view') as page_views,
 count(distinct user_id) filter (where event_type='mixtape_play') as unique_listeners,
 count(*) filter (where event_type='mixtape_play') as mixtape_plays
from public.app_activity_events where created_at >= now()-interval '30 days'
group by date_trunc('day', created_at)::date;
revoke all on public.admin_growth_summary from anon;
revoke all on public.admin_growth_daily from anon;
grant select on public.admin_growth_summary, public.admin_growth_daily to authenticated;
