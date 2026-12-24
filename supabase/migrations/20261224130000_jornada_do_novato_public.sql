-- Jornada do Novato (24/12/2026) — os objetivos das primeiras horas, em 5
-- capítulos, pagos FORA DE ORDEM.
--
-- O QUE FAZ: `reivindicar_objetivo(p_objetivo)` confere no save se o objetivo foi
-- cumprido e credita ouro e itens. As condições e os prêmios são os de
-- `src/data/primeirosPassos.ts`; `primeirosPassos.test.ts` lê esta migration e
-- reprova se algum divergir.
--
-- POR QUE RPC NOVA, e não a `reivindicar_passo` redefinida: aba aberta antes da
-- atualização ainda chama a antiga, que exige a cadeia velha em ordem. Ela fica
-- intocada. As duas gravam a MESMA chave (`passo:<id>` em `recompensa_concedida`)
-- e usam o mesmo lock por jogador, então nenhum objetivo é pago duas vezes, seja
-- por qual das duas for.
--
-- SEM EXIGIR ORDEM: na cadeia velha o passo do estágio 2 segurava três prêmios já
-- cumpridos. Aqui o único requisito é a condição do próprio objetivo.
--
-- OS 12 BIOMAS e o ELENCO DA ROTA 46 estão escritos aqui: `bioma_progress` pode
-- guardar chave antiga (`faixa1`...) e chave do Pesadelo (`nightmare_*`), e o
-- elenco da hunt não existe no banco. O teste compara as duas listas.
begin;

create or replace function public.reivindicar_objetivo(p_objetivo text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_biomas constant text[] := array[
    'campo_aberto', 'mata', 'marinho', 'aguas_interiores', 'aridos', 'subterraneo',
    'gelido', 'igneo', 'urbano', 'industrial', 'sagrado', 'sombrio'
  ];
  v_rota_46 constant text[] := array[
    'sentret', 'hoothoot', 'rattata', 'pidgey', 'caterpie', 'weedle', 'zigzagoon', 'poochyena', 'wurmple'
  ];
  v_atual bigint;
  v_alvo int;
  v_ouro bigint;
  v_itens jsonb;
  v_item jsonb;
  v_player public.players%rowtype;
begin
  if v_user_id is null then
    raise exception 'nao autenticado' using errcode = '28000';
  end if;

  -- Lock ANTES da leitura de negócio: duas chamadas concorrentes não podem ler o
  -- mesmo snapshot. É o mesmo lock de `reivindicar_passo`.
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));

  if exists (select 1 from public.recompensa_concedida where user_id = v_user_id and chave = 'passo:' || p_objetivo) then
    raise exception 'Objetivo já coletado.' using errcode = 'P0001';
  end if;

  select * into v_player from public.players where user_id = v_user_id;
  if not found then
    raise exception 'jogador sem linha em players' using errcode = 'P0001';
  end if;

  case p_objetivo
    -- Capítulo 1
    when 'primeiros_abates' then
      v_alvo := 10;
      select coalesce(sum(normal_kills + shiny_kills), 0) into v_atual from public.player_pokedex where user_id = v_user_id;
      v_ouro := 500; v_itens := '[{"itemId":"poke_ball","quantidade":50}]';
    when 'primeira_captura' then
      v_alvo := 2;
      select count(*) into v_atual from public.pokemon_instances where user_id = v_user_id and location in ('team', 'bag');
      v_ouro := 0; v_itens := '[{"itemId":"great_ball","quantidade":25}]';
    when 'equipe_de_dois' then
      v_alvo := 2;
      select count(*) into v_atual from public.pokemon_instances where user_id = v_user_id and location = 'team';
      v_ouro := 1000; v_itens := '[{"itemId":"super_potion","quantidade":10}]';
    when 'treinador_5' then
      v_alvo := 5;
      v_atual := v_player.trainer_level;
      v_ouro := 1000; v_itens := '[{"itemId":"super_potion","quantidade":10}]';
    -- Capítulo 2
    when 'cinco_especies' then
      v_alvo := 5;
      select count(distinct species_id) into v_atual from public.player_pokedex
        where user_id = v_user_id and normal_kills + shiny_kills > 0;
      v_ouro := 1000; v_itens := '[{"itemId":"great_ball","quantidade":25}]';
    when 'nivel_8' then
      v_alvo := 8;
      select coalesce(max(level), 0) into v_atual from public.pokemon_instances where user_id = v_user_id and location = 'team';
      v_ouro := 0; v_itens := '[{"itemId":"super_potion","quantidade":15}]';
    when 'sair_da_rota' then
      v_alvo := 3;
      select coalesce(sum(normal_kills + shiny_kills), 0) into v_atual from public.player_pokedex
        where user_id = v_user_id and species_id <> all (v_rota_46);
      v_ouro := 1500; v_itens := '[{"itemId":"poke_ball","quantidade":50}]';
    -- Capítulo 3
    when 'treinador_10' then
      v_alvo := 10;
      v_atual := v_player.trainer_level;
      v_ouro := 0; v_itens := '[{"itemId":"ultra_ball","quantidade":50}]';
    when 'nivel_12' then
      v_alvo := 12;
      select coalesce(max(level), 0) into v_atual from public.pokemon_instances where user_id = v_user_id and location = 'team';
      v_ouro := 1500; v_itens := '[{"itemId":"revive","quantidade":3}]';
    when 'primeiro_lord' then
      v_alvo := 1;
      select least(1, count(*)) into v_atual from unnest(v_biomas) b
        where coalesce((v_player.bioma_progress->>b)::int, 0) >= 1;
      v_ouro := 2500; v_itens := '[{"itemId":"ultra_ball","quantidade":25}]';
    -- Capítulo 4
    when 'equipe_de_quatro' then
      v_alvo := 4;
      select count(*) into v_atual from public.pokemon_instances where user_id = v_user_id and location = 'team';
      v_ouro := 2000; v_itens := '[{"itemId":"hyper_potion","quantidade":10}]';
    when 'primeira_evolucao' then
      v_alvo := 1;
      -- As ramificadas moram em `species_evolution_options`, as lineares em `species.evolves_to`.
      select least(1, count(*)) into v_atual from public.pokemon_instances pi
        where pi.user_id = v_user_id and pi.location in ('team', 'bag')
          and (exists (select 1 from public.species_evolution_options o where o.evolves_to = pi.species_id)
            or exists (select 1 from public.species sp where sp.evolves_to = pi.species_id));
      v_ouro := 4000; v_itens := '[{"itemId":"revive","quantidade":5}]';
    when 'dois_biomas' then
      v_alvo := 2;
      select count(*) into v_atual from unnest(v_biomas) b
        where coalesce((v_player.bioma_progress->>b)::int, 0) >= 1;
      v_ouro := 3000; v_itens := '[{"itemId":"ultra_ball","quantidade":25}]';
    -- Capítulo 5
    when 'equipe_de_seis' then
      v_alvo := 6;
      select count(*) into v_atual from public.pokemon_instances where user_id = v_user_id and location = 'team';
      v_ouro := 5000; v_itens := '[{"itemId":"max_revive","quantidade":5}]';
    when 'primeira_especialidade' then
      v_alvo := 1;
      select coalesce(sum(dano_nivel + defesa_nivel), 0) into v_atual from public.player_especialidades where user_id = v_user_id;
      v_ouro := 2000; v_itens := '[{"itemId":"great_ball","quantidade":50}]';
    when 'treinador_20' then
      v_alvo := 20;
      v_atual := v_player.trainer_level;
      v_ouro := 3000; v_itens := '[{"itemId":"ultra_ball","quantidade":50}]';
    when 'tres_biomas' then
      v_alvo := 3;
      select count(*) into v_atual from unnest(v_biomas) b
        where coalesce((v_player.bioma_progress->>b)::int, 0) >= 1;
      v_ouro := 6000; v_itens := '[{"itemId":"max_revive","quantidade":5}]';
    when 'estagio_2' then
      v_alvo := 1;
      select least(1, count(*)) into v_atual from unnest(v_biomas) b
        where coalesce((v_player.bioma_progress->>b)::int, 0) >= 2;
      v_ouro := 3000; v_itens := '[{"itemId":"ultra_ball","quantidade":50}]';
    else
      raise exception 'Objetivo desconhecido.' using errcode = 'P0001';
  end case;

  if v_atual < v_alvo then
    raise exception 'Objetivo ainda não cumprido (% de %).', v_atual, v_alvo using errcode = 'P0001';
  end if;

  insert into public.recompensa_concedida (user_id, chave) values (v_user_id, 'passo:' || p_objetivo);

  -- SEMPRE toca `players`, mesmo quando o objetivo só dá itens: o trigger avança
  -- `updated_at`, e é isso que faz o CAS de `gravar_progresso` falhar e o flush
  -- da caçada reler o inventário. Sem o update, um flush que leu as bolas antes
  -- desta chamada gravaria a quantidade antiga por cima do presente.
  update public.players set gold = gold + v_ouro where user_id = v_user_id;
  for v_item in select * from jsonb_array_elements(v_itens) loop
    insert into public.player_items (user_id, item_id, quantity)
    values (v_user_id, v_item->>'itemId', (v_item->>'quantidade')::int)
    on conflict (user_id, item_id) do update
      set quantity = public.player_items.quantity + excluded.quantity, updated_at = now();
  end loop;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.reivindicar_objetivo(text) from public;
revoke execute on function public.reivindicar_objetivo(text) from anon;
grant execute on function public.reivindicar_objetivo(text) to authenticated;

commit;
