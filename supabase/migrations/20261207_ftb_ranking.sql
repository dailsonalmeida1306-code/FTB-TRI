create table public.ftb_rank_trainings (
 id uuid primary key default gen_random_uuid(),
 title text not null check (char_length(title) between 1 and 120),
 opens_at timestamptz not null default now(),
 closes_at timestamptz,
 is_open boolean not null default false,
 check (closes_at is null or closes_at > opens_at)
);
create table public.ftb_rank_entries (
 id uuid primary key default gen_random_uuid(),
 training_id uuid not null references public.ftb_rank_trainings(id),
 athlete_id uuid not null references auth.users(id),
 athlete_name text not null,
 distance_m integer not null check (distance_m between 1 and 300000),
 duration_s integer not null check (duration_s between 1 and 172800),
 evidence_path text not null,
 status text not null default 'pending' check (status in ('pending','approved','rejected')),
 created_at timestamptz not null default now(),
 reviewed_at timestamptz,
 unique(training_id,athlete_id)
);
alter table public.ftb_rank_trainings enable row level security;
alter table public.ftb_rank_entries enable row level security;
revoke all on public.ftb_rank_trainings, public.ftb_rank_entries from anon, authenticated;
grant select, insert, update, delete on public.ftb_rank_trainings, public.ftb_rank_entries to service_role;
create index ftb_rank_entries_order on public.ftb_rank_entries(training_id,status,distance_m desc,duration_s asc);
