-- Ficha completa no Mercado (26/12/2026): o comprador ve o POKE inteiro antes de
-- pagar (IVs, atributos, natureza, habilidade, golpes, treinador original).
-- Coluna nova so no FIM da view, sem o dono: cliente antigo a ignora.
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
    p.iv_speed,
    case when p.id is null then null else to_jsonb(p) - 'user_id' - 'updated_at' end as poke
   FROM (((public.market_listings l
     JOIN public.treinadores_publico t ON ((t.user_id = l.seller_id)))
     LEFT JOIN public.treinadores_publico r ON ((r.user_id = l.reservado_para)))
     LEFT JOIN public.pokemon_instances p ON ((p.id = l.poke_uid)))
  WHERE ((l.status = 'ativo'::text) AND ((l.reservado_para IS NULL) OR (l.reservado_para = auth.uid()) OR (l.seller_id = auth.uid())));

commit;
