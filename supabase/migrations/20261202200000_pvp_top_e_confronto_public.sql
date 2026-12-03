-- Top da liga e cartão do rival no PvP (public).
-- Gerada por scripts/gerar-migration-top-e-confronto-pvp.mjs; não editar à mão.
begin;

create or replace function public._cartao_pvp_json(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'user_id', p.user_id,
    'nome', p.trainer_name,
    'avatar', p.avatar,
    'titulo', p.titulo,
    'bot', exists (select 1 from public.pvp_bots b where b.user_id = p.user_id),
    'divisao', r.divisao,
    'pdl', r.pdl,
    'moldura', r.moldura_equipada
  )
  from public.players p
  left join public.pvp_rank r on r.user_id = p.user_id
  where p.user_id = p_user
$$;

create or replace function public.cartao_pvp(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'sem sessao autenticada'; end if;
  return public._cartao_pvp_json(p_user);
end
$$;

create or replace function public.top_da_liga_pvp()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_eu uuid := auth.uid();
  v_r public.pvp_rank;
  v_lo int;
  v_hi int;
  v_top jsonb;
  v_pos int;
  v_total int;
begin
  if v_eu is null then raise exception 'sem sessao autenticada'; end if;
  v_r := public.pvp_garantir_rank(v_eu);
  v_lo := (public._indice_divisao_pvp(v_r.divisao) / 3) * 3;
  v_hi := least(v_lo + 2, 15);

  with liga as (
    select r.user_id, r.divisao, r.pdl,
           row_number() over (order by public._indice_divisao_pvp(r.divisao) desc, r.pdl desc, r.vitorias desc, r.user_id) as pos
      from public.pvp_rank r
     where public._indice_divisao_pvp(r.divisao) between v_lo and v_hi
       and not exists (select 1 from public.pvp_bots b where b.user_id = r.user_id)
  )
  select
    coalesce((select jsonb_agg(public._cartao_pvp_json(l.user_id) || jsonb_build_object('posicao', l.pos) order by l.pos)
                from liga l where l.pos <= 10), '[]'::jsonb),
    (select l.pos from liga l where l.user_id = v_eu),
    (select count(*) from liga)
  into v_top, v_pos, v_total;

  return jsonb_build_object('divisao', v_r.divisao, 'posicao', v_pos, 'total', v_total, 'top', v_top);
end
$$;

revoke execute on function public._cartao_pvp_json(uuid) from public, anon, authenticated;
revoke execute on function public.cartao_pvp(uuid) from anon;
revoke execute on function public.top_da_liga_pvp() from anon;
grant execute on function public.cartao_pvp(uuid) to authenticated;
grant execute on function public.top_da_liga_pvp() to authenticated;

commit;
