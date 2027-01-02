-- Trajeto anonimo da demo (02/01/2027): quais passos cada VISITA alcancou, e quando.
--
-- `visita` e um numero aleatorio do navegador, trocado a cada 24 h e nunca
-- ligado a conta. Sem nome, e-mail ou IP. Apagado depois de 90 dias. Aceita
-- anon: so conhece os passos da lista, um por visita, e para em 20 mil linhas
-- por dia. Leitura so por service_role (RLS ligada e sem policy).
begin;

create table if not exists public.demo_trajeto (
  visita uuid not null,
  passo text not null,
  em timestamptz not null default now(),
  aparelho text not null,
  origem text not null,
  carga_ms integer,
  primary key (visita, passo)
);
create index if not exists demo_trajeto_em_idx on public.demo_trajeto (em);
alter table public.demo_trajeto enable row level security;
revoke all on table public.demo_trajeto from public, anon, authenticated;
grant select on table public.demo_trajeto to service_role;

create or replace function public.marcar_trajeto_da_demo(
  p_visita uuid, p_passo text, p_origem text, p_aparelho text, p_carga_ms integer default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_visita is null or p_passo is null or p_passo not in (
    'abriu', 'carregada', 'visual', 'inicial', 'andar', 'kit', 'abrir-hunt', 'primeira-vitoria', 'ligar-bot',
    'primeira-captura', 'explorar', 'cacar', 'comprar', 'rival', 'voltar', 'enfermeira', 'metas',
    'cadastro', 'livre', 'cadastro-aberto', 'cadastro-fechado', 'cadastro-erro', 'conta-criada'
  ) then
    return;
  end if;
  if p_passo = 'abriu' then
    delete from public.demo_trajeto where em < now() - interval '90 days';
  end if;
  if exists (select 1 from public.demo_trajeto where em > now() - interval '1 day' offset 20000) then
    return;
  end if;
  insert into public.demo_trajeto (visita, passo, aparelho, origem, carga_ms)
  values (
    p_visita, p_passo,
    case when p_aparelho in ('celular', 'tablet', 'pc') then p_aparelho else 'pc' end,
    coalesce(nullif(left(regexp_replace(lower(coalesce(p_origem, '')), '[^a-z0-9._-]', '', 'g'), 40), ''), 'direto'),
    case when p_carga_ms between 0 and 600000 then p_carga_ms end
  )
  on conflict (visita, passo) do nothing;
end $$;

revoke all on function public.marcar_trajeto_da_demo(uuid, text, text, text, integer) from public;
grant execute on function public.marcar_trajeto_da_demo(uuid, text, text, text, integer) to anon, authenticated;

commit;
