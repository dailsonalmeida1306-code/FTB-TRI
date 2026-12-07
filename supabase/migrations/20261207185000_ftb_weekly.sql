create table public.ftb_weekly_entries (
 week_start date not null,
 ticket integer not null check (ticket > 0),
 name text not null check (char_length(btrim(name)) between 2 and 80),
 email text not null check (char_length(email) <= 254),
 draw_id uuid unique,
 starts_at timestamptz,
 primary key (week_start, ticket),
 unique (week_start, email),
 check ((draw_id is null) = (starts_at is null))
);
alter table public.ftb_weekly_entries enable row level security;
revoke all on public.ftb_weekly_entries from public, anon, authenticated;
grant select,insert,update,delete on public.ftb_weekly_entries to service_role;
create index ftb_weekly_draws on public.ftb_weekly_entries(week_start,starts_at desc) where starts_at is not null;

create function public.ftb_weekly_state(p_admin boolean default false,p_now timestamptz default clock_timestamp())
returns jsonb language sql stable security invoker set search_path='' as $$
 with local_clock as (
  select date_trunc('week',p_now at time zone 'America/Belem')::date as week,
    extract(isodow from p_now at time zone 'America/Belem') as day
 ), visible as (
  select t.* from public.ftb_weekly_entries t cross join local_clock c
   where t.week_start=c.week and c.day in (4,5)
 )
 select jsonb_build_object('server_time',p_now,'registration_open',c.day=4,'draw_open',c.day=5,
  'draw',(select jsonb_build_object('id',draw_id,'starts_at',starts_at) from visible
   where starts_at is not null order by starts_at desc limit 1),
  'winner',(select jsonb_build_object('id',draw_id,'ticket',ticket,'name',name) from visible
   where starts_at + interval '5 seconds' <= p_now order by starts_at desc limit 1))
  || case when p_admin then jsonb_build_object(
   'registered',(select count(*) from visible),
   'available',(select count(*) from visible where draw_id is null)) else '{}'::jsonb end
 from local_clock c;
$$;

create function public.ftb_weekly_register(p_name text,p_email text,p_now timestamptz default clock_timestamp())
returns integer language plpgsql security invoker set search_path='' as $$
declare
 instant timestamp := p_now at time zone 'America/Belem';
 week date := date_trunc('week',instant)::date;
 number integer;
begin
 if extract(isodow from instant) <> 4 then raise exception 'registration_closed'; end if;
 perform pg_advisory_xact_lock(20261207,week - date '2000-01-01');
 select coalesce(max(ticket),0)+1 into number from public.ftb_weekly_entries where week_start=week;
 insert into public.ftb_weekly_entries(week_start,ticket,name,email)
 values(week,number,btrim(p_name),lower(btrim(p_email)));
 return number;
end;
$$;

create function public.ftb_weekly_draw(p_request uuid,p_now timestamptz default clock_timestamp())
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 instant timestamp := p_now at time zone 'America/Belem';
 week date := date_trunc('week',instant)::date;
 chosen integer;
begin
 if extract(isodow from instant) <> 5 then raise exception 'draw_closed'; end if;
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

create function public.ftb_weekly_cleanup(p_now timestamptz default clock_timestamp())
returns void language sql security invoker set search_path='' as $$
 delete from public.ftb_weekly_entries where week_start+5 <= (p_now at time zone 'America/Belem')::date;
$$;

revoke all on function public.ftb_weekly_state(boolean,timestamptz),public.ftb_weekly_register(text,text,timestamptz),
 public.ftb_weekly_draw(uuid,timestamptz),public.ftb_weekly_cleanup(timestamptz) from public,anon,authenticated;
grant execute on function public.ftb_weekly_state(boolean,timestamptz),public.ftb_weekly_register(text,text,timestamptz),
 public.ftb_weekly_draw(uuid,timestamptz),public.ftb_weekly_cleanup(timestamptz) to service_role;
