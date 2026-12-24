-- Funil da demo (24/12/2026): quantos visitantes chegaram a cada passo, por dia.
--
-- Contador ANONIMO. Quem chama ainda nao tem conta, entao a funcao aceita anon;
-- o pior abuso possivel e inflar um numero, e por isso ela so conhece os passos
-- da lista e nao guarda nada de quem chamou. Leitura so por service_role (RLS
-- ligada e sem policy).
begin;

create table if not exists public.demo_funil (
  dia date not null default (now() at time zone 'America/Sao_Paulo')::date,
  passo text not null,
  total integer not null default 0,
  primary key (dia, passo)
);
alter table public.demo_funil enable row level security;
revoke all on table public.demo_funil from public, anon, authenticated;
grant select on table public.demo_funil to service_role;

create or replace function public.marcar_passo_da_demo(p_passo text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_passo is null or p_passo not in (
    'abriu', 'visual', 'inicial', 'andar', 'kit', 'abrir-hunt', 'primeira-vitoria', 'ligar-bot',
    'primeira-captura', 'explorar', 'cacar', 'comprar', 'rival', 'voltar', 'enfermeira', 'metas',
    'cadastro', 'livre', 'conta-criada'
  ) then
    return;
  end if;
  insert into public.demo_funil (dia, passo, total)
  values ((now() at time zone 'America/Sao_Paulo')::date, p_passo, 1)
  on conflict (dia, passo) do update set total = public.demo_funil.total + 1;
end $$;

revoke all on function public.marcar_passo_da_demo(text) from public;
grant execute on function public.marcar_passo_da_demo(text) to anon, authenticated;

commit;
