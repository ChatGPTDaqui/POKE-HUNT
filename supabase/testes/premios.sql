-- Executado exclusivamente no Postgres descartável do check de schema.
-- Premios de progresso e Contratos de Uso (25/12/2026), nos dois schemas.
begin;
do $$
declare
  s text;
  eu uuid := '05250000-0000-4000-8000-000000000001';
  outro uuid := '05250000-0000-4000-8000-000000000002';
  j jsonb; c jsonb; n int; ovo uuid; poke uuid; chave text; falhou boolean; i int;
begin
  insert into auth.users(id,raw_user_meta_data) values(eu,'{"trainer_name":"Premio A"}'),(outro,'{"trainer_name":"Premio B"}');
  foreach s in array array['public','dev'] loop
    execute format('insert into %I.items(id,name,kind,stone_type) select x.id,x.id,x.k::%I.item_kind,x.t::%I.element_type from (values(''ultra_ball'',''ball'',null),(''stone_grass'',''stone'',''GRASS''),(''stone_fire'',''stone'',''FIRE''),(''leftovers'',''held'',null),(''charcoal'',''held'',null)) x(id,k,t) on conflict do nothing',s,s,s);
    execute format('insert into %I.spawn_tiers(key,weight,sort_order) values(''raro'',5,4) on conflict do nothing',s);
    execute format('insert into %I.species(id,dex_number,name,type1,base_hp,base_atk_fis,base_atk_esp,base_def,base_def_esp,base_speed,catch_rate,base_exp,growth_curve,spawn_tier) select x.id,x.n,x.id,x.t::%I.element_type,50,50,50,50,50,50,45,60,''MEDIUM_SLOW'',''raro'' from (values(''charmander'',4,''FIRE''),(''oddish'',43,''GRASS''),(''abra'',63,''PSYCHIC''),(''pidgey'',16,''NORMAL''),(''zubat'',41,''POISON''),(''onix'',95,''ROCK''),(''eevee'',133,''NORMAL'')) x(id,n,t) on conflict do nothing',s,s);
    execute format('insert into %I.ovo_catalogo(bioma,species_id,base_id,peso) select b,e,e,30 from unnest(array[''campo_aberto'',''mata'']) b, unnest(array[''oddish'',''pidgey'',''zubat'',''onix'',''abra'',''eevee'',''charmander'']) e on conflict do nothing',s);
    execute format('insert into %I.players(user_id,trainer_name,gold,diamonds,bioma_progress) values($1,''Premio A'',1000,1000,''{"mata":10,"nightmare_mata":11}''),($2,''Premio B'',1000,1000,''{}'') on conflict(user_id) do update set gold=1000,diamonds=1000,bioma_progress=excluded.bioma_progress',s) using eu,outro;
    execute format('insert into %I.player_contador(user_id,chave,valor) values($1,''dominio:charmander'',6000),($1,''dominio:oddish'',499) on conflict(user_id,chave) do update set valor=excluded.valor',s) using eu;
    perform set_config('request.jwt.claim.sub',eu::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',eu,'role','authenticated')::text,true);

    -- Cada premio paga uma vez; chave torta, feito incompleto e item errado recusam.
    foreach chave in array array['bioma:mata','profundo:mata:1','dominio:charmander:1','dominio:charmander:2','dominio:charmander:3'] loop
      execute format('select %I.coletar_premio_de_progresso($1)',s) into j using chave;
      assert (j->>'ok')::boolean, s||': '||chave;
    end loop;
    falhou := false;
    begin execute format('select %I.coletar_premio_de_progresso(''pesadelo:mata'',''leftovers'')',s) into j;
    exception when sqlstate 'P0001' then falhou := true; end;
    assert falhou, s||': item epico escolhido';
    execute format('select %I.coletar_premio_de_progresso(''pesadelo:mata'',''charcoal'')',s) into j;
    foreach chave in array array['bioma:mata','bioma:mata:','bioma:mata:1','bioma:premio','bioma:gelido','profundo:mata:2','profundo:mata','dominio:oddish:1','dominio:charmander:4','dominio:nada:1','insignias:100','insignias:7','nivel:5','','pesadelo:mata'] loop
      falhou := false;
      begin execute format('select %I.coletar_premio_de_progresso($1,''leftovers'')',s) into j using chave;
      exception when sqlstate 'P0001' then falhou := true; end;
      assert falhou, s||': pagou '||chave;
    end loop;
    execute format('select count(*) from %I.player_ovos where user_id=$1 and vinculado',s) into n using eu;
    assert n=4, s||': ovos vinculados = '||n;
    execute format('select count(*) from %I.player_items where user_id=$1 and (item_id,quantity) in ((''ultra_ball'',10),(''stone_grass'',5),(''stone_fire'',5),(''charcoal'',1))',s) into n using eu;
    assert n=4, s||': itens = '||n;
    execute format('select %I.premios_de_progresso()',s) into j;
    assert jsonb_array_length(j->'coletados')=6 and (j->'dominio'->>'charmander')::int=6000 and (j->'niveis'->>'100')::int=0, s||': leitura '||j::text;

    -- O POKE do ovo herda o vinculo e nao sai da conta.
    execute format('update %I.player_ovos set abates_restantes=0 where user_id=$1 returning id',s) into ovo using eu;
    execute format('select %I.chocar_ovo($1)',s) into j using ovo;
    poke := (j->>'pokeId')::uuid;
    foreach chave in array array['location=''market''','location=''troca''','user_id='''||outro||''''] loop
      falhou := false;
      begin execute format('update %I.pokemon_instances set %s where id=$1',s,chave) using poke;
      exception when sqlstate 'P0001' then falhou := true; end;
      assert falhou, s||': vinculado saiu com '||chave;
    end loop;
    execute format('update %I.pokemon_instances set location=''team'',team_slot=0 where id=$1',s) using poke;

    -- Menos de 6 POKEs: nenhum contrato de uso.
    execute format('select %I.mural_de_contratos(true)',s) into j;
    assert jsonb_array_length(j->'contratos')=5 and not (j->'contratos')::text like '%uso_%', s||': uso em conta pequena';
    execute format('insert into %I.pokemon_instances(user_id,species_id,location,level,hp,iv_hp,iv_atk_fis,iv_atk_esp,iv_def,iv_def_esp,iv_speed,stat_hp,stat_atk_fis,stat_atk_esp,stat_def,stat_def_esp,stat_speed) select $1,e,''bag'',160,100,15,15,15,15,15,15,100,100,100,100,100,100 from unnest(array[''oddish'',''oddish'',''abra'',''abra'',''abra'']) e',s) using eu;
    for i in 1..6 loop
      execute format('update %I.players set diamonds=100000 where user_id=$1',s) using eu;
      execute format('select %I.refresh_mural(true)',s) into j;
      assert jsonb_array_length(j->'contratos')=5, s||': refresh deixou vaga';
      select count(*) into n from jsonb_array_elements(j->'contratos') x where x->>'tipo' like 'uso%';
      assert n=2, s||': contratos de uso = '||n;
      for c in select x from jsonb_array_elements(j->'contratos') x where x->>'tipo'='uso_especie' loop
        execute format('select count(*) from %I.pokemon_instances p join %I.ovo_catalogo f on f.bioma=''premio'' and f.species_id=p.species_id where p.user_id=$1 and f.base_id=$2',s,s) into n using eu,c->>'baseId';
        assert n>0, s||': pediu especie que o jogador nao tem';
      end loop;
    end loop;
    -- Cliente antigo nao ve os de uso.
    execute format('select %I.mural_de_contratos()',s) into c;
    assert jsonb_array_length(c->'contratos')=3 and not c::text like '%"uso_%', s||': cliente antigo viu uso';

    -- Troca gratis: uma por dia.
    execute format('select %I.trocar_contrato_de_uso(4)',s) into c;
    select count(*) into n from jsonb_array_elements(c->'contratos') x where x->>'tipo' like 'uso%';
    assert n=1 and not (c->>'trocaDeUso')::boolean, s||': troca';
    falhou := false;
    begin execute format('select %I.trocar_contrato_de_uso(3)',s) into c; exception when sqlstate 'P0001' then falhou := true; end;
    assert falhou, s||': trocou duas vezes';

    -- Entrega do contrato de uso: so quando o contador anda.
    falhou := false;
    begin execute format('select %I.reivindicar_contrato(3)',s) into c; exception when sqlstate 'P0001' then falhou := true; end;
    assert falhou, s||': entregou sem cumprir';
    execute format('insert into %I.player_contador(user_id,chave,valor) select user_id,chave,base+alvo from %I.player_contratos where user_id=$1 and slot=3 on conflict(user_id,chave) do update set valor=excluded.valor',s,s) using eu;
    execute format('select %I.reivindicar_contrato(3)',s) into c;
    assert (c->>'ok')::boolean, s||': contrato de uso cumprido';

    -- Conquista, moldura de merito e desafios por dia.
    execute format('select %I.conquista_valor($1,''{"t":"metrica","m":"dominio_graus","alvo":1}'')',s) into n using eu;
    assert n>=3, s||': graus = '||n;
    execute format('insert into %I.player_conquistas(user_id,conquista_id) values($1,''pesadelo_vencido'') on conflict do nothing',s) using eu;
    execute format('select count(*) from %I.pvp_moldura where user_id=$1 and moldura=''pesadelo''',s) into n using eu;
    assert n=1, s||': moldura de merito';
    execute format('select (%I.ginasios_estado()->>''desafiosPorDia'')::int',s) into n;
    assert n=2, s||': desafios por dia = '||n;
  end loop;
end $$;
rollback;
