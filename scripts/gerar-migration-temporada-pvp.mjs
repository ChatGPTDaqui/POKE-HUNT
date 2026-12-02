// Gera a migration das temporadas do PvP ranqueado (public + dev).
// Uso: node scripts/gerar-migration-temporada-pvp.mjs [AAAAMMDDhhmmss]
// Uma migration APLICADA nunca é reescrita: mudança nova vira outra migration.
//
// Desenho (02/12/2026):
// - Temporada = mês do calendário de Brasília ('AAAA-MM').
// - Gatilho em pvp_rank: toda mudança de divisão atualiza o pico da temporada
//   e libera as molduras das ligas alcançadas (Prata, Ouro, Platina, Diamante,
//   Mestre). A edge function do PvP não muda: ela continua só gravando o rank.
// - Virada por pg_cron no dia 1 às 00:05 de Brasília: cada jogador desce uma
//   liga (ouro_2 → prata_2, Mestre → Diamante I) com PDL zerado. O MMR, que
//   pareia os duelos, não muda. Molduras ficam para sempre.
// - minha_temporada_pvp() também vira a temporada se o cron atrasar.
import { writeFileSync } from 'node:fs'

const [carimbo = '20261202180000'] = process.argv.slice(2)

const ESCADA = [
  'bronze_1', 'bronze_2', 'bronze_3', 'prata_1', 'prata_2', 'prata_3',
  'ouro_1', 'ouro_2', 'ouro_3', 'platina_1', 'platina_2', 'platina_3',
  'diamante_1', 'diamante_2', 'diamante_3', 'mestre',
]
const escada = `array[${ESCADA.map((d) => `'${d}'`).join(', ')}]::text[]`

const sql = (S, cab) => `${cab}
begin;

-- ---------------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------------
alter table ${S}.pvp_rank add column if not exists moldura_equipada text;

create table if not exists ${S}.pvp_temporada_pico (
  user_id uuid not null references ${S}.players(user_id) on delete cascade,
  temporada text not null,
  melhor_indice int not null default 0,
  primary key (user_id, temporada)
);
alter table ${S}.pvp_temporada_pico enable row level security;
drop policy if exists "pvp_temporada_pico leitura do dono" on ${S}.pvp_temporada_pico;
create policy "pvp_temporada_pico leitura do dono" on ${S}.pvp_temporada_pico
  for select to authenticated using (user_id = (select auth.uid()));
grant select on ${S}.pvp_temporada_pico to authenticated;

create table if not exists ${S}.pvp_moldura (
  user_id uuid not null references ${S}.players(user_id) on delete cascade,
  moldura text not null,
  temporada text not null,
  obtida_em timestamptz not null default now(),
  primary key (user_id, moldura)
);
alter table ${S}.pvp_moldura enable row level security;
drop policy if exists "pvp_moldura leitura do dono" on ${S}.pvp_moldura;
create policy "pvp_moldura leitura do dono" on ${S}.pvp_moldura
  for select to authenticated using (user_id = (select auth.uid()));
grant select on ${S}.pvp_moldura to authenticated;

-- Uma linha só: a última temporada já virada. Sem política: só as funções lêem.
create table if not exists ${S}.pvp_temporada_estado (
  id boolean primary key default true check (id),
  temporada text not null
);
alter table ${S}.pvp_temporada_estado enable row level security;

-- ---------------------------------------------------------------------------
-- Funções de apoio
-- ---------------------------------------------------------------------------
create or replace function ${S}._temporada_pvp(p_quando timestamptz default now())
returns text
language sql
stable
set search_path = ${S}
as $$ select to_char(p_quando at time zone 'America/Sao_Paulo', 'YYYY-MM') $$;

create or replace function ${S}._indice_divisao_pvp(p_divisao text)
returns int
language sql
immutable
set search_path = ${S}
as $$ select coalesce(array_position(${escada}, p_divisao), 1) - 1 $$;

insert into ${S}.pvp_temporada_estado (id, temporada)
values (true, ${S}._temporada_pvp())
on conflict (id) do nothing;

-- Pico da temporada + molduras das ligas alcançadas, a cada mudança de divisão.
create or replace function ${S}._pvp_rank_registrar_pico()
returns trigger
language plpgsql
security definer
set search_path = ${S}
as $$
declare
  v_t text := ${S}._temporada_pvp();
  v_i int := ${S}._indice_divisao_pvp(new.divisao);
begin
  insert into ${S}.pvp_temporada_pico as p (user_id, temporada, melhor_indice)
  values (new.user_id, v_t, v_i)
  on conflict (user_id, temporada)
  do update set melhor_indice = greatest(p.melhor_indice, excluded.melhor_indice);

  insert into ${S}.pvp_moldura (user_id, moldura, temporada)
  select new.user_id, l.moldura, v_t
    from (values ('prata', 3), ('ouro', 6), ('platina', 9), ('diamante', 12), ('mestre', 15)) as l(moldura, minimo)
   where v_i >= l.minimo
  on conflict (user_id, moldura) do nothing;

  return null;
end
$$;

drop trigger if exists pvp_rank_registrar_pico on ${S}.pvp_rank;
create trigger pvp_rank_registrar_pico
  after insert or update of divisao on ${S}.pvp_rank
  for each row execute function ${S}._pvp_rank_registrar_pico();

-- Quem já tem rank entra com o pico e as molduras da divisão de hoje.
insert into ${S}.pvp_temporada_pico as p (user_id, temporada, melhor_indice)
select r.user_id, ${S}._temporada_pvp(), ${S}._indice_divisao_pvp(r.divisao)
  from ${S}.pvp_rank r
on conflict (user_id, temporada)
do update set melhor_indice = greatest(p.melhor_indice, excluded.melhor_indice);

insert into ${S}.pvp_moldura (user_id, moldura, temporada)
select r.user_id, l.moldura, ${S}._temporada_pvp()
  from ${S}.pvp_rank r
  join (values ('prata', 3), ('ouro', 6), ('platina', 9), ('diamante', 12), ('mestre', 15)) as l(moldura, minimo)
    on ${S}._indice_divisao_pvp(r.divisao) >= l.minimo
on conflict (user_id, moldura) do nothing;

-- ---------------------------------------------------------------------------
-- Virada de temporada (cron; idempotente)
-- ---------------------------------------------------------------------------
create or replace function ${S}.virar_temporada_pvp()
returns jsonb
language plpgsql
security definer
set search_path = ${S}
as $$
declare
  v_atual text := ${S}._temporada_pvp();
  v_ultima text;
  v_n int := 0;
begin
  select temporada into v_ultima from ${S}.pvp_temporada_estado where id for update;
  if v_ultima = v_atual then
    return jsonb_build_object('virou', false, 'temporada', v_atual);
  end if;

  update ${S}.pvp_rank
     set divisao = (${escada})[${S}._indice_divisao_pvp(divisao) - 3 + 1],
         pdl = 0
   where ${S}._indice_divisao_pvp(divisao) >= 3;
  get diagnostics v_n = row_count;

  update ${S}.pvp_temporada_estado set temporada = v_atual where id;
  return jsonb_build_object('virou', true, 'temporada', v_atual, 'rebaixados', v_n);
end
$$;

-- ---------------------------------------------------------------------------
-- RPCs do cliente
-- ---------------------------------------------------------------------------
create or replace function ${S}.minha_temporada_pvp()
returns jsonb
language plpgsql
security definer
set search_path = ${S}
as $$
declare
  v_eu uuid := auth.uid();
  v_t text;
  v_r ${S}.pvp_rank;
begin
  if v_eu is null then raise exception 'sem sessao autenticada'; end if;
  if (select temporada from ${S}.pvp_temporada_estado where id) is distinct from ${S}._temporada_pvp() then
    perform ${S}.virar_temporada_pvp();
  end if;
  v_r := ${S}.pvp_garantir_rank(v_eu);
  v_t := ${S}._temporada_pvp();

  return jsonb_build_object(
    'temporada', v_t,
    'termina_em', (date_trunc('month', now() at time zone 'America/Sao_Paulo') + interval '1 month') at time zone 'America/Sao_Paulo',
    'pico', (${escada})[coalesce((select melhor_indice from ${S}.pvp_temporada_pico where user_id = v_eu and temporada = v_t), ${S}._indice_divisao_pvp(v_r.divisao)) + 1],
    'molduras', coalesce((select jsonb_agg(m.moldura order by m.obtida_em) from ${S}.pvp_moldura m where m.user_id = v_eu), '[]'::jsonb),
    'equipada', v_r.moldura_equipada
  );
end
$$;

-- null volta para a moldura automática (a da liga atual).
create or replace function ${S}.equipar_moldura_pvp(p_moldura text)
returns text
language plpgsql
security definer
set search_path = ${S}
as $$
declare
  v_eu uuid := auth.uid();
begin
  if v_eu is null then raise exception 'sem sessao autenticada'; end if;
  if p_moldura is not null and not exists (
    select 1 from ${S}.pvp_moldura where user_id = v_eu and moldura = p_moldura
  ) then
    raise exception 'Moldura ainda bloqueada.';
  end if;
  perform ${S}.pvp_garantir_rank(v_eu);
  update ${S}.pvp_rank set moldura_equipada = p_moldura where user_id = v_eu;
  return p_moldura;
end
$$;

revoke execute on function ${S}._pvp_rank_registrar_pico() from public, anon, authenticated;
revoke execute on function ${S}.virar_temporada_pvp() from public, anon, authenticated;
revoke execute on function ${S}.minha_temporada_pvp() from anon;
revoke execute on function ${S}.equipar_moldura_pvp(text) from anon;
grant execute on function ${S}.minha_temporada_pvp() to authenticated;
grant execute on function ${S}.equipar_moldura_pvp(text) to authenticated;

-- Nome com o schema: cron.job é um por banco e public/dev agendam cada um o seu.
-- Condicionado ao pg_cron: o banco descartável do check do CI não tem a extensão.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'pvp-temporada-${S}') then
      perform cron.unschedule('pvp-temporada-${S}');
    end if;
    perform cron.schedule('pvp-temporada-${S}', '5 3 1 * *', 'select ${S}.virar_temporada_pvp();');
  end if;
end
$$;

commit;
`

const cab = (S) => `-- Temporadas do PvP ranqueado e molduras desbloqueáveis (${S}).
-- Gerada por scripts/gerar-migration-temporada-pvp.mjs; não editar à mão.`

writeFileSync(`supabase/migrations/${carimbo}_pvp_temporadas_public.sql`, sql('public', cab('public')))
const dev = String(BigInt(carimbo) + 1n)
writeFileSync(`supabase/migrations/${dev}_pvp_temporadas_dev.sql`, sql('dev', cab('dev')))
console.log('ok', carimbo, dev)
