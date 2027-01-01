-- 01/01/2027 (consumo do Supabase): o flush de hunt fazia 3 chamadas REST em
-- serie (sessao, claim + estado, gravar). Esta funcao junta as duas primeiras, e
-- marca a presenca do aparelho no mesmo pedido. So ACRESCENTA: o servidor
-- publicado segue usando as funcoes antigas, que esta reaproveita.
--
-- As regras de tempo continuam no servidor do jogo: ele manda o intervalo em que
-- a janela pode ser tomada direto (`p_min_s`/`p_max_s`). Fora dele (janela curta,
-- sessao abandonada, divida do chefe) ou com sessao orfa, volta so a sessao, sem
-- claim, e o servidor segue o caminho de sempre.
-- So o service_role (Edge Function) chama: le/escreve dado de qualquer jogador.
create or replace function public.entrar_no_flush(
  p_user uuid, p_agora timestamptz, p_min_s integer, p_max_s integer, p_aparelho uuid default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_sessoes jsonb;
  v_id uuid;
  v_ancora timestamptz;
  v_janela jsonb;
begin
  if p_aparelho is not null then
    insert into presenca_de_aparelho (session_id, user_id, visto_em)
    values (p_aparelho, p_user, now())
    on conflict (session_id) do update set visto_em = now()
      where presenca_de_aparelho.user_id = excluded.user_id;
  end if;

  select coalesce(jsonb_agg(to_jsonb(g) || jsonb_build_object(
           'sala_protetor', (select to_jsonb(sp) from sala_protetor sp where sp.session_id = g.id)
         ) order by g.started_at desc), '[]'::jsonb)
    into v_sessoes
    from game_sessions g
   where g.user_id = p_user and g.closed_at is null;

  if jsonb_array_length(v_sessoes) = 1 then
    v_id := (v_sessoes->0->>'id')::uuid;
    v_ancora := (v_sessoes->0->>'last_flush_at')::timestamptz;
    if extract(epoch from p_agora - v_ancora) between p_min_s and p_max_s then
      -- O mesmo CLAIM ATOMICO de sempre: quem move a ancora primeiro leva a
      -- janela; NULL = outro flush ja levou, e nada foi lido nem reivindicado.
      v_janela := abrir_janela_do_flush(p_user, v_id, v_ancora, p_agora, p_agora, false, false);
    end if;
  end if;

  if v_janela is not null then
    -- Itens sao mais da metade do estado do flush: [id, quantidade, trancado].
    v_janela := v_janela || jsonb_build_object('items', coalesce(
      (select jsonb_agg(jsonb_build_array(i->'item_id', i->'quantity', i->'locked'))
         from jsonb_array_elements(v_janela->'items') i), '[]'::jsonb));
  end if;
  return jsonb_build_object('sessoes', v_sessoes, 'janela', v_janela);
end $$;

revoke all on function public.entrar_no_flush(uuid, timestamptz, integer, integer, uuid) from public, anon, authenticated;
grant execute on function public.entrar_no_flush(uuid, timestamptz, integer, integer, uuid) to service_role;
