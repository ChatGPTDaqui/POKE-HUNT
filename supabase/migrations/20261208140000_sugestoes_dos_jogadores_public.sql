-- Sugestões e melhorias enviadas pelo banner do reset (08/12/2026).
-- Só o dono do jogo lê (painel do Supabase); o jogador só envia, pela RPC.
begin;

create table if not exists public.sugestoes (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 3 and 1000),
  criada_em timestamptz not null default now()
);
create index if not exists sugestoes_user_criada_idx on public.sugestoes (user_id, criada_em desc);
alter table public.sugestoes enable row level security;
-- Sem policy e sem grant: nenhum papel do cliente lê ou grava a tabela direto.
revoke all on public.sugestoes from public, anon, authenticated;

create or replace function public.enviar_sugestao(p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_texto text := btrim(coalesce(p_texto, ''));
begin
  if v_user is null then raise exception 'sem sessão'; end if;
  if char_length(v_texto) < 3 then raise exception 'sugestão muito curta'; end if;
  if char_length(v_texto) > 1000 then raise exception 'sugestão muito longa (máximo 1000 caracteres)'; end if;
  -- Limite contra spam: 5 por jogador a cada 24 h.
  if (select count(*) from public.sugestoes where user_id = v_user and criada_em > now() - interval '24 hours') >= 5 then
    raise exception 'limite de 5 sugestões por dia atingido';
  end if;
  insert into public.sugestoes (user_id, texto) values (v_user, v_texto);
end;
$$;

revoke execute on function public.enviar_sugestao(text) from public, anon;
grant execute on function public.enviar_sugestao(text) to authenticated;

commit;
