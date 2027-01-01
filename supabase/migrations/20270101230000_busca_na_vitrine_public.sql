-- Busca por qualquer palavra na vitrine de POKE do Mercado: o cliente resolve o
-- termo (golpe, habilidade, tipo...) em especies e o servidor filtra por elas.
-- p_termo continua para o cliente ja publicado.
begin;

drop function if exists public.vitrine_de_pokes(text, text[], text[], boolean, integer, integer, boolean, text, integer, integer);

create or replace function public.vitrine_de_pokes(p_termo text DEFAULT NULL::text, p_moedas text[] DEFAULT NULL::text[], p_raridades text[] DEFAULT NULL::text[], p_shiny boolean DEFAULT NULL::boolean, p_nivel_min integer DEFAULT NULL::integer, p_iv_min integer DEFAULT NULL::integer, p_so_lance boolean DEFAULT NULL::boolean, p_ordem text DEFAULT 'raridade'::text, p_pagina integer DEFAULT 0, p_por_pagina integer DEFAULT 24, p_especies text[] DEFAULT NULL::text[])
returns table(species_id text, is_shiny boolean, iv_faixa text, currency text, anuncios integer, a_partir_de integer, maior_nivel integer, recente timestamp with time zone, raridades text[], menor_nivel integer, maior_iv integer, total bigint)
language sql
stable
set search_path = public
as $$

  with filtrados as (
    select a.*, public.faixa_de_iv(a.iv_percent) as faixa
    from public.mercado_anuncios_ativos a
    where (p_termo is null or a.species_id ilike '%' || lower(p_termo) || '%')
      and (p_especies is null or a.species_id = any(p_especies))
      and (p_moedas is null or a.currency = any(p_moedas))
      and (p_raridades is null or a.rarity::text = any(p_raridades))
      and (p_shiny is not true or a.is_shiny)
      and (p_nivel_min is null or a.level >= p_nivel_min)
      and (p_iv_min is null or a.iv_percent >= p_iv_min)
      and (p_so_lance is not true or a.apenas_oferta)
  ),
  grupos as (
    select
      f.species_id, f.is_shiny, f.faixa as iv_faixa, f.currency,
      count(*)::int as anuncios,
      min(case
        when f.modo = 'leilao' then coalesce(f.melhor_oferta + coalesce(f.incremento_minimo, 1), f.lance_minimo)
        when f.apenas_oferta or f.price is null then null
        else f.price
      end)::int as a_partir_de,
      max(f.level)::int as maior_nivel,
      max(f.created_at) as recente,
      array_agg(distinct f.rarity::text) as raridades,
      min(f.level)::int as menor_nivel,
      max(f.iv_percent)::int as maior_iv,
      max(array_position(array['comum', 'incomum', 'raro', 'ultra', 'legendary', 'mythic'], f.rarity::text)) as nota_de_raridade
    from filtrados f
    group by f.species_id, f.is_shiny, f.faixa, f.currency
  )
  select g.species_id, g.is_shiny, g.iv_faixa, g.currency, g.anuncios, g.a_partir_de, g.maior_nivel, g.recente,
    g.raridades, g.menor_nivel, g.maior_iv, count(*) over () as total
  from grupos g
  order by
    case when p_ordem = 'raridade' then -g.nota_de_raridade end nulls last,
    case when p_ordem = 'anunciados' then -g.anuncios end nulls last,
    case when p_ordem = 'recente' then g.recente end desc nulls last,
    case when p_ordem = 'nivel' then -g.maior_nivel end nulls last,
    case when p_ordem = 'iv' then g.iv_faixa end desc nulls last,
    g.a_partir_de asc nulls last,
    g.species_id, g.is_shiny, g.iv_faixa, g.currency
  limit least(greatest(coalesce(p_por_pagina, 24), 1), 60)
  offset greatest(coalesce(p_pagina, 0), 0) * least(greatest(coalesce(p_por_pagina, 24), 1), 60)
$$;

revoke execute on function public.vitrine_de_pokes(text, text[], text[], boolean, integer, integer, boolean, text, integer, integer, text[]) from public, anon;
grant execute on function public.vitrine_de_pokes(text, text[], text[], boolean, integer, integer, boolean, text, integer, integer, text[]) to authenticated, service_role;

commit;
