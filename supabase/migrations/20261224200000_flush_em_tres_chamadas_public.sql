-- 24/12/2026 (ultra auditoria, onda 5): o flush de hunt fazia 5 chamadas REST em
-- serie (sessao, claim, snapshot, gravar, fechar). Estas duas funcoes juntam
-- claim+snapshot e gravar+fechar: 3 chamadas. So ACRESCENTA: as funcoes antigas
-- continuam, porque o servidor publicado ainda as usa e as novas as reaproveitam.
-- As regras de tempo (piso, adiantamento do chefe, teto) seguem no servidor do
-- jogo: aqui entram so os valores ja decididos.
-- So o service_role (Edge Function) chama: leem/escrevem dado de qualquer jogador.

-- CLAIM ATOMICO do intervalo + leitura do estado. NULL = outro flush ja levou
-- esta janela; nesse caso nada e lido nem reivindicado (entregas do Mercado).
create or replace function public.abrir_janela_do_flush(
  p_user uuid, p_session_id uuid, p_ancora_lida timestamptz, p_nova_ancora timestamptz,
  p_marca timestamptz, p_com_bag boolean, p_com_dex boolean
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update game_sessions
     set last_flush_at = p_nova_ancora, flushing_since = p_marca
   where id = p_session_id and user_id = p_user
     and closed_at is null and last_flush_at = p_ancora_lida;
  if not found then return null; end if;
  return ler_snapshot_do_flush(p_user, p_com_bag, p_com_dex, false, true);
end $$;

-- Grava o estado (com o mesmo CAS de `players`) e fecha a janela na MESMA
-- transacao. Conflito no CAS volta sem fechar nada: o servidor rele e refaz.
create or replace function public.gravar_e_fechar_janela(
  p_user uuid, p_patch jsonb, p_updated_at_esperado timestamptz, p_ops jsonb,
  p_sessao jsonb, p_abates_ovos integer, p_contadores jsonb, p_hall text default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_res jsonb;
begin
  v_res := gravar_estado_completo(p_user, p_patch, p_updated_at_esperado, p_ops);
  if not coalesce((v_res->>'ok')::boolean, false) then return v_res; end if;
  if p_hall is not null then
    -- A data guardada e sempre a da PRIMEIRA vez.
    insert into hall_da_fama (user_id, conquista) values (p_user, p_hall)
    on conflict (user_id, conquista) do nothing;
  end if;
  return v_res || jsonb_build_object(
    'novas', to_jsonb(fechar_janela_do_flush(p_user, p_sessao, p_abates_ovos, p_contadores)));
end $$;

revoke all on function public.abrir_janela_do_flush(uuid, uuid, timestamptz, timestamptz, timestamptz, boolean, boolean) from public, anon, authenticated;
revoke all on function public.gravar_e_fechar_janela(uuid, jsonb, timestamptz, jsonb, jsonb, integer, jsonb, text) from public, anon, authenticated;
grant execute on function public.abrir_janela_do_flush(uuid, uuid, timestamptz, timestamptz, timestamptz, boolean, boolean) to service_role;
grant execute on function public.gravar_e_fechar_janela(uuid, jsonb, timestamptz, jsonb, jsonb, integer, jsonb, text) to service_role;
