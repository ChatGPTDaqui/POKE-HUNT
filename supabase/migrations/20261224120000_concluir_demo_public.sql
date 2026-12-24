-- 24/12/2026: a demo jogavel. O visitante joga antes de ter conta e, ao criar a
-- conta, leva o que fez. Esta e a UNICA porta desse progresso.
--
-- O CLIENTE NAO PROVA NADA: a demo roda inteira no navegador. O payload e lido
-- como um conjunto de ESCOLHAS mais numeros com teto, e o pior payload forjado
-- vale o mesmo que uma demo jogada ate o limite. IV, natureza, raridade e shiny
-- nascem aqui; ouro e item do cliente sao ignorados (a conta ja nasce com a
-- concessao inicial). Tudo cabe numa transacao: falhou, nada fica gravado.
--
-- Os mesmos tetos moram em src/data/remote/concluirDemo.ts, e
-- concluirDemo.test.ts compara os dois lados.
begin;

create or replace function public.concluir_demo(p_payload jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  -- pokeExpForLevel(1..11, MEDIUM_SLOW), a curva dos tres iniciais. O 11 so
  -- serve de teto pro nivel 10.
  c_exp_inicial constant int[] := array[0, 12, 74, 125, 176, 233, 307, 408, 545, 728, 965];
  -- totalExpForLevel(1..11, MEDIUM_SLOW): o treinador nao paga o x1,3 do POKE.
  c_exp_treinador constant int[] := array[0, 9, 57, 96, 135, 179, 236, 314, 419, 560, 742];
  c_rota constant text[] := array[
    'sentret', 'hoothoot', 'rattata', 'pidgey', 'caterpie',
    'weedle', 'zigzagoon', 'poochyena', 'wurmple'
  ];
  c_naturezas constant text[] := array[
    'hardy', 'lonely', 'brave', 'adamant', 'naughty',
    'bold', 'docile', 'relaxed', 'impish', 'lax',
    'timid', 'hasty', 'serious', 'jolly', 'naive',
    'modest', 'mild', 'quiet', 'bashful', 'rash',
    'calm', 'gentle', 'sassy', 'careful', 'quirky'
  ];
  c_max_capturas constant int := 4; -- com o inicial sao 5: a equipe de seis continua sendo conquista de quem joga
  c_max_abates_por_especie constant int := 20;
  c_max_abates constant int := 60;
  v_inicial text;
  v_nivel int;
  v_exp int;
  v_nivel_treinador int;
  v_exp_treinador int;
  v_avatar text;
  v_skin text;
  v_nome_treinador text;
  v_species public.species;
  v_stats record;
  v_iv int[];
  v_natureza text;
  v_item jsonb;
  v_id text;
  v_num numeric;
  v_qtd int;
  v_abates int := 0;
  v_capturadas text[] := '{}';
  v_contadores jsonb := '{}'::jsonb;
  v_tipo text;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object'
     or length(p_payload::text) > 4000
     or p_payload->>'versao' is distinct from '1' then
    raise exception 'progresso da demo invalido' using errcode = 'P0001';
  end if;

  -- PH-67: serializa contra outras escritas concorrentes em players do MESMO
  -- usuario (inclusive escolher_starter e gravar_progresso/flush).
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));

  -- O marcador vem ANTES da recusa por ja ter POKE: a resposta da primeira
  -- chamada pode se perder na rede, e a repeticao precisa ouvir "ja foi".
  if exists (select 1 from public.recompensa_concedida
             where user_id = v_user_id and chave = 'demo:v1') then
    return jsonb_build_object('ok', true, 'repetido', true);
  end if;
  if exists (select 1 from public.pokemon_instances where user_id = v_user_id) then
    raise exception 'voce ja tem um POKE' using errcode = 'P0001';
  end if;

  select trainer_name into v_nome_treinador from public.players where user_id = v_user_id;
  if not found then
    raise exception 'jogador sem linha em players' using errcode = 'P0001';
  end if;

  -- -------------------------------------------------------------------------
  -- 1. O inicial: especie e nivel do visitante, o resto igual a escolher_starter
  -- -------------------------------------------------------------------------
  v_inicial := p_payload->>'inicial';
  if v_inicial is null or v_inicial not in ('charmander', 'squirtle', 'bulbasaur') then
    raise exception 'essa especie nao e um inicial' using errcode = 'P0001';
  end if;

  -- Tipo conferido ANTES do cast, e teto aplicado ainda em numeric: texto lixo
  -- ou 1e999 viraria erro de conversao em vez de valor preso.
  v_num := case when jsonb_typeof(p_payload->'nivel') = 'number' then floor((p_payload->>'nivel')::numeric) end;
  v_nivel := least(greatest(coalesce(v_num, 5), 5), 10)::int;
  v_num := case when jsonb_typeof(p_payload->'exp') = 'number' then floor((p_payload->>'exp')::numeric) end;
  v_exp := least(greatest(coalesce(v_num, 0), c_exp_inicial[v_nivel]), c_exp_inicial[v_nivel + 1] - 1)::int;

  select * into v_species from public.species where id = v_inicial;
  if not found then
    raise exception 'inicial fora do catalogo' using errcode = 'P0001';
  end if;
  select * into v_stats from public._calcular_stats(v_species, v_nivel, 23, 23, 23, 23, 23, 23, 'comum', false);

  insert into public.pokemon_instances (
    user_id, species_id, location, team_slot, level, exp, hp, is_shiny, rarity, locked,
    iv_hp, iv_atk_fis, iv_atk_esp, iv_def, iv_def_esp, iv_speed,
    stat_hp, stat_atk_fis, stat_atk_esp, stat_def, stat_def_esp, stat_speed,
    unlocked_abilities, original_trainer, origem
  ) values (
    v_user_id, v_inicial, 'team', 0, v_nivel, v_exp, v_stats.stat_hp, false, 'comum', false,
    23, 23, 23, 23, 23, 23,
    v_stats.stat_hp, v_stats.stat_atk_fis, v_stats.stat_atk_esp, v_stats.stat_def, v_stats.stat_def_esp, v_stats.stat_speed,
    (select coalesce(array_agg(move_id), '{}') from public.species_moves where species_id = v_inicial and level_req <= v_nivel),
    v_nome_treinador, 'inicial'
  );

  -- -------------------------------------------------------------------------
  -- 2. As capturas: so a ESPECIE vem do visitante. Nascem no Lv 1 e vao pra
  --    Mochila, como toda captura. Id repetido, de fora da rota ou que nao e
  --    texto e pulado, sem derrubar o resto.
  -- -------------------------------------------------------------------------
  for v_item in
    select t.e
    from jsonb_array_elements(
      case when jsonb_typeof(p_payload->'capturas') = 'array' then p_payload->'capturas' else '[]'::jsonb end
    ) with ordinality as t(e, ord)
    order by t.ord
  loop
    exit when cardinality(v_capturadas) >= c_max_capturas;
    v_id := case when jsonb_typeof(v_item) = 'string' then v_item #>> '{}' end;
    continue when v_id is null or not (v_id = any(c_rota)) or v_id = any(v_capturadas);

    select * into v_species from public.species where id = v_id;
    continue when not found;

    v_iv := array(select floor(random() * 32)::int from generate_series(1, 6));
    v_natureza := c_naturezas[1 + floor(random() * cardinality(c_naturezas))::int];
    select * into v_stats from public._calcular_stats(
      v_species, 1, v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6], 'comum', false, v_natureza);

    insert into public.pokemon_instances (
      user_id, species_id, location, team_slot, level, exp, hp, is_shiny, rarity, locked,
      iv_hp, iv_atk_fis, iv_atk_esp, iv_def, iv_def_esp, iv_speed,
      stat_hp, stat_atk_fis, stat_atk_esp, stat_def, stat_def_esp, stat_speed,
      unlocked_abilities, original_trainer, nature, origem
    ) values (
      -- EXP de base do Lv 1: a curva MEDIUM_FAST comeca em 1, a MEDIUM_SLOW em 0.
      v_user_id, v_id, 'bag', null, 1, case when v_species.growth_curve = 'MEDIUM_FAST' then 1 else 0 end,
      v_stats.stat_hp, false, 'comum', false,
      v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6],
      v_stats.stat_hp, v_stats.stat_atk_fis, v_stats.stat_atk_esp, v_stats.stat_def, v_stats.stat_def_esp, v_stats.stat_speed,
      (select coalesce(array_agg(move_id), '{}') from public.species_moves where species_id = v_id and level_req <= 1),
      v_nome_treinador, v_natureza, 'captura'
    );

    v_capturadas := v_capturadas || v_id;
    -- As mesmas chaves que `contadoresDaJanela` soma no flush (authority/src/progresso.ts).
    v_contadores := v_contadores || jsonb_build_object('captura:' || v_id, 1);
    for v_tipo in
      select distinct x from unnest(array[v_species.type1::text, v_species.type2::text]) as x where x is not null
    loop
      v_contadores := v_contadores || jsonb_build_object(
        'captura_tipo:' || v_tipo,
        coalesce((v_contadores->>('captura_tipo:' || v_tipo))::int, 0) + 1);
    end loop;
  end loop;

  if cardinality(v_capturadas) > 0 then
    perform public.somar_contadores(v_user_id,
      v_contadores || jsonb_build_object('captura_total', cardinality(v_capturadas)));
  end if;

  -- -------------------------------------------------------------------------
  -- 3. Abates: moram so na Pokedex (nenhum contador os repete)
  -- -------------------------------------------------------------------------
  foreach v_id in array c_rota loop
    v_num := case when jsonb_typeof(p_payload->'abates'->v_id) = 'number'
      then floor((p_payload->'abates'->>v_id)::numeric) end;
    v_qtd := least(greatest(coalesce(v_num, 0), 0), c_max_abates_por_especie, c_max_abates - v_abates)::int;
    continue when v_qtd <= 0;
    insert into public.player_pokedex (user_id, species_id, normal_kills)
    select v_user_id, s.id, v_qtd from public.species s where s.id = v_id
    on conflict (user_id, species_id) do update
      set normal_kills = public.player_pokedex.normal_kills + excluded.normal_kills, updated_at = now();
    v_abates := v_abates + v_qtd;
  end loop;

  -- -------------------------------------------------------------------------
  -- 4. O treinador
  -- -------------------------------------------------------------------------
  v_num := case when jsonb_typeof(p_payload->'treinador'->'nivel') = 'number'
    then floor((p_payload->'treinador'->>'nivel')::numeric) end;
  -- Teto 8: os premios do nivel 10 do treinador nao saem de um payload.
  v_nivel_treinador := least(greatest(coalesce(v_num, 1), 1), 8)::int;
  v_num := case when jsonb_typeof(p_payload->'treinador'->'exp') = 'number'
    then floor((p_payload->'treinador'->>'exp')::numeric) end;
  v_exp_treinador := least(
    greatest(coalesce(v_num, 0), c_exp_treinador[v_nivel_treinador]),
    c_exp_treinador[v_nivel_treinador + 1] - 1)::int;

  -- Enfeite invalido vira nulo sem derrubar a importacao. Skin de conquista fica
  -- de fora: conta nova nao tem conquista (a regra e de definir_skin_treinador).
  v_avatar := p_payload->>'avatar';
  if v_avatar !~ '^[a-z0-9-]{1,32}$' then v_avatar := null; end if;
  v_skin := p_payload->>'skin';
  if v_skin not in ('mochila', 'red', 'may', 'dawn') then v_skin := null; end if;

  -- greatest: a EXP e cumulativa, entao nivel e EXP sobem juntos, e uma conta
  -- que ja tinha mais nao perde nada. O update tambem avanca `updated_at`, que e
  -- a versao que o flush confere.
  update public.players set
    active_team_index = 0,
    trainer_level = greatest(trainer_level, v_nivel_treinador),
    trainer_exp = greatest(trainer_exp, v_exp_treinador),
    avatar = coalesce(v_avatar, avatar),
    skin_treinador = coalesce(v_skin, skin_treinador),
    -- O visitante ligou a captura automatica na demo; as outras chaves ficam.
    auto_toggles = auto_toggles || '{"autoCatch": true}'::jsonb
  where user_id = v_user_id;

  insert into public.recompensa_concedida (user_id, chave) values (v_user_id, 'demo:v1');

  return jsonb_build_object(
    'ok', true, 'repetido', false,
    'nivel', v_nivel, 'capturas', cardinality(v_capturadas), 'abates', v_abates);
end;
$$;

revoke all on function public.concluir_demo(jsonb) from public;
revoke execute on function public.concluir_demo(jsonb) from anon;
grant execute on function public.concluir_demo(jsonb) to authenticated;

commit;
