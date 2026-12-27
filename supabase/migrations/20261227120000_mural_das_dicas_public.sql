-- 27/12/2026: histórico da aba Dicas (public). Quem chegou e quem capturou shiny nos
-- últimos 7 dias, para quem não estava online na hora. Só nome e espécie saem.
-- Aditiva.
begin;

create or replace function public.mural_das_dicas()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.item order by x.quando), '[]'::jsonb)
    from (
      (select jsonb_build_object('tipo', 'chegada', 'nome', p.trainer_name, 'quando', p.created_at) as item,
              p.created_at as quando
         from public.players p
        where p.created_at > now() - interval '7 days'
          and p.trainer_name <> '' and p.trainer_name !~ '^Treinador(#|$)'
        order by p.created_at desc limit 20)
      union all
      (select jsonb_build_object('tipo', 'shiny', 'nome', p.trainer_name, 'especie', i.species_id, 'quando', i.created_at),
              i.created_at
         from public.pokemon_instances i
         join public.players p on p.user_id = i.user_id
        where i.is_shiny and i.origem = 'captura' and i.created_at > now() - interval '7 days'
        order by i.created_at desc limit 20)
    ) x;
$$;
revoke all on function public.mural_das_dicas() from public, anon;
grant execute on function public.mural_das_dicas() to authenticated;

create index if not exists pokemon_shiny_capturado_idx on public.pokemon_instances (created_at desc)
  where is_shiny and origem = 'captura';

-- Quem se cadastra sem nick (nome provisório) é anunciado quando escolhe o nome.
drop trigger if exists chegada_com_nome_ao_vivo on public.players;
create trigger chegada_com_nome_ao_vivo after update of trainer_name on public.players
  for each row when (old.trainer_name ~ '^Treinador(#|$)' and new.trainer_name is distinct from old.trainer_name)
  execute function public.anunciar_chegada_ao_vivo();

commit;
