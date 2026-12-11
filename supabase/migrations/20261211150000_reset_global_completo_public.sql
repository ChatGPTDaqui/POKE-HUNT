-- Reset global COMPLETO (11/12/2026). O wipe de 08/2026 so zerava POKEs, itens,
-- pokedex, nivel e as automacoes basicas: sobravam login diario, conquistas,
-- contadores de missao, contratos, ovos, insignias, PvP, mural, titulo, skin,
-- avatar, vitrine, progresso de bioma e as configs de status/venda/isca. E uma
-- aba aberta antes do reset regravava as automacoes antigas ao fechar.
--
-- Agora: (1) o wipe apaga tudo do jogador, exceto nick, logs, sugestoes, admins
-- e os bots de PvP; (2) grava `reset_global.reset_em`; (3) um trigger recusa
-- escrita de quem tem token emitido ANTES do reset — a aba velha nao consegue
-- mais devolver o estado antigo; (4) as sessoes de login sao encerradas, entao
-- todo mundo entra de novo e carrega o save zerado.

create table if not exists public.reset_global (
  id boolean primary key default true check (id),
  reset_em timestamptz not null
);
alter table public.reset_global enable row level security;
drop policy if exists reset_global_leitura on public.reset_global;
create policy reset_global_leitura on public.reset_global for select using (true);
grant select on public.reset_global to anon, authenticated;

create or replace function public.bloquear_sessao_anterior_ao_reset()
returns trigger language plpgsql security definer set search_path to 'public' as $$
declare
  emitido bigint := nullif(auth.jwt() ->> 'iat', '')::bigint;
  marco timestamptz;
begin
  if emitido is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then
    return coalesce(new, old);
  end if;
  select reset_em into marco from public.reset_global;
  if marco is not null and to_timestamp(emitido) < marco then
    raise exception 'sessao anterior ao reset do servidor: entre de novo' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['players','pokemon_instances','player_items','player_pokedex',
    'player_auto_catch_rules','player_contador','player_conquistas','creditos_tm',
    'recompensa_concedida','player_contratos','player_diario','player_missoes_reivindicadas',
    'pvp_preset','player_especialidades','player_mural','player_insignias','player_ovos',
    'hall_da_fama','game_sessions','chat_messages','mail_messages']
  loop
    execute format('drop trigger if exists bloquear_sessao_anterior_ao_reset on public.%I', t);
    execute format('create trigger bloquear_sessao_anterior_ao_reset before insert or update on public.%I
      for each row execute function public.bloquear_sessao_anterior_ao_reset()', t);
  end loop;
end $$;

create or replace function public.wipe_todos_os_saves()
returns table(jogadores_resetados bigint, pokes_apagados bigint, sessoes_fechadas bigint)
language plpgsql security definer set search_path to 'public' as $$
declare
  n_pokes bigint; n_sessoes bigint; n_jogadores bigint;
begin
  if not public.is_admin() then
    raise exception 'apenas admin' using errcode = '42501';
  end if;

  with x as (delete from public.pokemon_instances where true returning 1) select count(*) into n_pokes from x;
  with x as (delete from public.game_sessions where true returning 1) select count(*) into n_sessoes from x;

  delete from public.player_items where true;
  delete from public.player_pokedex where true;
  delete from public.player_auto_catch_rules where true;
  delete from public.player_contador where true;
  delete from public.player_conquistas where true;
  delete from public.creditos_tm where true;
  delete from public.recompensa_concedida where true;
  delete from public.player_contratos where true;
  delete from public.player_diario where true;
  delete from public.player_missoes_reivindicadas where true;
  delete from public.player_especialidades where true;
  delete from public.player_mural where true;
  delete from public.player_insignias where true;
  delete from public.player_ovos where true;
  delete from public.hall_da_fama where true;
  delete from public.tempo_jogado_arquivado where true;
  delete from public.ginasio_desafio where true;
  delete from public.troca_oferta where true;
  delete from public.troca_log where true;
  delete from public.troca_sessao where true;
  delete from public.sala_protetor where true;
  delete from public.pvp_historico where true;
  delete from public.pvp_sessao where true;
  delete from public.pvp_moldura where true;
  delete from public.pvp_rank where true;
  delete from public.pvp_temporada_pico where true;
  -- Os bots de PvP mantem o time deles: sem preset nao ha adversario.
  delete from public.pvp_preset where user_id not in (select user_id from public.pvp_bots);
  -- Lider de ginasio: so a disputa em andamento e zerada; a linha do lider
  -- (equipe, nome) e NOT NULL e e do NPC enquanto ninguem conquistou.
  update public.ginasio_lider
     set candidato_id = null, candidato_nome = null, candidato_ticks = null,
         candidato_equipe = null, candidato_em = null
   where candidato_id is not null;

  with x as (
    update public.players
       set trainer_level = default, trainer_exp = default, gold = default, diamonds = default,
           active_team_index = default, current_map_id = null,
           unlocked_maps = public.hunts_iniciais(), unlocked_continents = default,
           auto_toggles = default, auto_pot_rules = default, auto_catch_config = default,
           auto_status_config = default, auto_sell_config = default, auto_lure_config = default,
           perf_stats = default, bioma_progress = default,
           avatar = null, skin_treinador = null, titulo = null, vitrine = default,
           updated_at = now()
     where true
    returning 1
  ) select count(*) into n_jogadores from x;

  insert into public.player_items (user_id, item_id, quantity)
  select p.user_id, c.item_id, c.quantity
  from public.players p cross join public.concessao_inicial_de_itens() c;

  -- Por ultimo: a partir daqui o trigger recusa token antigo.
  insert into public.reset_global (id, reset_em) values (true, now())
  on conflict (id) do update set reset_em = excluded.reset_em;

  return query select n_jogadores, n_pokes, n_sessoes;
end;
$$;
