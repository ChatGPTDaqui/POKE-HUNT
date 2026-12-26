-- Onde os novatos param (26/12/2026). SO LEITURA, so numeros agregados.
--
-- "Parou" = sem atividade ha 48 h ou mais. Atividade e o mais recente entre o
-- diario (HUD aberta), o ultimo flush de hunt e a atualizacao do jogador.
-- Recorte: contas criadas desde o reset de 11/12/2026, sem bots nem teste.
-- Cada linha: (origem, corte, faixa) -> quantas contas paradas estao ali.
with contas as (
  select u.id, u.created_at,
         case when exists (select 1 from public.recompensa_concedida r
                            where r.user_id = u.id and r.chave = 'demo:v1')
              then 'demo' else 'direto' end as origem
    from auth.users u
   where coalesce(u.email, '') not like '%.pokehunt.local'
     and not exists (select 1 from public.pvp_bots b where b.user_id = u.id)
     and u.created_at >= '2026-12-11 00:00-03'
),
marcos as (
  select c.*,
    greatest(
      c.created_at,
      (select p.updated_at from public.players p where p.user_id = c.id),
      (select max(g.last_flush_at) from public.game_sessions g where g.user_id = c.id),
      (select max(d.dia)::timestamp at time zone 'America/Sao_Paulo' from public.player_diario d where d.user_id = c.id)
    ) as ultima,
    exists (select 1 from public.pokemon_instances i where i.user_id = c.id) as inicial,
    coalesce((select k.valor from public.player_contador k where k.user_id = c.id and k.chave = 'hunt_seg'), 0) as hunt_seg,
    coalesce((select p.trainer_level from public.players p where p.user_id = c.id), 0) as nivel,
    (select count(*) from public.player_diario d where d.user_id = c.id) as dias
  from contas c
),
paradas as (
  select * from marcos where ultima < now() - interval '48 hours'
),
passos(ordem, id) as (
  values (1,'primeiros_abates'),(2,'primeira_captura'),(3,'equipe_de_dois'),(4,'treinador_5'),
         (5,'cinco_especies'),(6,'nivel_8'),(7,'sair_da_rota'),(8,'treinador_10'),(9,'nivel_12'),
         (10,'primeiro_lord'),(11,'equipe_de_quatro'),(12,'primeira_evolucao'),(13,'dois_biomas'),
         (14,'equipe_de_seis'),(15,'primeira_especialidade'),(16,'treinador_20'),(17,'tres_biomas'),
         (18,'estagio_2')
),
cortes as (
  select origem, '1. tempo de caca' as corte,
         case when not inicial then 'a. sem inicial'
              when hunt_seg = 0 then 'b. nunca cacou'
              when hunt_seg < 60 then 'c. ate 1 min'
              when hunt_seg < 300 then 'd. 1 a 5 min'
              when hunt_seg < 1800 then 'e. 5 a 30 min'
              when hunt_seg < 7200 then 'f. 30 min a 2 h'
              else 'g. mais de 2 h' end as faixa
    from paradas
  union all
  select origem, '2. nivel do treinador',
         case when nivel <= 1 then 'a. 1' when nivel < 5 then 'b. 2 a 4' when nivel < 10 then 'c. 5 a 9'
              when nivel < 20 then 'd. 10 a 19' else 'e. 20+' end
    from paradas
  union all
  -- Primeiro passo da Jornada que a conta NAO coletou.
  select p.origem, '3. primeiro passo nao coletado',
         coalesce((select lpad(s.ordem::text, 2, '0') || ' ' || s.id from passos s
                    where not exists (select 1 from public.recompensa_concedida r
                                       where r.user_id = p.id and r.chave = 'passo:' || s.id)
                    order by s.ordem limit 1), '99 todos coletados')
    from paradas p
  union all
  select origem, '4. dias com o jogo aberto',
         case when dias <= 1 then 'a. so 1' when dias = 2 then 'b. 2' when dias <= 4 then 'c. 3 a 4' else 'd. 5+' end
    from paradas
  union all
  select origem, '0. total', 'paradas' from paradas
  union all
  select origem, '0. total', 'todas as contas' from marcos
)
select corte, faixa,
       count(*) filter (where origem = 'demo')   as demo,
       count(*) filter (where origem = 'direto') as direto,
       count(*)                                  as total
  from cortes
 group by 1, 2
 order by 1, 2;
