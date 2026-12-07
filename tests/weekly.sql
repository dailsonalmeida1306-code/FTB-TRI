begin;
set local role service_role;
do $$
declare
 thursday timestamptz := '2026-12-10T14:00Z';
 friday timestamptz := '2026-12-11T14:00Z';
 first_draw uuid := 'eed00000-0000-4000-8000-000000000001';
 second_draw uuid := 'eed00000-0000-4000-8000-000000000002';
 state jsonb;
begin
 if not (public.ftb_weekly_state(false,'2026-12-10T02:59:59Z')->>'registration_open')::boolean
    and (public.ftb_weekly_state(false,'2026-12-10T03:00:00Z')->>'registration_open')::boolean then null;
 else raise exception 'Fuso inválido'; end if;
 if public.ftb_weekly_register('Atleta fictício A','weekly-a@example.invalid',thursday) <> 1 or
    public.ftb_weekly_register('Atleta fictício B','weekly-b@example.invalid',thursday) <> 2 then
  raise exception 'Numeração semanal inválida';
 end if;
 begin
  perform public.ftb_weekly_register('Atleta duplicado',' WEEKLY-A@example.invalid ',thursday);
  raise exception 'Duplicidade aceita';
 exception when unique_violation then null;
 end;
 begin
  perform public.ftb_weekly_register('Cadastro sexta','weekly-c@example.invalid',friday);
  raise exception 'Cadastro de sexta aceito';
 exception when sqlstate 'P0001' then if sqlerrm <> 'registration_closed' then raise; end if;
 end;
 begin
  perform public.ftb_weekly_draw(first_draw,thursday);
  raise exception 'Sorteio fora da sexta aceito';
 exception when sqlstate 'P0001' then if sqlerrm <> 'draw_closed' then raise; end if;
 end;
 state := public.ftb_weekly_draw(first_draw,friday);
 if (state->>'available')::int <> 1 or public.ftb_weekly_state(false,friday)->'winner' <> 'null'::jsonb then
  raise exception 'Resultado publicado durante a animação';
 end if;
 if (public.ftb_weekly_draw(first_draw,friday)->>'available')::int <> 1 then
  raise exception 'Retentativa consumiu outro participante';
 end if;
 begin
  perform public.ftb_weekly_draw(second_draw,friday + interval '3 seconds');
  raise exception 'Sobreposição aceita';
 exception when sqlstate 'P0001' then if sqlerrm <> 'draw_running' then raise; end if;
 end;
 state := public.ftb_weekly_state(false,friday + interval '6 seconds');
 if state->'winner'->>'id' <> first_draw::text or state ? 'registered' or state::text like '%@%' then
  raise exception 'Falha na revelação ou privacidade';
 end if;
 state := public.ftb_weekly_draw(second_draw,friday + interval '6 seconds');
 if (state->>'available')::int <> 0 or state->'winner'->>'id' <> first_draw::text then
  raise exception 'Falha no segundo sorteio ou no último resultado';
 end if;
 if public.ftb_weekly_state(false,friday+interval '12 seconds')->'winner'->>'id' <> second_draw::text then
  raise exception 'Segundo sorteado não revelado';
 end if;
 perform public.ftb_weekly_cleanup('2026-12-12T02:59:59Z');
 if (select count(*) from public.ftb_weekly_entries) <> 2 then raise exception 'Limpeza antecipada'; end if;
 perform public.ftb_weekly_cleanup('2026-12-12T03:00:00Z');
 if exists(select 1 from public.ftb_weekly_entries) then raise exception 'Limpeza falhou'; end if;
end $$;
rollback;
