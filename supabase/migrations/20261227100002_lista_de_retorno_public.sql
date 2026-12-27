-- 26/12/2026: quem pode receber o e-mail de retorno. So producao e so service_role
-- (devolve e-mail de jogador). Aditiva.
begin;

create or replace function public.lista_de_retorno()
returns table (user_id uuid, email text, nick text, faixa text, visto_em timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  with contas as (
    select u.id, u.email::text as email, p.trainer_name::text as nick, u.created_at,
           greatest(u.created_at, u.last_sign_in_at,
             (select max(g.last_flush_at) from public.game_sessions g where g.user_id = u.id),
             (select (max(d.dia) + time '12:00') at time zone 'America/Sao_Paulo'
                from public.player_diario d where d.user_id = u.id),
             (select s.atualizado_em from public.primeira_sessao s where s.user_id = u.id)) as visto
      from auth.users u
      join public.players p on p.user_id = u.id
     where u.email is not null
       and u.email not like '%.pokehunt.local'
       and not exists (select 1 from public.pvp_bots b where b.user_id = u.id)
       and not exists (select 1 from public.admins a where a.user_id = u.id)
       and not exists (select 1 from public.retorno_saida x where x.user_id = u.id)
  ),
  faixas as (
    select c.*, case
             when c.visto <= now() - interval '120 days' then null
             when c.visto <= now() - interval '30 days' then '30d'
             when c.visto <= now() - interval '7 days' then '7d'
             when c.visto between now() - interval '72 hours' and now() - interval '24 hours'
                  and c.visto < c.created_at + interval '24 hours' then '1d'
           end as faixa
      from contas c
  )
  select f.id, f.email, f.nick, f.faixa, f.visto
    from faixas f
   where f.faixa is not null
     and not exists (select 1 from public.retorno_contatos r
                      where r.user_id = f.id and (r.faixa = f.faixa or r.faixa = '30d'))
   order by f.faixa, f.visto desc;
$$;
revoke all on function public.lista_de_retorno() from public, anon, authenticated;
grant execute on function public.lista_de_retorno() to service_role;

commit;
