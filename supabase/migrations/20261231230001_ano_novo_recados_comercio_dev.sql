-- 31/12/2026 (dev): presente de Ano Novo, chat do Comercio (nao expira) e Recados dos
-- devs. Aditiva: o cliente publicado continua funcionando.
begin;

-- 1. Comercio: o mesmo chat, com canal. So o Mundo e apagado pela faxina.
alter table dev.chat_messages add column if not exists canal text not null default 'mundo'
  check (canal in ('mundo', 'comercio'));
create index if not exists chat_messages_canal_idx on dev.chat_messages (canal, created_at desc);

-- 2. Recados: todos leem, so admin escreve e apaga.
create table if not exists dev.recados (
  id uuid primary key default gen_random_uuid(),
  texto text not null check (char_length(btrim(texto)) between 1 and 600),
  criado_em timestamptz not null default now()
);
alter table dev.recados enable row level security;
revoke all on dev.recados from public, anon, authenticated;
grant select, insert, delete on dev.recados to authenticated;
grant all on dev.recados to service_role;
drop policy if exists "recados leitura" on dev.recados;
create policy "recados leitura" on dev.recados for select to authenticated using (true);
drop policy if exists "recados admin escreve" on dev.recados;
create policy "recados admin escreve" on dev.recados for insert to authenticated
  with check (exists (select 1 from dev.admins a where a.user_id = (select auth.uid())));
drop policy if exists "recados admin apaga" on dev.recados;
create policy "recados admin apaga" on dev.recados for delete to authenticated
  using (exists (select 1 from dev.admins a where a.user_id = (select auth.uid())));

-- 3. Presente de Ano Novo: quem entrou de 31/12 00:01 a 03/01 23:59 (Brasilia).
create or replace function dev._conceder_presente_de_ano_novo(p_user uuid) returns void
language plpgsql security definer set search_path = dev, public as $$
begin
  insert into dev.recompensa_concedida (user_id, chave) values (p_user, 'ano_novo_2027')
  on conflict do nothing;
  if not found then return; end if;
  insert into dev.mail_messages (para_id, de_id, de_nome, tipo, assunto, corpo)
  values (p_user, null, 'Centro Pokemon', 'sistema', 'Presente de Ano Novo',
    'Feliz Ano Novo! Seu presente: um Ovo Shiny Raro secreto, uma Estrela de Natal e uma Menta da Natureza. Toque em Abrir presente.');
end $$;
revoke all on function dev._conceder_presente_de_ano_novo(uuid) from public, anon, authenticated;

create or replace function dev.receber_presente_de_ano_novo() returns jsonb
language plpgsql security definer set search_path = dev, public as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  if now() >= timestamptz '2026-12-31 00:01:00-03' and now() < timestamptz '2027-01-04 00:00:00-03'
     and exists (select 1 from dev.players where user_id = v_user) then
    perform dev._conceder_presente_de_ano_novo(v_user);
  end if;
  return jsonb_build_object('pendente',
    exists (select 1 from dev.recompensa_concedida where user_id = v_user and chave = 'ano_novo_2027')
    and not exists (select 1 from dev.recompensa_concedida where user_id = v_user and chave = 'ano_novo_2027_aberto'));
end $$;
revoke all on function dev.receber_presente_de_ano_novo() from public, anon;
grant execute on function dev.receber_presente_de_ano_novo() to authenticated;

-- O POKE nasce shiny. Lendario (0,25%) e Mitico (0,01%) com a chance de sempre;
-- o resto e Ultra. Vinculado: conta nova nao vira fabrica de shiny para vender.
create or replace function dev.abrir_presente_de_ano_novo() returns jsonb
language plpgsql security definer set search_path = dev, public as $$
declare
  v_user uuid := auth.uid();
  v_species dev.species;
  v_base text;
  v_sorteio numeric := random() * 100;
  v_rarity text;
  v_nature text;
  v_trait text;
  v_traits text[];
  v_oculta text;
  v_iv int[];
  v_stats record;
  v_time int;
  v_local dev.pokemon_location;
  v_id uuid;
  v_nome text;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  if not exists (select 1 from dev.recompensa_concedida where user_id = v_user and chave = 'ano_novo_2027') then
    raise exception 'Você não tem presente para abrir.' using errcode = 'P0001';
  end if;
  insert into dev.recompensa_concedida (user_id, chave) values (v_user, 'ano_novo_2027_aberto')
  on conflict do nothing;
  if not found then raise exception 'Este presente já foi aberto.' using errcode = 'P0001'; end if;

  select b.base_id into v_base
    from (select distinct base_id from dev.ovo_catalogo where bioma <> 'premio') b
   order by random() limit 1;
  select * into v_species from dev.species where id = v_base;
  if v_species.id is null then raise exception 'especie desconhecida' using errcode = 'P0001'; end if;

  v_rarity := case when v_sorteio < 0.01 then 'mythic' when v_sorteio < 0.26 then 'legendary' else 'ultra' end;
  select t.n into v_nature from (values
    ('hardy'), ('lonely'), ('brave'), ('adamant'), ('naughty'),
    ('bold'), ('docile'), ('relaxed'), ('impish'), ('lax'),
    ('timid'), ('hasty'), ('serious'), ('jolly'), ('naive'),
    ('modest'), ('mild'), ('quiet'), ('bashful'), ('rash'),
    ('calm'), ('gentle'), ('sassy'), ('careful'), ('quirky')
  ) as t(n) order by random() limit 1;
  select c.traits, c.trait_oculta into v_traits, v_oculta
    from dev.ovo_catalogo c where c.base_id = v_base limit 1;
  v_trait := case
    when v_oculta is not null and (random() < 0.05 or coalesce(array_length(v_traits, 1), 0) = 0) then v_oculta
    when coalesce(array_length(v_traits, 1), 0) > 0 then v_traits[1 + floor(random() * array_length(v_traits, 1))::int]
    else null end;
  select array_agg(15 + floor(random() * 17)::int) into v_iv from generate_series(1, 6);
  select * into v_stats from dev._calcular_stats(v_species, 1,
    v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6], v_rarity, true, v_nature);

  select count(*) into v_time from dev.pokemon_instances where user_id = v_user and location = 'team';
  v_local := case when v_time < 6 then 'team'::dev.pokemon_location else 'bag'::dev.pokemon_location end;
  select trainer_name into v_nome from dev.players where user_id = v_user;

  insert into dev.pokemon_instances (
    user_id, species_id, location, team_slot, level, exp, hp, is_shiny, rarity, locked,
    iv_hp, iv_atk_fis, iv_atk_esp, iv_def, iv_def_esp, iv_speed,
    stat_hp, stat_atk_fis, stat_atk_esp, stat_def, stat_def_esp, stat_speed,
    unlocked_abilities, original_trainer, origem, nature, trait, vinculado
  ) values (
    v_user, v_species.id, v_local, case when v_local = 'team' then v_time else null end,
    1, 0, v_stats.stat_hp, true, v_rarity::dev.rarity_tier, false,
    v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6],
    v_stats.stat_hp, v_stats.stat_atk_fis, v_stats.stat_atk_esp, v_stats.stat_def, v_stats.stat_def_esp, v_stats.stat_speed,
    (select coalesce(array_agg(move_id), '{}') from dev.species_moves where species_id = v_species.id and level_req <= 1),
    v_nome, 'ovo', v_nature, v_trait, true
  ) returning id into v_id;

  insert into dev.player_items (user_id, item_id, quantity)
  values (v_user, 'estrela_de_natal', 1), (v_user, 'menta_da_natureza', 1)
  on conflict (user_id, item_id) do update
    set quantity = dev.player_items.quantity + excluded.quantity, updated_at = now();
  -- Vira a versao do jogador: um flush que leu a Mochila antes disto rele.
  update dev.players set updated_at = now() where user_id = v_user;
  update dev.mail_messages set estado = 'lido', read_at = now()
   where para_id = v_user and tipo = 'sistema' and assunto = 'Presente de Ano Novo';

  return jsonb_build_object('pokeId', v_id, 'speciesId', v_species.id, 'rarity', v_rarity,
    'isShiny', true, 'local', v_local::text);
end $$;
revoke all on function dev.abrir_presente_de_ano_novo() from public, anon;
grant execute on function dev.abrir_presente_de_ano_novo() to authenticated;

-- Quem ja entrou hoje, antes desta publicacao.
select dev._conceder_presente_de_ano_novo(p.user_id)
  from dev.players p
 where exists (select 1 from auth.users u where u.id = p.user_id
                and u.last_sign_in_at >= timestamptz '2026-12-31 00:01:00-03')
    or exists (select 1 from dev.game_sessions g where g.user_id = p.user_id
                and g.last_flush_at >= timestamptz '2026-12-31 00:01:00-03');
commit;
