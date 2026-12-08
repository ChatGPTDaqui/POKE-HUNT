-- 08/12/2026: Mythic fica 5x mais raro (0,05 -> 0,01; a diferenca vai para
-- Comum, 69 -> 69,04). Mesmos pesos de src/data/rarity.ts; so o sorteio muda.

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
  v_shiny := random() < (coalesce(v_catch_rate, 45)::numeric / 255) * (1.0 / 8192) * 100;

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
