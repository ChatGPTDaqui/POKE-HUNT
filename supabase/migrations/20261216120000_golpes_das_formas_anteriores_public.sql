-- 16/12/2026: POKE evoluido perdia os golpes das formas anteriores.
--
-- O motor recalculava `unlocked_abilities` so com o learnset da especie atual e
-- regravava a coluna no flush seguinte: Wurmple -> Silcoon ficava so com Harden.
-- O conserto da regra esta em src/data/activeAbilities.ts; aqui, quem ja perdeu.
--
-- 1) `unlocked_abilities` recebe de volta o que as formas anteriores aprendem
--    ate o nivel do POKE (a mesma regra do motor).
-- 2) Quem ficou SEM NENHUM golpe de dano conhecido nao teve escolha: os slots
--    vagos recebem os golpes de dano herdados mais fortes. Quem tinha opcao fica
--    com a escolha intacta.
with recursive arestas as (
  select id as de, evolves_to as para from public.species where evolves_to is not null
  union
  select species_id, evolves_to from public.species_evolution_options
), linhagem as (
  select para as especie, de as anterior from arestas
  union
  select l.especie, a.de from linhagem l join arestas a on a.para = l.anterior
), herdados as (
  select p.id, m.id as golpe, min(sm.level_req) as nivel,
         (m.power > 0 or m.fixed_damage_mode is not null) as dano, m.power
    from public.pokemon_instances p
    join linhagem l on l.especie = p.species_id
    join public.species_moves sm on sm.species_id = l.anterior and sm.level_req <= p.level
    join public.moves m on m.id = sm.move_id
   where m.id not like 'aoe50\_%'
   group by p.id, m.id, m.power, m.fixed_damage_mode
), por_poke as (
  select p.id,
         coalesce(p.unlocked_abilities, '{}') as conhecidos,
         coalesce(p.active_abilities, '{}') as ativos,
         array_agg(h.golpe order by h.nivel, h.golpe) as todos,
         array_agg(h.golpe order by h.power desc, h.golpe) filter (where h.dano) as de_dano
    from public.pokemon_instances p join herdados h on h.id = p.id
   group by p.id
), novo as (
  select pp.id,
         pp.conhecidos || array(select g from unnest(pp.todos) with ordinality t(g, n)
                                 where g <> all (pp.conhecidos) order by n) as conhecidos,
         case when pp.de_dano is not null and cardinality(pp.ativos) < 4 and not exists (
                select 1 from public.moves m where m.id = any (pp.conhecidos || pp.ativos)
                   and (m.power > 0 or m.fixed_damage_mode is not null))
              then pp.ativos || (array(select g from unnest(pp.de_dano) with ordinality t(g, n)
                                        where g <> all (pp.ativos) order by n))[1:4 - cardinality(pp.ativos)]
              else null end as ativos
    from por_poke pp
)
update public.pokemon_instances p
   set unlocked_abilities = n.conhecidos,
       active_abilities = coalesce(n.ativos, p.active_abilities)
  from novo n
 where n.id = p.id
   and (n.conhecidos is distinct from coalesce(p.unlocked_abilities, '{}') or n.ativos is not null);
