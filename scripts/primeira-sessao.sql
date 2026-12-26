-- Onde o novato estava quando parou (26/12/2026). SO LEITURA, so agregados.
-- "Parou" = linha sem atualizacao ha 48 h e sem dia no diario depois do cadastro.
with s as (
  select p.*,
         p.atualizado_em < now() - interval '48 hours'
         and not exists (select 1 from public.player_diario d
                          where d.user_id = p.user_id
                            and d.dia > (u.created_at at time zone 'America/Sao_Paulo')::date) as parou
    from public.primeira_sessao p
    join auth.users u on u.id = p.user_id
   where coalesce(u.email, '') not like '%.pokehunt.local'
     and not exists (select 1 from public.pvp_bots b where b.user_id = u.id)
),
cortes as (
  select '1. ultima tela' as corte, ultima_tela as faixa, parou from s
  union all
  select '2. tempo jogado',
         case when segundos < 60 then 'a. ate 1 min' when segundos < 300 then 'b. 1 a 5 min'
              when segundos < 900 then 'c. 5 a 15 min' when segundos < 3600 then 'd. 15 a 60 min'
              else 'e. mais de 1 h' end, parou
    from s
  union all
  select '3. marco alcancado', m, parou from s, jsonb_object_keys(s.marcos) as m
)
select corte, faixa,
       count(*) filter (where parou)     as pararam,
       count(*) filter (where not parou) as seguem
  from cortes
 group by 1, 2
 order by 1, 2;
