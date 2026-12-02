-- Diário, prêmios v2 (01/12/2026). Pedido do dono: recompensas de login
-- melhores e mais variadas. Gerada por scripts/gerar-migration-do-diario.mjs.
--
-- O que muda em relação a 20261010180000_diario_public.sql:
-- * A tabela de prêmios sai dos CASEs e vira um jsonb constante, cópia de
--   src/data/premiosDoDiario.json (diario.test.ts reprova divergência). Cada dia
--   da semana tem um prêmio, as semanas escalam e o dia 29+ vale o bônus.
-- * Diamantes entram nos prêmios (dia 6 de cada semana, prêmio da semana e meta
--   de 1000 abates). Até aqui o jogo não tinha fonte de diamantes fora do Mercado.
-- * abrir_dia() devolve a sequência de dias seguidos (só para mostrar: perder um
--   dia continua não zerando o mês) e coletar_diario() devolve o prêmio pago.
-- Regras mantidas: dia de Brasília, escrita só por RPC, lock por jogador.
begin;

-- Sequência de dias SEGUIDOS com login coletado, terminando hoje ou ontem.
-- Só para mostrar (decisão do dono: perder um dia não zera o prêmio do mês).
create or replace function public._sequencia_do_diario(p_user uuid, p_dia date)
returns int
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_cursor date := p_dia;
  v_seq int := 0;
begin
  if not exists (select 1 from public.player_diario where user_id = p_user and dia = v_cursor and 'login' = any (coletados)) then
    v_cursor := v_cursor - 1;
  end if;
  while exists (select 1 from public.player_diario where user_id = p_user and dia = v_cursor and 'login' = any (coletados)) loop
    v_seq := v_seq + 1;
    v_cursor := v_cursor - 1;
  end loop;
  return v_seq;
end;
$$;
revoke all on function public._sequencia_do_diario(uuid, date) from public;
revoke execute on function public._sequencia_do_diario(uuid, date) from anon, authenticated;

create or replace function public.abrir_dia()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_dia date := public._dia_do_diario();
  v_linha public.player_diario%rowtype;
  v_logins int;
begin
  if v_user_id is null then
    raise exception 'nao autenticado' using errcode = '28000';
  end if;

  insert into public.player_diario (user_id, dia, abates_base)
  select v_user_id, v_dia, coalesce(sum(normal_kills + shiny_kills), 0)
    from public.player_pokedex where user_id = v_user_id
  on conflict (user_id, dia) do nothing;

  select * into v_linha from public.player_diario where user_id = v_user_id and dia = v_dia;
  select count(*) into v_logins from public.player_diario
    where user_id = v_user_id and date_trunc('month', dia) = date_trunc('month', v_dia) and 'login' = any (coletados);

  return jsonb_build_object(
    'dia', v_dia, 'abatesBase', v_linha.abates_base, 'coletados', to_jsonb(v_linha.coletados), 'loginsNoMes', v_logins,
    'sequencia', public._sequencia_do_diario(v_user_id, v_dia)
  );
end;
$$;

create or replace function public.coletar_diario(p_item text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  -- Cópia de src/data/premiosDoDiario.json (diario.test.ts compara).
  c_premios constant jsonb := '{"login":[{"piso":400,"divisor":12,"diamantes":0,"itens":[{"itemId":"great_ball","quantidade":15}]},{"piso":300,"divisor":16,"diamantes":0,"itens":[{"itemId":"super_potion","quantidade":8},{"itemId":"great_ball","quantidade":10}]},{"piso":300,"divisor":16,"diamantes":0,"itens":[{"itemId":"ultra_ball","quantidade":10}]},{"piso":800,"divisor":8,"diamantes":0,"itens":[{"itemId":"revive","quantidade":2}]},{"piso":300,"divisor":16,"diamantes":0,"itens":[{"itemId":"ultra_ball","quantidade":12},{"itemId":"hyper_potion","quantidade":4}]},{"piso":400,"divisor":12,"diamantes":2,"itens":[]},{"piso":2000,"divisor":4,"diamantes":10,"itens":[{"itemId":"ultra_ball","quantidade":30},{"itemId":"revive","quantidade":3}]},{"piso":600,"divisor":12,"diamantes":0,"itens":[{"itemId":"great_ball","quantidade":23}]},{"piso":450,"divisor":16,"diamantes":0,"itens":[{"itemId":"super_potion","quantidade":12},{"itemId":"great_ball","quantidade":15}]},{"piso":450,"divisor":16,"diamantes":0,"itens":[{"itemId":"ultra_ball","quantidade":15}]},{"piso":1200,"divisor":8,"diamantes":0,"itens":[{"itemId":"revive","quantidade":3}]},{"piso":450,"divisor":16,"diamantes":0,"itens":[{"itemId":"ultra_ball","quantidade":18},{"itemId":"hyper_potion","quantidade":6}]},{"piso":600,"divisor":12,"diamantes":3,"itens":[]},{"piso":4000,"divisor":3,"diamantes":15,"itens":[{"itemId":"premier_ball","quantidade":10},{"itemId":"revive","quantidade":5}]},{"piso":800,"divisor":12,"diamantes":0,"itens":[{"itemId":"great_ball","quantidade":30}]},{"piso":600,"divisor":16,"diamantes":0,"itens":[{"itemId":"super_potion","quantidade":16},{"itemId":"great_ball","quantidade":20}]},{"piso":600,"divisor":16,"diamantes":0,"itens":[{"itemId":"ultra_ball","quantidade":20}]},{"piso":1600,"divisor":8,"diamantes":0,"itens":[{"itemId":"revive","quantidade":4}]},{"piso":600,"divisor":16,"diamantes":0,"itens":[{"itemId":"ultra_ball","quantidade":24},{"itemId":"hyper_potion","quantidade":8}]},{"piso":800,"divisor":12,"diamantes":4,"itens":[]},{"piso":6000,"divisor":2,"diamantes":20,"itens":[{"itemId":"ultra_ball","quantidade":50},{"itemId":"max_revive","quantidade":3}]},{"piso":1000,"divisor":12,"diamantes":0,"itens":[{"itemId":"great_ball","quantidade":38}]},{"piso":750,"divisor":16,"diamantes":0,"itens":[{"itemId":"super_potion","quantidade":20},{"itemId":"great_ball","quantidade":25}]},{"piso":750,"divisor":16,"diamantes":0,"itens":[{"itemId":"ultra_ball","quantidade":25}]},{"piso":2000,"divisor":8,"diamantes":0,"itens":[{"itemId":"revive","quantidade":5}]},{"piso":750,"divisor":16,"diamantes":0,"itens":[{"itemId":"ultra_ball","quantidade":30},{"itemId":"hyper_potion","quantidade":10}]},{"piso":1000,"divisor":12,"diamantes":5,"itens":[]},{"piso":10000,"divisor":1,"diamantes":40,"itens":[{"itemId":"premier_ball","quantidade":30},{"itemId":"max_revive","quantidade":5}]}],"bonus":{"piso":500,"divisor":10,"diamantes":0,"itens":[{"itemId":"ultra_ball","quantidade":10}]},"metas":{"meta_100":{"piso":500,"divisor":10,"diamantes":0,"itens":[{"itemId":"great_ball","quantidade":20},{"itemId":"super_potion","quantidade":10}]},"meta_300":{"piso":1000,"divisor":5,"diamantes":0,"itens":[{"itemId":"ultra_ball","quantidade":25}]},"meta_1000":{"piso":2500,"divisor":2,"diamantes":1,"itens":[{"itemId":"ultra_ball","quantidade":50},{"itemId":"revive","quantidade":3}]}}}';
  v_user_id uuid := auth.uid();
  v_dia date := public._dia_do_diario();
  v_linha public.player_diario%rowtype;
  v_nivel int;
  v_base bigint;
  v_regra jsonb;
  v_ouro bigint;
  v_diamantes int;
  v_item jsonb;
  v_k int;
  v_abates bigint;
  v_alvo int;
begin
  if v_user_id is null then
    raise exception 'nao autenticado' using errcode = '28000';
  end if;
  if p_item not in ('login', 'meta_100', 'meta_300', 'meta_1000') then
    raise exception 'Item do diario desconhecido.' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_user_id::text));

  insert into public.player_diario (user_id, dia, abates_base)
  select v_user_id, v_dia, coalesce(sum(normal_kills + shiny_kills), 0)
    from public.player_pokedex where user_id = v_user_id
  on conflict (user_id, dia) do nothing;
  select * into v_linha from public.player_diario where user_id = v_user_id and dia = v_dia;

  if p_item = any (v_linha.coletados) then
    raise exception 'Ja coletado hoje.' using errcode = 'P0001';
  end if;

  select trainer_level into v_nivel from public.players where user_id = v_user_id;
  if v_nivel is null then
    raise exception 'jogador sem linha em players' using errcode = 'P0001';
  end if;
  v_base := 100 * v_nivel + 5 * v_nivel * v_nivel;

  if p_item = 'login' then
    select count(*) + 1 into v_k from public.player_diario
      where user_id = v_user_id and date_trunc('month', dia) = date_trunc('month', v_dia) and 'login' = any (coletados);
    v_regra := coalesce(c_premios->'login'->(v_k - 1), c_premios->'bonus');
  else
    v_alvo := substring(p_item from 6)::int;
    select coalesce(sum(normal_kills + shiny_kills), 0) into v_abates from public.player_pokedex where user_id = v_user_id;
    if v_abates - v_linha.abates_base < v_alvo then
      raise exception 'Meta ainda nao cumprida (% de %).', v_abates - v_linha.abates_base, v_alvo using errcode = 'P0001';
    end if;
    v_regra := c_premios->'metas'->p_item;
  end if;

  v_ouro := greatest((v_regra->>'piso')::bigint, v_base / (v_regra->>'divisor')::int);
  v_diamantes := (v_regra->>'diamantes')::int;

  for v_item in select * from jsonb_array_elements(v_regra->'itens') loop
    insert into public.player_items (user_id, item_id, quantity)
    values (v_user_id, v_item->>'itemId', (v_item->>'quantidade')::int)
    on conflict (user_id, item_id) do update
      set quantity = public.player_items.quantity + excluded.quantity, updated_at = now();
  end loop;
  -- SEMPRE toca players (mesmo motivo de reivindicar_passo): o CAS do flush
  -- da caçada relê o inventário em vez de gravar a quantidade antiga por cima.
  update public.players set gold = gold + v_ouro, diamonds = diamonds + v_diamantes where user_id = v_user_id;

  update public.player_diario set coletados = array_append(coletados, p_item)
    where user_id = v_user_id and dia = v_dia;

  return jsonb_build_object(
    'ok', true, 'mensagem', 'Premio do diario coletado!',
    'premio', jsonb_build_object('ouro', v_ouro, 'diamantes', v_diamantes, 'itens', v_regra->'itens')
  );
end;
$$;

revoke all on function public.abrir_dia() from public;
revoke execute on function public.abrir_dia() from anon;
grant execute on function public.abrir_dia() to authenticated;
revoke all on function public.coletar_diario(text) from public;
revoke execute on function public.coletar_diario(text) from anon;
grant execute on function public.coletar_diario(text) to authenticated;

commit;
