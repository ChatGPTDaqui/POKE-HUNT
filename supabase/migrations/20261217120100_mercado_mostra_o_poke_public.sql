-- Mercado mostra o POKE de verdade (17/12/2026): a view passa a trazer IVs e
-- natureza do POKE anunciado (o cliente calcula os atributos reais), e cada
-- grupo da vitrine diz quais raridades tem a venda, o menor nivel e o maior IV.
-- Colunas novas so no FIM da view, para `create or replace` aceitar.
begin;

create or replace view public.mercado_anuncios_ativos with (security_invoker = false) as
 SELECT l.id,
    l.seller_id,
    l.poke_uid,
    l.price,
    l.currency,
    l.status,
    l.apenas_oferta,
    l.species_id,
    l.level,
    l.rarity,
    l.is_shiny,
    l.iv_percent,
    l.modo,
    l.expira_em,
    l.lance_minimo,
    l.incremento_minimo,
    l.created_at,
    l.sold_at,
    l.buyer_id,
    l.reservado_para,
    r.trainer_name AS reservado_nome,
    t.trainer_name AS vendedor,
    (( SELECT count(*) AS count
           FROM public.market_offers o
          WHERE ((o.listing_id = l.id) AND (o.status = 'pendente'::text))))::integer AS ofertas,
    ( SELECT max(o.valor) AS max
           FROM public.market_offers o
          WHERE ((o.listing_id = l.id) AND (o.status = 'pendente'::text))) AS melhor_oferta,
    p.nature,
    p.iv_hp,
    p.iv_atk_fis,
    p.iv_atk_esp,
    p.iv_def,
    p.iv_def_esp,
    p.iv_speed
   FROM (((public.market_listings l
     JOIN public.treinadores_publico t ON ((t.user_id = l.seller_id)))
     LEFT JOIN public.treinadores_publico r ON ((r.user_id = l.reservado_para)))
     LEFT JOIN public.pokemon_instances p ON ((p.id = l.poke_uid)))
  WHERE ((l.status = 'ativo'::text) AND ((l.reservado_para IS NULL) OR (l.reservado_para = auth.uid()) OR (l.seller_id = auth.uid())));

drop function if exists public.vitrine_de_pokes(text, text[], text[], boolean, integer, integer, boolean, text, integer, integer);
create function public.vitrine_de_pokes(p_termo text DEFAULT NULL::text, p_moedas text[] DEFAULT NULL::text[], p_raridades text[] DEFAULT NULL::text[], p_shiny boolean DEFAULT NULL::boolean, p_nivel_min integer DEFAULT NULL::integer, p_iv_min integer DEFAULT NULL::integer, p_so_lance boolean DEFAULT NULL::boolean, p_ordem text DEFAULT 'preco'::text, p_pagina integer DEFAULT 0, p_por_pagina integer DEFAULT 24)
returns table(species_id text, is_shiny boolean, iv_faixa text, currency text, anuncios integer, a_partir_de integer, maior_nivel integer, recente timestamp with time zone, raridades text[], menor_nivel integer, maior_iv integer, total bigint)
language sql
stable
set search_path = public
as $$

  with filtrados as (
    select a.*, public.faixa_de_iv(a.iv_percent) as faixa
    from public.mercado_anuncios_ativos a
    where (p_termo is null or a.species_id ilike '%' || lower(p_termo) || '%')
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
      max(f.iv_percent)::int as maior_iv
    from filtrados f
    group by f.species_id, f.is_shiny, f.faixa, f.currency
  )
  select g.*, count(*) over () as total
  from grupos g
  order by
    case when p_ordem = 'anunciados' then -g.anuncios end nulls last,
    case when p_ordem = 'recente' then g.recente end desc nulls last,
    case when p_ordem = 'nivel' then -g.maior_nivel end nulls last,
    case when p_ordem = 'iv' then g.iv_faixa end desc nulls last,
    g.a_partir_de asc nulls last,
    g.species_id, g.is_shiny, g.iv_faixa, g.currency
  limit least(greatest(coalesce(p_por_pagina, 24), 1), 60)
  offset greatest(coalesce(p_pagina, 0), 0) * least(greatest(coalesce(p_por_pagina, 24), 1), 60)
$$;

revoke execute on function public.vitrine_de_pokes(text, text[], text[], boolean, integer, integer, boolean, text, integer, integer) from public, anon;
grant execute on function public.vitrine_de_pokes(text, text[], text[], boolean, integer, integer, boolean, text, integer, integer) to authenticated, service_role;

commit;
