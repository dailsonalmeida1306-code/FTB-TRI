create table public.ftb_special_events (
 slug text primary key,
 title text not null,
 starts_at timestamptz not null,
 registration_open boolean not null default false
);
create table public.ftb_special_entries (
 id uuid primary key default gen_random_uuid(),
 event_slug text not null references public.ftb_special_events(slug),
 name text not null check (char_length(btrim(name)) between 2 and 120),
 email text not null check (email = lower(btrim(email)) and char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 registered_at timestamptz not null default now(),
 attended_at timestamptz,
 unique(event_slug,email)
);
create index ftb_special_entries_order on public.ftb_special_entries(event_slug,registered_at,id);
alter table public.ftb_special_events enable row level security;
alter table public.ftb_special_entries enable row level security;
revoke all on public.ftb_special_events,public.ftb_special_entries from public,anon,authenticated;
grant select,update on public.ftb_special_events to service_role;
grant select,insert,update on public.ftb_special_entries to service_role;

insert into public.ftb_special_events values ('natal-2026','Treinão de Natal FTB TRI','2026-12-20T06:00:00-03:00',true);

create function public.ftb_special_register(p_event text,p_name text,p_email text)
returns text language plpgsql security invoker set search_path='' as $$
declare
 opened boolean;
 normalized text := lower(btrim(p_email));
begin
 select registration_open into opened from public.ftb_special_events where slug=p_event for share;
 if exists(select 1 from public.ftb_special_entries where event_slug=p_event and email=normalized) then
  return 'duplicate';
 end if;
 if opened is distinct from true then return 'closed'; end if;
 insert into public.ftb_special_entries(event_slug,name,email)
 values(p_event,btrim(p_name),normalized) on conflict(event_slug,email) do nothing;
 if not found then return 'duplicate'; end if;
 return 'registered';
end;
$$;

revoke all on function public.ftb_special_register(text,text,text) from public,anon,authenticated;
grant execute on function public.ftb_special_register(text,text,text) to service_role;
