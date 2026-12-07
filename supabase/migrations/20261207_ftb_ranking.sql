create table public.ftb_rank_trainings (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.ftb_events(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 120),
 opens_at timestamptz not null,
 closes_at timestamptz,
 is_open boolean not null default false,
 check (closes_at is null or closes_at > opens_at)
);

create table public.ftb_rank_entries (
 id uuid primary key default gen_random_uuid(),
 training_id uuid not null references public.ftb_rank_trainings(id) on delete cascade,
 athlete_id uuid not null references public.ftb_participants(id) on delete cascade,
 athlete_name text not null,
 distance_m integer not null check (distance_m between 1 and 300000),
 duration_s integer not null check (duration_s between 1 and 172800),
 pace_s integer not null check (pace_s between 1 and 36000),
 evidence text not null check (length(evidence) between 4 and 1400000),
 status text not null default 'pending' check (status in ('pending','approved','rejected')),
 revision integer not null default 1,
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 reviewer_id uuid,
 unique(training_id,athlete_id)
);

alter table public.ftb_rank_trainings enable row level security;
alter table public.ftb_rank_entries enable row level security;
revoke all on public.ftb_rank_trainings, public.ftb_rank_entries from public, anon, authenticated;
grant select, insert, update, delete on public.ftb_rank_trainings, public.ftb_rank_entries to service_role;
create index ftb_rank_entries_order on public.ftb_rank_entries(training_id,status,distance_m desc,duration_s,created_at,id);
create index ftb_rank_trainings_event on public.ftb_rank_trainings(event_id,opens_at desc);
create index ftb_rank_entries_athlete on public.ftb_rank_entries(athlete_id);

create function public.ftb_rank_submit(
 p_training uuid, p_athlete uuid, p_distance integer, p_duration integer, p_pace integer, p_evidence text
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
 selected_training public.ftb_rank_trainings;
 registered_name text;
 result uuid;
begin
 select * into selected_training from public.ftb_rank_trainings where id = p_training for share;
 if not found or not selected_training.is_open or selected_training.opens_at > now()
    or selected_training.closes_at <= now() then
  raise exception 'training_closed';
 end if;
 select btrim(name) into registered_name from public.ftb_participants
  where id = p_athlete and event_id = selected_training.event_id;
 if not found then raise exception 'registration_required'; end if;
 insert into public.ftb_rank_entries as e
  (training_id,athlete_id,athlete_name,distance_m,duration_s,pace_s,evidence)
 values (p_training,p_athlete,registered_name,p_distance,p_duration,p_pace,p_evidence)
 on conflict (training_id,athlete_id) do update set
  distance_m = excluded.distance_m, duration_s = excluded.duration_s, pace_s = excluded.pace_s,
  evidence = excluded.evidence, athlete_name = excluded.athlete_name, created_at = now(),
  revision = e.revision + 1, status = 'pending', reviewed_at = null, reviewer_id = null
 where e.status <> 'approved'
 returning id into result;
 if result is null then raise exception 'already_approved'; end if;
 return result;
end;
$$;

revoke all on function public.ftb_rank_submit(uuid,uuid,integer,integer,integer,text) from public, anon, authenticated;
grant execute on function public.ftb_rank_submit(uuid,uuid,integer,integer,integer,text) to service_role;
