-- Shiny so em Ultra, Lendario ou Mitico (26/12/2026, pedido do dono). Vale para o
-- que NASCE daqui em diante; POKE ja capturado nao muda.
begin;

create or replace function public._sortear_eevee_do_lance()
returns jsonb
language plpgsql
volatile
set search_path = public
as $$
declare
  v_sorteio_raridade numeric := random() * 100;
  v_rarity text;
  v_nature text;
  v_trait text;
  v_shiny boolean;
  v_catch_rate int;
begin
  -- RARIDADE. Os pesos sao os de `src/data/rarity.ts#RARITIES` e somam 100.
  -- O acumulado e calculado AQUI (window function) em vez de escrito a mao:
  -- cumulativo escrito a mao e um segundo lugar pra errar, e o teste teria que
  -- refazer a mesma soma pra conferir.
  select q.chave into v_rarity
  from (
    select p.chave, sum(p.peso) over (order by p.ord rows between unbounded preceding and current row) as ate
    from (values
      (1, 'comum',     69.04::numeric),
      (2, 'incomum',   22.7),
      (3, 'raro',       7.0),
      (4, 'ultra',      1.0),
      (5, 'legendary',  0.25),
      (6, 'mythic',     0.01)
    ) as p(ord, chave, peso)
  ) q
  where q.ate > v_sorteio_raridade
  order by q.ate
  limit 1;
  -- Ponto flutuante no ultimo passo poderia deixar `v_rarity` nulo. `comum` e o
  -- fallback pelo mesmo motivo que `rarityOf` usa no cliente.
  v_rarity := coalesce(v_rarity, 'comum');

  -- NATUREZA: uniforme entre as 25, como nos jogos e como
  -- `createPokeInstance` faz (`NATURE_LIST[randInt(0, 24)]`). As chaves sao o
  -- nome em minusculas, igual `data/natures.ts`.
  select t.n into v_nature from (values
    ('hardy'), ('lonely'), ('brave'), ('adamant'), ('naughty'),
    ('bold'), ('docile'), ('relaxed'), ('impish'), ('lax'),
    ('timid'), ('hasty'), ('serious'), ('jolly'), ('naive'),
    ('modest'), ('mild'), ('quiet'), ('bashful'), ('rash'),
    ('calm'), ('gentle'), ('sassy'), ('careful'), ('quirky')
  ) as t(n) order by random() limit 1;

  -- HABILIDADE: 5% de chance da OCULTA, senao uniforme entre os slots normais.
  -- Mesma regra de `data/traits.ts#sortearTrait`, com a lista de UMA especie
  -- (`traits.generated.ts#eevee`) — ver a nota do topo sobre por que ela esta
  -- repetida aqui.
  v_trait := case
    when random() < 0.05 then 'anticipation'
    else (select t.a from (values ('run_away'), ('adaptability')) as t(a) order by random() limit 1)
  end;

  -- SHINY: a formula do jogo escala com a facilidade de captura da especie —
  -- `(catch_rate / 255) * (1/8192) * SHINY_RATE_MULTIPLIER`, com o
  -- multiplicador em 100 (`data/pokes.ts`). `catch_rate` vem da tabela e nao de
  -- um literal: se o catalogo reafinar o Eevee, a chance acompanha.
  select s.catch_rate into v_catch_rate from public.species s where s.id = 'eevee';
  v_shiny := v_rarity in ('ultra', 'legendary', 'mythic') and random() < (coalesce(v_catch_rate, 45)::numeric / 255) * (1.0 / 8192) * 100;

  return jsonb_build_object(
    'speciesId', 'eevee',
    -- NIVEL 1 (PH-330). Era 25.
    'level', 1,
    'ivs', jsonb_build_object(
      -- 0 a 31 inclusive, um sorteio independente por atributo — `IV_MAX` = 31.
      'hp',      floor(random() * 32)::int,
      'atkFis',  floor(random() * 32)::int,
      'atkEsp',  floor(random() * 32)::int,
      'def',     floor(random() * 32)::int,
      'defEsp',  floor(random() * 32)::int,
      'speed',   floor(random() * 32)::int
    ),
    'rarity', v_rarity,
    'isShiny', v_shiny,
    'nature', v_nature,
    'trait', v_trait
  );
end;
$$;

create or replace function public.chocar_ovo(p_ovo uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_ovo public.player_ovos;
  v_species public.species;
  v_sorteio numeric := random() * 100;
  v_rarity text;
  v_shiny boolean;
  v_nature text;
  v_trait text;
  v_traits text[];
  v_oculta text;
  v_iv int[];
  v_stats record;
  v_time int;
  v_local public.pokemon_location;
  v_id uuid;
  v_nome_treinador text;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select * into v_ovo from public.player_ovos where id = p_ovo and user_id = v_user;
  if v_ovo.id is null then raise exception 'Ovo nao encontrado.' using errcode = 'P0001'; end if;
  if v_ovo.abates_restantes > 0 then
    raise exception 'O ovo ainda nao esta pronto (faltam % abates).', v_ovo.abates_restantes using errcode = 'P0001';
  end if;
  select * into v_species from public.species where id = v_ovo.species_id;
  if v_species.id is null then raise exception 'especie desconhecida' using errcode = 'P0001'; end if;

  select q.chave into v_rarity from (
    select r.chave, sum(r.peso) over (order by r.ord rows between unbounded preceding and current row) as ate
    from (
      select * from (values
        ('comum', 1, 'comum', 60.0::numeric), ('comum', 2, 'incomum', 30.0), ('comum', 3, 'raro', 8.0),
        ('comum', 4, 'ultra', 1.6), ('comum', 5, 'legendary', 0.35), ('comum', 6, 'mythic', 0.05),
        ('incomum', 1, 'comum', 40.0), ('incomum', 2, 'incomum', 38.0), ('incomum', 3, 'raro', 17.0),
        ('incomum', 4, 'ultra', 4.0), ('incomum', 5, 'legendary', 0.85), ('incomum', 6, 'mythic', 0.15),
        ('raro', 1, 'comum', 20.0), ('raro', 2, 'incomum', 35.0), ('raro', 3, 'raro', 32.0),
        ('raro', 4, 'ultra', 10.0), ('raro', 5, 'legendary', 2.5), ('raro', 6, 'mythic', 0.5),
        ('ultra', 1, 'comum', 5.0), ('ultra', 2, 'incomum', 20.0), ('ultra', 3, 'raro', 40.0),
        ('ultra', 4, 'ultra', 27.0), ('ultra', 5, 'legendary', 6.5), ('ultra', 6, 'mythic', 1.5),
        ('legendary', 1, 'comum', 0.0), ('legendary', 2, 'incomum', 5.0), ('legendary', 3, 'raro', 30.0),
        ('legendary', 4, 'ultra', 40.0), ('legendary', 5, 'legendary', 20.0), ('legendary', 6, 'mythic', 5.0)
      ) as t(ovo, ord, chave, peso)
    ) r where r.ovo = v_ovo.raridade
  ) q where q.ate > v_sorteio order by q.ate limit 1;
  v_rarity := coalesce(v_rarity, 'comum');

  v_shiny := case when v_ovo.shiny then random() < 0.25
    else v_rarity in ('ultra', 'legendary', 'mythic') and random() < (coalesce(v_species.catch_rate, 45)::numeric / 255) * (1.0 / 8192) * 100 end;
  -- Ovo shiny mantem os 25% prometidos: quem sai shiny sobe para Ultra.
  if v_shiny and v_rarity not in ('ultra', 'legendary', 'mythic') then v_rarity := 'ultra'; end if;

  select t.n into v_nature from (values
    ('hardy'), ('lonely'), ('brave'), ('adamant'), ('naughty'),
    ('bold'), ('docile'), ('relaxed'), ('impish'), ('lax'),
    ('timid'), ('hasty'), ('serious'), ('jolly'), ('naive'),
    ('modest'), ('mild'), ('quiet'), ('bashful'), ('rash'),
    ('calm'), ('gentle'), ('sassy'), ('careful'), ('quirky')
  ) as t(n) order by random() limit 1;

  select c.traits, c.trait_oculta into v_traits, v_oculta
    from public.ovo_catalogo c where c.base_id = v_ovo.species_id limit 1;
  v_trait := case
    when v_oculta is not null and (random() < 0.05 or coalesce(array_length(v_traits, 1), 0) = 0) then v_oculta
    when coalesce(array_length(v_traits, 1), 0) > 0 then v_traits[1 + floor(random() * array_length(v_traits, 1))::int]
    else null end;

  v_iv := array[
    15 + floor(random() * 17)::int, 15 + floor(random() * 17)::int, 15 + floor(random() * 17)::int,
    15 + floor(random() * 17)::int, 15 + floor(random() * 17)::int, 15 + floor(random() * 17)::int
  ];
  select * into v_stats from public._calcular_stats(v_species, 1,
    v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6], v_rarity, v_shiny, v_nature);

  select count(*) into v_time from public.pokemon_instances where user_id = v_user and location = 'team';
  v_local := case when v_ovo.na_equipe and v_time < 6 then 'team'::public.pokemon_location else 'bag'::public.pokemon_location end;
  select trainer_name into v_nome_treinador from public.players where user_id = v_user;

  delete from public.player_ovos where id = p_ovo;
  insert into public.pokemon_instances (
    user_id, species_id, location, team_slot, level, exp, hp, is_shiny, rarity, locked,
    iv_hp, iv_atk_fis, iv_atk_esp, iv_def, iv_def_esp, iv_speed,
    stat_hp, stat_atk_fis, stat_atk_esp, stat_def, stat_def_esp, stat_speed,
    unlocked_abilities, original_trainer, origem, nature, trait, vinculado
  ) values (
    v_user, v_species.id, v_local, case when v_local = 'team' then v_time else null end,
    1, 0, v_stats.stat_hp, v_shiny, v_rarity::public.rarity_tier, false,
    v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6],
    v_stats.stat_hp, v_stats.stat_atk_fis, v_stats.stat_atk_esp, v_stats.stat_def, v_stats.stat_def_esp, v_stats.stat_speed,
    (select coalesce(array_agg(move_id), '{}') from public.species_moves where species_id = v_species.id and level_req <= 1),
    v_nome_treinador, 'ovo', v_nature, v_trait, v_ovo.vinculado
  ) returning id into v_id;

  return jsonb_build_object(
    'ok', true, 'pokeId', v_id, 'speciesId', v_species.id, 'rarity', v_rarity, 'isShiny', v_shiny,
    'local', v_local::text, 'nature', v_nature, 'trait', v_trait,
    'mensagem', format('%s nasceu!', v_species.name)
  );
end;
$$;

create or replace function public._sortear_contrato(p_user uuid, p_dia date, p_slot int)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_biomas text[];
  v_raridade text;
  v_sorteio numeric := random() * 100;
  v_esp record;
  v_shiny boolean;
  v_alvo int;
  v_base bigint;
begin
  select array_agg(distinct k) into v_biomas from (
    select 'campo_aberto' as k
    union all
    select key from public.players p, jsonb_each(coalesce(p.bioma_progress, '{}'::jsonb))
      where p.user_id = p_user and jsonb_typeof(value) = 'number' and value::text::numeric >= 1
  ) b;

  select q.chave into v_raridade from (
    select c.chave, sum(c.peso) over (order by c.ord rows between unbounded preceding and current row) as ate
    from (values
      (1, 'comum', 50.0::numeric),
      (2, 'incomum', 28.0),
      (3, 'raro', 15.0),
      (4, 'ultra', 6.0),
      (5, 'legendary', 1.0)
    ) as c(ord, chave, peso)
  ) q where q.ate > v_sorteio order by q.ate limit 1;
  v_raridade := coalesce(v_raridade, 'comum');

  -- Contrato de shiny parou de ser sorteado: shiny ficou raro demais para cumprir.
  v_shiny := false;

  select c.species_id, c.base_id, max(c.peso) as peso into v_esp
    from public.ovo_catalogo c
    where c.bioma = any(v_biomas)
      and c.peso >= case when v_shiny then 20 else 5 end
      and c.species_id not in (
        select species_id from public.player_contratos where user_id = p_user and dia = p_dia
      )
    group by c.species_id, c.base_id
    order by random() limit 1;
  if not found then
    -- Sem especie elegivel pro shiny (bioma pobre): cai pra contrato normal.
    v_shiny := false;
    select c.species_id, c.base_id, max(c.peso) as peso into v_esp
      from public.ovo_catalogo c
      where c.bioma = any(v_biomas) and c.peso >= 5
        and c.species_id not in (
          select species_id from public.player_contratos where user_id = p_user and dia = p_dia
        )
      group by c.species_id, c.base_id
      order by random() limit 1;
    if not found then return; end if;
  end if;

  if v_shiny then
    v_alvo := 1;
    select coalesce(shiny_kills, 0) into v_base from public.player_pokedex
      where user_id = p_user and species_id = v_esp.species_id;
  else
    v_alvo := greatest(10, round((case v_raridade
      when 'comum' then 50 when 'incomum' then 100 when 'raro' then 200
      when 'ultra' then 400 else 800 end) * least(1.0, v_esp.peso / 30.0))::int);
    select coalesce(normal_kills, 0) + coalesce(shiny_kills, 0) into v_base from public.player_pokedex
      where user_id = p_user and species_id = v_esp.species_id;
  end if;

  insert into public.player_contratos (user_id, dia, slot, species_id, base_id, raridade, tipo, alvo, base)
  values (p_user, p_dia, p_slot, v_esp.species_id, v_esp.base_id, v_raridade,
    case when v_shiny then 'shiny' else 'abates' end, v_alvo, coalesce(v_base, 0));
end;
$$;

commit;
