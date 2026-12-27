-- 27/12/2026: o aviso "Jogar por aqui?" só aparece se o outro aparelho estiver
-- de fato ONLINE (public). `auth.sessions` guarda todo login antigo que nunca saiu,
-- então o jogo passa a marcar presença a cada minuto. Aditiva.
begin;

create table if not exists public.presenca_de_aparelho (
  session_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  visto_em timestamptz not null default now()
);
create index if not exists presenca_de_aparelho_user_idx on public.presenca_de_aparelho (user_id);
alter table public.presenca_de_aparelho enable row level security;
revoke all on table public.presenca_de_aparelho from public, anon, authenticated;

create or replace function public.marcar_presenca() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user_id uuid := auth.uid();
  v_session uuid := nullif(auth.jwt()->>'session_id', '')::uuid;
begin
  if v_user_id is null or v_session is null then
    return;
  end if;
  insert into public.presenca_de_aparelho (session_id, user_id, visto_em)
  values (v_session, v_user_id, now())
  on conflict (session_id) do update set visto_em = now();
  -- Faxina da própria conta: login velho não acumula.
  delete from public.presenca_de_aparelho where user_id = v_user_id and visto_em < now() - interval '1 day';
end $$;
revoke all on function public.marcar_presenca() from public, anon;
grant execute on function public.marcar_presenca() to authenticated;

-- Online = marcou presença há menos de 3 minutos E o login ainda existe (quem
-- clicou em sair deixa de contar na hora).
create or replace function public.tem_outro_aparelho_online()
returns boolean
language sql
security definer
set search_path = auth, public
stable
as $$
  select exists (
    select 1 from auth.sessions s
      join public.presenca_de_aparelho p on p.session_id = s.id and p.user_id = s.user_id
    where s.user_id = auth.uid()
      and s.id <> nullif(auth.jwt()->>'session_id', '')::uuid
      and (s.not_after is null or s.not_after > now())
      and p.visto_em > now() - interval '3 minutes'
  );
$$;

-- Nome novo de propósito: o jogo já publicado segue usando a função antiga.
revoke all on function public.tem_outro_aparelho_online() from public, anon;
grant execute on function public.tem_outro_aparelho_online() to authenticated;

commit;
