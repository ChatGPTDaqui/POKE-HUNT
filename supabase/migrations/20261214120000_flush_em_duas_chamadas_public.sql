-- 14/12/2026: auditoria de consumo. Cada flush fazia ~17 chamadas REST (uma
-- linha de log cada). Estas duas funcoes juntam as LEITURAS do flush numa so
-- (inclui a reivindicacao das entregas do Mercado) e o FECHAMENTO da janela
-- (sessao + ovos + conquistas + soltar a marca de flush) noutra.
-- Só o service_role (Edge Function) chama: leem/escrevem dado de qualquer jogador.

create or replace function public.ler_snapshot_do_flush(
  p_user uuid, p_com_bag boolean, p_com_dex boolean, p_com_missoes boolean, p_reivindicar boolean
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_entregas jsonb := '[]'::jsonb;
begin
  if p_reivindicar then
    with r as (
      update market_deliveries set claimed_at = now()
       where user_id = p_user and claimed_at is null
      returning *
    ) select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) into v_entregas from r;
  end if;
  return jsonb_build_object(
    'player', (select to_jsonb(p) from players p where p.user_id = p_user),
    'pokemon', coalesce((select jsonb_agg(to_jsonb(pi) order by pi.id) from pokemon_instances pi
                          where pi.user_id = p_user and (p_com_bag or pi.location = 'team')), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('user_id', i.user_id, 'item_id', i.item_id,
                          'quantity', i.quantity, 'locked', i.locked)) from player_items i where i.user_id = p_user), '[]'::jsonb),
    'pokedex', case when p_com_dex then coalesce((select jsonb_agg(jsonb_build_object('user_id', d.user_id,
                          'species_id', d.species_id, 'normal_kills', d.normal_kills, 'shiny_kills', d.shiny_kills))
                          from player_pokedex d where d.user_id = p_user), '[]'::jsonb) else '[]'::jsonb end,
    'autoCatchRules', coalesce((select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'species_id', a.species_id,
                          'ball_item_id', a.ball_item_id)) from player_auto_catch_rules a where a.user_id = p_user), '[]'::jsonb),
    'especialidades', coalesce((select jsonb_agg(jsonb_build_object('user_id', e.user_id, 'tipo', e.tipo,
                          'dano_nivel', e.dano_nivel, 'defesa_nivel', e.defesa_nivel)) from player_especialidades e where e.user_id = p_user), '[]'::jsonb),
    'missoesReivindicadas', case when p_com_missoes then coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id,
                          'tipo', m.tipo, 'species_id', m.species_id)) from player_missoes_reivindicadas m where m.user_id = p_user), '[]'::jsonb)
                          else '[]'::jsonb end,
    'ovos', coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'species_id', o.species_id, 'raridade', o.raridade,
                          'shiny', o.shiny, 'abates_restantes', o.abates_restantes, 'na_equipe', o.na_equipe))
                          from player_ovos o where o.user_id = p_user), '[]'::jsonb),
    'contratosEntregues', case when p_com_missoes then (select count(*) from (select 1 from player_contratos c
                          where c.user_id = p_user and c.reivindicado limit 1) x) else 0 end,
    'entregas', v_entregas
  );
end $$;

create or replace function public.fechar_janela_do_flush(
  p_user uuid, p_sessao jsonb, p_abates_ovos integer, p_contadores jsonb
) returns text[]
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_novas text[] := '{}';
begin
  perform gravar_flush_de_sessao(
    (p_sessao->>'p_session_id')::uuid, (p_sessao->>'p_simulated_seconds')::numeric,
    (p_sessao->>'p_rng_state')::bigint, (p_sessao->>'p_rng_draws')::bigint,
    (p_sessao->>'p_poke_uid')::uuid, (p_sessao->>'p_sequence_index')::integer,
    (p_sessao->>'p_sequence_cleared')::boolean, (p_sessao->>'p_sala_indice')::integer,
    p_sessao->>'p_sala_chave', (p_sessao->>'p_sala_abates')::integer, (p_sessao->>'p_ciclos')::integer,
    case when jsonb_typeof(p_sessao->'p_protetor') = 'object' then p_sessao->'p_protetor' else null end,
    (p_sessao->>'p_sequence_hp')::integer
  );
  if coalesce(p_abates_ovos, 0) > 0 then
    perform _descontar_abates_dos_ovos(p_user, p_abates_ovos);
  end if;
  update game_sessions set flushing_since = null where id = (p_sessao->>'p_session_id')::uuid;
  -- Conquista com defeito nao derruba o flush (mesma regra do caminho antigo).
  begin
    v_novas := coalesce(registrar_conquistas_do_flush(p_user, p_contadores), '{}');
  exception when others then
    raise warning 'conquistas do flush: %', sqlerrm;
    v_novas := '{}';
  end;
  return v_novas;
end $$;

revoke all on function public.ler_snapshot_do_flush(uuid, boolean, boolean, boolean, boolean) from public, anon, authenticated;
revoke all on function public.fechar_janela_do_flush(uuid, jsonb, integer, jsonb) from public, anon, authenticated;
grant execute on function public.ler_snapshot_do_flush(uuid, boolean, boolean, boolean, boolean) to service_role;
grant execute on function public.fechar_janela_do_flush(uuid, jsonb, integer, jsonb) to service_role;
