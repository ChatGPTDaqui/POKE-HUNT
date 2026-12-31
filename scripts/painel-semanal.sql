-- Painel semanal (30/12/2026). SÓ LEITURA, só agregados: nenhum e-mail, nome ou id sai daqui.
-- Contas desde o reset (12/12/2026), sem bots, admins e contas de teste.
-- Dia = dia de Brasília; "entrou no dia" = linha em player_diario.
-- D1/D7/D30 só contam quem já teve o dia inteiro para voltar.
-- "Parou" = conta com mais de 3 dias e sem entrar nos últimos 3.
with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
contas as (
  select u.id, (u.created_at at time zone 'America/Sao_Paulo')::date as cadastro
    from auth.users u
    join public.players p on p.user_id = u.id
   where coalesce(u.email, '') not like '%.pokehunt.local'
     and not exists (select 1 from public.pvp_bots b where b.user_id = u.id)
     and not exists (select 1 from public.admins a where a.user_id = u.id)
),
novas as (select * from contas where cadastro >= date '2026-12-12'),
ret as (
  select c.id, c.cadastro, n.n,
         c.cadastro + n.n < h.d as elegivel,
         exists (select 1 from public.player_diario d where d.user_id = c.id and d.dia = c.cadastro + n.n) as voltou
    from novas c cross join hoje h cross join (values (1), (7), (30)) n(n)
),
situacao as (
  select c.id,
         not exists (select 1 from public.player_diario d, hoje h
                      where d.user_id = c.id and d.dia > h.d - 3) as parou
    from novas c, hoje h
   where c.cadastro < h.d - 3
),
ativos as (
  select j.nome, count(distinct d.user_id) as total
    from hoje h
    cross join (values ('ontem', 1), ('7 dias', 7), ('30 dias', 30)) j(nome, dias)
    left join public.player_diario d
      on d.dia >= h.d - j.dias and d.dia < h.d and d.user_id in (select id from contas)
   group by j.nome
),
niveis as (
  select s.parou, p.trainer_level as treinador,
         coalesce((select max(i.level) from public.pokemon_instances i where i.user_id = s.id), 0) as poke
    from situacao s join public.players p on p.user_id = s.id
),
usos as (
  select s.parou, x.sistema, x.usou
    from situacao s
    join public.players p on p.user_id = s.id
    cross join lateral (values
      ('pvp', exists (select 1 from public.pvp_historico h where s.id in (h.anfitriao_id, h.convidado_id))),
      ('ginasio', exists (select 1 from public.ginasio_desafio g where g.user_id = s.id)),
      ('mercado', exists (select 1 from public.market_listings l where s.id in (l.seller_id, l.buyer_id))
               or exists (select 1 from public.market_orders o where o.user_id = s.id)),
      ('troca', exists (select 1 from public.troca_log t where s.id in (t.anfitriao_id, t.convidado_id))),
      ('especialidades', exists (select 1 from public.player_especialidades e where e.user_id = s.id)),
      ('profissoes (desde 29/12)', coalesce(p.profissoes::text, '{}') not in ('{}', 'null'))
    ) x(sistema, usou)
),
painel as (
  select '1. retencao por semana' as bloco,
         to_char(date_trunc('week', cadastro), 'YYYY-MM-DD') || ' D' || lpad(n::text, 2, '0') as linha,
         jsonb_build_object('contas', count(*) filter (where elegivel),
                            'voltaram', count(*) filter (where elegivel and voltou)) as valor
    from ret group by 2 having count(*) filter (where elegivel) > 0
  union all
  select '1b. D1 por origem',
         coalesce(s.origem, 'sem registro'),
         jsonb_build_object('contas', count(*), 'voltaram', count(*) filter (where r.voltou))
    from ret r left join public.primeira_sessao s on s.user_id = r.id
   where r.n = 1 and r.elegivel group by 2
  union all
  select '2. ativos (ate ontem)', nome, jsonb_build_object('contas', total) from ativos
  union all
  select '3. nivel do treinador',
         case when treinador <= 5 then 'a. 1-5' when treinador <= 10 then 'b. 6-10'
              when treinador <= 20 then 'c. 11-20' when treinador <= 40 then 'd. 21-40' else 'e. 41+' end,
         jsonb_build_object('pararam', count(*) filter (where parou), 'seguem', count(*) filter (where not parou))
    from niveis group by 2
  union all
  select '3b. maior nivel de POKE',
         case when poke <= 10 then 'a. ate 10' when poke <= 20 then 'b. 11-20'
              when poke <= 40 then 'c. 21-40' when poke <= 70 then 'd. 41-70' else 'e. 71+' end,
         jsonb_build_object('pararam', count(*) filter (where parou), 'seguem', count(*) filter (where not parou))
    from niveis group by 2
  union all
  select '4. volta apos e-mail', r.faixa,
         jsonb_build_object('enviados', count(*),
           'endereco_valido', count(*) filter (where not exists (select 1 from public.retorno_saida x where x.user_id = r.user_id)),
           'voltaram', count(*) filter (where exists (select 1 from public.player_diario d
                          where d.user_id = r.user_id and d.dia >= (r.enviado_em at time zone 'America/Sao_Paulo')::date)),
           'ativaram_bonus', count(r.ativado_em))
    from public.retorno_contatos r
   where r.user_id in (select id from contas)
   group by r.faixa
  union all
  select '5. uso de sistemas', sistema,
         jsonb_build_object('usou_pararam', count(*) filter (where usou and parou),
                            'pararam', count(*) filter (where parou),
                            'usou_seguem', count(*) filter (where usou and not parou),
                            'seguem', count(*) filter (where not parou))
    from usos group by sistema
)
select bloco, linha, valor from painel order by 1, 2;
