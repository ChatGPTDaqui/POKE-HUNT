-- Primeira sessao por conta (26/12/2026): onde o novato esta quando para.
--
-- Uma linha por conta, escrita so nas primeiras 24 h: ultima tela, segundos com
-- o jogo visivel e o horario da primeira vez de cada marco. RLS ligada e sem
-- policy: o jogador nao le nem escreve a tabela, so a RPC. Apagar a conta apaga
-- a linha (cascade). Aditiva: cliente publicado antes disto nao chama nada.
begin;

create table if not exists public.primeira_sessao (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ultima_tela text not null,
  segundos integer not null default 0,
  marcos jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
alter table public.primeira_sessao enable row level security;
revoke all on table public.primeira_sessao from public, anon, authenticated;
grant select on table public.primeira_sessao to service_role;

create or replace function public.registrar_primeira_sessao(p_tela text, p_segundos integer, p_marcos text[])
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := auth.uid();
  v_novos jsonb;
begin
  if v_user_id is null or p_tela is null or p_tela !~ '^[a-z]{1,20}$' then
    return;
  end if;
  -- So o primeiro dia: depois disso nada e guardado.
  if not exists (select 1 from auth.users u
                  where u.id = v_user_id and u.created_at > now() - interval '24 hours') then
    return;
  end if;

  select coalesce(jsonb_object_agg(m, now()), '{}'::jsonb) into v_novos
    from unnest(p_marcos) as m
   where m in ('entrou', 'abriu_hunt', 'desmaiou', 'sem_pokebola', 'abriu_hunts', 'abriu_equipe',
               'abriu_mochila', 'abriu_loja', 'abriu_diario');

  insert into public.primeira_sessao as s (user_id, ultima_tela, segundos, marcos)
  values (v_user_id, p_tela, least(greatest(coalesce(p_segundos, 0), 0), 120), v_novos)
  on conflict (user_id) do update set
    ultima_tela = excluded.ultima_tela,
    segundos = least(s.segundos + excluded.segundos, 86400),
    -- O que ja estava vence: fica o horario da PRIMEIRA vez.
    marcos = excluded.marcos || s.marcos,
    atualizado_em = now();
end $$;

revoke all on function public.registrar_primeira_sessao(text, integer, text[]) from public;
revoke execute on function public.registrar_primeira_sessao(text, integer, text[]) from anon;
grant execute on function public.registrar_primeira_sessao(text, integer, text[]) to authenticated;

commit;
