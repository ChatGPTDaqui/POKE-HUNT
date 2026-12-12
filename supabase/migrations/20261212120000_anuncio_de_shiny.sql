-- Anuncio de SHINY para todos (12/12/2026, pedido do dono): toda captura
-- shiny gravada vira um broadcast no topico do chat (que todo jogador logado
-- ja assina), evento 'shiny'. O cliente mostra um card central por 5 s.
-- So nome do treinador e especie saem: nada de id de usuario.
begin;

create or replace function public.anunciar_shiny_ao_vivo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  nome text;
begin
  if not coalesce(new.is_shiny, false) or coalesce(new.origem, '') <> 'captura' then
    return null;
  end if;
  execute format('select trainer_name from %I.players where user_id = $1', tg_table_schema)
    into nome using new.user_id;
  perform realtime.send(
    jsonb_build_object('trainer_name', coalesce(nome, 'Treinador'), 'species_id', new.species_id),
    'shiny',
    tg_table_schema || ':chat',
    true
  );
  return null;
exception when others then
  return null;
end;
$$;

revoke all on function public.anunciar_shiny_ao_vivo() from public, anon, authenticated;

drop trigger if exists shiny_ao_vivo on public.pokemon_instances;
create trigger shiny_ao_vivo after insert on public.pokemon_instances
  for each row execute function public.anunciar_shiny_ao_vivo();
drop trigger if exists shiny_ao_vivo on dev.pokemon_instances;
create trigger shiny_ao_vivo after insert on dev.pokemon_instances
  for each row execute function public.anunciar_shiny_ao_vivo();

commit;
