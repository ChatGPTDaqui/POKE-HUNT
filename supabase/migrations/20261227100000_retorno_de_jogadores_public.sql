-- 26/12/2026: retorno de jogadores parados (public). Aditiva. Desenho:
-- docs/planos/2026-12-26-retorno-de-jogadores.md
begin;

alter table public.players add column if not exists bonus_exp_ate timestamptz null;

-- Um registro por e-mail enviado. Escrita: scripts/retorno (service role) e a RPC abaixo.
create table if not exists public.retorno_contatos (
  user_id uuid not null references auth.users (id) on delete cascade,
  faixa text not null check (faixa in ('1d','7d','30d')),
  enviado_em timestamptz not null default now(),
  ativado_em timestamptz null,
  primary key (user_id, faixa)
);
alter table public.retorno_contatos enable row level security;
revoke all on table public.retorno_contatos from public, anon, authenticated;
grant select, insert on table public.retorno_contatos to service_role;

create table if not exists public.retorno_saida (
  user_id uuid primary key references auth.users (id) on delete cascade,
  saiu_em timestamptz not null default now()
);
alter table public.retorno_saida enable row level security;
revoke all on table public.retorno_saida from public, anon, authenticated;
grant select, insert on table public.retorno_saida to service_role;

-- Convite pendente: presente (7d/30d), com menos de 30 dias, sem outra ativacao em 60.
create or replace function public.convite_de_retorno()
returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
           'desde', c.enviado_em - (case c.faixa when '30d' then interval '30 days' else interval '7 days' end))
    from public.retorno_contatos c
   where c.user_id = auth.uid() and c.faixa <> '1d' and c.ativado_em is null
     and c.enviado_em > now() - interval '30 days'
     and not exists (select 1 from public.retorno_contatos o
                      where o.user_id = c.user_id and o.ativado_em > now() - interval '60 days')
   order by c.enviado_em desc limit 1;
$$;
revoke all on function public.convite_de_retorno() from public, anon;
grant execute on function public.convite_de_retorno() to authenticated;

create or replace function public.ativar_bonus_retorno()
returns timestamptz
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := auth.uid();
  v_ate timestamptz := now() + interval '25 hours';
begin
  if v_user_id is null then
    raise exception 'nao autenticado' using errcode = '28000';
  end if;
  -- Serializa com as outras escritas do jogador (PH-67), inclusive dois cliques.
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));
  if public.convite_de_retorno() is null then
    raise exception 'Nenhum bonus para ativar.' using errcode = 'P0001';
  end if;
  update public.retorno_contatos set ativado_em = now()
   where user_id = v_user_id and faixa <> '1d' and ativado_em is null
     and enviado_em > now() - interval '30 days';
  update public.players set bonus_exp_ate = v_ate where user_id = v_user_id;
  return v_ate;
end;
$$;
revoke all on function public.ativar_bonus_retorno() from public, anon;
grant execute on function public.ativar_bonus_retorno() to authenticated;

-- 26/12/2026: quem pode receber o e-mail de retorno. So producao e so service_role
-- (devolve e-mail de jogador). Aditiva.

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
