-- 01/01/2027 (consumo do Supabase): a leitura do flush devolve so o que difere do
-- que o servidor do jogo ja tem em maos. So a resposta conta como egress; o que
-- sobe no pedido, nao.
--
-- `p_base` NAO e fonte de verdade: ela vem do aparelho do jogador. Cada valor e
-- comparado com a linha do banco, e o que for diferente (ou faltar) volta inteiro.
-- Base errada, velha ou inventada so faz a resposta ficar maior.
--   p_base = { player: {coluna: valor}, pokemon: {id: {coluna: valor}}, items: {id: [qtd, trancado]} }
-- So ACRESCENTA: `entrar_no_flush` segue igual para quem nao manda base.
create or replace function public.colunas_diferentes(p_linha jsonb, p_base jsonb)
returns jsonb language sql immutable set search_path = public, pg_temp as $$
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
    from jsonb_each(p_linha) e
   where (p_base -> e.key) is distinct from e.value
$$;

create or replace function public.entrar_no_flush_com_base(
  p_user uuid, p_agora timestamptz, p_min_s integer, p_max_s integer, p_aparelho uuid, p_base jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_res jsonb := entrar_no_flush(p_user, p_agora, p_min_s, p_max_s, p_aparelho);
  v_janela jsonb := v_res -> 'janela';
  v_itens jsonb := coalesce(p_base -> 'items', '{}'::jsonb);
begin
  -- Sem janela tomada, ou jogador sem linha: nada a reduzir.
  if jsonb_typeof(v_janela -> 'player') is distinct from 'object' then return v_res; end if;

  return v_res || jsonb_build_object('janela', v_janela || jsonb_build_object(
    'player', colunas_diferentes(v_janela -> 'player', p_base -> 'player'),
    'pokemon', coalesce((
      select jsonb_agg(colunas_diferentes(p.linha, p_base -> 'pokemon' -> (p.linha ->> 'id'))
                       || jsonb_build_object('id', p.linha -> 'id') order by p.ord)
        from jsonb_array_elements(v_janela -> 'pokemon') with ordinality p(linha, ord)), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(i.linha)
        from jsonb_array_elements(v_janela -> 'items') i(linha)
       where (v_itens -> (i.linha ->> 0)) is distinct from jsonb_build_array(i.linha -> 1, i.linha -> 2)), '[]'::jsonb),
    'items_fora', coalesce((
      select jsonb_agg(b.id) from jsonb_object_keys(v_itens) b(id)
       where not exists (select 1 from jsonb_array_elements(v_janela -> 'items') i(linha) where i.linha ->> 0 = b.id)), '[]'::jsonb)
  ));
end $$;

-- So o service_role (Edge Function) chama: le/escreve dado de qualquer jogador.
revoke all on function public.colunas_diferentes(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.entrar_no_flush_com_base(uuid, timestamptz, integer, integer, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.colunas_diferentes(jsonb, jsonb) to service_role;
grant execute on function public.entrar_no_flush_com_base(uuid, timestamptz, integer, integer, uuid, jsonb) to service_role;
