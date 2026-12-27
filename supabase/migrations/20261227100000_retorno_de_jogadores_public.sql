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

commit;
