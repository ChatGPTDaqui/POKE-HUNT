-- De onde vêm e onde jogam (27/12/2026). SÓ LEITURA, só agregados.

-- 1) Chegadas à demo e contas criadas por ela, por origem e aparelho (30 dias).
select origem, aparelho, modo,
       sum(total) filter (where passo = 'abriu')        as abriram_a_demo,
       sum(total) filter (where passo = 'conta-criada') as criaram_conta
  from public.acesso_origem
 where dia > current_date - 30
 group by 1, 2, 3
 order by abriram_a_demo desc nulls last;

-- 2) Contas novas: quem voltou em outro dia e quem parou.
with s as (
  select p.*,
         exists (select 1 from public.player_diario d
                  where d.user_id = p.user_id
                    and d.dia > (u.created_at at time zone 'America/Sao_Paulo')::date) as voltou
    from public.primeira_sessao p
    join auth.users u on u.id = p.user_id
   where p.origem is not null
     and coalesce(u.email, '') not like '%.pokehunt.local'
     and not exists (select 1 from public.pvp_bots b where b.user_id = u.id)
)
select origem, aparelho, modo,
       count(*) as contas,
       count(*) filter (where voltou) as voltaram,
       count(*) filter (where not voltou and atualizado_em < now() - interval '48 hours') as pararam,
       percentile_cont(0.5) within group (order by segundos) as mediana_de_segundos
  from s
 group by 1, 2, 3
 order by contas desc;

-- 3) Retenção por semana de cadastro: voltou no dia seguinte e 7 dias depois.
-- Só dados que já existiam (diário); semana recente ainda não completou o prazo.
with c as (
  select u.id, (u.created_at at time zone 'America/Sao_Paulo')::date as dia_zero
    from auth.users u
   where coalesce(u.email, '') not like '%.pokehunt.local'
     and not exists (select 1 from public.pvp_bots b where b.user_id = u.id)
     and u.created_at > now() - interval '60 days'
)
select date_trunc('week', dia_zero)::date as semana,
       count(*) as contas,
       count(*) filter (where exists (select 1 from public.player_diario d where d.user_id = c.id and d.dia = c.dia_zero + 1)) as voltaram_no_dia_seguinte,
       count(*) filter (where exists (select 1 from public.player_diario d where d.user_id = c.id and d.dia = c.dia_zero + 7)) as voltaram_no_7o_dia
  from c
 group by 1
 order by 1;

-- 4) Em que passo da demo os visitantes param (30 dias).
select passo, sum(total) as vezes
  from public.demo_funil
 where dia > current_date - 30
 group by 1
 order by vezes desc;
