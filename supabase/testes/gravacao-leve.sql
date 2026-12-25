-- Executado exclusivamente no Postgres descartável do check de schema.
-- 25/12/2026: conquistas avaliadas no máximo a cada 5 min no flush, contadores
-- somados sempre, e a mesma lista de colunas em `_upsert_linhas`.
begin;
do $$
declare
  s text; eu uuid := '05250000-0000-4000-8000-000000000001';
  novas text[]; n bigint; antes text; depois text; tab text;
begin
  insert into auth.users(id,raw_user_meta_data) values(eu,'{"trainer_name":"Leve A"}');
  foreach s in array array['public','dev'] loop
    execute format('insert into %I.players(user_id,trainer_name,gold) values($1,''Leve A'',0) on conflict(user_id) do nothing',s) using eu;
    execute format('insert into %I.conquista_catalogo(id,categoria,nivel,pontos,ordem,regra) values(''fixture_leve'',''fixture'',''bronze'',0,99999,''{"t":"contador","chave":"fixture_leve","alvo":2}'')',s);

    execute format('select %I.registrar_conquistas_do_flush($1,''{"fixture_leve":1}'')',s) into novas using eu;
    assert novas = '{}', s || ': conquista antes da hora';
    -- Segundo flush seguido: soma o contador e adia a avaliação.
    execute format('select %I.registrar_conquistas_do_flush($1,''{"fixture_leve":1}'')',s) into novas using eu;
    assert novas = '{}', s || ': avaliou de novo antes de 5 minutos';
    execute format('select valor from %I.player_contador where user_id=$1 and chave=''fixture_leve''',s) into n using eu;
    assert n = 2, s || ': contador não somou com a avaliação adiada';
    -- Passados 5 minutos, o flush entrega o que ficou pendente.
    execute format('update %I.player_conquista_avaliacao set avaliado_em = now() - interval ''5 minutes'' where user_id=$1',s) using eu;
    execute format('select %I.registrar_conquistas_do_flush($1,''{}'')',s) into novas using eu;
    assert novas @> array['fixture_leve'], s || ': conquista pendente não saiu';

    foreach tab in array array['pokemon_instances','player_items','player_pokedex','player_auto_catch_rules'] loop
      select string_agg(column_name::text,',' order by column_name::text) into antes from information_schema.columns where table_schema=s and table_name=tab;
      select string_agg(attname::text,',' order by attname::text) into depois from pg_attribute where attrelid=format('%I.%I',s,tab)::regclass and attnum>0 and not attisdropped;
      assert antes = depois, s || ': colunas divergem em ' || tab;
    end loop;
    execute format('insert into %I.items(id,name,kind,buy_price,heal_amount,revive_hp_percent) values(''potion'',''Poção fixture'',''potion'',300,20,null) on conflict do nothing',s);
    execute format('select %I._upsert_linhas(''player_items'',''user_id,item_id'',$1)',s)
      using jsonb_build_array(jsonb_build_object('user_id',eu,'item_id','potion','quantity',3,'locked',false,'coluna_que_nao_existe',1));
    execute format('select quantity from %I.player_items where user_id=$1 and item_id=''potion''',s) into n using eu;
    assert n = 3, s || ': upsert não gravou';

    assert not has_function_privilege('authenticated',format('%I.registrar_conquistas_do_flush(uuid,jsonb)',s),'execute'), 'Jogador pode registrar contador';
    assert not has_function_privilege('authenticated',format('%I._upsert_linhas(text,text,jsonb,text,uuid)',s),'execute'), 'Jogador pode gravar linhas';
    assert not has_table_privilege('authenticated',format('%I.player_conquista_avaliacao',s),'select,insert,update,delete'), 'Jogador acessa o relógio';
  end loop;
end $$;
rollback;
