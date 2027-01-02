-- Evoluir registra a especie na Pokedex. Vaporeon, Jolteon, Flareon, Espeon e
-- Umbreon nao aparecem em cacada: sem isto as Pokedex de Kanto, Johto e
-- Nacional eram impossiveis. O registro e uma linha com zero vitorias.
begin;

create or replace function public.registrar_evolucao_na_pokedex()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.species_id is distinct from old.species_id
     and new.user_id = old.user_id
     and new.origem in ('captura', 'inicial', 'recompensa', 'ovo') then
    insert into public.player_pokedex (user_id, species_id)
    values (new.user_id, new.species_id)
    on conflict (user_id, species_id) do nothing;
  end if;
  return null;
end;
$$;

revoke all on function public.registrar_evolucao_na_pokedex() from public, anon, authenticated;

drop trigger if exists registrar_evolucao_na_pokedex on public.pokemon_instances;
create trigger registrar_evolucao_na_pokedex after update of species_id on public.pokemon_instances
  for each row execute function public.registrar_evolucao_na_pokedex();

-- Retroativo: o contador de evolucao (vale mesmo para POKE ja solto)...
insert into public.player_pokedex (user_id, species_id)
select c.user_id, s.id
  from public.player_contador c
  join public.species s on c.chave = 'evolucao:' || s.id
 where c.valor > 0
on conflict (user_id, species_id) do nothing;

-- ...e as cinco que so existem por evolucao, para quem evoluiu antes do contador.
insert into public.player_pokedex (user_id, species_id)
select distinct p.user_id, p.species_id
  from public.pokemon_instances p
 where p.species_id in ('vaporeon', 'jolteon', 'flareon', 'espeon', 'umbreon')
   and p.origem in ('captura', 'inicial', 'recompensa')
on conflict (user_id, species_id) do nothing;

commit;
