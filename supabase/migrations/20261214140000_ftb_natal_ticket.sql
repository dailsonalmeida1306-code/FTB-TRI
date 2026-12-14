create function public.ftb_special_register_ticket(p_event text,p_name text,p_email text,p_now timestamptz default clock_timestamp())
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 outcome text;
 number integer;
 local_day date := (p_now at time zone 'America/Belem')::date;
 email_key text := lower(btrim(p_email));
begin
 outcome := public.ftb_special_register(p_event,p_name,email_key);
 if outcome in ('registered','duplicate') and p_event='natal-2026'
    and local_day between date '2026-12-14' and date '2026-12-18' then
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
revoke all on function public.ftb_special_register_ticket(text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.ftb_special_register_ticket(text,text,text,timestamptz) to service_role;
