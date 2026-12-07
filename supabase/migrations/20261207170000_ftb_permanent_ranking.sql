create table public.ftb_rank_activities (
 id uuid primary key default gen_random_uuid(),
 athlete_key text not null,
 athlete_name text not null,
 activity_date date,
 distance_m integer not null check (distance_m between 1 and 300000),
 duration_s integer not null check (duration_s between 1 and 172800),
 pace_s integer not null check (pace_s between 1 and 36000),
 evidence text not null check (length(evidence) between 4 and 1400000),
 source text not null check (source in ('ocr','manual','legacy')),
 legacy_status text check (legacy_status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 updated_by uuid,
 deleted_at timestamptz,
 revision integer not null default 1,
 check (source = 'legacy' or activity_date is not null)
);

alter table public.ftb_rank_activities enable row level security;
revoke all on public.ftb_rank_activities from public, anon, authenticated;
grant select,insert,update on public.ftb_rank_activities to service_role;

-- An old event result has no verified activity date. Preserve all originals and
-- count only previously approved results from that version of the module.
insert into public.ftb_rank_activities
 (id, athlete_key, athlete_name, distance_m, duration_s, pace_s, evidence, source, legacy_status, created_at, updated_at)
select e.id, lower(btrim(p.email)), e.athlete_name, e.distance_m, e.duration_s, e.pace_s, e.evidence,
 'legacy', e.status, e.created_at, coalesce(e.reviewed_at,e.created_at)
from public.ftb_rank_entries e join public.ftb_participants p on p.id=e.athlete_id;

create unique index ftb_rank_activities_print_active
 on public.ftb_rank_activities (sha256(decode(evidence,'base64')))
 where deleted_at is null and source <> 'legacy';

create unique index ftb_rank_activities_metrics_active
 on public.ftb_rank_activities (athlete_key,activity_date,distance_m,duration_s)
 where deleted_at is null and activity_date is not null and (legacy_status is null or legacy_status = 'approved');

create index ftb_rank_activities_history on public.ftb_rank_activities (created_at desc,id);
create index ftb_rank_activities_athlete on public.ftb_rank_activities (athlete_key);

create function public.ftb_rank_permanent_board(p_viewer text,p_offset integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
 with totals as (
  select athlete_key,sum(distance_m) as distance_m,min(created_at) as first_activity
  from public.ftb_rank_activities
  where deleted_at is null and (legacy_status is null or legacy_status = 'approved')
  group by athlete_key
 ), positions as (
  select athlete_key,distance_m,row_number() over (order by distance_m desc,first_activity,athlete_key) as position
  from totals
 ), formatted as (
  select position,distance_m,coalesce(athlete_key = p_viewer,false) as self,
   case when athlete_key = p_viewer then 'Você'
   else 'Atleta ' || lpad(position::text,greatest(2,length(position::text)),'0') end as label
  from positions
 )
 select jsonb_build_object(
  'rows',coalesce((select jsonb_agg(to_jsonb(page) order by position)
   from (select * from formatted order by position offset p_offset limit 50) page),'[]'::jsonb),
  'more',exists(select 1 from positions where position > p_offset + 50),
  'self',(select to_jsonb(formatted) from formatted where self)
 );
$$;

create function public.ftb_rank_admin_totals(p_offset integer)
returns jsonb language sql stable security invoker set search_path = '' as $$
 with totals as (
  select athlete_key,(array_agg(athlete_name order by created_at desc,id))[1] as athlete_name,
   sum(distance_m) as distance_m,count(*) as activities
  from public.ftb_rank_activities
  where deleted_at is null and (legacy_status is null or legacy_status = 'approved')
  group by athlete_key
 ), page as (
  select athlete_name,distance_m,activities from totals order by distance_m desc,athlete_key offset p_offset limit 50
 )
 select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(page) order by distance_m desc) from page),'[]'::jsonb),
 'more',(select count(*) from totals) > p_offset + 50,
 'distance_m',coalesce((select sum(distance_m) from totals),0),
 'activities',coalesce((select sum(activities) from totals),0));
$$;

revoke all on function public.ftb_rank_permanent_board(text,integer), public.ftb_rank_admin_totals(integer)
 from public, anon, authenticated;
grant execute on function public.ftb_rank_permanent_board(text,integer), public.ftb_rank_admin_totals(integer)
 to service_role;
