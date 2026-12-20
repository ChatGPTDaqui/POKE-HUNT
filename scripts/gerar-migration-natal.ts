// Gera as migrations do evento de Natal 2026 (item de sortear IVs de novo).
// Rodar: npx vite-node scripts/gerar-migration-natal.ts
import { writeFileSync } from 'node:fs'
import { ITENS_DE_EVENTO, PRECO_VENDA_EVENTO } from '../src/data/eventoDeNatal'
import { PRECO_VENDA_SEGURAVEL } from '../src/data/itensSeguraveis'

const q = (s: string) => `'${s.replaceAll("'", "''")}'`

function sql(s: 'public' | 'dev'): string {
  const linhas = Object.values(ITENS_DE_EVENTO).map((i) => `  (${q(i.id)}, ${q(i.name)}, 'evento', ${q(i.description)}, null)`)
  return `-- Evento de Natal 2026: a Estrela de Natal sorteia de novo os IVs de um POKE.
-- Gerado por scripts/gerar-migration-natal.ts.
--
-- O sorteio e do servidor e fica GRAVADO antes de o jogador ver: recarregar a
-- pagina mostra o mesmo resultado, e nao uma chance nova. Pedir outro sorteio com
-- um pendente devolve o pendente, sem gastar item. Aditiva.

alter table ${s}.items alter column sell_price set expression as (
  case when kind = 'tm' then 1000 when kind = 'stone' then 500 when kind = 'held' then ${PRECO_VENDA_SEGURAVEL}
  when kind = 'evento' then ${PRECO_VENDA_EVENTO}
  when kind in ('ball','potion','status_heal') then greatest(1, round(greatest(1, round(buy_price * 0.3)) * 0.5))
  else greatest(1, round(buy_price * 0.5)) end
);

-- buy_price null: comprar_item recusa.
insert into ${s}.items (id, name, kind, description, buy_price) values
${linhas.join(',\n')}
on conflict (id) do update set name = excluded.name, kind = excluded.kind, description = excluded.description, buy_price = null;

create table if not exists ${s}.iv_sorteio_pendente (
  poke_id uuid primary key references ${s}.pokemon_instances(id) on delete cascade,
  user_id uuid not null references ${s}.players(user_id) on delete cascade,
  iv_hp smallint not null check (iv_hp between 0 and 31),
  iv_atk_fis smallint not null check (iv_atk_fis between 0 and 31),
  iv_atk_esp smallint not null check (iv_atk_esp between 0 and 31),
  iv_def smallint not null check (iv_def between 0 and 31),
  iv_def_esp smallint not null check (iv_def_esp between 0 and 31),
  iv_speed smallint not null check (iv_speed between 0 and 31),
  created_at timestamptz not null default now()
);
create index if not exists iv_sorteio_pendente_user_idx on ${s}.iv_sorteio_pendente (user_id);
alter table ${s}.iv_sorteio_pendente enable row level security;
revoke all on ${s}.iv_sorteio_pendente from public, anon, authenticated;
grant select on ${s}.iv_sorteio_pendente to authenticated;
grant all on ${s}.iv_sorteio_pendente to service_role;
drop policy if exists "le o proprio sorteio" on ${s}.iv_sorteio_pendente;
create policy "le o proprio sorteio" on ${s}.iv_sorteio_pendente for select to authenticated
  using (user_id = (select auth.uid()));

-- Mesma regra de segurar_item: nao disputa a linha com um flush em andamento, e
-- a caca ja lutada e creditada antes de o POKE mudar.
create or replace function ${s}._exigir_caca_salva(p_user uuid) returns void
language plpgsql security definer set search_path = ${s}, pg_temp as $$
begin
  if exists (select 1 from ${s}.game_sessions where user_id = p_user
              and flushing_since > now() - interval '2 minutes') then
    raise exception 'A caçada está sendo salva. Tente de novo em instantes.' using errcode = 'P0001';
  end if;
  if exists (select 1 from ${s}.game_sessions where user_id = p_user
              and closed_at is null and last_flush_at < now() - interval '20 seconds') then
    raise exception 'A caçada ainda não foi salva. Tente de novo em instantes.' using errcode = 'P0001';
  end if;
end $$;
revoke all on function ${s}._exigir_caca_salva(uuid) from public, anon, authenticated;

create or replace function ${s}.sortear_ivs(p_poke_id uuid) returns jsonb
language plpgsql security definer set search_path = ${s}, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_especie text;
  v_lendario boolean;
  v_iv int[];
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select species_id into v_especie from ${s}.pokemon_instances
   where id = p_poke_id and user_id = v_user and location in ('team', 'bag') for update;
  if not found then raise exception 'POKE não está na sua equipe nem na Mochila.' using errcode = 'P0001'; end if;
  -- Resposta perdida na rede ou segunda aba: o sorteio ja pago continua valendo.
  if exists (select 1 from ${s}.iv_sorteio_pendente where poke_id = p_poke_id and user_id = v_user) then
    return jsonb_build_object('ok', true, 'repetido', true);
  end if;
  perform ${s}._exigir_caca_salva(v_user);

  update ${s}.player_items set quantity = quantity - 1, updated_at = now()
   where user_id = v_user and item_id = 'estrela_de_natal' and quantity > 0 and not coalesce(locked, false);
  if not found then raise exception 'Estrela de Natal ausente ou trancada.' using errcode = 'P0001'; end if;

  -- Igual a data/pokes.ts#rollIvs: 0 a 31 em cada, e lendario com 3 perfeitos.
  select array_agg(floor(random() * 32)::int) into v_iv from generate_series(1, 6);
  select is_legendary into v_lendario from ${s}.species where id = v_especie;
  if coalesce(v_lendario, false) then
    select array_agg(case when o.ordem <= 3 then 31 else v_iv[o.i] end order by o.i) into v_iv
      from (select i, row_number() over (order by random()) as ordem from generate_series(1, 6) i) o;
  end if;

  -- on conflict: sorteio esquecido de um dono anterior do mesmo POKE.
  insert into ${s}.iv_sorteio_pendente (poke_id, user_id, iv_hp, iv_atk_fis, iv_atk_esp, iv_def, iv_def_esp, iv_speed)
  values (p_poke_id, v_user, v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6])
  on conflict (poke_id) do update set user_id = excluded.user_id, iv_hp = excluded.iv_hp,
    iv_atk_fis = excluded.iv_atk_fis, iv_atk_esp = excluded.iv_atk_esp, iv_def = excluded.iv_def,
    iv_def_esp = excluded.iv_def_esp, iv_speed = excluded.iv_speed, created_at = now();
  -- Vira a versao do jogador: um flush que leu a Mochila antes disto rele.
  update ${s}.players set updated_at = now() where user_id = v_user;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function ${s}.sortear_ivs(uuid) from public, anon;
grant execute on function ${s}.sortear_ivs(uuid) to authenticated, service_role;

create or replace function ${s}.resolver_ivs(p_poke_id uuid, p_aceitar boolean) returns jsonb
language plpgsql security definer set search_path = ${s}, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_poke ${s}.pokemon_instances;
  v_especie ${s}.species;
  v_novo ${s}.iv_sorteio_pendente;
  v_stats record;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select * into v_novo from ${s}.iv_sorteio_pendente where poke_id = p_poke_id and user_id = v_user for update;
  if not found then raise exception 'Este POKE não tem sorteio de IVs esperando.' using errcode = 'P0001'; end if;

  if coalesce(p_aceitar, false) then
    perform ${s}._exigir_caca_salva(v_user);
    select * into v_poke from ${s}.pokemon_instances
     where id = p_poke_id and user_id = v_user and location in ('team', 'bag') for update;
    if not found then raise exception 'POKE não está na sua equipe nem na Mochila.' using errcode = 'P0001'; end if;
    select * into v_especie from ${s}.species where id = v_poke.species_id;
    select * into v_stats from ${s}._calcular_stats(v_especie, v_poke.level,
      v_novo.iv_hp, v_novo.iv_atk_fis, v_novo.iv_atk_esp, v_novo.iv_def, v_novo.iv_def_esp, v_novo.iv_speed,
      v_poke.rarity::text, v_poke.is_shiny, v_poke.nature);
    update ${s}.pokemon_instances set
      iv_hp = v_novo.iv_hp, iv_atk_fis = v_novo.iv_atk_fis, iv_atk_esp = v_novo.iv_atk_esp,
      iv_def = v_novo.iv_def, iv_def_esp = v_novo.iv_def_esp, iv_speed = v_novo.iv_speed,
      stat_hp = v_stats.stat_hp, stat_atk_fis = v_stats.stat_atk_fis, stat_atk_esp = v_stats.stat_atk_esp,
      stat_def = v_stats.stat_def, stat_def_esp = v_stats.stat_def_esp, stat_speed = v_stats.stat_speed,
      -- Mesma proporcao de vida; desmaiado continua desmaiado.
      hp = case when v_poke.hp <= 0 then 0
        else greatest(1, least(v_stats.stat_hp, round(v_stats.stat_hp * v_poke.hp::numeric / v_poke.stat_hp)))::int end,
      updated_at = now()
    where id = p_poke_id;
    update ${s}.players set updated_at = now() where user_id = v_user;
  end if;
  delete from ${s}.iv_sorteio_pendente where poke_id = p_poke_id;
  return jsonb_build_object('ok', true, 'mensagem',
    case when coalesce(p_aceitar, false) then 'IVs novos aplicados!' else 'Os IVs antigos foram mantidos.' end);
end $$;
revoke all on function ${s}.resolver_ivs(uuid, boolean) from public, anon;
grant execute on function ${s}.resolver_ivs(uuid, boolean) to authenticated, service_role;

-- "Vender tudo" tambem nao leva o item do evento.
create or replace function ${s}.vender_todos_itens() returns jsonb
language plpgsql security definer set search_path = ${s} as $$
declare
  v_user_id uuid := auth.uid();
  v_total_gold bigint;
  v_item_count bigint;
begin
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));
  if v_user_id is null then
    raise exception 'nao autenticado' using errcode = '28000';
  end if;

  with alvo as (
    select pi.item_id, pi.quantity, i.sell_price
    from ${s}.player_items pi
    join ${s}.items i on i.id = pi.item_id
    where pi.user_id = v_user_id and pi.quantity > 0 and coalesce(pi.locked, false) = false and i.kind not in ('held', 'evento')
    for update of pi
  )
  select coalesce(sum(quantity * sell_price), 0), coalesce(sum(quantity), 0)
    into v_total_gold, v_item_count
  from alvo;

  update ${s}.player_items pi set quantity = 0, updated_at = now()
    from ${s}.items i
    where i.id = pi.item_id and i.kind not in ('held', 'evento')
      and pi.user_id = v_user_id and pi.quantity > 0 and coalesce(pi.locked, false) = false;

  update ${s}.players set gold = gold + v_total_gold where user_id = v_user_id;

  return jsonb_build_object('ok', true, 'mensagem', format('Vendeu %s itens por %s de ouro.', v_item_count, v_total_gold));
end $$;
`
}

const dir = 'supabase/migrations/'
writeFileSync(`${dir}20261220120000_tipo_de_item_evento.sql`, `-- Valor novo de enum precisa estar commitado antes de ser usado.
alter type public.item_kind add value if not exists 'evento';
alter type dev.item_kind add value if not exists 'evento';
`)
writeFileSync(`${dir}20261220120001_evento_de_natal_public.sql`, sql('public'))
writeFileSync(`${dir}20261220120002_evento_de_natal_dev.sql`, sql('dev'))
