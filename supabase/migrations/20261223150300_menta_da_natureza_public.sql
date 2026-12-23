-- Menta da Natureza (23/12/2026): item raro que, com ouro, sorteia outra Natureza
-- para um POKE. Gerado por scripts/gerar-migration-menta.ts. Aditiva.

-- buy_price null: comprar_item recusa.
insert into public.items (id, name, kind, description, buy_price) values
  ('menta_da_natureza', 'Menta da Natureza', 'evento', 'Leve à herbalista Melissa, no Hospital, para sortear outra Natureza para um POKE.', null)
on conflict (id) do update set name = excluded.name, kind = excluded.kind, description = excluded.description, buy_price = null;

-- `p_natureza` e `p_custo` sao o que o jogador VIU. Resposta perdida na rede ou
-- segunda aba: a Natureza ja mudou, e a repeticao recusa em vez de cobrar de novo.
create or replace function public.trocar_natureza(p_poke_id uuid, p_natureza text, p_custo bigint) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_poke public.pokemon_instances;
  v_especie public.species;
  v_nova text;
  v_custo bigint;
  v_stats record;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  perform public._exigir_caca_salva(v_user);
  select * into v_poke from public.pokemon_instances
   where id = p_poke_id and user_id = v_user and location in ('team', 'bag') for update;
  if not found then raise exception 'POKE não está na sua equipe nem na Mochila.' using errcode = 'P0001'; end if;
  if v_poke.nature is not null and v_poke.nature is distinct from p_natureza then
    raise exception 'A Natureza deste POKE já mudou. Confira a ficha dele.' using errcode = 'P0001';
  end if;
  v_custo := greatest(1000000, 20000::bigint * v_poke.level);
  if p_custo is distinct from v_custo then
    raise exception 'O preço mudou com o nível do POKE. Confira e tente de novo.' using errcode = 'P0001';
  end if;

  update public.player_items set quantity = quantity - 1, updated_at = now()
   where user_id = v_user and item_id = 'menta_da_natureza' and quantity > 0 and not coalesce(locked, false);
  if not found then raise exception 'Menta da Natureza ausente ou trancada.' using errcode = 'P0001'; end if;
  -- updated_at vira a versao do jogador: um flush que leu a Mochila antes disto rele.
  update public.players set gold = gold - v_custo, updated_at = now() where user_id = v_user and gold >= v_custo;
  if not found then raise exception 'Ouro insuficiente.' using errcode = 'P0001'; end if;

  -- Sempre outra: as 24 que nao sao a atual, com a mesma chance.
  select n into v_nova from unnest(array[
    'hardy', 'lonely', 'brave', 'adamant', 'naughty',
    'bold', 'docile', 'relaxed', 'impish', 'lax',
    'timid', 'hasty', 'serious', 'jolly', 'naive',
    'modest', 'mild', 'quiet', 'bashful', 'rash',
    'calm', 'gentle', 'sassy', 'careful', 'quirky'
  ]) n where n is distinct from p_natureza order by random() limit 1;

  select * into v_especie from public.species where id = v_poke.species_id;
  select * into v_stats from public._calcular_stats(v_especie, v_poke.level,
    v_poke.iv_hp, v_poke.iv_atk_fis, v_poke.iv_atk_esp, v_poke.iv_def, v_poke.iv_def_esp, v_poke.iv_speed,
    v_poke.rarity::text, v_poke.is_shiny, v_nova);
  -- HP nunca depende da Natureza: `hp` e `stat_hp` ficam como estao.
  update public.pokemon_instances set nature = v_nova,
    stat_atk_fis = v_stats.stat_atk_fis, stat_atk_esp = v_stats.stat_atk_esp,
    stat_def = v_stats.stat_def, stat_def_esp = v_stats.stat_def_esp, stat_speed = v_stats.stat_speed,
    updated_at = now()
  where id = p_poke_id;
  return jsonb_build_object('ok', true, 'natureza', v_nova);
end $$;
revoke all on function public.trocar_natureza(uuid, text, bigint) from public, anon;
grant execute on function public.trocar_natureza(uuid, text, bigint) to authenticated, service_role;
