// Gera o par de migrations do catalogo e das RPCs de item seguravel a partir de
// src/data/itensSeguraveis.ts. Rodar: npx vite-node scripts/gerar-migration-seguraveis.ts
import { writeFileSync } from 'node:fs'
import { ITENS_SEGURAVEIS, PRECO_VENDA_SEGURAVEL } from '../src/data/itensSeguraveis'

const q = (s: string) => `'${s.replaceAll("'", "''")}'`

function sql(s: 'public' | 'dev'): string {
  const linhas = Object.values(ITENS_SEGURAVEIS).map((i) => `  (${q(i.id)}, ${q(i.name)}, 'held', ${q(i.description)}, null)`)
  return `-- 16/12/2026: itens seguraveis. Gerado por scripts/gerar-migration-seguraveis.ts.
--
-- O POKE guarda o id do item; a unidade sai da Mochila ao segurar e volta ao
-- tirar. A devolucao quando o POKE sai das maos do dono (venda, Mercado, troca,
-- leilao, correio) e um TRIGGER so, e nao um remendo em cada RPC: rota nova de
-- saida nasce coberta. Aditiva: o cliente e o servidor publicados nao leem nem
-- escrevem a coluna, e o upsert deles nao a toca.

alter table ${s}.items alter column sell_price set expression as (
  case when kind = 'tm' then 1000 when kind = 'stone' then 500 when kind = 'held' then ${PRECO_VENDA_SEGURAVEL}
  when kind in ('ball','potion','status_heal') then greatest(1, round(greatest(1, round(buy_price * 0.3)) * 0.5))
  else greatest(1, round(buy_price * 0.5)) end
);

-- buy_price null: comprar_item recusa.
insert into ${s}.items (id, name, kind, description, buy_price) values
${linhas.join(',\n')}
on conflict (id) do update set name = excluded.name, kind = excluded.kind, description = excluded.description, buy_price = null;

alter table ${s}.pokemon_instances add column if not exists item_segurado text references ${s}.items(id);

create or replace function ${s}._devolver_item_segurado() returns trigger
language plpgsql security definer set search_path = ${s}, pg_temp as $$
begin
  if old.item_segurado is null then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' then
    if new.user_id = old.user_id and new.location in ('team', 'bag') then return new; end if;
    new.item_segurado := null;
  end if;
  perform pg_advisory_xact_lock(hashtext(old.user_id::text));
  -- Conta sendo apagada: a linha de players ja foi, nao ha Mochila pra receber.
  if exists (select 1 from ${s}.players where user_id = old.user_id) then
    insert into ${s}.player_items (user_id, item_id, quantity) values (old.user_id, old.item_segurado, 1)
    on conflict (user_id, item_id) do update set quantity = ${s}.player_items.quantity + 1, updated_at = now();
    -- Vira a versao do jogador: um flush que leu a Mochila antes disto perde o
    -- CAS e rele, em vez de gravar a quantidade velha por cima.
    update ${s}.players set updated_at = now() where user_id = old.user_id;
  end if;
  return coalesce(new, old);
end $$;
revoke all on function ${s}._devolver_item_segurado() from public, anon, authenticated;

drop trigger if exists devolver_item_segurado on ${s}.pokemon_instances;
create trigger devolver_item_segurado before delete or update of user_id, location on ${s}.pokemon_instances
  for each row execute function ${s}._devolver_item_segurado();

-- p_item_id null = so tirar. Trocar devolve o anterior na mesma transacao.
create or replace function ${s}.segurar_item(p_poke_id uuid, p_item_id text default null) returns jsonb
language plpgsql security definer set search_path = ${s}, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_atual text;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  if exists (select 1 from ${s}.game_sessions where user_id = v_user
              and (closed_at is null or flushing_since > now() - interval '2 minutes')) then
    raise exception 'Volte ao Hospital para mudar o item do POKE.' using errcode = 'P0001';
  end if;
  select item_segurado into v_atual from ${s}.pokemon_instances
   where id = p_poke_id and user_id = v_user and location in ('team', 'bag') for update;
  if not found then raise exception 'POKE não está na sua equipe nem na Mochila.' using errcode = 'P0001'; end if;
  if v_atual is not distinct from p_item_id then
    return jsonb_build_object('ok', true);
  end if;

  if p_item_id is not null then
    if not exists (select 1 from ${s}.items where id = p_item_id and kind = 'held') then
      raise exception 'Este item não pode ser segurado.' using errcode = 'P0001';
    end if;
    update ${s}.player_items set quantity = quantity - 1, updated_at = now()
     where user_id = v_user and item_id = p_item_id and quantity > 0;
    if not found then raise exception 'Você não tem este item na Mochila.' using errcode = 'P0001'; end if;
  end if;
  if v_atual is not null then
    insert into ${s}.player_items (user_id, item_id, quantity) values (v_user, v_atual, 1)
    on conflict (user_id, item_id) do update set quantity = ${s}.player_items.quantity + 1, updated_at = now();
  end if;
  update ${s}.pokemon_instances set item_segurado = p_item_id where id = p_poke_id;
  update ${s}.players set updated_at = now() where user_id = v_user;
  return jsonb_build_object('ok', true, 'mensagem',
    case when p_item_id is null then 'Item de volta à Mochila.' else 'Item entregue ao POKE.' end);
end $$;
revoke all on function ${s}.segurar_item(uuid, text) from public, anon;
grant execute on function ${s}.segurar_item(uuid, text) to authenticated, service_role;

-- "Vender tudo" nao leva seguravel: o drop e raro demais pra ir num clique.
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
    where pi.user_id = v_user_id and pi.quantity > 0 and coalesce(pi.locked, false) = false and i.kind <> 'held'
    for update of pi
  )
  select coalesce(sum(quantity * sell_price), 0), coalesce(sum(quantity), 0)
    into v_total_gold, v_item_count
  from alvo;

  update ${s}.player_items pi set quantity = 0, updated_at = now()
    from ${s}.items i
    where i.id = pi.item_id and i.kind <> 'held'
      and pi.user_id = v_user_id and pi.quantity > 0 and coalesce(pi.locked, false) = false;

  update ${s}.players set gold = gold + v_total_gold where user_id = v_user_id;

  return jsonb_build_object('ok', true, 'mensagem', format('Vendeu %s itens por %s de ouro.', v_item_count, v_total_gold));
end $$;
`
}

const dir = 'supabase/migrations'
writeFileSync(`${dir}/20261216180000_kind_de_item_seguravel.sql`, `-- Valor novo de enum precisa estar commitado antes de ser usado: por isso um
-- arquivo so pra ele (public e dev), antes do par de catalogo e RPCs.
alter type public.item_kind add value if not exists 'held';
alter type dev.item_kind add value if not exists 'held';
`)
writeFileSync(`${dir}/20261216180001_itens_seguraveis_public.sql`, sql('public'))
writeFileSync(`${dir}/20261216180002_itens_seguraveis_dev.sql`, sql('dev'))
