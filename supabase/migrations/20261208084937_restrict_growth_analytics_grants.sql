revoke all on public.app_activity_events from authenticated;
grant insert, select on public.app_activity_events to authenticated;
revoke all on public.admin_growth_summary, public.admin_growth_daily from authenticated;
grant select on public.admin_growth_summary, public.admin_growth_daily to authenticated;
revoke all on public.app_activity_events from anon;
revoke all on public.admin_growth_summary, public.admin_growth_daily from anon;
