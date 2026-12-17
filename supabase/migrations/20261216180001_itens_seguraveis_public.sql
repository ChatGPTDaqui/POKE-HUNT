-- 16/12/2026: itens seguraveis. Gerado por scripts/gerar-migration-seguraveis.ts.
--
-- O POKE guarda o id do item; a unidade sai da Mochila ao segurar e volta ao
-- tirar. A devolucao quando o POKE sai das maos do dono (venda, Mercado, troca,
-- leilao, correio) e um TRIGGER so, e nao um remendo em cada RPC: rota nova de
-- saida nasce coberta. Aditiva: o cliente e o servidor publicados nao leem nem
-- escrevem a coluna, e o upsert deles nao a toca.

alter table public.items alter column sell_price set expression as (
  case when kind = 'tm' then 1000 when kind = 'stone' then 500 when kind = 'held' then 2000
  when kind in ('ball','potion','status_heal') then greatest(1, round(greatest(1, round(buy_price * 0.3)) * 0.5))
  else greatest(1, round(buy_price * 0.5)) end
);

-- buy_price null: comprar_item recusa.
insert into public.items (id, name, kind, description, buy_price) values
  ('silk_scarf', 'Silk Scarf', 'held', 'Aumenta em 20% o poder dos golpes de Normal.', null),
  ('charcoal', 'Charcoal', 'held', 'Aumenta em 20% o poder dos golpes de Fogo.', null),
  ('mystic_water', 'Mystic Water', 'held', 'Aumenta em 20% o poder dos golpes de Água.', null),
  ('magnet', 'Magnet', 'held', 'Aumenta em 20% o poder dos golpes de Elétrico.', null),
  ('miracle_seed', 'Miracle Seed', 'held', 'Aumenta em 20% o poder dos golpes de Planta.', null),
  ('never_melt_ice', 'Never-Melt Ice', 'held', 'Aumenta em 20% o poder dos golpes de Gelo.', null),
  ('black_belt', 'Black Belt', 'held', 'Aumenta em 20% o poder dos golpes de Lutador.', null),
  ('poison_barb', 'Poison Barb', 'held', 'Aumenta em 20% o poder dos golpes de Veneno.', null),
  ('soft_sand', 'Soft Sand', 'held', 'Aumenta em 20% o poder dos golpes de Terra.', null),
  ('sharp_beak', 'Sharp Beak', 'held', 'Aumenta em 20% o poder dos golpes de Voador.', null),
  ('twisted_spoon', 'Twisted Spoon', 'held', 'Aumenta em 20% o poder dos golpes de Psíquico.', null),
  ('silver_powder', 'Silver Powder', 'held', 'Aumenta em 20% o poder dos golpes de Inseto.', null),
  ('hard_stone', 'Hard Stone', 'held', 'Aumenta em 20% o poder dos golpes de Pedra.', null),
  ('spell_tag', 'Spell Tag', 'held', 'Aumenta em 20% o poder dos golpes de Fantasma.', null),
  ('dragon_fang', 'Dragon Fang', 'held', 'Aumenta em 20% o poder dos golpes de Dragão.', null),
  ('black_glasses', 'Black Glasses', 'held', 'Aumenta em 20% o poder dos golpes de Sombrio.', null),
  ('metal_coat', 'Metal Coat', 'held', 'Aumenta em 20% o poder dos golpes de Aço.', null),
  ('pixie_plate', 'Pixie Plate', 'held', 'Aumenta em 20% o poder dos golpes de Fada.', null),
  ('muscle_band', 'Muscle Band', 'held', 'Aumenta em 10% o poder dos golpes físicos.', null),
  ('wise_glasses', 'Wise Glasses', 'held', 'Aumenta em 10% o poder dos golpes especiais.', null),
  ('wide_lens', 'Wide Lens', 'held', 'Aumenta em 10% a precisão dos golpes.', null),
  ('zoom_lens', 'Zoom Lens', 'held', 'Aumenta em 20% a precisão contra alvos mais rápidos que o POKE.', null),
  ('quick_claw', 'Quick Claw', 'held', '20% de chance de o golpe sair na frente de um alvo mais rápido.', null),
  ('heat_rock', 'Heat Rock', 'held', 'O sol forte que o POKE provocar dura 60% mais.', null),
  ('damp_rock', 'Damp Rock', 'held', 'A chuva que o POKE provocar dura 60% mais.', null),
  ('smooth_rock', 'Smooth Rock', 'held', 'A tempestade de areia que o POKE provocar dura 60% mais.', null),
  ('icy_rock', 'Icy Rock', 'held', 'O granizo ou a neve que o POKE provocar dura 60% mais.', null),
  ('light_clay', 'Light Clay', 'held', 'Reflect, Light Screen e Aurora Veil do POKE duram 60% mais.', null),
  ('big_root', 'Big Root', 'held', 'Golpes que drenam HP curam 30% mais.', null),
  ('bright_powder', 'Bright Powder', 'held', 'Reduz em 10% a precisão de quem ataca o POKE.', null),
  ('safety_goggles', 'Safety Goggles', 'held', 'Protege do dano do clima e dos golpes de pó.', null),
  ('protective_pads', 'Protective Pads', 'held', 'O POKE não sofre os efeitos de encostar no alvo.', null),
  ('scope_lens', 'Scope Lens', 'held', 'Triplica a chance de acerto crítico.', null),
  ('razor_claw', 'Razor Claw', 'held', 'Triplica a chance de acerto crítico.', null),
  ('kings_rock', 'King''s Rock', 'held', 'Golpes de dano têm 10% de chance de fazer o alvo perder a vez.', null),
  ('razor_fang', 'Razor Fang', 'held', 'Golpes de dano têm 10% de chance de fazer o alvo perder a vez.', null),
  ('expert_belt', 'Expert Belt', 'held', 'Golpes superefetivos causam 20% mais dano.', null),
  ('shell_bell', 'Shell Bell', 'held', 'Recupera HP igual a 1/8 do dano causado.', null),
  ('rocky_helmet', 'Rocky Helmet', 'held', 'Quem acerta o POKE com golpe físico perde 1/6 do HP máximo.', null),
  ('focus_band', 'Focus Band', 'held', '10% de chance de aguentar com 1 de HP um golpe que derrubaria o POKE.', null),
  ('metronome', 'Metronome', 'held', 'Repetir o mesmo golpe na luta aumenta o dano em 20% por vez, até dobrar.', null),
  ('black_sludge', 'Black Sludge', 'held', 'Cura 1/16 do HP por turno em POKE Venenoso. Qualquer outro tipo perde 1/8.', null),
  ('toxic_orb', 'Toxic Orb', 'held', 'Envenena o próprio POKE durante a luta.', null),
  ('flame_orb', 'Flame Orb', 'held', 'Queima o próprio POKE durante a luta.', null),
  ('light_ball', 'Light Ball', 'held', 'Dobra o Ataque e o Ataque Especial do Pikachu.', null),
  ('thick_club', 'Thick Club', 'held', 'Dobra o Ataque de Cubone e Marowak.', null),
  ('stick', 'Stick', 'held', 'Aumenta muito a chance de acerto crítico do Farfetch''d.', null),
  ('metal_powder', 'Metal Powder', 'held', 'Dobra a Defesa do Ditto.', null),
  ('quick_powder', 'Quick Powder', 'held', 'Dobra a Velocidade do Ditto.', null),
  ('deep_sea_tooth', 'Deep Sea Tooth', 'held', 'Dobra o Ataque Especial do Clamperl.', null),
  ('deep_sea_scale', 'Deep Sea Scale', 'held', 'Dobra a Defesa Especial do Clamperl.', null),
  ('soul_dew', 'Soul Dew', 'held', 'Aumenta em 20% os golpes Psíquicos e de Dragão de Latios e Latias.', null),
  ('life_orb', 'Life Orb', 'held', 'Golpes causam 30% mais dano, mas cada um custa 1/10 do HP máximo.', null),
  ('choice_band', 'Choice Band', 'held', 'Aumenta o Ataque em 50%, mas prende o POKE a um só golpe por alvo.', null),
  ('choice_specs', 'Choice Specs', 'held', 'Aumenta o Ataque Especial em 50%, mas prende o POKE a um só golpe por alvo.', null),
  ('choice_scarf', 'Choice Scarf', 'held', 'Aumenta a Velocidade em 50%, mas prende o POKE a um só golpe por alvo.', null),
  ('leftovers', 'Leftovers', 'held', 'Recupera 1/16 do HP máximo por turno.', null),
  ('eviolite', 'Eviolite', 'held', 'Aumenta em 50% as duas Defesas de um POKE que ainda pode evoluir.', null),
  ('assault_vest', 'Assault Vest', 'held', 'Aumenta a Defesa Especial em 50%, mas impede golpes de status.', null),
  ('amulet_coin', 'Amulet Coin', 'held', 'Aumenta em 25% o ouro dos inimigos derrotados.', null),
  ('lucky_egg', 'Lucky Egg', 'held', 'O POKE ganha 50% mais EXP.', null)
on conflict (id) do update set name = excluded.name, kind = excluded.kind, description = excluded.description, buy_price = null;

alter table public.pokemon_instances add column if not exists item_segurado text references public.items(id);

create or replace function public._devolver_item_segurado() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if old.item_segurado is null then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' then
    if new.user_id = old.user_id and new.location in ('team', 'bag') then return new; end if;
    new.item_segurado := null;
  end if;
  perform pg_advisory_xact_lock(hashtext(old.user_id::text));
  -- Conta sendo apagada: a linha de players ja foi, nao ha Mochila pra receber.
  if exists (select 1 from public.players where user_id = old.user_id) then
    insert into public.player_items (user_id, item_id, quantity) values (old.user_id, old.item_segurado, 1)
    on conflict (user_id, item_id) do update set quantity = public.player_items.quantity + 1, updated_at = now();
    -- Vira a versao do jogador: um flush que leu a Mochila antes disto perde o
    -- CAS e rele, em vez de gravar a quantidade velha por cima.
    update public.players set updated_at = now() where user_id = old.user_id;
  end if;
  return coalesce(new, old);
end $$;
revoke all on function public._devolver_item_segurado() from public, anon, authenticated;

drop trigger if exists devolver_item_segurado on public.pokemon_instances;
create trigger devolver_item_segurado before delete or update of user_id, location on public.pokemon_instances
  for each row execute function public._devolver_item_segurado();

-- p_item_id null = so tirar. Trocar devolve o anterior na mesma transacao.
create or replace function public.segurar_item(p_poke_id uuid, p_item_id text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := auth.uid();
  v_atual text;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  if exists (select 1 from public.game_sessions where user_id = v_user
              and (closed_at is null or flushing_since > now() - interval '2 minutes')) then
    raise exception 'Volte ao Hospital para mudar o item do POKE.' using errcode = 'P0001';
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

-- "Vender tudo" nao leva seguravel: o drop e raro demais pra ir num clique.
create or replace function public.vender_todos_itens() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_total_gold bigint;
  v_item_count bigint;
begin
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));
  if v_user_id is null then
    raise exception 'nao autenticado' using errcode = '28000';
  end if;

  with alvo as (
    select pi.item_id, pi.quantity, i.sell_price
    from public.player_items pi
    join public.items i on i.id = pi.item_id
    where pi.user_id = v_user_id and pi.quantity > 0 and coalesce(pi.locked, false) = false and i.kind <> 'held'
    for update of pi
  )
  select coalesce(sum(quantity * sell_price), 0), coalesce(sum(quantity), 0)
    into v_total_gold, v_item_count
  from alvo;

  update public.player_items pi set quantity = 0, updated_at = now()
    from public.items i
    where i.id = pi.item_id and i.kind <> 'held'
      and pi.user_id = v_user_id and pi.quantity > 0 and coalesce(pi.locked, false) = false;

  update public.players set gold = gold + v_total_gold where user_id = v_user_id;

  return jsonb_build_object('ok', true, 'mensagem', format('Vendeu %s itens por %s de ouro.', v_item_count, v_total_gold));
end $$;
