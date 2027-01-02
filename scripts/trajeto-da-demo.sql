-- Trajeto anonimo da demo (02/01/2027). SO LEITURA, so agregados.
-- "Ultimo passo" = o mais recente de cada visita. Visitas da ultima hora ficam de fora.
with v as (
  select visita, min(aparelho) as aparelho, min(origem) as origem, max(carga_ms) as carga_ms,
         (array_agg(passo order by em desc))[1] as ultimo,
         bool_or(passo = 'carregada') as carregou, bool_or(passo = 'conta-criada') as criou
    from public.demo_trajeto group by visita
   having max(em) < now() - interval '1 hour'
),
passos as (
  select passo, em - lag(em) over (partition by visita order by em) as desde_o_anterior
    from public.demo_trajeto
),
painel as (
  select '1. onde a visita parou' as bloco, ultimo as linha, jsonb_build_object('visitas', count(*)) as valor
    from v where not criou group by ultimo
  union all
  select '2. por aparelho', aparelho, jsonb_build_object('visitas', count(*), 'carregaram', count(*) filter (where carregou),
         'contas', count(*) filter (where criou), 'carga_mediana_ms', percentile_cont(0.5) within group (order by carga_ms))
    from v group by aparelho
  union all
  select '3. por origem', origem, jsonb_build_object('visitas', count(*), 'carregaram', count(*) filter (where carregou),
         'contas', count(*) filter (where criou))
    from v group by origem
  union all
  select '4. segundos ate cada passo (mediana)', passo,
         jsonb_build_object('segundos', round(percentile_cont(0.5) within group (order by extract(epoch from desde_o_anterior))::numeric, 1))
    from passos where desde_o_anterior is not null group by passo
)
select bloco, linha, valor from painel order by 1, 2;
