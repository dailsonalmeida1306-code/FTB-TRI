alter table public.ftb_weekly_entries drop constraint ftb_weekly_entries_name_check,
 add constraint ftb_weekly_entries_name_check check (char_length(btrim(name)) between 2 and 120);

create function public.ftb_weekly_natal_state(p_now timestamptz default clock_timestamp())
returns jsonb language sql stable security invoker set search_path='' as $$
 with base as (select public.ftb_weekly_state(true,p_now) as state),
 extra as (
  select count(*) as n from public.ftb_special_entries s
  where s.event_slug='natal-2026'
    and (p_now at time zone 'America/Belem')::date in (date '2026-12-17',date '2026-12-18')
    and not exists (select 1 from public.ftb_weekly_entries w where w.week_start=date '2026-12-14' and w.email=s.email)
 )
 select state || jsonb_build_object('registered',(state->>'registered')::bigint+n,'available',(state->>'available')::bigint+n)
 from base cross join extra;
$$;

create function public.ftb_weekly_natal_draw(p_request uuid,p_now timestamptz default clock_timestamp())
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if (p_now at time zone 'America/Belem')::date = date '2026-12-18' then
  perform pg_advisory_xact_lock(20261207,date '2026-12-14' - date '2000-01-01');
  insert into public.ftb_weekly_entries(week_start,ticket,name,email)
  select date '2026-12-14',
    (select coalesce(max(ticket),0) from public.ftb_weekly_entries where week_start=date '2026-12-14')
      + row_number() over(order by s.registered_at,s.id),
    s.name,s.email
  from public.ftb_special_entries s
  where s.event_slug='natal-2026'
    and not exists (select 1 from public.ftb_weekly_entries w where w.week_start=date '2026-12-14' and w.email=s.email);
 end if;
 return public.ftb_weekly_draw(p_request,p_now);
end;
$$;

revoke all on function public.ftb_weekly_natal_state(timestamptz),public.ftb_weekly_natal_draw(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.ftb_weekly_natal_state(timestamptz),public.ftb_weekly_natal_draw(uuid,timestamptz) to service_role;

