-- 14/12/2026 (auditoria de consumo, parte 2): `gravarEstado` fazia o CAS em
-- `players` (gravar_progresso) e depois 2 a 6 requests REST (releitura das
-- localizacoes, upsert/delete de POKEs, itens, Pokedex, regras de auto). Agora
-- tudo vai numa RPC so, numa transacao so. As REGRAS sao as mesmas de antes:
--  - POKE so e apagado/gravado se ainda e do jogador e esta em team/bag
--    (nunca mexe em POKE anunciado no Mercado ou trocado no meio da janela);
--  - Pokedex parcial (`dex.somar`) soma no banco e devolve os totais;
--  - itens `tm_*` ficam fora (creditar_drop_tm continua separado).
-- Upsert generico: as colunas sao as chaves das linhas enviadas, filtradas
-- pelas colunas que a tabela de fato tem.

create or replace function public._upsert_linhas(
  p_tabela text, p_conflito text, p_linhas jsonb, p_filtro text default 'true', p_user uuid default null
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cols text; v_set text;
begin
  if p_linhas is null or jsonb_array_length(p_linhas) = 0 then return; end if;
  select string_agg(quote_ident(k), ',' order by k),
         string_agg(format('%1$I = excluded.%1$I', k), ',' order by k)
            filter (where k <> all (string_to_array(p_conflito, ',')))
    into v_cols, v_set
    from (select distinct jsonb_object_keys(e) k from jsonb_array_elements(p_linhas) e) ks
   where exists (select 1 from information_schema.columns c
                  where c.table_schema = 'public' and c.table_name = p_tabela and c.column_name = ks.k);
  execute format(
    'insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1) r where %s on conflict (%s) do update set %s',
    p_tabela, v_cols, (select string_agg('r.' || c, ',') from unnest(string_to_array(v_cols, ',')) c),
    p_tabela, p_filtro, p_conflito, v_set)
  using p_linhas, p_user;
end $$;

create or replace function public.gravar_estado_completo(
  p_user uuid, p_patch jsonb, p_updated_at_esperado timestamptz, p_ops jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_res jsonb; v_dex jsonb := null;
begin
  v_res := gravar_progresso(p_user, p_patch, p_updated_at_esperado);
  if not coalesce((v_res->>'ok')::boolean, false) then return v_res; end if;

  -- POKEs
  if jsonb_array_length(coalesce(p_ops->'pokes'->'remover', '[]')) > 0 then
    delete from pokemon_instances
     where user_id = p_user and location in ('team', 'bag')
       and id in (select (x)::uuid from jsonb_array_elements_text(p_ops->'pokes'->'remover') x);
  end if;
  perform _upsert_linhas('pokemon_instances', 'id', p_ops->'pokes'->'gravar',
    'not exists (select 1 from public.pokemon_instances x where x.id = r.id and not (x.user_id = $2 and x.location in (''team'', ''bag'')))',
    p_user);

  -- Itens (sem tm_*)
  if jsonb_array_length(coalesce(p_ops->'itens'->'remover', '[]')) > 0 then
    delete from player_items where user_id = p_user and item_id not like 'tm\_%'
       and item_id in (select jsonb_array_elements_text(p_ops->'itens'->'remover'));
  end if;
  perform _upsert_linhas('player_items', 'user_id,item_id', p_ops->'itens'->'gravar');

  -- Pokedex
  if jsonb_array_length(coalesce(p_ops->'dex'->'somar', '[]')) > 0 then
    with s as (
      insert into player_pokedex as d (user_id, species_id, normal_kills, shiny_kills)
      select p_user, r.species_id, coalesce(r.normal_kills, 0), coalesce(r.shiny_kills, 0)
        from jsonb_to_recordset(p_ops->'dex'->'somar') as r(species_id text, normal_kills integer, shiny_kills integer)
      on conflict (user_id, species_id) do update
         set normal_kills = d.normal_kills + excluded.normal_kills,
             shiny_kills = d.shiny_kills + excluded.shiny_kills
      returning d.species_id, d.normal_kills, d.shiny_kills
    ) select jsonb_agg(to_jsonb(s)) into v_dex from s;
  end if;
  if jsonb_array_length(coalesce(p_ops->'dex'->'remover', '[]')) > 0 then
    delete from player_pokedex where user_id = p_user
       and species_id in (select jsonb_array_elements_text(p_ops->'dex'->'remover'));
  end if;
  perform _upsert_linhas('player_pokedex', 'user_id,species_id', p_ops->'dex'->'gravar');

  -- Regras de auto-captura
  if jsonb_array_length(coalesce(p_ops->'auto'->'remover', '[]')) > 0 then
    delete from player_auto_catch_rules where user_id = p_user
       and species_id in (select jsonb_array_elements_text(p_ops->'auto'->'remover'));
  end if;
  perform _upsert_linhas('player_auto_catch_rules', 'user_id,species_id', p_ops->'auto'->'gravar');

  return v_res || jsonb_build_object('dexSomada', coalesce(v_dex, '[]'::jsonb));
end $$;

revoke all on function public._upsert_linhas(text, text, jsonb, text, uuid) from public, anon, authenticated;
revoke all on function public.gravar_estado_completo(uuid, jsonb, timestamptz, jsonb) from public, anon, authenticated;
grant execute on function public.gravar_estado_completo(uuid, jsonb, timestamptz, jsonb) to service_role;
