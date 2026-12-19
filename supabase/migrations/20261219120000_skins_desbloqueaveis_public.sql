-- Skins da Misty e do Brock (19/12/2026), por conquista como as outras:
-- Brock pela primeira insignia de ginasio, Misty por um Psyduck nivel 100.
-- A regra e a mesma de src/data/skinsDoTreinador.ts (skinsDesbloqueaveis.test.ts).
--
-- O update so cobre as duas novas: o id ja passava pela RPC antes desta regra.
begin;

create or replace function public.definir_skin_treinador(p_skin text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_skin text := nullif(trim(coalesce(p_skin, '')), '');
  v_conquista text;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  if v_skin is not null and v_skin !~ '^[a-z0-9-]{1,32}$' then
    raise exception 'Skin invalida.' using errcode = 'P0001';
  end if;
  v_conquista := case v_skin
    when 'brock' then 'primeira_insignia'
    when 'misty' then 'psyduck_nunca_evolui'
    when 'carvalho' then 'assistente_do_professor'
    when 'jessie' then 'decolando_de_novo'
    when 'lance' then 'campeao'
    when 'cynthia' then 'mestre_pokemon'
    else null
  end;
  if v_conquista is not null and not exists (
    select 1 from public.player_conquistas c
    where c.user_id = v_user_id and c.conquista_id = v_conquista
  ) then
    raise exception 'Skin ainda nao desbloqueada.' using errcode = 'P0001';
  end if;
  -- PH-67: serializa contra o flush e as outras escritas em players do mesmo
  -- usuario; o trigger de updated_at faz o flush em voo recusar e reler.
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));
  update public.players set skin_treinador = v_skin where user_id = v_user_id;
  if not found then raise exception 'jogador nao encontrado' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'skin', v_skin);
end;
$$;

revoke all on function public.definir_skin_treinador(text) from public;
grant execute on function public.definir_skin_treinador(text) to authenticated;

update public.players p
set skin_treinador = null
where p.skin_treinador in ('brock', 'misty')
  -- Bot de PvP fica com a skin dele: ele nao conquista nada, e a skin e a
  -- identidade visual do bot no duelo (o bot do Lance veste o Lance).
  and not exists (select 1 from public.pvp_bots b where b.user_id = p.user_id)
  and not exists (
    select 1 from public.player_conquistas c
    where c.user_id = p.user_id
      and c.conquista_id = case p.skin_treinador
        when 'brock' then 'primeira_insignia'
        when 'misty' then 'psyduck_nunca_evolui'
      end
  );

commit;
