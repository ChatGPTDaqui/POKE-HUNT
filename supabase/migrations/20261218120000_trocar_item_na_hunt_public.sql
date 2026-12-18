-- Trocar o item do POKE sem voltar ao Hospital. Mesma assinatura e mesma resposta:
-- o cliente antigo, que so troca fora da hunt, segue igual.
create or replace function public.segurar_item(p_poke_id uuid, p_item_id text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_atual text;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  -- Flush gravando agora: espera, para nao disputar a mesma linha de jogador.
  if exists (select 1 from public.game_sessions where user_id = v_user
              and flushing_since > now() - interval '2 minutes') then
    raise exception 'A caçada está sendo salva. Tente de novo em instantes.' using errcode = 'P0001';
  end if;
  -- Cacando, a troca vale daqui para a frente: o flush simula a janela inteira
  -- com o item que encontra no POKE. O piso do flush represa ate 10 s.
  if exists (select 1 from public.game_sessions where user_id = v_user
              and closed_at is null and last_flush_at < now() - interval '20 seconds') then
    raise exception 'A caçada ainda não foi salva. Tente de novo em instantes.' using errcode = 'P0001';
  end if;
  select item_segurado into v_atual from public.pokemon_instances
   where id = p_poke_id and user_id = v_user and location in ('team', 'bag') for update;
  if not found then raise exception 'POKE não está na sua equipe nem na Mochila.' using errcode = 'P0001'; end if;
  if v_atual is not distinct from p_item_id then
    return jsonb_build_object('ok', true);
  end if;

  if p_item_id is not null then
    if not exists (select 1 from public.items where id = p_item_id and kind = 'held') then
      raise exception 'Este item não pode ser segurado.' using errcode = 'P0001';
    end if;
    update public.player_items set quantity = quantity - 1, updated_at = now()
     where user_id = v_user and item_id = p_item_id and quantity > 0;
    if not found then raise exception 'Você não tem este item na Mochila.' using errcode = 'P0001'; end if;
  end if;
  if v_atual is not null then
    insert into public.player_items (user_id, item_id, quantity) values (v_user, v_atual, 1)
    on conflict (user_id, item_id) do update set quantity = public.player_items.quantity + 1, updated_at = now();
  end if;
  update public.pokemon_instances set item_segurado = p_item_id where id = p_poke_id;
  update public.players set updated_at = now() where user_id = v_user;
  return jsonb_build_object('ok', true, 'mensagem',
    case when p_item_id is null then 'Item de volta à Mochila.' else 'Item entregue ao POKE.' end);
end $$;
revoke all on function public.segurar_item(uuid, text) from public, anon;
grant execute on function public.segurar_item(uuid, text) to authenticated, service_role;
