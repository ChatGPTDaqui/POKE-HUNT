-- Temporadas do PvP ranqueado e molduras desbloqueáveis (public).
-- Gerada por scripts/gerar-migration-temporada-pvp.mjs; não editar à mão.
begin;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
alter table public.pvp_rank add column if not exists moldura_equipada text;

create table if not exists public.pvp_temporada_pico (
  user_id uuid not null references public.players(user_id) on delete cascade,
  temporada text not null,
  melhor_indice int not null default 0,
  primary key (user_id, temporada)
);
alter table public.pvp_temporada_pico enable row level security;
drop policy if exists "pvp_temporada_pico leitura do dono" on public.pvp_temporada_pico;
create policy "pvp_temporada_pico leitura do dono" on public.pvp_temporada_pico
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.pvp_temporada_pico to authenticated;

create table if not exists public.pvp_moldura (
  user_id uuid not null references public.players(user_id) on delete cascade,
  moldura text not null,
  temporada text not null,
  obtida_em timestamptz not null default now(),
  primary key (user_id, moldura)
);
alter table public.pvp_moldura enable row level security;
drop policy if exists "pvp_moldura leitura do dono" on public.pvp_moldura;
create policy "pvp_moldura leitura do dono" on public.pvp_moldura
  for select to authenticated using (user_id = (select auth.uid()));
grant select on public.pvp_moldura to authenticated;

-- Uma linha só: a última temporada já virada. Sem política: só as funções lêem.
create table if not exists public.pvp_temporada_estado (
  id boolean primary key default true check (id),
  temporada text not null
);
alter table public.pvp_temporada_estado enable row level security;

-- ---------------------------------------------------------------------------
-- Funções de apoio
-- ---------------------------------------------------------------------------
create or replace function public._temporada_pvp(p_quando timestamptz default now())
returns text
language sql
stable
set search_path = public
as $$ select to_char(p_quando at time zone 'America/Sao_Paulo', 'YYYY-MM') $$;

create or replace function public._indice_divisao_pvp(p_divisao text)
returns int
language sql
immutable
set search_path = public
as $$ select coalesce(array_position(array['bronze_1', 'bronze_2', 'bronze_3', 'prata_1', 'prata_2', 'prata_3', 'ouro_1', 'ouro_2', 'ouro_3', 'platina_1', 'platina_2', 'platina_3', 'diamante_1', 'diamante_2', 'diamante_3', 'mestre']::text[], p_divisao), 1) - 1 $$;

insert into public.pvp_temporada_estado (id, temporada)
values (true, public._temporada_pvp())
on conflict (id) do nothing;

-- Pico da temporada + molduras das ligas alcançadas, a cada mudança de divisão.
create or replace function public._pvp_rank_registrar_pico()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_t text := public._temporada_pvp();
  v_i int := public._indice_divisao_pvp(new.divisao);
begin
  insert into public.pvp_temporada_pico as p (user_id, temporada, melhor_indice)
  values (new.user_id, v_t, v_i)
  on conflict (user_id, temporada)
  do update set melhor_indice = greatest(p.melhor_indice, excluded.melhor_indice);

  insert into public.pvp_moldura (user_id, moldura, temporada)
  select new.user_id, l.moldura, v_t
    from (values ('prata', 3), ('ouro', 6), ('platina', 9), ('diamante', 12), ('mestre', 15)) as l(moldura, minimo)
   where v_i >= l.minimo
  on conflict (user_id, moldura) do nothing;

  return null;
end
$$;

drop trigger if exists pvp_rank_registrar_pico on public.pvp_rank;
create trigger pvp_rank_registrar_pico
  after insert or update of divisao on public.pvp_rank
  for each row execute function public._pvp_rank_registrar_pico();

-- Quem já tem rank entra com o pico e as molduras da divisão de hoje.
insert into public.pvp_temporada_pico as p (user_id, temporada, melhor_indice)
select r.user_id, public._temporada_pvp(), public._indice_divisao_pvp(r.divisao)
  from public.pvp_rank r
on conflict (user_id, temporada)
do update set melhor_indice = greatest(p.melhor_indice, excluded.melhor_indice);

insert into public.pvp_moldura (user_id, moldura, temporada)
select r.user_id, l.moldura, public._temporada_pvp()
  from public.pvp_rank r
  join (values ('prata', 3), ('ouro', 6), ('platina', 9), ('diamante', 12), ('mestre', 15)) as l(moldura, minimo)
    on public._indice_divisao_pvp(r.divisao) >= l.minimo
on conflict (user_id, moldura) do nothing;

-- ---------------------------------------------------------------------------
-- Virada de temporada (cron; idempotente)
-- ---------------------------------------------------------------------------
create or replace function public.virar_temporada_pvp()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_atual text := public._temporada_pvp();
  v_ultima text;
  v_n int := 0;
begin
  select temporada into v_ultima from public.pvp_temporada_estado where id for update;
  if v_ultima = v_atual then
    return jsonb_build_object('virou', false, 'temporada', v_atual);
  end if;

  update public.pvp_rank
     set divisao = (array['bronze_1', 'bronze_2', 'bronze_3', 'prata_1', 'prata_2', 'prata_3', 'ouro_1', 'ouro_2', 'ouro_3', 'platina_1', 'platina_2', 'platina_3', 'diamante_1', 'diamante_2', 'diamante_3', 'mestre']::text[])[public._indice_divisao_pvp(divisao) - 3 + 1],
         pdl = 0
   where public._indice_divisao_pvp(divisao) >= 3;
  get diagnostics v_n = row_count;

  update public.pvp_temporada_estado set temporada = v_atual where id;
  return jsonb_build_object('virou', true, 'temporada', v_atual, 'rebaixados', v_n);
end
$$;

-- ---------------------------------------------------------------------------
-- RPCs do cliente
-- ---------------------------------------------------------------------------
create or replace function public.minha_temporada_pvp()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eu uuid := auth.uid();
  v_t text;
  v_r public.pvp_rank;
begin
  if v_eu is null then raise exception 'sem sessao autenticada'; end if;
  if (select temporada from public.pvp_temporada_estado where id) is distinct from public._temporada_pvp() then
    perform public.virar_temporada_pvp();
  end if;
  v_r := public.pvp_garantir_rank(v_eu);
  v_t := public._temporada_pvp();

  return jsonb_build_object(
    'temporada', v_t,
    'termina_em', (date_trunc('month', now() at time zone 'America/Sao_Paulo') + interval '1 month') at time zone 'America/Sao_Paulo',
    'pico', (array['bronze_1', 'bronze_2', 'bronze_3', 'prata_1', 'prata_2', 'prata_3', 'ouro_1', 'ouro_2', 'ouro_3', 'platina_1', 'platina_2', 'platina_3', 'diamante_1', 'diamante_2', 'diamante_3', 'mestre']::text[])[coalesce((select melhor_indice from public.pvp_temporada_pico where user_id = v_eu and temporada = v_t), public._indice_divisao_pvp(v_r.divisao)) + 1],
    'molduras', coalesce((select jsonb_agg(m.moldura order by m.obtida_em) from public.pvp_moldura m where m.user_id = v_eu), '[]'::jsonb),
    'equipada', v_r.moldura_equipada
  );
end
$$;

-- null volta para a moldura automática (a da liga atual).
create or replace function public.equipar_moldura_pvp(p_moldura text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eu uuid := auth.uid();
begin
  if v_eu is null then raise exception 'sem sessao autenticada'; end if;
  if p_moldura is not null and not exists (
    select 1 from public.pvp_moldura where user_id = v_eu and moldura = p_moldura
  ) then
    raise exception 'Moldura ainda bloqueada.';
  end if;
  perform public.pvp_garantir_rank(v_eu);
  update public.pvp_rank set moldura_equipada = p_moldura where user_id = v_eu;
  return p_moldura;
end
$$;

revoke execute on function public._pvp_rank_registrar_pico() from public, anon, authenticated;
revoke execute on function public.virar_temporada_pvp() from public, anon, authenticated;
revoke execute on function public.minha_temporada_pvp() from anon;
revoke execute on function public.equipar_moldura_pvp(text) from anon;
grant execute on function public.minha_temporada_pvp() to authenticated;
grant execute on function public.equipar_moldura_pvp(text) to authenticated;

-- Nome com o schema: cron.job é um por banco e public/dev agendam cada um o seu.
-- Condicionado ao pg_cron: o banco descartável do check do CI não tem a extensão.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'pvp-temporada-public') then
      perform cron.unschedule('pvp-temporada-public');
    end if;
    perform cron.schedule('pvp-temporada-public', '5 3 1 * *', 'select public.virar_temporada_pvp();');
  end if;
end
$$;

commit;
