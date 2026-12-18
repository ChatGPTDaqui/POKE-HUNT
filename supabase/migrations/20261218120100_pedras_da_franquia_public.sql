-- As pedras ganham o nome do item de evolucao da franquia. O id `stone_<tipo>`
-- nao muda: mochila, Mercado, trocas e Especialidades seguem iguais.
update public.items i set name = v.name, description = v.description
from (values
  ('stone_fire', 'Pedra do Fogo', 'Item de evolução do tipo Fogo. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Fogo.'),
  ('stone_water', 'Pedra da Água', 'Item de evolução do tipo Água. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Água.'),
  ('stone_electric', 'Pedra do Trovão', 'Item de evolução do tipo Elétrico. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Elétrico.'),
  ('stone_grass', 'Pedra da Folha', 'Item de evolução do tipo Planta. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Planta.'),
  ('stone_ice', 'Pedra do Gelo', 'Item de evolução do tipo Gelo. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Gelo.'),
  ('stone_fairy', 'Pedra da Lua', 'Item de evolução do tipo Fada. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Fada.'),
  ('stone_psychic', 'Pedra do Sol', 'Item de evolução do tipo Psíquico. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Psíquico.'),
  ('stone_dark', 'Pedra do Crepúsculo', 'Item de evolução do tipo Sombrio. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Sombrio.'),
  ('stone_flying', 'Pedra Brilhante', 'Item de evolução do tipo Voador. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Voador.'),
  ('stone_fighting', 'Pedra da Alvorada', 'Item de evolução do tipo Lutador. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Lutador.'),
  ('stone_normal', 'Pedra Oval', 'Item de evolução do tipo Normal. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Normal.'),
  ('stone_ghost', 'Manto do Ceifador', 'Item de evolução do tipo Fantasma. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Fantasma.'),
  ('stone_rock', 'Protetor de Rocha', 'Item de evolução do tipo Pedra. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Pedra.'),
  ('stone_dragon', 'Escama do Dragão', 'Item de evolução do tipo Dragão. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Dragão.'),
  ('stone_steel', 'Liga Metálica', 'Item de evolução do tipo Aço. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Aço.'),
  ('stone_bug', 'Augita Negra', 'Item de evolução do tipo Inseto. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Inseto.'),
  ('stone_ground', 'Bloco de Turfa', 'Item de evolução do tipo Terra. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Terra.'),
  ('stone_poison', 'Bracelete de Galar', 'Item de evolução do tipo Veneno. Usado na evolução especial, no Nível 80, e para subir a Especialidade de Veneno.')
) as v(id, name, description)
where i.id = v.id;

-- Caminhos em que os jogos pedem uma pedra que nao e a do tipo de origem
-- (src/data/pedraDoCaminho.ts). `evoluir_poke` ja le `stone_type` daqui; o nivel
-- e o destino saem do catalogo que o servidor ja tem.
with caminho(species_id, evolves_to, stone_type) as (values
  ('nidorina', 'nidoqueen', 'FAIRY'::public.element_type),
  ('nidorino', 'nidoking', 'FAIRY'::public.element_type),
  ('jigglypuff', 'wigglytuff', 'FAIRY'::public.element_type),
  ('skitty', 'delcatty', 'FAIRY'::public.element_type),
  ('gloom', 'bellossom', 'PSYCHIC'::public.element_type),
  ('sunkern', 'sunflora', 'PSYCHIC'::public.element_type),
  ('seadra', 'kingdra', 'DRAGON'::public.element_type),
  ('onix', 'steelix', 'STEEL'::public.element_type),
  ('scyther', 'scizor', 'STEEL'::public.element_type)
)
insert into public.species_evolution_options
  (species_id, evolves_to, evolves_at_level, is_special_evolution, ordem, stone_type)
select s.id, c.evolves_to, s.evolves_at_level, s.is_special_evolution, 0, c.stone_type
from caminho c
join public.species s on s.id = c.species_id and s.evolves_to = c.evolves_to
where s.is_special_evolution
  and not exists (select 1 from public.species_evolution_options o where o.species_id = s.id);

with caminho(species_id, evolves_to, stone_type) as (values
  ('nidorina', 'nidoqueen', 'FAIRY'::public.element_type),
  ('nidorino', 'nidoking', 'FAIRY'::public.element_type),
  ('jigglypuff', 'wigglytuff', 'FAIRY'::public.element_type),
  ('skitty', 'delcatty', 'FAIRY'::public.element_type),
  ('gloom', 'bellossom', 'PSYCHIC'::public.element_type),
  ('sunkern', 'sunflora', 'PSYCHIC'::public.element_type),
  ('seadra', 'kingdra', 'DRAGON'::public.element_type),
  ('onix', 'steelix', 'STEEL'::public.element_type),
  ('scyther', 'scizor', 'STEEL'::public.element_type)
)
update public.species_evolution_options o set stone_type = c.stone_type
from caminho c
where o.species_id = c.species_id and o.evolves_to = c.evolves_to;
