-- Executado exclusivamente no Postgres descartável do check de schema.
-- Cobre as RPCs da onda 5 (24/12/2026): claim+leitura e gravar+fechar do flush,
-- contadores do sino e aviso do Social em lote, nos dois schemas.
begin;
do $$
declare
  s text;
  eu uuid := '05240000-0000-4000-8000-000000000001';
  outro uuid := '05240000-0000-4000-8000-000000000002';
  poke uuid := '05240000-0000-4000-8000-000000000003';
  sess uuid := '05240000-0000-4000-8000-000000000004';
  ancora timestamptz := '2026-12-24 10:00:00.123456+00';
  nova timestamptz := '2026-12-24 10:00:30+00';
  j jsonb; p jsonb; fechamento jsonb;
  n integer; marca timestamptz; versao timestamptz;
begin
  foreach s in array array['public','dev'] loop
    execute format('insert into %I.items(id,name,kind,buy_price,heal_amount,revive_hp_percent) values(''poke_ball'',''Bola fixture'',''ball'',200,null,null),(''potion'',''Poção fixture'',''potion'',300,20,null),(''revive'',''Revive fixture'',''revive'',1500,null,0.5) on conflict do nothing',s);
  end loop;
  insert into auth.users(id,raw_user_meta_data) values(eu,'{"trainer_name":"Onda5 A"}'),(outro,'{"trainer_name":"Onda5 B"}');
  foreach s in array array['public','dev'] loop
    execute format('insert into %I.players(user_id,trainer_name,gold) values($1,''Onda5 A'',1000),($2,''Onda5 B'',1000) on conflict(user_id) do update set gold=1000',s) using eu,outro;
    execute format('insert into %I.spawn_tiers(key,weight,sort_order) values(''raro'',5,4) on conflict do nothing',s);
    execute format('insert into %I.species(id,dex_number,name,type1,base_hp,base_atk_fis,base_atk_esp,base_def,base_def_esp,base_speed,catch_rate,base_exp,growth_curve,spawn_tier) values(''charizard'',6,''Charizard'',''FIRE'',78,84,109,78,85,100,45,240,''MEDIUM_SLOW'',''raro'') on conflict do nothing',s);
    execute format('insert into %I.pokemon_instances(id,user_id,species_id,location,level,hp,iv_hp,iv_atk_fis,iv_atk_esp,iv_def,iv_def_esp,iv_speed,stat_hp,stat_atk_fis,stat_atk_esp,stat_def,stat_def_esp,stat_speed) values($1,$2,''charizard'',''bag'',60,100,15,15,15,15,15,15,100,100,100,100,100,100)',s) using poke,eu;
    execute format('insert into %I.game_sessions(id,user_id,map_id,poke_uid,seed,rng_state,last_flush_at) values($1,$2,''route_1'',$3,1,1,$4)',s) using sess,eu,poke,ancora;
    execute format('insert into %I.market_deliveries(user_id,gold,motivo) values($1,50,''fixture'')',s) using eu;

    -- A Edge fala como service_role; `gravar_flush_de_sessao` confere.
    perform set_config('request.jwt.claim.sub','',true);
    perform set_config('request.jwt.claim.role','service_role',true);
    perform set_config('request.jwt.claims','{"role":"service_role"}',true);
    -- Âncora errada: perde o claim e não toca em nada.
    execute format('select %I.abrir_janela_do_flush($1,$2,$3,$4,now(),false,false)',s) into j using eu,sess,ancora - interval '1 second',nova;
    assert j is null, s || ': claim com âncora velha devolveu estado';
    execute format('select count(*) from %I.market_deliveries where user_id=$1 and claimed_at is null',s) into n using eu;
    assert n=1, s || ': claim perdido reivindicou entrega';
    -- Sessão de outro jogador nunca é reivindicada.
    execute format('select %I.abrir_janela_do_flush($1,$2,$3,$4,now(),false,false)',s) into j using outro,sess,ancora,nova;
    assert j is null, s || ': claim da sessão alheia';

    execute format('select %I.abrir_janela_do_flush($1,$2,$3,$4,now(),false,false)',s) into j using eu,sess,ancora,nova;
    assert j->'player'->>'user_id' = eu::text, s || ': claim não devolveu o jogador';
    assert jsonb_array_length(j->'entregas')=1, s || ': claim não trouxe a entrega';
    execute format('select last_flush_at from %I.game_sessions where id=$1',s) into versao using sess;
    assert versao=nova, s || ': âncora não andou';
    -- Segundo pedido com a mesma âncora: o CAS serializa.
    execute format('select %I.abrir_janela_do_flush($1,$2,$3,$4,now(),false,false)',s) into p using eu,sess,ancora,nova;
    assert p is null, s || ': a mesma janela foi reivindicada duas vezes';

    p := j->'player' || '{"gold":1234}'::jsonb;
    fechamento := jsonb_build_object('p_session_id',sess,'p_simulated_seconds',30,'p_rng_state',77,'p_rng_draws',9,
      'p_poke_uid',poke,'p_sequence_index',0,'p_sequence_cleared',false,'p_sala_indice',0,'p_sala_chave',null,
      'p_sala_abates',3,'p_ciclos',0,'p_protetor',null,'p_sequence_hp',null);
    versao := (p->>'updated_at')::timestamptz;
    -- Conflito: volta sem fechar a janela.
    execute format('select %I.gravar_e_fechar_janela($1,$2,$3,''{}'',$4,0,''{}'',''fixture'')',s) into j using eu,p,versao - interval '1 second',fechamento;
    assert not (j->>'ok')::boolean, s || ': gravou com versão velha';
    execute format('select flushing_since from %I.game_sessions where id=$1',s) into marca using sess;
    assert marca is not null, s || ': conflito fechou a janela';
    execute format('select count(*) from %I.hall_da_fama where user_id=$1',s) into n using eu;
    assert n=0, s || ': conflito escreveu no Hall';

    execute format('select %I.gravar_e_fechar_janela($1,$2,$3,''{"itens":{"remover":[],"gravar":[{"user_id":"%s","item_id":"potion","quantity":7,"locked":false}]}}'',$4,0,''{}'',''fixture'')',s,eu) into j using eu,p,versao,fechamento;
    assert (j->>'ok')::boolean and jsonb_typeof(j->'novas')='array', s || ': gravação recusada: ' || j::text;
    execute format('select count(*) from %I.game_sessions g join %I.players p using(user_id) join %I.player_items i using(user_id) join %I.hall_da_fama h using(user_id) where g.id=$1 and g.flushing_since is null and g.rng_state=77 and g.sala_abates=3 and p.gold=1234 and i.item_id=''potion'' and i.quantity=7 and h.conquista=''fixture''',s,s,s,s) into n using sess;
    assert n=1, s || ': gravar e fechar não gravou tudo';

    -- Sino: 2 mensagens por ler (1 com item), 1 lida com item, 1 excluída,
    -- 1 pedido pendente, 1 aviso com POKE (pendente, conta só como anexo).
    execute format('delete from %I.mail_messages where para_id=$1',s) using eu;
    execute format($q$insert into %I.mail_messages(para_id,de_id,de_nome,tipo,corpo,estado,anexo_itens,anexo_poke,read_at,excluido_destinatario_em) values
      ($1,$2,'B','texto','a','pendente','[]',null,null,null),
      ($1,$2,'B','texto','b','pendente','[{"itemId":"potion","quantity":1}]',null,null,null),
      ($1,$2,'B','texto','c','lido','[{"itemId":"potion","quantity":1}]',null,now(),null),
      ($1,$2,'B','texto','d','pendente','[]',null,null,now()),
      ($1,$2,'B','pedido_amizade','e','pendente','[]',null,null,null),
      ($1,null,'Sistema','sistema','f','pendente','[]','{"speciesId":"eevee"}',null,null)$q$,s) using eu,outro;
    perform set_config('request.jwt.claim.sub',eu::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',eu,'role','authenticated')::text,true);
    set local role authenticated;
    execute format('select %I.minhas_pendencias()',s) into j;
    reset role;
    assert j = '{"porLer":3,"anexos":3,"lances":0}'::jsonb, s || ': contagem do sino: ' || j::text;
    execute format('select %I.marcar_conversa_lida($1)',s) using outro;
    set local role authenticated;
    execute format('select %I.minhas_pendencias()',s) into j;
    reset role;
    assert j = '{"porLer":1,"anexos":3,"lances":0}'::jsonb, s || ': contagem depois de ler: ' || j::text;

    select count(*) into n from pg_trigger t where t.tgrelid=format('%I.mail_messages',s)::regclass
      and t.tgfoid='public.avisar_social_em_lote()'::regprocedure and (t.tgtype & 1)=0;
    assert n=2, s || ': aviso de UPDATE/DELETE deveria ser por comando';
    assert not has_function_privilege('authenticated',format('%I.abrir_janela_do_flush(uuid,uuid,timestamptz,timestamptz,timestamptz,boolean,boolean)',s),'execute'), 'Jogador pode abrir janela';
    assert not has_function_privilege('authenticated',format('%I.gravar_e_fechar_janela(uuid,jsonb,timestamptz,jsonb,jsonb,integer,jsonb,text)',s),'execute'), 'Jogador pode gravar o próprio estado';
    assert not has_function_privilege('anon',format('%I.minhas_pendencias()',s),'execute'), 'Visitante lê pendências';
  end loop;
end $$;
rollback;
