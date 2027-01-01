-- Executado exclusivamente no Postgres descartável do check de schema.
-- Flush só com o que mudou (01/01/2027): base certa encolhe a resposta; base
-- mentirosa volta corrigida com o valor do banco, nos dois schemas.
begin;
do $$
declare
  s text;
  eu uuid := '05270000-0000-4000-8000-000000000001';
  poke uuid := '05270000-0000-4000-8000-000000000003';
  sess uuid := '05270000-0000-4000-8000-000000000004';
  agora timestamptz := '2027-01-01 10:01:00+00';
  cheia jsonb; j jsonb; base jsonb;
begin
  insert into auth.users(id,raw_user_meta_data) values(eu,'{"trainer_name":"Base A"}');
  foreach s in array array['public','dev'] loop
    execute format('insert into %I.items(id,name,kind,buy_price,heal_amount,revive_hp_percent) values(''poke_ball'',''Bola fixture'',''ball'',200,null,null),(''potion'',''Poção fixture'',''potion'',300,20,null) on conflict do nothing',s);
    execute format('insert into %I.players(user_id,trainer_name,gold) values($1,''Base A'',1000) on conflict(user_id) do update set gold=1000',s) using eu;
    execute format('insert into %I.spawn_tiers(key,weight,sort_order) values(''raro'',5,4) on conflict do nothing',s);
    execute format('insert into %I.species(id,dex_number,name,type1,base_hp,base_atk_fis,base_atk_esp,base_def,base_def_esp,base_speed,catch_rate,base_exp,growth_curve,spawn_tier) values(''charizard'',6,''Charizard'',''FIRE'',78,84,109,78,85,100,45,240,''MEDIUM_SLOW'',''raro'') on conflict do nothing',s);
    execute format('insert into %I.pokemon_instances(id,user_id,species_id,location,team_slot,level,hp,iv_hp,iv_atk_fis,iv_atk_esp,iv_def,iv_def_esp,iv_speed,stat_hp,stat_atk_fis,stat_atk_esp,stat_def,stat_def_esp,stat_speed) values($1,$2,''charizard'',''team'',0,60,100,15,15,15,15,15,15,100,100,100,100,100,100)',s) using poke,eu;
    execute format('delete from %I.player_items where user_id=$1',s) using eu;
    execute format('insert into %I.player_items(user_id,item_id,quantity) values($1,''potion'',3),($1,''poke_ball'',7)',s) using eu;
    execute format('insert into %I.game_sessions(id,user_id,map_id,poke_uid,seed,rng_state,last_flush_at) values($1,$2,''route_1'',$3,1,1,$4)',s) using sess,eu,poke,agora - interval '60 seconds';
    perform set_config('request.jwt.claim.role','service_role',true);
    perform set_config('request.jwt.claims','{"role":"service_role"}',true);

    -- Sem base: tudo volta.
    execute format('select %I.entrar_no_flush_com_base($1,$2,10,1740,null,null)',s) into cheia using eu,agora;
    assert (cheia->'janela'->'player'->>'gold')::int = 1000, s || ': sem base, faltou o jogador';
    assert jsonb_array_length(cheia->'janela'->'items') = 2, s || ': sem base, faltaram itens';

    -- Base com um POKE certo, ouro mentiroso, um item certo, um errado e um inventado.
    base := jsonb_build_object(
      'player', (cheia->'janela'->'player') || '{"gold": 999999}',
      'pokemon', jsonb_build_object(poke::text, cheia->'janela'->'pokemon'->0),
      'items', '{"potion":[3,false],"poke_ball":[500,false],"inventado":[9,false]}'::jsonb);
    execute format('select %I.entrar_no_flush_com_base($1,$2,10,1740,null,$3)',s) into j using eu,agora + interval '60 seconds',base;
    assert j->'janela'->'player' = '{"gold": 1000}', s || ': jogador ' || (j->'janela'->'player')::text;
    assert j->'janela'->'pokemon' = jsonb_build_array(jsonb_build_object('id',poke)), s || ': POKE igual voltou inteiro';
    assert j->'janela'->'items' = '[["poke_ball", 7, false]]', s || ': itens ' || (j->'janela'->'items')::text;
    assert j->'janela'->'items_fora' = '["inventado"]', s || ': item inventado não foi denunciado';

    -- Janela curta: sem claim, só a sessão.
    execute format('select %I.entrar_no_flush_com_base($1,$2,10,1740,null,$3)',s) into j using eu,agora + interval '63 seconds',base;
    assert j->'janela' = 'null'::jsonb, s || ': janela curta foi tomada';
    assert not has_function_privilege('authenticated', format('%I.entrar_no_flush_com_base(uuid,timestamptz,integer,integer,uuid,jsonb)',s), 'execute'), s || ': jogador pode chamar';
  end loop;
end $$;
rollback;
