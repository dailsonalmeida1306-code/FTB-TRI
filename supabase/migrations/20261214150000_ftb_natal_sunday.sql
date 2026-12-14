create or replace function public.ftb_weekly_state(p_admin boolean default false,p_now timestamptz default clock_timestamp())
returns jsonb language sql stable security invoker set search_path='' as $$
 with local_clock as (
  select date_trunc('week',p_now at time zone 'America/Belem')::date as week,
    extract(isodow from p_now at time zone 'America/Belem') as day
 ), visible as (
  select t.* from public.ftb_weekly_entries t cross join local_clock c
   where t.week_start=c.week and (c.day in (4,5) or (c.week=date '2026-12-14' and c.day=7))
 )
 select jsonb_build_object('server_time',p_now,'registration_open',c.day=4,'draw_open',((c.week <> date '2026-12-14' and c.day = 5) or (c.week = date '2026-12-14' and c.day = 7)),
  'draw',(select jsonb_build_object('id',draw_id,'starts_at',starts_at) from visible
   where starts_at is not null order by starts_at desc limit 1),
  'winner',(select jsonb_build_object('id',draw_id,'ticket',ticket,'name',name) from visible
   where starts_at + interval '5 seconds' <= p_now order by starts_at desc limit 1))
  || case when p_admin then jsonb_build_object(
   'registered',(select count(*) from visible),
   'available',(select count(*) from visible where draw_id is null)) else '{}'::jsonb end
 from local_clock c;
$$;

create or replace function public.ftb_weekly_draw(p_request uuid,p_now timestamptz default clock_timestamp())
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 instant timestamp := p_now at time zone 'America/Belem';
 week date := date_trunc('week',instant)::date;
 chosen integer;
begin
 if not ((week <> date '2026-12-14' and extract(isodow from instant) = 5) or (week = date '2026-12-14' and extract(isodow from instant) = 7)) then raise exception 'draw_closed'; end if;
 perform pg_advisory_xact_lock(20261207,week - date '2000-01-01');
 if exists(select 1 from public.ftb_weekly_entries where week_start=week and draw_id=p_request) then
  return public.ftb_weekly_state(true,p_now);
 end if;
 if exists(select 1 from public.ftb_weekly_entries where week_start=week and starts_at + interval '5 seconds' > p_now) then
  raise exception 'draw_running';
 end if;
 select ticket into chosen from public.ftb_weekly_entries
 where week_start=week and draw_id is null order by gen_random_uuid() limit 1;
 if not found then raise exception 'no_participants'; end if;
 update public.ftb_weekly_entries set draw_id=p_request,starts_at=p_now+interval '1 second'
 where week_start=week and ticket=chosen;
 return public.ftb_weekly_state(true,p_now);
end;
$$;

create or replace function public.ftb_weekly_cleanup(p_now timestamptz default clock_timestamp())
returns void language sql security invoker set search_path='' as $$
 delete from public.ftb_weekly_entries where week_start+case when week_start=date '2026-12-14' then 7 else 5 end <= (p_now at time zone 'America/Belem')::date;
$$;

create or replace function public.ftb_weekly_natal_state(p_now timestamptz default clock_timestamp())
returns jsonb language sql stable security invoker set search_path='' as $$
 with base as (select public.ftb_weekly_state(true,p_now) as state),
 extra as (
  select count(*) as n from public.ftb_special_entries s
  where s.event_slug='natal-2026'
    and (p_now at time zone 'America/Belem')::date in (date '2026-12-17',date '2026-12-18',date '2026-12-19',date '2026-12-20')
    and not exists (select 1 from public.ftb_weekly_entries w where w.week_start=date '2026-12-14' and w.email=s.email)
 )
 select state || jsonb_build_object('registered',(state->>'registered')::bigint+n,'available',(state->>'available')::bigint+n)
 from base cross join extra;
$$;

create or replace function public.ftb_weekly_natal_draw(p_request uuid,p_now timestamptz default clock_timestamp())
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if (p_now at time zone 'America/Belem')::date = date '2026-12-20' then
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

create or replace function public.ftb_special_register_ticket(p_event text,p_name text,p_email text,p_now timestamptz default clock_timestamp())
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 outcome text;
 number integer;
 local_day date := (p_now at time zone 'America/Belem')::date;
 email_key text := lower(btrim(p_email));
begin
 outcome := public.ftb_special_register(p_event,p_name,email_key);
 if outcome in ('registered','duplicate') and p_event='natal-2026'
    and local_day between date '2026-12-14' and date '2026-12-20' then
  perform pg_advisory_xact_lock(20261207,date '2026-12-14' - date '2000-01-01');
  select ticket into number from public.ftb_weekly_entries
   where week_start=date '2026-12-14' and email=email_key;
  if not found then
   select coalesce(max(ticket),0)+1 into number from public.ftb_weekly_entries where week_start=date '2026-12-14';
   insert into public.ftb_weekly_entries(week_start,ticket,name,email)
    select date '2026-12-14',number,name,email from public.ftb_special_entries
    where event_slug=p_event and email=email_key;
  end if;
 end if;
 return jsonb_build_object('outcome',outcome,'ticket',number,'server_time',p_now);
end;
$$;
