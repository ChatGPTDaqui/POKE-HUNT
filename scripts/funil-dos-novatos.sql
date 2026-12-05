-- Funil dos novatos (FTUE, 05/12/2026). SO LEITURA.
--
-- Rode no SQL Editor do Supabase (ou pelo MCP execute_sql) trocando o schema
-- se precisar medir o dev. Devolve só números agregados por semana de
-- cadastro: nada de e-mail, nome ou id de jogador sai daqui.
--
-- De onde vem cada etapa, sem tabela nova de eventos:
--   cadastro / confirmou ..... auth.users (created_at, email_confirmed_at)
--   escolheu o inicial ....... existe POKE em pokemon_instances
--   abriu a 1ª hunt .......... contador hunt_seg em player_contador (as
--                              game_sessions são apagadas pela retenção; o
--                              contador e a Pokédex não)
--   caçou 5+ min ............. hunt_seg >= 300
--   Passo N coletado ......... recompensa_concedida 'passo:<id>'
--   voltou no D1 / D7 ........ player_diario: abrir_dia() grava uma linha por
--                              dia em que a HUD abriu (dia do diário, BRT)
--
-- Fica de fora: bots de PvP (pvp_bots) e contas do domínio de teste.
with contas as (
  select u.id, u.created_at, u.email_confirmed_at is not null as confirmou,
         (u.created_at at time zone 'America/Sao_Paulo')::date as dia_cadastro
    from auth.users u
   where coalesce(u.email, '') not like '%.pokehunt.local'
     and not exists (select 1 from public.pvp_bots b where b.user_id = u.id)
),
marcos as (
  select c.*,
    exists (select 1 from public.pokemon_instances p where p.user_id = c.id) as inicial,
    coalesce((select valor from public.player_contador k where k.user_id = c.id and k.chave = 'hunt_seg'), 0) as hunt_seg,
    exists (select 1 from public.player_pokedex d where d.user_id = c.id and (d.normal_kills + d.shiny_kills) > 0) as abateu,
    exists (select 1 from public.recompensa_concedida r where r.user_id = c.id and r.chave = 'passo:primeiros_abates') as passo1,
    exists (select 1 from public.recompensa_concedida r where r.user_id = c.id and r.chave = 'passo:primeira_captura') as passo3,
    exists (select 1 from public.recompensa_concedida r where r.user_id = c.id and r.chave = 'passo:equipe_de_dois') as passo4,
    exists (select 1 from public.recompensa_concedida r where r.user_id = c.id and r.chave = 'passo:primeiro_lord') as passo5,
    exists (select 1 from public.player_diario a where a.user_id = c.id and a.dia = c.dia_cadastro + 1) as d1,
    exists (select 1 from public.player_diario a where a.user_id = c.id and a.dia between c.dia_cadastro + 1 and c.dia_cadastro + 7) as volta_7d,
    (select count(*) from public.player_diario a where a.user_id = c.id) as dias_ativos
  from contas c
)
select
  date_trunc('week', dia_cadastro)::date            as semana,
  count(*)                                           as cadastros,
  count(*) filter (where confirmou)                  as confirmaram,
  count(*) filter (where inicial)                    as escolheram_inicial,
  count(*) filter (where abateu or hunt_seg > 0)     as abriram_hunt,
  count(*) filter (where hunt_seg >= 300)            as cacaram_5min,
  count(*) filter (where passo1)                     as passo1,
  count(*) filter (where passo3)                     as passo3_captura,
  count(*) filter (where passo4)                     as passo4_equipe,
  count(*) filter (where passo5)                     as passo5_lord,
  count(*) filter (where d1)                         as voltaram_d1,
  count(*) filter (where volta_7d)                   as voltaram_ate_d7,
  -- D1 só faz sentido para quem já teve o dia seguinte.
  count(*) filter (where dia_cadastro < (now() at time zone 'America/Sao_Paulo')::date) as elegiveis_d1,
  round(avg(dias_ativos), 1)                         as media_dias_ativos
from marcos
group by 1
order by 1 desc;
