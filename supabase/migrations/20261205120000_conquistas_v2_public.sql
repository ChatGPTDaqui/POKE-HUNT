-- Conquistas v2 (05/12/2026): pesquisa em docs/planos/2026-12-05-conquistas-e-titulos-pesquisa.md.
-- GERADA de scripts/conquistas/molde-conquistas-v2.sql por gerar-fundacao.mjs; nao editar a mao.
--  * `conquista_valor`: divisao do PvP pelo maior pico ja alcancado e a metrica
--    `conquistas_do_nivel` (meta Lenda Consagrada). Resto identico a fundacao.
--  * `definir_titulo`: aceita `selo:<categoria>` (categoria completa).
--  * `raridade_das_conquistas()`: % de treinadores com cada conquista. So
--    agregado; base = quem tem "Eu Escolho Voce!" (todo treinador que ja abriu
--    o jogo depois das conquistas).
begin;

create or replace function public.conquista_valor(p_user uuid, p_regra jsonb)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  t text := p_regra->>'t';
  m text := p_regra->>'m';
  especies text[] := case when p_regra ? 'especies'
    then array(select jsonb_array_elements_text(p_regra->'especies')) end;
  filtro jsonb := p_regra->'f';
  so_time boolean := coalesce((p_regra->>'time')::boolean, false);
  escada text[] := array['bronze_1', 'bronze_2', 'bronze_3', 'prata_1', 'prata_2', 'prata_3',
    'ouro_1', 'ouro_2', 'ouro_3', 'platina_1', 'platina_2', 'platina_3',
    'diamante_1', 'diamante_2', 'diamante_3', 'mestre'];
  v numeric := 0;
begin
  if t = 'contador' then
    select coalesce(max(c.valor), 0) into v from public.player_contador c
      where c.user_id = p_user and c.chave = p_regra->>'chave';

  elsif t = 'contadores' then
    select coalesce(sum(c.valor), 0) into v from public.player_contador c
      where c.user_id = p_user
        and c.chave = any (array(select jsonb_array_elements_text(p_regra->'chaves')));

  elsif t = 'abates' then
    select coalesce(sum(d.normal_kills + d.shiny_kills), 0) into v
      from public.player_pokedex d
      left join public.species s on s.id = d.species_id
      where d.user_id = p_user
        and (especies is null or d.species_id = any (especies))
        and (not p_regra ? 'tipo' or s.type1::text = p_regra->>'tipo' or s.type2::text = p_regra->>'tipo');

  elsif t = 'abates_tipos' then
    -- Quantos dos tipos pedidos ja passaram de `alvo_cada` abates.
    select count(*) into v from (
      select x.tipo
      from jsonb_array_elements_text(p_regra->'tipos') x(tipo)
      where (
        select coalesce(sum(d.normal_kills + d.shiny_kills), 0)
        from public.player_pokedex d join public.species s on s.id = d.species_id
        where d.user_id = p_user and (s.type1::text = x.tipo or s.type2::text = x.tipo)
      ) >= (p_regra->>'alvo_cada')::numeric
    ) q;

  elsif t = 'contadores_todos' then
    -- Quantas das chaves pedidas ja passaram de `alvo_cada`.
    select count(*) into v from public.player_contador c
      where c.user_id = p_user
        and c.chave = any (array(select jsonb_array_elements_text(p_regra->'chaves')))
        and c.valor >= (p_regra->>'alvo_cada')::numeric;

  elsif t = 'abates_shiny' then
    select coalesce(sum(d.shiny_kills), 0) into v from public.player_pokedex d where d.user_id = p_user;

  elsif t = 'posse' or t = 'time' then
    select count(*) into v from public.pokemon_instances p
      where p.user_id = p_user
        and p.origem in ('captura', 'inicial', 'recompensa')
        and (t = 'posse' or p.location::text = 'team')
        and public.poke_satisfaz(p.species_id, p.is_shiny, p.rarity::text, p.level,
              array[p.iv_hp, p.iv_atk_fis, p.iv_atk_esp, p.iv_def, p.iv_def_esp, p.iv_speed],
              p.nature, p.trait, filtro);

  elsif t = 'conjunto' then
    select count(distinct p.species_id) into v from public.pokemon_instances p
      where p.user_id = p_user
        and p.origem in ('captura', 'inicial', 'recompensa')
        and (not so_time or p.location::text = 'team')
        and p.species_id = any (especies);

  elsif t = 'colecao' then
    if p_regra->>'de' = 'registradas' then
      select count(distinct d.species_id) into v from public.player_pokedex d
        where d.user_id = p_user and d.normal_kills + d.shiny_kills > 0
          and (especies is null or d.species_id = any (especies));
    elsif p_regra->>'de' = 'possuidas' then
      select count(distinct p.species_id) into v from public.pokemon_instances p
        where p.user_id = p_user and p.origem in ('captura', 'inicial', 'recompensa')
          and (especies is null or p.species_id = any (especies))
          and public.poke_satisfaz(p.species_id, p.is_shiny, p.rarity::text, p.level,
                array[p.iv_hp, p.iv_atk_fis, p.iv_atk_esp, p.iv_def, p.iv_def_esp, p.iv_speed],
                p.nature, p.trait, filtro);
    elsif p_regra->>'de' = 'naturezas' then
      select count(distinct p.nature) into v from public.pokemon_instances p
        where p.user_id = p_user and p.origem in ('captura', 'inicial', 'recompensa')
          and p.nature is not null;
    elsif p_regra->>'de' = 'tipos' then
      select count(distinct x.tipo) into v from (
        select s.type1::text as tipo from public.pokemon_instances p
          join public.species s on s.id = p.species_id
          where p.user_id = p_user and p.origem in ('captura', 'inicial', 'recompensa')
        union
        select s.type2::text from public.pokemon_instances p
          join public.species s on s.id = p.species_id
          where p.user_id = p_user and p.origem in ('captura', 'inicial', 'recompensa')
            and s.type2 is not null
      ) x;
    end if;

  elsif t = 'metrica' then
    if m = 'nivel_treinador' then
      select coalesce(max(trainer_level), 0) into v from public.players where user_id = p_user;
    elsif m = 'pvp_vitorias' then
      select coalesce(max(vitorias), 0) into v from public.pvp_rank where user_id = p_user;
    elsif m = 'pvp_derrotas' then
      select coalesce(max(derrotas), 0) into v from public.pvp_rank where user_id = p_user;
    elsif m = 'pvp_divisao' then
      -- Maior divisao JA alcancada: a de hoje ou o pico de qualquer temporada
      -- (a virada de temporada rebaixa o `pvp_rank`; dez/2026).
      select greatest(
        (select coalesce(max(array_position(escada, divisao)), 0) from public.pvp_rank where user_id = p_user),
        (select coalesce(max(melhor_indice) + 1, 0) from public.pvp_temporada_pico where user_id = p_user)
      ) into v;
    elsif m = 'amigos' then
      select count(*) into v from public.friendships where user_id = p_user;
    elsif m = 'trocas' then
      select count(*) into v from public.troca_log where anfitriao_id = p_user or convidado_id = p_user;
    elsif m = 'vendas_mercado' then
      select count(*) into v from public.market_trades where seller_id = p_user;
    elsif m = 'especialidades_max' then
      select count(*) into v from public.player_especialidades
        where user_id = p_user and dano_nivel >= 5 and defesa_nivel >= 5;
    elsif m = 'especialidade_niveis' then
      select coalesce(sum(dano_nivel + defesa_nivel), 0) into v from public.player_especialidades
        where user_id = p_user;
    elsif m = 'tms' then
      select coalesce(sum(coalesce(cardinality(golpes_de_maquina), 0)), 0) into v
        from public.pokemon_instances
        where user_id = p_user and origem in ('captura', 'inicial', 'recompensa');
    elsif m = 'diario_logins' then
      select count(*) into v from public.player_diario where user_id = p_user and 'login' = any (coletados);
    elsif m = 'dias_jogados' then
      select count(*) into v from public.player_diario where user_id = p_user;
    elsif m = 'lance' then
      select count(*) into v from public.hall_da_fama where user_id = p_user and conquista = 'boss_lance';
    elsif m = 'biomas_estagio' then
      select count(*) into v from public.players pl, jsonb_each_text(coalesce(pl.bioma_progress, '{}'::jsonb)) b
        where pl.user_id = p_user and b.key not like 'nightmare\_%'
          and b.value ~ '^[0-9]+$' and b.value::integer >= (p_regra->>'arg')::integer;
    elsif m = 'pesadelo_estagio' then
      select count(*) into v from public.players pl, jsonb_each_text(coalesce(pl.bioma_progress, '{}'::jsonb)) b
        where pl.user_id = p_user and b.key like 'nightmare\_%'
          and b.value ~ '^[0-9]+$' and b.value::integer >= (p_regra->>'arg')::integer;
    elsif m = 'estagio_do_bioma' then
      select coalesce(max(case when (pl.bioma_progress->>(p_regra->>'arg')) ~ '^[0-9]+$'
        then (pl.bioma_progress->>(p_regra->>'arg'))::integer end), 0) into v
        from public.players pl where pl.user_id = p_user;
    elsif m = 'conquistas' then
      select count(*) into v from public.player_conquistas where user_id = p_user;
    elsif m = 'conquistas_do_nivel' then
      select count(*) into v from public.player_conquistas pc
        join public.conquista_catalogo c on c.id = pc.conquista_id
        where pc.user_id = p_user and c.nivel = p_regra->>'arg';
    end if;

  elsif t = 'platina' then
    select count(*) into v from public.player_conquistas pc
      join public.conquista_catalogo c on c.id = pc.conquista_id
      where pc.user_id = p_user and c.nivel in ('bronze', 'prata', 'ouro');
  end if;

  return coalesce(v, 0);
end;
$$;

create or replace function public.definir_titulo(p_conquista text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_id text := nullif(trim(coalesce(p_conquista, '')), '');
  v_tipo text;
  v_degrau int;
  v_categoria text;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  if v_id is not null and v_id like 'esp:%' then
    v_tipo := split_part(v_id, ':', 2);
    v_degrau := case when split_part(v_id, ':', 3) ~ '^[0-9]{1,2}$' then split_part(v_id, ':', 3)::int end;
    if v_degrau is null or v_degrau not in (3, 7, 10) or v_tipo not in (
      'NORMAL','FIRE','WATER','ELECTRIC','GRASS','ICE','FIGHTING','POISON',
      'GROUND','FLYING','PSYCHIC','BUG','ROCK','GHOST','DRAGON','DARK','STEEL','FAIRY'
    ) then
      raise exception 'Titulo desconhecido.' using errcode = 'P0001';
    end if;
    if not exists (
      select 1 from public.player_especialidades e
      where e.user_id = v_user_id and e.tipo = v_tipo and greatest(e.dano_nivel, e.defesa_nivel) >= v_degrau
    ) then
      raise exception 'Esse titulo ainda nao e seu.' using errcode = 'P0001';
    end if;
  elsif v_id is not null and v_id like 'selo:%' then
    -- Selo de categoria (dez/2026): TODAS as Bronze/Prata/Ouro da categoria,
    -- secretas incluidas. Mesma conta da tela (src/data/titulos.ts).
    v_categoria := substr(v_id, 6);
    if not exists (select 1 from public.conquista_catalogo c
                   where c.categoria = v_categoria and c.nivel in ('bronze', 'prata', 'ouro')) then
      raise exception 'Titulo desconhecido.' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.conquista_catalogo c
      where c.categoria = v_categoria and c.nivel in ('bronze', 'prata', 'ouro')
        and not exists (select 1 from public.player_conquistas pc
                        where pc.user_id = v_user_id and pc.conquista_id = c.id)
    ) then
      raise exception 'Esse titulo ainda nao e seu.' using errcode = 'P0001';
    end if;
  elsif v_id is not null and not exists (
    select 1 from public.player_conquistas pc
    join public.conquista_catalogo c on c.id = pc.conquista_id
    where pc.user_id = v_user_id and pc.conquista_id = v_id
      and c.nivel in ('ouro', 'impossivel', 'platina')
  ) then
    raise exception 'Esse titulo ainda nao e seu.' using errcode = 'P0001';
  end if;
  -- Mesmo lock das outras escritas em players (PH-67).
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));
  update public.players set titulo = v_id where user_id = v_user_id;
  if not found then raise exception 'jogador nao encontrado' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'titulo', v_id);
end;
$$;


create or replace function public.raridade_das_conquistas()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with base as (
    select count(*)::numeric as n from public.player_conquistas where conquista_id = 'eu_escolho_voce'
  )
  select jsonb_build_object(
    'total', (select n from base),
    'pct', coalesce((
      select jsonb_object_agg(x.id, x.pct) from (
        select c.id, round(100 * count(pc.user_id) / nullif((select n from base), 0), 1) as pct
        from public.conquista_catalogo c
        left join public.player_conquistas pc on pc.conquista_id = c.id
        group by c.id
      ) x
    ), '{}'::jsonb)
  )
$$;
revoke all on function public.raridade_das_conquistas() from public, anon;
grant execute on function public.raridade_das_conquistas() to authenticated;

commit;
