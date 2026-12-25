-- Premios de progresso (25/12/2026): Dominio de Especie, premio por bioma, graus
-- do Pesadelo Profundo, conjuntos de insignias e Contratos de Uso. Pedido do dono
-- sobre docs/planos/2026-12-24-progressao-e-pos-250-brainstorm.md.
--
-- Os NUMEROS repetem `src/data/premiosDeProgresso.ts` e `src/data/ovos.ts`; quem
-- tranca os dois e `src/data/premiosDeProgresso.test.ts`, que tambem GERA o bloco
-- de familias e o par `_dev` (GERAR_PREMIOS=1).
--
-- COMPATIBILIDADE: cliente antigo chama `mural_de_contratos()` sem argumento e
-- nao conhece contrato de uso; `p_uso` nasce false e esconde essas linhas dele.
begin;

-- ---------------------------------------------------------------------------
-- Ovo e POKE vinculados
-- ---------------------------------------------------------------------------
alter table public.player_ovos add column if not exists vinculado boolean not null default false;
alter table public.pokemon_instances add column if not exists vinculado boolean not null default false;

-- Um gatilho em vez de um `if` em cada RPC de anuncio, leilao e troca: o POKE sai
-- da conta mudando de lugar ('market'/'troca') ou de dono, e so por ai.
create or replace function public.barrar_poke_vinculado()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.vinculado and (new.user_id is distinct from old.user_id
      or (new.location::text in ('market', 'troca') and new.location is distinct from old.location)) then
    raise exception 'Este POKE nasceu de um ovo de prêmio e não pode ser vendido nem trocado.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.barrar_poke_vinculado() from public, anon, authenticated;
drop trigger if exists barrar_poke_vinculado on public.pokemon_instances;
create trigger barrar_poke_vinculado before update of user_id, location on public.pokemon_instances
  for each row execute function public.barrar_poke_vinculado();

-- ---------------------------------------------------------------------------
-- Familias evolutivas (GERADO — nao editar a mao entre os marcadores)
-- ---------------------------------------------------------------------------
-- Entram no catalogo de ovos sob o bioma 'premio', que nao e bioma de verdade:
-- o sorteio do mural nunca as ve, e `chocar_ovo` acha as habilidades da base.
-- FAMILIAS:INICIO
delete from public.ovo_catalogo where bioma = 'premio';
insert into public.ovo_catalogo (bioma, species_id, base_id, peso, traits, trait_oculta) values
  ('premio', 'abra', 'abra', 1, array['synchronize', 'inner_focus']::text[], 'magic_guard'),
  ('premio', 'absol', 'absol', 1, array['pressure', 'super_luck']::text[], 'justified'),
  ('premio', 'aerodactyl', 'aerodactyl', 1, array['rock_head', 'pressure']::text[], 'unnerve'),
  ('premio', 'aggron', 'aron', 1, array['sturdy', 'rock_head']::text[], 'heavy_metal'),
  ('premio', 'aipom', 'aipom', 1, array['run_away', 'pickup']::text[], 'skill_link'),
  ('premio', 'alakazam', 'abra', 1, array['synchronize', 'inner_focus']::text[], 'magic_guard'),
  ('premio', 'altaria', 'swablu', 1, array['natural_cure']::text[], 'cloud_nine'),
  ('premio', 'ampharos', 'mareep', 1, array['static']::text[], 'plus'),
  ('premio', 'anorith', 'anorith', 1, array['battle_armor']::text[], 'swift_swim'),
  ('premio', 'arbok', 'ekans', 1, array['intimidate', 'shed_skin']::text[], 'unnerve'),
  ('premio', 'arcanine', 'growlithe', 1, array['intimidate', 'flash_fire']::text[], 'justified'),
  ('premio', 'ariados', 'spinarak', 1, array['swarm', 'insomnia']::text[], 'sniper'),
  ('premio', 'armaldo', 'anorith', 1, array['battle_armor']::text[], 'swift_swim'),
  ('premio', 'aron', 'aron', 1, array['sturdy', 'rock_head']::text[], 'heavy_metal'),
  ('premio', 'azumarill', 'azurill', 1, array['thick_fat', 'huge_power']::text[], 'sap_sipper'),
  ('premio', 'azurill', 'azurill', 1, array['thick_fat', 'huge_power']::text[], 'sap_sipper'),
  ('premio', 'bagon', 'bagon', 1, array['rock_head']::text[], 'sheer_force'),
  ('premio', 'baltoy', 'baltoy', 1, array['levitate']::text[], null),
  ('premio', 'banette', 'shuppet', 1, array['insomnia', 'frisk']::text[], 'cursed_body'),
  ('premio', 'barboach', 'barboach', 1, array['oblivious', 'anticipation']::text[], 'hydration'),
  ('premio', 'bayleef', 'chikorita', 1, array['overgrow']::text[], 'leaf_guard'),
  ('premio', 'beautifly', 'wurmple', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'beedrill', 'weedle', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'beldum', 'beldum', 1, array['clear_body']::text[], 'light_metal'),
  ('premio', 'bellossom', 'oddish', 1, array['chlorophyll']::text[], 'run_away'),
  ('premio', 'bellsprout', 'bellsprout', 1, array['chlorophyll']::text[], 'gluttony'),
  ('premio', 'blastoise', 'squirtle', 1, array['torrent']::text[], 'rain_dish'),
  ('premio', 'blaziken', 'torchic', 1, array['blaze']::text[], 'speed_boost'),
  ('premio', 'breloom', 'shroomish', 1, array['effect_spore', 'poison_heal']::text[], 'quick_feet'),
  ('premio', 'bulbasaur', 'bulbasaur', 1, array['overgrow']::text[], 'chlorophyll'),
  ('premio', 'butterfree', 'caterpie', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'cacnea', 'cacnea', 1, array['sand_veil']::text[], 'water_absorb'),
  ('premio', 'cacturne', 'cacnea', 1, array['sand_veil']::text[], 'water_absorb'),
  ('premio', 'camerupt', 'numel', 1, array['oblivious', 'simple']::text[], 'own_tempo'),
  ('premio', 'carvanha', 'carvanha', 1, array['rough_skin']::text[], 'speed_boost'),
  ('premio', 'cascoon', 'wurmple', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'castform', 'castform', 1, array['forecast']::text[], null),
  ('premio', 'caterpie', 'caterpie', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'charizard', 'charmander', 1, array['blaze']::text[], 'solar_power'),
  ('premio', 'charmander', 'charmander', 1, array['blaze']::text[], 'solar_power'),
  ('premio', 'charmeleon', 'charmander', 1, array['blaze']::text[], 'solar_power'),
  ('premio', 'chikorita', 'chikorita', 1, array['overgrow']::text[], 'leaf_guard'),
  ('premio', 'chimecho', 'chimecho', 1, array['levitate']::text[], null),
  ('premio', 'chinchou', 'chinchou', 1, array['volt_absorb', 'illuminate']::text[], 'water_absorb'),
  ('premio', 'clamperl', 'clamperl', 1, array['shell_armor']::text[], 'rattled'),
  ('premio', 'claydol', 'baltoy', 1, array['levitate']::text[], null),
  ('premio', 'clefable', 'cleffa', 1, array['cute_charm', 'magic_guard']::text[], 'friend_guard'),
  ('premio', 'clefairy', 'cleffa', 1, array['cute_charm', 'magic_guard']::text[], 'friend_guard'),
  ('premio', 'cleffa', 'cleffa', 1, array['cute_charm', 'magic_guard']::text[], 'friend_guard'),
  ('premio', 'cloyster', 'shellder', 1, array['shell_armor', 'skill_link']::text[], 'overcoat'),
  ('premio', 'combusken', 'torchic', 1, array['blaze']::text[], 'speed_boost'),
  ('premio', 'corphish', 'corphish', 1, array['hyper_cutter', 'shell_armor']::text[], 'adaptability'),
  ('premio', 'corsola', 'corsola', 1, array['hustle', 'natural_cure']::text[], 'regenerator'),
  ('premio', 'cradily', 'lileep', 1, array['suction_cups']::text[], 'storm_drain'),
  ('premio', 'crawdaunt', 'corphish', 1, array['hyper_cutter', 'shell_armor']::text[], 'adaptability'),
  ('premio', 'crobat', 'zubat', 1, array['inner_focus']::text[], 'infiltrator'),
  ('premio', 'croconaw', 'totodile', 1, array['torrent']::text[], 'sheer_force'),
  ('premio', 'cubone', 'cubone', 1, array['rock_head', 'lightning_rod']::text[], 'battle_armor'),
  ('premio', 'cyndaquil', 'cyndaquil', 1, array['blaze']::text[], 'flash_fire'),
  ('premio', 'delcatty', 'skitty', 1, array['cute_charm', 'normalize']::text[], 'wonder_skin'),
  ('premio', 'delibird', 'delibird', 1, array['vital_spirit', 'hustle']::text[], 'insomnia'),
  ('premio', 'dewgong', 'seel', 1, array['thick_fat', 'hydration']::text[], 'ice_body'),
  ('premio', 'diglett', 'diglett', 1, array['sand_veil', 'arena_trap']::text[], 'sand_force'),
  ('premio', 'ditto', 'ditto', 1, array['limber']::text[], 'imposter'),
  ('premio', 'dodrio', 'doduo', 1, array['run_away', 'early_bird']::text[], 'tangled_feet'),
  ('premio', 'doduo', 'doduo', 1, array['run_away', 'early_bird']::text[], 'tangled_feet'),
  ('premio', 'donphan', 'phanpy', 1, array['pickup']::text[], 'sand_veil'),
  ('premio', 'dragonair', 'dratini', 1, array['shed_skin']::text[], 'marvel_scale'),
  ('premio', 'dragonite', 'dratini', 1, array['shed_skin']::text[], 'marvel_scale'),
  ('premio', 'dratini', 'dratini', 1, array['shed_skin']::text[], 'marvel_scale'),
  ('premio', 'drowzee', 'drowzee', 1, array['insomnia', 'forewarn']::text[], 'inner_focus'),
  ('premio', 'dugtrio', 'diglett', 1, array['sand_veil', 'arena_trap']::text[], 'sand_force'),
  ('premio', 'dunsparce', 'dunsparce', 1, array['serene_grace', 'run_away']::text[], 'rattled'),
  ('premio', 'dusclops', 'duskull', 1, array['levitate']::text[], 'frisk'),
  ('premio', 'duskull', 'duskull', 1, array['levitate']::text[], 'frisk'),
  ('premio', 'dustox', 'wurmple', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'eevee', 'eevee', 1, array['run_away', 'adaptability']::text[], 'anticipation'),
  ('premio', 'ekans', 'ekans', 1, array['intimidate', 'shed_skin']::text[], 'unnerve'),
  ('premio', 'electabuzz', 'elekid', 1, array['static']::text[], 'vital_spirit'),
  ('premio', 'electrike', 'electrike', 1, array['static', 'lightning_rod']::text[], 'minus'),
  ('premio', 'electrode', 'voltorb', 1, array['soundproof', 'static']::text[], 'aftermath'),
  ('premio', 'elekid', 'elekid', 1, array['static']::text[], 'vital_spirit'),
  ('premio', 'espeon', 'eevee', 1, array['run_away', 'adaptability']::text[], 'anticipation'),
  ('premio', 'exeggcute', 'exeggcute', 1, array['chlorophyll']::text[], 'harvest'),
  ('premio', 'exeggutor', 'exeggcute', 1, array['chlorophyll']::text[], 'harvest'),
  ('premio', 'exploud', 'whismur', 1, array['soundproof']::text[], 'rattled'),
  ('premio', 'farfetch_d', 'farfetch_d', 1, array['keen_eye', 'inner_focus']::text[], 'defiant'),
  ('premio', 'fearow', 'spearow', 1, array['keen_eye']::text[], 'sniper'),
  ('premio', 'feebas', 'feebas', 1, array['swift_swim', 'oblivious']::text[], 'adaptability'),
  ('premio', 'feraligatr', 'totodile', 1, array['torrent']::text[], 'sheer_force'),
  ('premio', 'flaaffy', 'mareep', 1, array['static']::text[], 'plus'),
  ('premio', 'flareon', 'eevee', 1, array['run_away', 'adaptability']::text[], 'anticipation'),
  ('premio', 'flygon', 'trapinch', 1, array['hyper_cutter', 'arena_trap']::text[], 'sheer_force'),
  ('premio', 'forretress', 'pineco', 1, array['sturdy']::text[], 'overcoat'),
  ('premio', 'furret', 'sentret', 1, array['run_away', 'keen_eye']::text[], 'frisk'),
  ('premio', 'gardevoir', 'ralts', 1, array['synchronize', 'trace']::text[], 'telepathy'),
  ('premio', 'gastly', 'gastly', 1, array['levitate']::text[], null),
  ('premio', 'gengar', 'gastly', 1, array['levitate']::text[], null),
  ('premio', 'geodude', 'geodude', 1, array['rock_head', 'sturdy']::text[], 'sand_veil'),
  ('premio', 'girafarig', 'girafarig', 1, array['inner_focus', 'early_bird']::text[], 'sap_sipper'),
  ('premio', 'glalie', 'snorunt', 1, array['inner_focus', 'ice_body']::text[], 'moody'),
  ('premio', 'gligar', 'gligar', 1, array['hyper_cutter', 'sand_veil']::text[], 'immunity'),
  ('premio', 'gloom', 'oddish', 1, array['chlorophyll']::text[], 'run_away'),
  ('premio', 'golbat', 'zubat', 1, array['inner_focus']::text[], 'infiltrator'),
  ('premio', 'goldeen', 'goldeen', 1, array['swift_swim', 'water_veil']::text[], 'lightning_rod'),
  ('premio', 'golduck', 'psyduck', 1, array['damp', 'cloud_nine']::text[], 'swift_swim'),
  ('premio', 'golem', 'geodude', 1, array['rock_head', 'sturdy']::text[], 'sand_veil'),
  ('premio', 'gorebyss', 'clamperl', 1, array['shell_armor']::text[], 'rattled'),
  ('premio', 'granbull', 'snubbull', 1, array['intimidate', 'run_away']::text[], 'rattled'),
  ('premio', 'graveler', 'geodude', 1, array['rock_head', 'sturdy']::text[], 'sand_veil'),
  ('premio', 'grimer', 'grimer', 1, array['stench', 'sticky_hold']::text[], 'poison_touch'),
  ('premio', 'grovyle', 'treecko', 1, array['overgrow']::text[], 'unburden'),
  ('premio', 'growlithe', 'growlithe', 1, array['intimidate', 'flash_fire']::text[], 'justified'),
  ('premio', 'grumpig', 'spoink', 1, array['thick_fat', 'own_tempo']::text[], 'gluttony'),
  ('premio', 'gulpin', 'gulpin', 1, array['liquid_ooze', 'sticky_hold']::text[], 'gluttony'),
  ('premio', 'gyarados', 'magikarp', 1, array['swift_swim']::text[], 'rattled'),
  ('premio', 'hariyama', 'makuhita', 1, array['thick_fat', 'guts']::text[], 'sheer_force'),
  ('premio', 'haunter', 'gastly', 1, array['levitate']::text[], null),
  ('premio', 'heracross', 'heracross', 1, array['swarm', 'guts']::text[], 'moxie'),
  ('premio', 'hitmonchan', 'tyrogue', 1, array['guts', 'steadfast']::text[], 'vital_spirit'),
  ('premio', 'hitmonlee', 'tyrogue', 1, array['guts', 'steadfast']::text[], 'vital_spirit'),
  ('premio', 'hitmontop', 'tyrogue', 1, array['guts', 'steadfast']::text[], 'vital_spirit'),
  ('premio', 'hoothoot', 'hoothoot', 1, array['insomnia', 'keen_eye']::text[], 'tinted_lens'),
  ('premio', 'hoppip', 'hoppip', 1, array['chlorophyll', 'leaf_guard']::text[], 'infiltrator'),
  ('premio', 'horsea', 'horsea', 1, array['swift_swim', 'sniper']::text[], 'damp'),
  ('premio', 'houndoom', 'houndour', 1, array['early_bird', 'flash_fire']::text[], 'unnerve'),
  ('premio', 'houndour', 'houndour', 1, array['early_bird', 'flash_fire']::text[], 'unnerve'),
  ('premio', 'huntail', 'clamperl', 1, array['shell_armor']::text[], 'rattled'),
  ('premio', 'hypno', 'drowzee', 1, array['insomnia', 'forewarn']::text[], 'inner_focus'),
  ('premio', 'igglybuff', 'igglybuff', 1, array['cute_charm', 'competitive']::text[], 'friend_guard'),
  ('premio', 'illumise', 'illumise', 1, array['oblivious', 'tinted_lens']::text[], 'prankster'),
  ('premio', 'ivysaur', 'bulbasaur', 1, array['overgrow']::text[], 'chlorophyll'),
  ('premio', 'jigglypuff', 'igglybuff', 1, array['cute_charm', 'competitive']::text[], 'friend_guard'),
  ('premio', 'jolteon', 'eevee', 1, array['run_away', 'adaptability']::text[], 'anticipation'),
  ('premio', 'jumpluff', 'hoppip', 1, array['chlorophyll', 'leaf_guard']::text[], 'infiltrator'),
  ('premio', 'jynx', 'smoochum', 1, array['oblivious', 'forewarn']::text[], 'hydration'),
  ('premio', 'kabuto', 'kabuto', 1, array['swift_swim', 'battle_armor']::text[], 'weak_armor'),
  ('premio', 'kabutops', 'kabuto', 1, array['swift_swim', 'battle_armor']::text[], 'weak_armor'),
  ('premio', 'kadabra', 'abra', 1, array['synchronize', 'inner_focus']::text[], 'magic_guard'),
  ('premio', 'kakuna', 'weedle', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'kangaskhan', 'kangaskhan', 1, array['early_bird', 'scrappy']::text[], 'inner_focus'),
  ('premio', 'kecleon', 'kecleon', 1, array['color_change']::text[], 'protean'),
  ('premio', 'kingdra', 'horsea', 1, array['swift_swim', 'sniper']::text[], 'damp'),
  ('premio', 'kingler', 'krabby', 1, array['hyper_cutter', 'shell_armor']::text[], 'sheer_force'),
  ('premio', 'kirlia', 'ralts', 1, array['synchronize', 'trace']::text[], 'telepathy'),
  ('premio', 'koffing', 'koffing', 1, array['levitate', 'neutralizing_gas']::text[], 'stench'),
  ('premio', 'krabby', 'krabby', 1, array['hyper_cutter', 'shell_armor']::text[], 'sheer_force'),
  ('premio', 'lairon', 'aron', 1, array['sturdy', 'rock_head']::text[], 'heavy_metal'),
  ('premio', 'lanturn', 'chinchou', 1, array['volt_absorb', 'illuminate']::text[], 'water_absorb'),
  ('premio', 'lapras', 'lapras', 1, array['water_absorb', 'shell_armor']::text[], 'hydration'),
  ('premio', 'larvitar', 'larvitar', 1, array['guts']::text[], 'sand_veil'),
  ('premio', 'ledian', 'ledyba', 1, array['swarm', 'early_bird']::text[], 'rattled'),
  ('premio', 'ledyba', 'ledyba', 1, array['swarm', 'early_bird']::text[], 'rattled'),
  ('premio', 'lickitung', 'lickitung', 1, array['own_tempo', 'oblivious']::text[], 'cloud_nine'),
  ('premio', 'lileep', 'lileep', 1, array['suction_cups']::text[], 'storm_drain'),
  ('premio', 'linoone', 'zigzagoon', 1, array['pickup', 'gluttony']::text[], 'quick_feet'),
  ('premio', 'lombre', 'lotad', 1, array['swift_swim', 'rain_dish']::text[], 'own_tempo'),
  ('premio', 'lotad', 'lotad', 1, array['swift_swim', 'rain_dish']::text[], 'own_tempo'),
  ('premio', 'loudred', 'whismur', 1, array['soundproof']::text[], 'rattled'),
  ('premio', 'ludicolo', 'lotad', 1, array['swift_swim', 'rain_dish']::text[], 'own_tempo'),
  ('premio', 'lunatone', 'lunatone', 1, array['levitate']::text[], null),
  ('premio', 'luvdisc', 'luvdisc', 1, array['swift_swim']::text[], 'hydration'),
  ('premio', 'machamp', 'machop', 1, array['guts', 'no_guard']::text[], 'steadfast'),
  ('premio', 'machoke', 'machop', 1, array['guts', 'no_guard']::text[], 'steadfast'),
  ('premio', 'machop', 'machop', 1, array['guts', 'no_guard']::text[], 'steadfast'),
  ('premio', 'magby', 'magby', 1, array['flame_body']::text[], 'vital_spirit'),
  ('premio', 'magcargo', 'slugma', 1, array['magma_armor', 'flame_body']::text[], 'weak_armor'),
  ('premio', 'magikarp', 'magikarp', 1, array['swift_swim']::text[], 'rattled'),
  ('premio', 'magmar', 'magby', 1, array['flame_body']::text[], 'vital_spirit'),
  ('premio', 'magnemite', 'magnemite', 1, array['magnet_pull', 'sturdy']::text[], 'analytic'),
  ('premio', 'magneton', 'magnemite', 1, array['magnet_pull', 'sturdy']::text[], 'analytic'),
  ('premio', 'makuhita', 'makuhita', 1, array['thick_fat', 'guts']::text[], 'sheer_force'),
  ('premio', 'manectric', 'electrike', 1, array['static', 'lightning_rod']::text[], 'minus'),
  ('premio', 'mankey', 'mankey', 1, array['vital_spirit', 'anger_point']::text[], 'defiant'),
  ('premio', 'mantine', 'mantine', 1, array['swift_swim', 'water_absorb']::text[], 'water_veil'),
  ('premio', 'mareep', 'mareep', 1, array['static']::text[], 'plus'),
  ('premio', 'marill', 'azurill', 1, array['thick_fat', 'huge_power']::text[], 'sap_sipper'),
  ('premio', 'marowak', 'cubone', 1, array['rock_head', 'lightning_rod']::text[], 'battle_armor'),
  ('premio', 'marshtomp', 'mudkip', 1, array['torrent']::text[], 'damp'),
  ('premio', 'masquerain', 'surskit', 1, array['swift_swim']::text[], 'rain_dish'),
  ('premio', 'mawile', 'mawile', 1, array['hyper_cutter', 'intimidate']::text[], 'sheer_force'),
  ('premio', 'medicham', 'meditite', 1, array['pure_power']::text[], 'telepathy'),
  ('premio', 'meditite', 'meditite', 1, array['pure_power']::text[], 'telepathy'),
  ('premio', 'meganium', 'chikorita', 1, array['overgrow']::text[], 'leaf_guard'),
  ('premio', 'meowth', 'meowth', 1, array['pickup', 'technician']::text[], 'unnerve'),
  ('premio', 'metagross', 'beldum', 1, array['clear_body']::text[], 'light_metal'),
  ('premio', 'metang', 'beldum', 1, array['clear_body']::text[], 'light_metal'),
  ('premio', 'metapod', 'caterpie', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'mightyena', 'poochyena', 1, array['run_away', 'quick_feet']::text[], 'rattled'),
  ('premio', 'milotic', 'feebas', 1, array['swift_swim', 'oblivious']::text[], 'adaptability'),
  ('premio', 'miltank', 'miltank', 1, array['thick_fat', 'scrappy']::text[], 'sap_sipper'),
  ('premio', 'minun', 'minun', 1, array['minus']::text[], 'volt_absorb'),
  ('premio', 'misdreavus', 'misdreavus', 1, array['levitate']::text[], null),
  ('premio', 'mudkip', 'mudkip', 1, array['torrent']::text[], 'damp'),
  ('premio', 'muk', 'grimer', 1, array['stench', 'sticky_hold']::text[], 'poison_touch'),
  ('premio', 'murkrow', 'murkrow', 1, array['insomnia', 'super_luck']::text[], 'prankster'),
  ('premio', 'natu', 'natu', 1, array['synchronize', 'early_bird']::text[], 'magic_bounce'),
  ('premio', 'nidoking', 'nidoran_m', 1, array['poison_point', 'rivalry']::text[], 'hustle'),
  ('premio', 'nidoqueen', 'nidoran_f', 1, array['poison_point', 'rivalry']::text[], 'hustle'),
  ('premio', 'nidoran_f', 'nidoran_f', 1, array['poison_point', 'rivalry']::text[], 'hustle'),
  ('premio', 'nidoran_m', 'nidoran_m', 1, array['poison_point', 'rivalry']::text[], 'hustle'),
  ('premio', 'nidorina', 'nidoran_f', 1, array['poison_point', 'rivalry']::text[], 'hustle'),
  ('premio', 'nidorino', 'nidoran_m', 1, array['poison_point', 'rivalry']::text[], 'hustle'),
  ('premio', 'nincada', 'nincada', 1, array['compound_eyes']::text[], 'run_away'),
  ('premio', 'ninjask', 'nincada', 1, array['compound_eyes']::text[], 'run_away'),
  ('premio', 'noctowl', 'hoothoot', 1, array['insomnia', 'keen_eye']::text[], 'tinted_lens'),
  ('premio', 'nosepass', 'nosepass', 1, array['sturdy', 'magnet_pull']::text[], 'sand_force'),
  ('premio', 'numel', 'numel', 1, array['oblivious', 'simple']::text[], 'own_tempo'),
  ('premio', 'nuzleaf', 'seedot', 1, array['chlorophyll', 'early_bird']::text[], 'pickpocket'),
  ('premio', 'octillery', 'remoraid', 1, array['hustle', 'sniper']::text[], 'moody'),
  ('premio', 'oddish', 'oddish', 1, array['chlorophyll']::text[], 'run_away'),
  ('premio', 'omanyte', 'omanyte', 1, array['swift_swim', 'shell_armor']::text[], 'weak_armor'),
  ('premio', 'omastar', 'omanyte', 1, array['swift_swim', 'shell_armor']::text[], 'weak_armor'),
  ('premio', 'onix', 'onix', 1, array['rock_head', 'sturdy']::text[], 'weak_armor'),
  ('premio', 'paras', 'paras', 1, array['effect_spore', 'dry_skin']::text[], 'damp'),
  ('premio', 'parasect', 'paras', 1, array['effect_spore', 'dry_skin']::text[], 'damp'),
  ('premio', 'pelipper', 'wingull', 1, array['keen_eye', 'hydration']::text[], 'rain_dish'),
  ('premio', 'persian', 'meowth', 1, array['pickup', 'technician']::text[], 'unnerve'),
  ('premio', 'phanpy', 'phanpy', 1, array['pickup']::text[], 'sand_veil'),
  ('premio', 'pichu', 'pichu', 1, array['static']::text[], 'lightning_rod'),
  ('premio', 'pidgeot', 'pidgey', 1, array['keen_eye', 'tangled_feet']::text[], 'big_pecks'),
  ('premio', 'pidgeotto', 'pidgey', 1, array['keen_eye', 'tangled_feet']::text[], 'big_pecks'),
  ('premio', 'pidgey', 'pidgey', 1, array['keen_eye', 'tangled_feet']::text[], 'big_pecks'),
  ('premio', 'pikachu', 'pichu', 1, array['static']::text[], 'lightning_rod'),
  ('premio', 'piloswine', 'swinub', 1, array['oblivious', 'snow_cloak']::text[], 'thick_fat'),
  ('premio', 'pineco', 'pineco', 1, array['sturdy']::text[], 'overcoat'),
  ('premio', 'pinsir', 'pinsir', 1, array['hyper_cutter', 'mold_breaker']::text[], 'moxie'),
  ('premio', 'plusle', 'plusle', 1, array['plus']::text[], 'lightning_rod'),
  ('premio', 'politoed', 'poliwag', 1, array['water_absorb', 'damp']::text[], 'swift_swim'),
  ('premio', 'poliwag', 'poliwag', 1, array['water_absorb', 'damp']::text[], 'swift_swim'),
  ('premio', 'poliwhirl', 'poliwag', 1, array['water_absorb', 'damp']::text[], 'swift_swim'),
  ('premio', 'poliwrath', 'poliwag', 1, array['water_absorb', 'damp']::text[], 'swift_swim'),
  ('premio', 'ponyta', 'ponyta', 1, array['run_away', 'flash_fire']::text[], 'flame_body'),
  ('premio', 'poochyena', 'poochyena', 1, array['run_away', 'quick_feet']::text[], 'rattled'),
  ('premio', 'porygon', 'porygon', 1, array['trace', 'download']::text[], 'analytic'),
  ('premio', 'porygon2', 'porygon', 1, array['trace', 'download']::text[], 'analytic'),
  ('premio', 'primeape', 'mankey', 1, array['vital_spirit', 'anger_point']::text[], 'defiant'),
  ('premio', 'psyduck', 'psyduck', 1, array['damp', 'cloud_nine']::text[], 'swift_swim'),
  ('premio', 'pupitar', 'larvitar', 1, array['guts']::text[], 'sand_veil'),
  ('premio', 'quagsire', 'wooper', 1, array['damp', 'water_absorb']::text[], 'unaware'),
  ('premio', 'quilava', 'cyndaquil', 1, array['blaze']::text[], 'flash_fire'),
  ('premio', 'qwilfish', 'qwilfish', 1, array['poison_point', 'swift_swim']::text[], 'intimidate'),
  ('premio', 'raichu', 'pichu', 1, array['static']::text[], 'lightning_rod'),
  ('premio', 'ralts', 'ralts', 1, array['synchronize', 'trace']::text[], 'telepathy'),
  ('premio', 'rapidash', 'ponyta', 1, array['run_away', 'flash_fire']::text[], 'flame_body'),
  ('premio', 'raticate', 'rattata', 1, array['run_away', 'guts']::text[], 'hustle'),
  ('premio', 'rattata', 'rattata', 1, array['run_away', 'guts']::text[], 'hustle'),
  ('premio', 'relicanth', 'relicanth', 1, array['swift_swim', 'rock_head']::text[], 'sturdy'),
  ('premio', 'remoraid', 'remoraid', 1, array['hustle', 'sniper']::text[], 'moody'),
  ('premio', 'rhydon', 'rhyhorn', 1, array['lightning_rod', 'rock_head']::text[], 'reckless'),
  ('premio', 'rhyhorn', 'rhyhorn', 1, array['lightning_rod', 'rock_head']::text[], 'reckless'),
  ('premio', 'roselia', 'roselia', 1, array['natural_cure', 'poison_point']::text[], 'leaf_guard'),
  ('premio', 'sableye', 'sableye', 1, array['keen_eye', 'stall']::text[], 'prankster'),
  ('premio', 'salamence', 'bagon', 1, array['rock_head']::text[], 'sheer_force'),
  ('premio', 'sandshrew', 'sandshrew', 1, array['sand_veil']::text[], 'sand_rush'),
  ('premio', 'sandslash', 'sandshrew', 1, array['sand_veil']::text[], 'sand_rush'),
  ('premio', 'sceptile', 'treecko', 1, array['overgrow']::text[], 'unburden'),
  ('premio', 'scizor', 'scyther', 1, array['swarm', 'technician']::text[], 'steadfast'),
  ('premio', 'scyther', 'scyther', 1, array['swarm', 'technician']::text[], 'steadfast'),
  ('premio', 'seadra', 'horsea', 1, array['swift_swim', 'sniper']::text[], 'damp'),
  ('premio', 'seaking', 'goldeen', 1, array['swift_swim', 'water_veil']::text[], 'lightning_rod'),
  ('premio', 'sealeo', 'spheal', 1, array['thick_fat', 'ice_body']::text[], 'oblivious'),
  ('premio', 'seedot', 'seedot', 1, array['chlorophyll', 'early_bird']::text[], 'pickpocket'),
  ('premio', 'seel', 'seel', 1, array['thick_fat', 'hydration']::text[], 'ice_body'),
  ('premio', 'sentret', 'sentret', 1, array['run_away', 'keen_eye']::text[], 'frisk'),
  ('premio', 'seviper', 'seviper', 1, array['shed_skin']::text[], 'infiltrator'),
  ('premio', 'sharpedo', 'carvanha', 1, array['rough_skin']::text[], 'speed_boost'),
  ('premio', 'shedinja', 'nincada', 1, array['compound_eyes']::text[], 'run_away'),
  ('premio', 'shelgon', 'bagon', 1, array['rock_head']::text[], 'sheer_force'),
  ('premio', 'shellder', 'shellder', 1, array['shell_armor', 'skill_link']::text[], 'overcoat'),
  ('premio', 'shiftry', 'seedot', 1, array['chlorophyll', 'early_bird']::text[], 'pickpocket'),
  ('premio', 'shroomish', 'shroomish', 1, array['effect_spore', 'poison_heal']::text[], 'quick_feet'),
  ('premio', 'shuppet', 'shuppet', 1, array['insomnia', 'frisk']::text[], 'cursed_body'),
  ('premio', 'silcoon', 'wurmple', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'skarmory', 'skarmory', 1, array['keen_eye', 'sturdy']::text[], 'weak_armor'),
  ('premio', 'skiploom', 'hoppip', 1, array['chlorophyll', 'leaf_guard']::text[], 'infiltrator'),
  ('premio', 'skitty', 'skitty', 1, array['cute_charm', 'normalize']::text[], 'wonder_skin'),
  ('premio', 'slaking', 'slakoth', 1, array['truant']::text[], null),
  ('premio', 'slakoth', 'slakoth', 1, array['truant']::text[], null),
  ('premio', 'slowbro', 'slowpoke', 1, array['oblivious', 'own_tempo']::text[], 'regenerator'),
  ('premio', 'slowking', 'slowpoke', 1, array['oblivious', 'own_tempo']::text[], 'regenerator'),
  ('premio', 'slowpoke', 'slowpoke', 1, array['oblivious', 'own_tempo']::text[], 'regenerator'),
  ('premio', 'slugma', 'slugma', 1, array['magma_armor', 'flame_body']::text[], 'weak_armor'),
  ('premio', 'smeargle', 'smeargle', 1, array['own_tempo', 'technician']::text[], 'moody'),
  ('premio', 'smoochum', 'smoochum', 1, array['oblivious', 'forewarn']::text[], 'hydration'),
  ('premio', 'sneasel', 'sneasel', 1, array['inner_focus', 'keen_eye']::text[], 'pickpocket'),
  ('premio', 'snorlax', 'snorlax', 1, array['immunity', 'thick_fat']::text[], 'gluttony'),
  ('premio', 'snorunt', 'snorunt', 1, array['inner_focus', 'ice_body']::text[], 'moody'),
  ('premio', 'snubbull', 'snubbull', 1, array['intimidate', 'run_away']::text[], 'rattled'),
  ('premio', 'solrock', 'solrock', 1, array['levitate']::text[], null),
  ('premio', 'spearow', 'spearow', 1, array['keen_eye']::text[], 'sniper'),
  ('premio', 'spheal', 'spheal', 1, array['thick_fat', 'ice_body']::text[], 'oblivious'),
  ('premio', 'spinarak', 'spinarak', 1, array['swarm', 'insomnia']::text[], 'sniper'),
  ('premio', 'spinda', 'spinda', 1, array['own_tempo', 'tangled_feet']::text[], 'contrary'),
  ('premio', 'spoink', 'spoink', 1, array['thick_fat', 'own_tempo']::text[], 'gluttony'),
  ('premio', 'squirtle', 'squirtle', 1, array['torrent']::text[], 'rain_dish'),
  ('premio', 'stantler', 'stantler', 1, array['intimidate', 'frisk']::text[], 'sap_sipper'),
  ('premio', 'starmie', 'staryu', 1, array['illuminate', 'natural_cure']::text[], 'analytic'),
  ('premio', 'staryu', 'staryu', 1, array['illuminate', 'natural_cure']::text[], 'analytic'),
  ('premio', 'steelix', 'onix', 1, array['rock_head', 'sturdy']::text[], 'weak_armor'),
  ('premio', 'sudowoodo', 'sudowoodo', 1, array['sturdy', 'rock_head']::text[], 'rattled'),
  ('premio', 'sunflora', 'sunkern', 1, array['chlorophyll', 'solar_power']::text[], 'early_bird'),
  ('premio', 'sunkern', 'sunkern', 1, array['chlorophyll', 'solar_power']::text[], 'early_bird'),
  ('premio', 'surskit', 'surskit', 1, array['swift_swim']::text[], 'rain_dish'),
  ('premio', 'swablu', 'swablu', 1, array['natural_cure']::text[], 'cloud_nine'),
  ('premio', 'swalot', 'gulpin', 1, array['liquid_ooze', 'sticky_hold']::text[], 'gluttony'),
  ('premio', 'swampert', 'mudkip', 1, array['torrent']::text[], 'damp'),
  ('premio', 'swellow', 'taillow', 1, array['guts']::text[], 'scrappy'),
  ('premio', 'swinub', 'swinub', 1, array['oblivious', 'snow_cloak']::text[], 'thick_fat'),
  ('premio', 'taillow', 'taillow', 1, array['guts']::text[], 'scrappy'),
  ('premio', 'tangela', 'tangela', 1, array['chlorophyll', 'leaf_guard']::text[], 'regenerator'),
  ('premio', 'tauros', 'tauros', 1, array['intimidate', 'anger_point']::text[], 'sheer_force'),
  ('premio', 'teddiursa', 'teddiursa', 1, array['pickup', 'quick_feet']::text[], 'honey_gather'),
  ('premio', 'tentacool', 'tentacool', 1, array['clear_body', 'liquid_ooze']::text[], 'rain_dish'),
  ('premio', 'tentacruel', 'tentacool', 1, array['clear_body', 'liquid_ooze']::text[], 'rain_dish'),
  ('premio', 'togepi', 'togepi', 1, array['hustle', 'serene_grace']::text[], 'super_luck'),
  ('premio', 'togetic', 'togepi', 1, array['hustle', 'serene_grace']::text[], 'super_luck'),
  ('premio', 'torchic', 'torchic', 1, array['blaze']::text[], 'speed_boost'),
  ('premio', 'torkoal', 'torkoal', 1, array['white_smoke', 'drought']::text[], 'shell_armor'),
  ('premio', 'totodile', 'totodile', 1, array['torrent']::text[], 'sheer_force'),
  ('premio', 'trapinch', 'trapinch', 1, array['hyper_cutter', 'arena_trap']::text[], 'sheer_force'),
  ('premio', 'treecko', 'treecko', 1, array['overgrow']::text[], 'unburden'),
  ('premio', 'tropius', 'tropius', 1, array['chlorophyll', 'solar_power']::text[], 'harvest'),
  ('premio', 'typhlosion', 'cyndaquil', 1, array['blaze']::text[], 'flash_fire'),
  ('premio', 'tyranitar', 'larvitar', 1, array['guts']::text[], 'sand_veil'),
  ('premio', 'tyrogue', 'tyrogue', 1, array['guts', 'steadfast']::text[], 'vital_spirit'),
  ('premio', 'umbreon', 'eevee', 1, array['run_away', 'adaptability']::text[], 'anticipation'),
  ('premio', 'unown', 'unown', 1, array['levitate']::text[], null),
  ('premio', 'ursaring', 'teddiursa', 1, array['pickup', 'quick_feet']::text[], 'honey_gather'),
  ('premio', 'vaporeon', 'eevee', 1, array['run_away', 'adaptability']::text[], 'anticipation'),
  ('premio', 'venomoth', 'venonat', 1, array['compound_eyes', 'tinted_lens']::text[], 'run_away'),
  ('premio', 'venonat', 'venonat', 1, array['compound_eyes', 'tinted_lens']::text[], 'run_away'),
  ('premio', 'venusaur', 'bulbasaur', 1, array['overgrow']::text[], 'chlorophyll'),
  ('premio', 'vibrava', 'trapinch', 1, array['hyper_cutter', 'arena_trap']::text[], 'sheer_force'),
  ('premio', 'victreebel', 'bellsprout', 1, array['chlorophyll']::text[], 'gluttony'),
  ('premio', 'vigoroth', 'slakoth', 1, array['truant']::text[], null),
  ('premio', 'vileplume', 'oddish', 1, array['chlorophyll']::text[], 'run_away'),
  ('premio', 'volbeat', 'volbeat', 1, array['illuminate', 'swarm']::text[], 'prankster'),
  ('premio', 'voltorb', 'voltorb', 1, array['soundproof', 'static']::text[], 'aftermath'),
  ('premio', 'wailmer', 'wailmer', 1, array['water_veil', 'oblivious']::text[], 'pressure'),
  ('premio', 'wailord', 'wailmer', 1, array['water_veil', 'oblivious']::text[], 'pressure'),
  ('premio', 'walrein', 'spheal', 1, array['thick_fat', 'ice_body']::text[], 'oblivious'),
  ('premio', 'wartortle', 'squirtle', 1, array['torrent']::text[], 'rain_dish'),
  ('premio', 'weedle', 'weedle', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'weepinbell', 'bellsprout', 1, array['chlorophyll']::text[], 'gluttony'),
  ('premio', 'weezing', 'koffing', 1, array['levitate', 'neutralizing_gas']::text[], 'stench'),
  ('premio', 'whiscash', 'barboach', 1, array['oblivious', 'anticipation']::text[], 'hydration'),
  ('premio', 'whismur', 'whismur', 1, array['soundproof']::text[], 'rattled'),
  ('premio', 'wigglytuff', 'igglybuff', 1, array['cute_charm', 'competitive']::text[], 'friend_guard'),
  ('premio', 'wingull', 'wingull', 1, array['keen_eye', 'hydration']::text[], 'rain_dish'),
  ('premio', 'wobbuffet', 'wynaut', 1, array['shadow_tag']::text[], 'telepathy'),
  ('premio', 'wooper', 'wooper', 1, array['damp', 'water_absorb']::text[], 'unaware'),
  ('premio', 'wurmple', 'wurmple', 1, array['shield_dust']::text[], 'run_away'),
  ('premio', 'wynaut', 'wynaut', 1, array['shadow_tag']::text[], 'telepathy'),
  ('premio', 'xatu', 'natu', 1, array['synchronize', 'early_bird']::text[], 'magic_bounce'),
  ('premio', 'yanma', 'yanma', 1, array['speed_boost', 'compound_eyes']::text[], 'frisk'),
  ('premio', 'zangoose', 'zangoose', 1, array['immunity']::text[], 'toxic_boost'),
  ('premio', 'zigzagoon', 'zigzagoon', 1, array['pickup', 'gluttony']::text[], 'quick_feet'),
  ('premio', 'zubat', 'zubat', 1, array['inner_focus']::text[], 'infiltrator');
-- FAMILIAS:FIM

create or replace function public.chocar_ovo(p_ovo uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_ovo public.player_ovos;
  v_species public.species;
  v_sorteio numeric := random() * 100;
  v_rarity text;
  v_shiny boolean;
  v_nature text;
  v_trait text;
  v_traits text[];
  v_oculta text;
  v_iv int[];
  v_stats record;
  v_time int;
  v_local public.pokemon_location;
  v_id uuid;
  v_nome_treinador text;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select * into v_ovo from public.player_ovos where id = p_ovo and user_id = v_user;
  if v_ovo.id is null then raise exception 'Ovo nao encontrado.' using errcode = 'P0001'; end if;
  if v_ovo.abates_restantes > 0 then
    raise exception 'O ovo ainda nao esta pronto (faltam % abates).', v_ovo.abates_restantes using errcode = 'P0001';
  end if;
  select * into v_species from public.species where id = v_ovo.species_id;
  if v_species.id is null then raise exception 'especie desconhecida' using errcode = 'P0001'; end if;

  select q.chave into v_rarity from (
    select r.chave, sum(r.peso) over (order by r.ord rows between unbounded preceding and current row) as ate
    from (
      select * from (values
        ('comum', 1, 'comum', 60.0::numeric), ('comum', 2, 'incomum', 30.0), ('comum', 3, 'raro', 8.0),
        ('comum', 4, 'ultra', 1.6), ('comum', 5, 'legendary', 0.35), ('comum', 6, 'mythic', 0.05),
        ('incomum', 1, 'comum', 40.0), ('incomum', 2, 'incomum', 38.0), ('incomum', 3, 'raro', 17.0),
        ('incomum', 4, 'ultra', 4.0), ('incomum', 5, 'legendary', 0.85), ('incomum', 6, 'mythic', 0.15),
        ('raro', 1, 'comum', 20.0), ('raro', 2, 'incomum', 35.0), ('raro', 3, 'raro', 32.0),
        ('raro', 4, 'ultra', 10.0), ('raro', 5, 'legendary', 2.5), ('raro', 6, 'mythic', 0.5),
        ('ultra', 1, 'comum', 5.0), ('ultra', 2, 'incomum', 20.0), ('ultra', 3, 'raro', 40.0),
        ('ultra', 4, 'ultra', 27.0), ('ultra', 5, 'legendary', 6.5), ('ultra', 6, 'mythic', 1.5),
        ('legendary', 1, 'comum', 0.0), ('legendary', 2, 'incomum', 5.0), ('legendary', 3, 'raro', 30.0),
        ('legendary', 4, 'ultra', 40.0), ('legendary', 5, 'legendary', 20.0), ('legendary', 6, 'mythic', 5.0)
      ) as t(ovo, ord, chave, peso)
    ) r where r.ovo = v_ovo.raridade
  ) q where q.ate > v_sorteio order by q.ate limit 1;
  v_rarity := coalesce(v_rarity, 'comum');

  v_shiny := case when v_ovo.shiny then random() < 0.25
    else random() < (coalesce(v_species.catch_rate, 45)::numeric / 255) * (1.0 / 8192) * 100 end;

  select t.n into v_nature from (values
    ('hardy'), ('lonely'), ('brave'), ('adamant'), ('naughty'),
    ('bold'), ('docile'), ('relaxed'), ('impish'), ('lax'),
    ('timid'), ('hasty'), ('serious'), ('jolly'), ('naive'),
    ('modest'), ('mild'), ('quiet'), ('bashful'), ('rash'),
    ('calm'), ('gentle'), ('sassy'), ('careful'), ('quirky')
  ) as t(n) order by random() limit 1;

  select c.traits, c.trait_oculta into v_traits, v_oculta
    from public.ovo_catalogo c where c.base_id = v_ovo.species_id limit 1;
  v_trait := case
    when v_oculta is not null and (random() < 0.05 or coalesce(array_length(v_traits, 1), 0) = 0) then v_oculta
    when coalesce(array_length(v_traits, 1), 0) > 0 then v_traits[1 + floor(random() * array_length(v_traits, 1))::int]
    else null end;

  v_iv := array[
    15 + floor(random() * 17)::int, 15 + floor(random() * 17)::int, 15 + floor(random() * 17)::int,
    15 + floor(random() * 17)::int, 15 + floor(random() * 17)::int, 15 + floor(random() * 17)::int
  ];
  select * into v_stats from public._calcular_stats(v_species, 1,
    v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6], v_rarity, v_shiny, v_nature);

  select count(*) into v_time from public.pokemon_instances where user_id = v_user and location = 'team';
  v_local := case when v_ovo.na_equipe and v_time < 6 then 'team'::public.pokemon_location else 'bag'::public.pokemon_location end;
  select trainer_name into v_nome_treinador from public.players where user_id = v_user;

  delete from public.player_ovos where id = p_ovo;
  insert into public.pokemon_instances (
    user_id, species_id, location, team_slot, level, exp, hp, is_shiny, rarity, locked,
    iv_hp, iv_atk_fis, iv_atk_esp, iv_def, iv_def_esp, iv_speed,
    stat_hp, stat_atk_fis, stat_atk_esp, stat_def, stat_def_esp, stat_speed,
    unlocked_abilities, original_trainer, origem, nature, trait, vinculado
  ) values (
    v_user, v_species.id, v_local, case when v_local = 'team' then v_time else null end,
    1, 0, v_stats.stat_hp, v_shiny, v_rarity::public.rarity_tier, false,
    v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6],
    v_stats.stat_hp, v_stats.stat_atk_fis, v_stats.stat_atk_esp, v_stats.stat_def, v_stats.stat_def_esp, v_stats.stat_speed,
    (select coalesce(array_agg(move_id), '{}') from public.species_moves where species_id = v_species.id and level_req <= 1),
    v_nome_treinador, 'ovo', v_nature, v_trait, v_ovo.vinculado
  ) returning id into v_id;

  return jsonb_build_object(
    'ok', true, 'pokeId', v_id, 'speciesId', v_species.id, 'rarity', v_rarity, 'isShiny', v_shiny,
    'local', v_local::text, 'nature', v_nature, 'trait', v_trait,
    'mensagem', format('%s nasceu!', v_species.name)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Conquistas e molduras de merito
-- ---------------------------------------------------------------------------
create or replace function public.conquista_valor(p_user uuid, p_regra jsonb)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  t text := p_regra->>'t';
  m text := p_regra->>'m';
  especies text[] := case when p_regra ? 'especies'
    then array(select jsonb_array_elements_text(p_regra->'especies')) end;
  filtro jsonb := p_regra->'f';
  so_time boolean := coalesce((p_regra->>'time')::boolean, false);
  escada text[] := array['bronze_1', 'bronze_2', 'bronze_3', 'prata_1', 'prata_2', 'prata_3',
    'ouro_1', 'ouro_2', 'ouro_3', 'platina_1', 'platina_2', 'platina_3',
    'diamante_1', 'diamante_2', 'diamante_3', 'mestre'];
  v numeric := 0;
begin
  if t = 'contador' then
    select coalesce(max(c.valor), 0) into v from public.player_contador c
      where c.user_id = p_user and c.chave = p_regra->>'chave';

  elsif t = 'contadores' then
    select coalesce(sum(c.valor), 0) into v from public.player_contador c
      where c.user_id = p_user
        and c.chave = any (array(select jsonb_array_elements_text(p_regra->'chaves')));

  elsif t = 'abates' then
    select coalesce(sum(d.normal_kills + d.shiny_kills), 0) into v
      from public.player_pokedex d
      left join public.species s on s.id = d.species_id
      where d.user_id = p_user
        and (especies is null or d.species_id = any (especies))
        and (not p_regra ? 'tipo' or s.type1::text = p_regra->>'tipo' or s.type2::text = p_regra->>'tipo');

  elsif t = 'abates_tipos' then
    -- Quantos dos tipos pedidos ja passaram de `alvo_cada` abates.
    select count(*) into v from (
      select x.tipo
      from jsonb_array_elements_text(p_regra->'tipos') x(tipo)
      where (
        select coalesce(sum(d.normal_kills + d.shiny_kills), 0)
        from public.player_pokedex d join public.species s on s.id = d.species_id
        where d.user_id = p_user and (s.type1::text = x.tipo or s.type2::text = x.tipo)
      ) >= (p_regra->>'alvo_cada')::numeric
    ) q;

  elsif t = 'contadores_todos' then
    -- Quantas das chaves pedidas ja passaram de `alvo_cada`.
    select count(*) into v from public.player_contador c
      where c.user_id = p_user
        and c.chave = any (array(select jsonb_array_elements_text(p_regra->'chaves')))
        and c.valor >= (p_regra->>'alvo_cada')::numeric;

  elsif t = 'abates_shiny' then
    select coalesce(sum(d.shiny_kills), 0) into v from public.player_pokedex d where d.user_id = p_user;

  elsif t = 'posse' or t = 'time' then
    select count(*) into v from public.pokemon_instances p
      where p.user_id = p_user
        and p.origem in ('captura', 'inicial', 'recompensa')
        and (t = 'posse' or p.location::text = 'team')
        and public.poke_satisfaz(p.species_id, p.is_shiny, p.rarity::text, p.level,
              array[p.iv_hp, p.iv_atk_fis, p.iv_atk_esp, p.iv_def, p.iv_def_esp, p.iv_speed],
              p.nature, p.trait, filtro);

  elsif t = 'conjunto' then
    select count(distinct p.species_id) into v from public.pokemon_instances p
      where p.user_id = p_user
        and p.origem in ('captura', 'inicial', 'recompensa')
        and (not so_time or p.location::text = 'team')
        and p.species_id = any (especies);

  elsif t = 'colecao' then
    if p_regra->>'de' = 'registradas' then
      select count(distinct d.species_id) into v from public.player_pokedex d
        where d.user_id = p_user and d.normal_kills + d.shiny_kills > 0
          and (especies is null or d.species_id = any (especies));
    elsif p_regra->>'de' = 'possuidas' then
      select count(distinct p.species_id) into v from public.pokemon_instances p
        where p.user_id = p_user and p.origem in ('captura', 'inicial', 'recompensa')
          and (especies is null or p.species_id = any (especies))
          and public.poke_satisfaz(p.species_id, p.is_shiny, p.rarity::text, p.level,
                array[p.iv_hp, p.iv_atk_fis, p.iv_atk_esp, p.iv_def, p.iv_def_esp, p.iv_speed],
                p.nature, p.trait, filtro);
    elsif p_regra->>'de' = 'naturezas' then
      select count(distinct p.nature) into v from public.pokemon_instances p
        where p.user_id = p_user and p.origem in ('captura', 'inicial', 'recompensa')
          and p.nature is not null;
    elsif p_regra->>'de' = 'tipos' then
      select count(distinct x.tipo) into v from (
        select s.type1::text as tipo from public.pokemon_instances p
          join public.species s on s.id = p.species_id
          where p.user_id = p_user and p.origem in ('captura', 'inicial', 'recompensa')
        union
        select s.type2::text from public.pokemon_instances p
          join public.species s on s.id = p.species_id
          where p.user_id = p_user and p.origem in ('captura', 'inicial', 'recompensa')
            and s.type2 is not null
      ) x;
    end if;

  elsif t = 'metrica' then
    if m = 'nivel_treinador' then
      select coalesce(max(trainer_level), 0) into v from public.players where user_id = p_user;
    elsif m = 'pvp_vitorias' then
      select coalesce(max(vitorias), 0) into v from public.pvp_rank where user_id = p_user;
    elsif m = 'pvp_derrotas' then
      select coalesce(max(derrotas), 0) into v from public.pvp_rank where user_id = p_user;
    elsif m = 'pvp_divisao' then
      -- Maior divisao JA alcancada: a de hoje ou o pico de qualquer temporada
      -- (a virada de temporada rebaixa o `pvp_rank`; dez/2026).
      select greatest(
        (select coalesce(max(array_position(escada, divisao)), 0) from public.pvp_rank where user_id = p_user),
        (select coalesce(max(melhor_indice) + 1, 0) from public.pvp_temporada_pico where user_id = p_user)
      ) into v;
    elsif m = 'amigos' then
      select count(*) into v from public.friendships where user_id = p_user;
    elsif m = 'trocas' then
      select count(*) into v from public.troca_log where anfitriao_id = p_user or convidado_id = p_user;
    elsif m = 'vendas_mercado' then
      select count(*) into v from public.market_trades where seller_id = p_user;
    elsif m = 'especialidades_max' then
      select count(*) into v from public.player_especialidades
        where user_id = p_user and dano_nivel >= 5 and defesa_nivel >= 5;
    elsif m = 'especialidade_niveis' then
      select coalesce(sum(dano_nivel + defesa_nivel), 0) into v from public.player_especialidades
        where user_id = p_user;
    elsif m = 'tms' then
      select coalesce(sum(coalesce(cardinality(golpes_de_maquina), 0)), 0) into v
        from public.pokemon_instances
        where user_id = p_user and origem in ('captura', 'inicial', 'recompensa');
    elsif m = 'diario_logins' then
      select count(*) into v from public.player_diario where user_id = p_user and 'login' = any (coletados);
    elsif m = 'dias_jogados' then
      select count(*) into v from public.player_diario where user_id = p_user;
    elsif m = 'lance' then
      select count(*) into v from public.hall_da_fama where user_id = p_user and conquista = 'boss_lance';
    elsif m = 'biomas_estagio' then
      select count(*) into v from public.players pl, jsonb_each_text(coalesce(pl.bioma_progress, '{}'::jsonb)) b
        where pl.user_id = p_user and b.key not like 'nightmare\_%'
          and b.value ~ '^[0-9]+$' and b.value::integer >= (p_regra->>'arg')::integer;
    elsif m = 'pesadelo_estagio' then
      select count(*) into v from public.players pl, jsonb_each_text(coalesce(pl.bioma_progress, '{}'::jsonb)) b
        where pl.user_id = p_user and b.key like 'nightmare\_%'
          and b.value ~ '^[0-9]+$' and b.value::integer >= (p_regra->>'arg')::integer;
    elsif m = 'estagio_do_bioma' then
      select coalesce(max(case when (pl.bioma_progress->>(p_regra->>'arg')) ~ '^[0-9]+$'
        then (pl.bioma_progress->>(p_regra->>'arg'))::integer end), 0) into v
        from public.players pl where pl.user_id = p_user;
    elsif m = 'dominio_graus' then
      select coalesce(sum((c.valor >= 500)::int + (c.valor >= 2500)::int + (c.valor >= 6000)::int + (c.valor >= 12000)::int), 0) into v
        from public.player_contador c where c.user_id = p_user and c.chave like 'dominio:%';
    elsif m = 'conquistas' then
      select count(*) into v from public.player_conquistas where user_id = p_user;
    elsif m = 'conquistas_do_nivel' then
      select count(*) into v from public.player_conquistas pc
        join public.conquista_catalogo c on c.id = pc.conquista_id
        where pc.user_id = p_user and c.nivel = p_regra->>'arg';
    end if;

  elsif t = 'platina' then
    select count(*) into v from public.player_conquistas pc
      join public.conquista_catalogo c on c.id = pc.conquista_id
      where pc.user_id = p_user and c.nivel in ('bronze', 'prata', 'ouro');
  end if;

  return coalesce(v, 0);
end;
$$;

-- Moldura de merito: a mesma tabela das molduras do PvP, liberada pela conquista.
create or replace function public._moldura_da_conquista(p_conquista text)
returns text
language sql
immutable
set search_path = public
as $$
  select case p_conquista
    when 'pesadelo_vencido' then 'pesadelo'
    when 'liga_elite_completa' then 'elite'
    when 'liga_lendaria_completa' then 'lendaria'
    when 'dominio_da_metade' then 'naturalista'
    when 'dominio_total' then 'soberano'
  end
$$;
create or replace function public.liberar_moldura_de_merito()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public._moldura_da_conquista(new.conquista_id) is not null then
    insert into public.pvp_moldura (user_id, moldura, temporada)
    values (new.user_id, public._moldura_da_conquista(new.conquista_id), 'merito')
    on conflict (user_id, moldura) do nothing;
  end if;
  return null;
end;
$$;
revoke all on function public._moldura_da_conquista(text) from public, anon, authenticated;
revoke all on function public.liberar_moldura_de_merito() from public, anon, authenticated;
drop trigger if exists liberar_moldura_de_merito on public.player_conquistas;
create trigger liberar_moldura_de_merito after insert on public.player_conquistas
  for each row execute function public.liberar_moldura_de_merito();
insert into public.pvp_moldura (user_id, moldura, temporada)
  select user_id, public._moldura_da_conquista(conquista_id), 'merito' from public.player_conquistas
  where public._moldura_da_conquista(conquista_id) is not null
  on conflict (user_id, moldura) do nothing;

-- ---------------------------------------------------------------------------
-- Conjuntos de insignias
-- ---------------------------------------------------------------------------
create or replace function public._insignias_da_liga(p_user uuid, p_faixa int)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int from public.player_insignias i join public.ginasio g on g.id = i.ginasio_id
  where i.user_id = p_user and g.faixa = p_faixa
$$;
revoke all on function public._insignias_da_liga(uuid, int) from public, anon, authenticated;

-- Liga Campea completa: 1 desafio a mais por dia.
create or replace function public._desafios_de_ginasio(p_user uuid)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select 2 + case when public._insignias_da_liga(p_user, 300) >= 18 then 1 else 0 end
$$;
revoke all on function public._desafios_de_ginasio(uuid) from public, anon, authenticated;

create or replace function public.ginasios_estado()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_dia date := public._dia_do_diario();
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform public._rotacionar_mandatos();
  return jsonb_build_object(
    'ginasios', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'tipo', g.tipo, 'faixa', g.faixa, 'taxa', g.taxa, 'taxaDestronar', g.taxa_destronar,
        'liderId', l.lider_id, 'liderNome', l.lider_nome, 'equipe', l.equipe,
        'mandatoAte', l.mandato_ate,
        'ganhos', case when l.lider_id = v_user then l.ganhos_mandato else null end,
        'defesa', case when l.lider_id = v_user then coalesce(l.defesa, '[]'::jsonb) else null end,
        'candidatoNome', l.candidato_nome, 'candidatoTicks', l.candidato_ticks
      ) order by g.faixa, g.tipo)
      from public.ginasio g join public.ginasio_lider l on l.ginasio_id = g.id
    ), '[]'::jsonb),
    'insignias', coalesce((select jsonb_agg(ginasio_id) from public.player_insignias where user_id = v_user), '[]'::jsonb),
    'desafiosHoje', (select count(*) from public.ginasio_desafio where user_id = v_user and dia = v_dia and estado <> 'anulado'),
    'desafiosPorDia', public._desafios_de_ginasio(v_user),
    'pendentes', coalesce((
      select jsonb_agg(id) from public.ginasio_desafio where user_id = v_user and estado = 'aberto'
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.desafiar_ginasio(p_ginasio text, p_tipo text, p_slots jsonb default null, p_taxa bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_dia date := public._dia_do_diario();
  v_g public.ginasio;
  v_l public.ginasio_lider;
  v_equipe jsonb;
  v_equipe_lider jsonb;
  v_motivo text;
  v_nome text;
  v_id uuid;
  v_ouro bigint;
  v_taxa bigint;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  if p_tipo not in ('insignia', 'destronar') then raise exception 'Duelo desconhecido.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  perform public._rotacionar_mandatos();

  select * into v_g from public.ginasio where id = p_ginasio;
  if v_g.id is null then raise exception 'Ginásio não encontrado.' using errcode = 'P0001'; end if;
  select * into v_l from public.ginasio_lider where ginasio_id = p_ginasio;
  v_taxa := case p_tipo when 'destronar' then v_g.taxa_destronar else v_g.taxa end;
  -- O jogador so paga o valor que VIU: tela aberta antes de uma mudanca de
  -- preco (ou versao antiga do jogo) recusa em vez de cobrar outro numero.
  if p_taxa is distinct from v_taxa then
    raise exception 'A taxa deste ginásio mudou. Recarregue o jogo para ver o valor novo.' using errcode = 'P0001';
  end if;
  if v_l.lider_id = v_user then raise exception 'Você não pode desafiar o próprio ginásio.' using errcode = 'P0001'; end if;

  if (select count(*) from public.ginasio_desafio where user_id = v_user and dia = v_dia and estado <> 'anulado') >= public._desafios_de_ginasio(v_user) then
    raise exception 'Você já fez os % desafios de hoje.', public._desafios_de_ginasio(v_user) using errcode = 'P0001';
  end if;
  if exists (select 1 from public.ginasio_desafio where user_id = v_user and estado = 'aberto') then
    raise exception 'Termine o desafio em andamento primeiro.' using errcode = 'P0001';
  end if;

  -- Equipe escolhida no montador (lida viva, com golpes e rotacao da vaga);
  -- sem escolha, a equipe de caca atual.
  if p_slots is null then
    v_equipe := public._equipe_de_ginasio(v_user);
  else
    v_equipe := public._defesa_viva(v_user, public._vagas_validas(v_user, p_slots));
  end if;
  v_motivo := public._motivo_de_equipe_invalida(v_equipe, case when p_tipo = 'destronar' then v_g.tipo end);
  if p_tipo = 'destronar' then
    v_motivo := coalesce(v_motivo, public._motivo_de_nivel_no_ginasio(v_equipe, v_g.faixa));
  end if;
  if v_motivo is not null then raise exception '%', v_motivo using errcode = 'P0001'; end if;

  -- Lider humano defende com a defesa VIVA; incompleta (POKE sumiu num reset)
  -- cai na foto `equipe`. NPC usa a foto.
  v_equipe_lider := v_l.equipe;
  if v_l.lider_id is not null and v_l.defesa is not null then
    v_equipe_lider := public._defesa_viva(v_l.lider_id, v_l.defesa);
    if jsonb_array_length(v_equipe_lider) <> 6 then v_equipe_lider := v_l.equipe; end if;
  end if;

  update public.players set gold = gold - v_taxa where user_id = v_user and gold >= v_taxa
    returning gold into v_ouro;
  if not found then raise exception 'Ouro insuficiente para a taxa.' using errcode = 'P0001'; end if;

  select trainer_name into v_nome from public.players where user_id = v_user;
  insert into public.ginasio_desafio (user_id, ginasio_id, tipo, taxa, dia, desafiante_nome, equipe_desafiante, lider_id, lider_nome, equipe_lider)
  values (v_user, p_ginasio, p_tipo, v_taxa, v_dia, v_nome, v_equipe, v_l.lider_id, v_l.lider_nome, v_equipe_lider)
  returning id into v_id;

  return jsonb_build_object('desafioId', v_id, 'teto', v_g.faixa, 'liderNome', v_l.lider_nome, 'liderId', v_l.lider_id,
    'equipeDesafiante', v_equipe, 'equipeLider', v_equipe_lider, 'gold', v_ouro);
end;
$$;

-- ---------------------------------------------------------------------------
-- Coleta dos premios
-- ---------------------------------------------------------------------------
create or replace function public.premios_de_progresso()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  return jsonb_build_object(
    'coletados', coalesce((select jsonb_agg(chave) from public.recompensa_concedida
      where user_id = v_user and split_part(chave, ':', 1) in ('bioma', 'pesadelo', 'profundo', 'insignias', 'dominio')), '[]'::jsonb),
    'dominio', coalesce((select jsonb_object_agg(split_part(chave, ':', 2), valor) from public.player_contador
      where user_id = v_user and chave like 'dominio:%'), '{}'::jsonb),
    'insignias', coalesce((select jsonb_object_agg(q.faixa, q.n) from (
      select g.faixa, count(*) as n from public.player_insignias i join public.ginasio g on g.id = i.ginasio_id
      where i.user_id = v_user group by g.faixa) q), '{}'::jsonb),
    'niveis', (select jsonb_build_object(
        '100', count(distinct species_id) filter (where level >= 100),
        '150', count(distinct species_id) filter (where level >= 150),
        '250', count(distinct species_id) filter (where level >= 250))
      from public.pokemon_instances where user_id = v_user)
  );
end;
$$;
revoke all on function public.premios_de_progresso() from public, anon;
grant execute on function public.premios_de_progresso() to authenticated;

create or replace function public.coletar_premio_de_progresso(p_chave text, p_escolha text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_grupo text := split_part(coalesce(p_chave, ''), ':', 1);
  v_alvo text := split_part(coalesce(p_chave, ''), ':', 2);
  v_grau int := case when split_part(coalesce(p_chave, ''), ':', 3) ~ '^[1-5]$' then split_part(p_chave, ':', 3)::int end;
  v_progresso jsonb;
  v_limpo int := 0;
  v_ok boolean := false;
  v_base text;
  v_ovo text;
  v_item text;
  v_qtd int;
  v_nome text;
  v_ganhos text[] := '{}';
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  -- A chave vai para `recompensa_concedida`: so a forma exata passa, senao
  -- "bioma:mata:" pagaria de novo o que "bioma:mata" ja pagou.
  if p_chave is distinct from (v_grupo || ':' || v_alvo || case when v_grau is null then '' else ':' || v_grau end)
     or (v_grau is null) is distinct from (v_grupo in ('bioma', 'pesadelo', 'insignias')) then
    raise exception 'Prêmio desconhecido.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));

  if v_grupo in ('bioma', 'pesadelo', 'profundo') then
    if v_alvo = 'premio' or not exists (select 1 from public.ovo_catalogo where bioma = v_alvo) then
      raise exception 'Prêmio desconhecido.' using errcode = 'P0001';
    end if;
    select bioma_progress into v_progresso from public.players where user_id = v_user;
    v_limpo := case when coalesce(v_progresso->>(case when v_grupo = 'bioma' then '' else 'nightmare_' end || v_alvo), '') ~ '^[0-9]+$'
      then (v_progresso->>(case when v_grupo = 'bioma' then '' else 'nightmare_' end || v_alvo))::int else 0 end;
    v_ok := v_limpo >= 10 + coalesce(v_grau, 0);
    v_ovo := case when v_grupo = 'bioma' then 'raro' else 'ultra' end;
    select base_id into v_base from public.ovo_catalogo where bioma = v_alvo and peso >= 5 order by random() limit 1;
    if v_grupo = 'bioma' then
      v_item := 'stone_' || case v_alvo
        when 'campo_aberto' then 'normal' when 'mata' then 'grass' when 'marinho' then 'water'
        when 'aguas_interiores' then 'water' when 'aridos' then 'ground' when 'subterraneo' then 'rock'
        when 'gelido' then 'ice' when 'igneo' then 'fire' when 'urbano' then 'fighting'
        when 'industrial' then 'electric' when 'sagrado' then 'psychic' when 'sombrio' then 'ghost' end;
      v_qtd := 5;
    elsif v_grupo = 'pesadelo' then
      -- Os epicos ficam de fora: caem 1 em 80 mil vitorias, e 12 a escolha por
      -- conta esvaziariam o drop e o Mercado deles.
      if not exists (select 1 from public.items where id = p_escolha and kind = 'held')
         or p_escolha in ('life_orb', 'choice_band', 'choice_specs', 'choice_scarf', 'leftovers', 'eviolite', 'assault_vest', 'amulet_coin', 'lucky_egg') then
        raise exception 'Escolha um item segurável.' using errcode = 'P0001';
      end if;
      v_item := p_escolha;
      v_qtd := 1;
    end if;
  elsif v_grupo = 'insignias' then
    if v_alvo not in ('100', '200', '300', '400', '500') then
      raise exception 'Prêmio desconhecido.' using errcode = 'P0001';
    end if;
    v_ok := public._insignias_da_liga(v_user, v_alvo::int) >= 9;
    v_ovo := 'raro';
    select base_id into v_base from public.ovo_catalogo where bioma <> 'premio' and peso >= 5 order by random() limit 1;
  elsif v_grupo = 'dominio' then
    if v_grau > 3 or not exists (select 1 from public.ovo_catalogo where bioma = 'premio' and base_id = v_alvo) then
      raise exception 'Prêmio desconhecido.' using errcode = 'P0001';
    end if;
    select coalesce(max(valor), 0) >= case v_grau when 1 then 500 when 2 then 2500 else 6000 end into v_ok
      from public.player_contador where user_id = v_user and chave = 'dominio:' || v_alvo;
    if v_grau = 1 then
      v_item := 'ultra_ball'; v_qtd := 10;
    elsif v_grau = 2 then
      select 'stone_' || lower(type1::text) into v_item from public.species where id = v_alvo;
      v_qtd := 5;
    else
      v_ovo := 'raro'; v_base := v_alvo;
    end if;
  else
    raise exception 'Prêmio desconhecido.' using errcode = 'P0001';
  end if;

  if not v_ok then raise exception 'Você ainda não cumpriu este prêmio.' using errcode = 'P0001'; end if;
  insert into public.recompensa_concedida (user_id, chave) values (v_user, p_chave) on conflict do nothing;
  if not found then raise exception 'Prêmio já coletado.' using errcode = 'P0001'; end if;

  if v_ovo is not null then
    insert into public.player_ovos (user_id, species_id, raridade, shiny, abates_restantes, vinculado)
    values (v_user, v_base, v_ovo, false, case v_ovo when 'raro' then 800 else 1500 end, true);
    select name into v_nome from public.species where id = v_base;
    v_ganhos := v_ganhos || format('1 ovo %s de %s', case v_ovo when 'raro' then 'Raro' else 'Ultra' end, coalesce(v_nome, v_base));
  end if;
  if v_item is not null then
    insert into public.player_items (user_id, item_id, quantity) values (v_user, v_item, v_qtd)
    on conflict (user_id, item_id) do update
      set quantity = public.player_items.quantity + excluded.quantity, updated_at = now();
    select name into v_nome from public.items where id = v_item;
    v_ganhos := v_ganhos || format('%sx %s', v_qtd, coalesce(v_nome, v_item));
  end if;
  -- SEMPRE toca players: o flush em voo recusa e rele o inventario.
  update public.players set gold = gold where user_id = v_user;
  return jsonb_build_object('ok', true, 'mensagem', 'Você recebeu ' || array_to_string(v_ganhos, ' e ') || '.');
end;
$$;
revoke all on function public.coletar_premio_de_progresso(text, text) from public, anon;
grant execute on function public.coletar_premio_de_progresso(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Contratos de Uso
-- ---------------------------------------------------------------------------
alter table public.player_contratos add column if not exists uso boolean not null default false;
alter table public.player_contratos add column if not exists chave text;
alter table public.player_contratos drop constraint if exists player_contratos_tipo_check;
alter table public.player_contratos add constraint player_contratos_tipo_check
  check (tipo in ('abates', 'shiny', 'uso_tipo', 'uso_especie', 'uso_equipe') and uso = (tipo like 'uso%') and uso = (chave is not null));
alter table public.player_mural add column if not exists troca_de_uso date;

-- Contrato de uso: vencer COM um tipo ou uma familia que o jogador TEM, ou limpar
-- estagio com 6 especies diferentes. O progresso vem de `player_contador`, que o
-- servidor do jogo soma a cada flush.
create or replace function public._sortear_contrato_de_uso(p_user uuid, p_dia date, p_slot int)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_biomas text[];
  v_sorteio numeric := random() * 100;
  v_forma numeric := random();
  v_raridade text;
  v_tipo text;
  v_chave text;
  v_especie text;
  v_base text;
  v_elemento text;
  v_alvo int;
begin
  v_raridade := case when v_sorteio < 50 then 'comum' when v_sorteio < 78 then 'incomum'
    when v_sorteio < 93 then 'raro' when v_sorteio < 99 then 'ultra' else 'legendary' end;
  select array_agg(distinct k) into v_biomas from (
    select 'campo_aberto' as k
    union all
    select key from public.players p, jsonb_each(coalesce(p.bioma_progress, '{}'::jsonb))
      where p.user_id = p_user and jsonb_typeof(value) = 'number' and value::text::numeric >= 1
  ) b;

  if v_forma < 0.45 then
    select q.especie, q.familia into v_especie, v_base from (
      select distinct on (f.base_id) i.species_id as especie, f.base_id as familia
      from public.pokemon_instances i join public.ovo_catalogo f on f.bioma = 'premio' and f.species_id = i.species_id
      where i.user_id = p_user and i.location in ('team', 'bag')
        and not exists (select 1 from public.player_contratos c where c.user_id = p_user and c.dia = p_dia and c.chave = 'dominio:' || f.base_id)
      order by f.base_id, i.level desc
    ) q order by random() limit 1;
    if v_base is not null then v_tipo := 'uso_especie'; v_chave := 'dominio:' || v_base; end if;
  elsif v_forma > 0.85 and not exists (select 1 from public.player_contratos
      where user_id = p_user and dia = p_dia and tipo = 'uso_equipe') then
    v_tipo := 'uso_equipe'; v_chave := 'estagio_variado';
  end if;
  if v_tipo is null then
    select q.t into v_elemento from (
      select distinct x.t from public.pokemon_instances i
      join public.species s on s.id = i.species_id
      cross join lateral (values (s.type1::text), (s.type2::text)) as x(t)
      where i.user_id = p_user and i.location in ('team', 'bag') and x.t is not null
        and not exists (select 1 from public.player_contratos c where c.user_id = p_user and c.dia = p_dia and c.chave = 'abate_tipo:' || x.t)
    ) q order by random() limit 1;
    if v_elemento is null then
      perform public._sortear_contrato(p_user, p_dia, p_slot);
      return;
    end if;
    v_tipo := 'uso_tipo'; v_chave := 'abate_tipo:' || v_elemento;
  end if;

  if v_base is null then
    -- O ovo e de uma especie dos biomas liberados; no contrato de tipo, do tipo
    -- pedido quando houver.
    select c.base_id into v_base from public.ovo_catalogo c join public.species s on s.id = c.base_id
      where c.bioma = any(v_biomas) and c.peso >= 5
      order by (v_elemento is not null and v_elemento in (s.type1::text, coalesce(s.type2::text, ''))) desc, random() limit 1;
    v_especie := v_base;
  end if;
  v_alvo := case when v_tipo = 'uso_equipe'
    then case v_raridade when 'comum' then 1 when 'incomum' then 1 when 'raro' then 2 when 'ultra' then 3 else 5 end
    else case v_raridade when 'comum' then 100 when 'incomum' then 200 when 'raro' then 400 when 'ultra' then 800 else 1500 end end;

  insert into public.player_contratos (user_id, dia, slot, species_id, base_id, raridade, tipo, alvo, base, uso, chave)
  values (p_user, p_dia, p_slot, v_especie, v_base, v_raridade, v_tipo, v_alvo,
    coalesce((select valor from public.player_contador where user_id = p_user and chave = v_chave), 0), true, v_chave);
end;
$$;
revoke all on function public._sortear_contrato_de_uso(uuid, date, int) from public, anon, authenticated;

-- Preenche os slots vazios do dia: 0 a 4, e o 5 de quem completou a Liga
-- Regional. Os slots 3 e 4 sao de uso para quem tem 6 POKEs ou mais.
create or replace function public._preencher_mural(p_user uuid, p_dia date, p_uso boolean)
returns void
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_slot int;
  v_uso boolean := p_uso and (select count(*) from public.pokemon_instances
    where user_id = p_user and location in ('team', 'bag')) >= 6;
begin
  for v_slot in select s from generate_series(0, 4 + case when public._insignias_da_liga(p_user, 100) >= 18 then 1 else 0 end) s
      where s not in (select slot from public.player_contratos where user_id = p_user and dia = p_dia) loop
    if v_uso and v_slot in (3, 4) then
      perform public._sortear_contrato_de_uso(p_user, p_dia, v_slot);
    else
      perform public._sortear_contrato(p_user, p_dia, v_slot);
    end if;
  end loop;
end;
$$;
revoke all on function public._preencher_mural(uuid, date, boolean) from public, anon, authenticated;

drop function if exists public.mural_de_contratos();
drop function if exists public.refresh_mural();
drop function if exists public._mural_json(uuid, date);

create or replace function public._mural_json(p_user uuid, p_dia date, p_uso boolean)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'dia', p_dia,
    'refreshes', coalesce((select refreshes from public.player_mural where user_id = p_user and dia = p_dia), 0),
    'trocaDeUso', not exists (select 1 from public.player_mural where user_id = p_user and troca_de_uso = p_dia),
    'contratos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slot', c.slot, 'speciesId', c.species_id, 'baseId', c.base_id, 'raridade', c.raridade,
        'tipo', c.tipo, 'alvo', c.alvo, 'base', c.base, 'reivindicado', c.reivindicado, 'chave', c.chave,
        'feito', case when c.uso then greatest(0, coalesce((select valor from public.player_contador k
          where k.user_id = p_user and k.chave = c.chave), 0) - c.base) end
      ) order by c.slot)
      from public.player_contratos c where c.user_id = p_user and c.dia = p_dia and (p_uso or not c.uso)
    ), '[]'::jsonb)
  )
$$;
revoke all on function public._mural_json(uuid, date, boolean) from public, anon, authenticated;

create or replace function public.mural_de_contratos(p_uso boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_dia date := public._dia_do_diario();
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  if not exists (select 1 from public.player_contratos where user_id = v_user and dia = v_dia) then
    insert into public.player_mural (user_id, dia, refreshes) values (v_user, v_dia, 0)
      on conflict (user_id) do update set dia = excluded.dia, refreshes = 0;
  end if;
  perform public._preencher_mural(v_user, v_dia, coalesce(p_uso, false));
  return public._mural_json(v_user, v_dia, coalesce(p_uso, false));
end;
$$;
revoke all on function public.mural_de_contratos(boolean) from public, anon;
grant execute on function public.mural_de_contratos(boolean) to authenticated;

create or replace function public.refresh_mural(p_uso boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_dia date := public._dia_do_diario();
  v_refreshes int;
  v_preco int;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  perform public.mural_de_contratos(p_uso);
  select case when dia = v_dia then refreshes else 0 end into v_refreshes
    from public.player_mural where user_id = v_user;
  v_refreshes := coalesce(v_refreshes, 0);
  v_preco := 10 * power(2, v_refreshes)::int;

  if not exists (select 1 from public.player_contratos
      where user_id = v_user and dia = v_dia and not reivindicado and (p_uso or not uso)) then
    raise exception 'Nenhum contrato para trocar.' using errcode = 'P0001';
  end if;

  update public.players set diamonds = diamonds - v_preco
    where user_id = v_user and diamonds >= v_preco;
  if not found then
    raise exception 'Diamantes insuficientes (precisa de %).', v_preco using errcode = 'P0001';
  end if;

  delete from public.player_contratos
    where user_id = v_user and dia = v_dia and not reivindicado and (p_uso or not uso);
  perform public._preencher_mural(v_user, v_dia, coalesce(p_uso, false));

  insert into public.player_mural (user_id, dia, refreshes) values (v_user, v_dia, v_refreshes + 1)
    on conflict (user_id) do update set dia = excluded.dia, refreshes = excluded.refreshes;
  return public._mural_json(v_user, v_dia, coalesce(p_uso, false));
end;
$$;
revoke all on function public.refresh_mural(boolean) from public, anon;
grant execute on function public.refresh_mural(boolean) to authenticated;

create or replace function public.reivindicar_contrato(p_slot int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_dia date := public._dia_do_diario();
  v_c public.player_contratos;
  v_atual bigint;
  v_nome text;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select * into v_c from public.player_contratos where user_id = v_user and dia = v_dia and slot = p_slot;
  if v_c is null or v_c.species_id is null then
    raise exception 'Contrato nao encontrado.' using errcode = 'P0001';
  end if;
  if v_c.reivindicado then
    raise exception 'Contrato ja reivindicado.' using errcode = 'P0001';
  end if;

  if v_c.uso then
    select valor into v_atual from public.player_contador where user_id = v_user and chave = v_c.chave;
  else
  select case when v_c.tipo = 'shiny' then coalesce(shiny_kills, 0)
              else coalesce(normal_kills, 0) + coalesce(shiny_kills, 0) end
    into v_atual from public.player_pokedex where user_id = v_user and species_id = v_c.species_id;
  end if;
  if coalesce(v_atual, 0) - v_c.base < v_c.alvo then
    raise exception 'O contrato ainda nao foi cumprido.' using errcode = 'P0001';
  end if;

  update public.player_contratos set reivindicado = true
    where user_id = v_user and dia = v_dia and slot = p_slot;
  insert into public.player_ovos (user_id, species_id, raridade, shiny, abates_restantes)
  values (v_user, v_c.base_id, v_c.raridade, v_c.tipo = 'shiny',
    case v_c.raridade when 'comum' then 200 when 'incomum' then 400 when 'raro' then 800
      when 'ultra' then 1500 else 3000 end);

  select name into v_nome from public.species where id = v_c.base_id;
  return jsonb_build_object('ok', true, 'mensagem', format('Você ganhou um ovo de %s!', coalesce(v_nome, v_c.base_id)));
end;
$$;

-- Uma vez por dia, um contrato de uso vira um de abates, de graca.
create or replace function public.trocar_contrato_de_uso(p_slot int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_dia date := public._dia_do_diario();
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  if exists (select 1 from public.player_mural where user_id = v_user and troca_de_uso = v_dia) then
    raise exception 'Você já trocou um contrato de uso hoje.' using errcode = 'P0001';
  end if;
  delete from public.player_contratos
    where user_id = v_user and dia = v_dia and slot = p_slot and uso and not reivindicado;
  if not found then raise exception 'Contrato nao encontrado.' using errcode = 'P0001'; end if;
  perform public._sortear_contrato(v_user, v_dia, p_slot);
  insert into public.player_mural (user_id, dia, refreshes, troca_de_uso) values (v_user, v_dia, 0, v_dia)
    on conflict (user_id) do update set troca_de_uso = excluded.troca_de_uso;
  return public._mural_json(v_user, v_dia, true);
end;
$$;
revoke all on function public.trocar_contrato_de_uso(int) from public, anon;
grant execute on function public.trocar_contrato_de_uso(int) to authenticated;

commit;
