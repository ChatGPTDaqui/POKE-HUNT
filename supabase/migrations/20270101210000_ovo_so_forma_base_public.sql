-- 01/01/2027: ovo so choca a forma inicial. O catalogo seguia apenas a PRIMEIRA
-- evolucao de cada especie, entao as ramificadas (Slowking, Bellossom, Hitmontop...)
-- contavam como inicio de linha e nasciam de ovo. Pedido do dono.
-- Troca o catalogo, os contratos ainda nao entregues e os ovos ainda nao chocados.
-- POKE que ja nasceu nao muda.
create temporary table _ovo_troca (de text primary key, para text not null, traits text[] not null, trait_oculta text) on commit drop;
insert into _ovo_troca (de, para, traits, trait_oculta) values
  ('bellossom', 'oddish', array['chlorophyll']::text[], 'run_away'),
  ('cascoon', 'wurmple', array['shield_dust']::text[], 'run_away'),
  ('gorebyss', 'clamperl', array['shell_armor']::text[], 'rattled'),
  ('hitmonchan', 'tyrogue', array['guts', 'steadfast']::text[], 'vital_spirit'),
  ('hitmontop', 'tyrogue', array['guts', 'steadfast']::text[], 'vital_spirit'),
  ('politoed', 'poliwag', array['water_absorb', 'damp']::text[], 'swift_swim'),
  ('shedinja', 'nincada', array['compound_eyes']::text[], 'run_away'),
  ('slowking', 'slowpoke', array['oblivious', 'own_tempo']::text[], 'regenerator');

update public.ovo_catalogo c set base_id = t.para, traits = t.traits, trait_oculta = t.trait_oculta
  from _ovo_troca t where c.base_id = t.de and c.bioma <> 'premio';
update public.player_contratos c set base_id = t.para
  from _ovo_troca t where c.base_id = t.de and not c.reivindicado;
update public.player_ovos o set species_id = t.para
  from _ovo_troca t where o.species_id = t.de;

drop table _ovo_troca;
