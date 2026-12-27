-- 27/12/2026: origem e aparelho dos jogadores (public). Guarda só o nome do site de
-- onde a pessoa veio, o tipo de aparelho e se abriu como app. Aditiva.
begin;

-- Contador anônimo por dia, como o `demo_funil`: quem chama pode não ter conta.
create table if not exists public.acesso_origem (
  dia date not null default (now() at time zone 'America/Sao_Paulo')::date,
  passo text not null,
  origem text not null,
  aparelho text not null,
  modo text not null,
  total integer not null default 0,
  primary key (dia, passo, origem, aparelho, modo)
);
alter table public.acesso_origem enable row level security;
revoke all on table public.acesso_origem from public, anon, authenticated;
grant select on table public.acesso_origem to service_role;

create or replace function public.marcar_origem(p_passo text, p_origem text, p_aparelho text, p_modo text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_dia date := (now() at time zone 'America/Sao_Paulo')::date;
  v_origem text := p_origem;
begin
  if p_passo is null or p_passo not in ('abriu', 'conta-criada')
     or p_aparelho is null or p_aparelho not in ('celular', 'tablet', 'pc')
     or p_modo is null or p_modo not in ('app', 'navegador')
     or v_origem is null or v_origem !~ '^[a-z0-9._-]{1,40}$' then
    return;
  end if;
  -- A função aceita anon: origem inventada não faz a tabela crescer sem fim.
  if (select count(*) from public.acesso_origem a where a.dia = v_dia) >= 300
     and not exists (select 1 from public.acesso_origem a where a.dia = v_dia and a.origem = v_origem) then
    v_origem := 'outra';
  end if;
  insert into public.acesso_origem (dia, passo, origem, aparelho, modo, total)
  values (v_dia, p_passo, v_origem, p_aparelho, p_modo, 1)
  on conflict (dia, passo, origem, aparelho, modo) do update set total = public.acesso_origem.total + 1;
end $$;
revoke all on function public.marcar_origem(text, text, text, text) from public;
grant execute on function public.marcar_origem(text, text, text, text) to anon, authenticated;

-- Por conta, na linha das primeiras 24 h: cruza com abandono e retorno.
alter table public.primeira_sessao
  add column if not exists origem text,
  add column if not exists aparelho text,
  add column if not exists modo text;

create or replace function public.registrar_origem_da_sessao(p_origem text, p_aparelho text, p_modo text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null
     or p_origem is null or p_origem !~ '^[a-z0-9._-]{1,40}$'
     or p_aparelho is null or p_aparelho not in ('celular', 'tablet', 'pc')
     or p_modo is null or p_modo not in ('app', 'navegador') then
    return;
  end if;
  -- Vale a primeira vez.
  update public.primeira_sessao set origem = p_origem, aparelho = p_aparelho, modo = p_modo
   where user_id = auth.uid() and origem is null;
end $$;
revoke all on function public.registrar_origem_da_sessao(text, text, text) from public;
revoke execute on function public.registrar_origem_da_sessao(text, text, text) from anon;
grant execute on function public.registrar_origem_da_sessao(text, text, text) to authenticated;

commit;
