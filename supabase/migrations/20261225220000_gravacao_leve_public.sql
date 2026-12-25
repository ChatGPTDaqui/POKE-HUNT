-- 25/12/2026: gravação do flush mais leve. O banco (0,5 GB de memória) trava
-- em momentos; cada flush recalculava uma a uma todas as conquistas que faltam
-- ao jogador (em média 173) e consultava `information_schema` por tabela.
-- 1) Conquistas: os contadores continuam somados em TODO flush; a avaliação roda
--    no máximo a cada 5 minutos por jogador. Abrir o menu de Conquistas
--    (`minhas_conquistas`) segue avaliando na hora. Nada se perde: só a
--    celebração pode chegar até 5 minutos depois.
-- 2) `_upsert_linhas`: mesma lista de colunas, lida de `pg_attribute`.
create table if not exists public.player_conquista_avaliacao (
  user_id uuid primary key references public.players(user_id) on delete cascade,
  avaliado_em timestamptz not null default now()
);
alter table public.player_conquista_avaliacao enable row level security;
revoke all on public.player_conquista_avaliacao from public, anon, authenticated;

create or replace function public.registrar_conquistas_do_flush(p_user uuid, p_contadores jsonb)
returns text[] language plpgsql security definer set search_path = public as $$
begin
  perform public.somar_contadores(p_user, p_contadores);
  -- Atômico: só quem anda o relógio avalia. Falha na avaliação desfaz também
  -- esta marca (bloco com exceção em `fechar_janela_do_flush`).
  insert into public.player_conquista_avaliacao as a (user_id, avaliado_em) values (p_user, now())
  on conflict (user_id) do update set avaliado_em = excluded.avaliado_em
    where a.avaliado_em <= now() - interval '5 minutes';
  if not found then return '{}'; end if;
  return public.avaliar_conquistas(p_user);
end $$;

create or replace function public._upsert_linhas(
  p_tabela text, p_conflito text, p_linhas jsonb, p_filtro text default 'true', p_user uuid default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cols text; v_set text;
begin
  if p_linhas is null or jsonb_array_length(p_linhas) = 0 then return; end if;
  select string_agg(quote_ident(k), ',' order by k),
         string_agg(format('%1$I = excluded.%1$I', k), ',' order by k)
            filter (where k <> all (string_to_array(p_conflito, ',')))
    into v_cols, v_set
    from (select distinct jsonb_object_keys(e) k from jsonb_array_elements(p_linhas) e) ks
   where exists (select 1 from pg_catalog.pg_attribute a
                  where a.attrelid = format('public.%I', p_tabela)::regclass
                    and a.attname = ks.k and a.attnum > 0 and not a.attisdropped);
  execute format(
    'insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) r where %s on conflict (%s) do update set %s',
    p_tabela, v_cols, (select string_agg('r.' || c, ',') from unnest(string_to_array(v_cols, ',')) c),
    p_tabela, p_filtro, p_conflito, v_set)
  using p_linhas, p_user;
end $$;

revoke all on function public.registrar_conquistas_do_flush(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.registrar_conquistas_do_flush(uuid, jsonb) to service_role;
revoke all on function public._upsert_linhas(text, text, jsonb, text, uuid) from public, anon, authenticated;
