-- Troca refeita (31/12/2026). Compativel com o cliente no ar: so acrescenta.
--
-- 1. `troca_oferta.poke`: retrato inteiro do POKE na mesa. A RLS de
--    `pokemon_instances` so deixa o dono ler a linha, entao quem ia RECEBER via
--    apenas especie, nivel e IV medio. O retrato nao envelhece: na mesa o POKE
--    esta em 'troca' e nenhuma outra RPC mexe nele.
-- 2. O prazo de 15 minutos reinicia a cada mudanca da oferta. Antes corria desde
--    o aceite e vencia no meio da negociacao.
-- 3. `minha_troca()` le a mesa viva pelo relogio do servidor e ja encerra a
--    vencida, devolvendo tudo, em vez de esperar ate 5 minutos pelo cron.
-- 4. O registro da troca guarda especie, nivel, raridade, shiny e IV: serve ao
--    historico na tela e a quem precisa conferir uma reclamacao.
begin;

alter table dev.troca_oferta add column if not exists poke jsonb;

comment on column dev.troca_oferta.poke is
  'Retrato do POKE ao entrar na mesa, no formato de pokemon_instances sem dono nem origem.';

create or replace function dev.troca_oferta_sobe_versao()
returns trigger
language plpgsql
security definer
set search_path to 'dev'
as $function$
begin
  update dev.troca_sessao
     set versao = versao + 1,
         atualizada_em = now(),
         expira_em = case
           when estado = 'aberta' and expira_em > now() then now() + interval '15 minutes'
           else expira_em
         end
   where id = coalesce(new.sessao_id, old.sessao_id);
  return null;
end;
$function$;

create or replace function dev.por_poke_na_mesa(p_sessao_id uuid, p_poke_id uuid)
returns dev.troca_sessao
language plpgsql
security definer
set search_path to 'dev'
as $function$
declare
  v_eu uuid := auth.uid();
  v_sessao dev.troca_sessao;
  v_minhas integer;
  v_poke dev.pokemon_instances;
begin
  if v_eu is null then
    raise exception 'sem sessao autenticada';
  end if;
  v_sessao := dev._mesa_aberta_minha(p_sessao_id, v_eu);

  select count(*) into v_minhas from dev.troca_oferta
   where sessao_id = p_sessao_id and dono_id = v_eu;
  if v_minhas >= dev._troca_teto_por_lado() then
    raise exception 'Sua parte da mesa esta cheia (% linhas).', dev._troca_teto_por_lado();
  end if;

  update dev.pokemon_instances
     set location = 'troca', team_slot = null, updated_at = now()
   where id = p_poke_id
     and user_id = v_eu
     and location = 'bag'
     and coalesce(locked, false) = false
  returning * into v_poke;
  if not found then
    raise exception 'POKE indisponivel — precisa estar na mochila, destravado e fora de outra troca.';
  end if;

  insert into dev.troca_oferta (
    sessao_id, dono_id, tipo, poke_uid, species_id, level, is_shiny, rarity, iv_percent, poke
  )
  values (
    p_sessao_id, v_eu, 'poke', p_poke_id,
    v_poke.species_id, v_poke.level, v_poke.is_shiny, v_poke.rarity,
    round((v_poke.iv_hp + v_poke.iv_atk_fis + v_poke.iv_atk_esp
           + v_poke.iv_def + v_poke.iv_def_esp + v_poke.iv_speed) / (31.0 * 6) * 100),
    to_jsonb(v_poke) - array['user_id', 'updated_at', 'origem', 'vinculado']
  );

  select * into v_sessao from dev.troca_sessao where id = p_sessao_id;
  return v_sessao;
end;
$function$;

-- A mesa viva de quem chama, com a hora do servidor. O cliente nao pode decidir
-- pelo relogio dele: com o computador adiantado, a mesa sumia da tela.
create or replace function dev.minha_troca()
returns jsonb
language plpgsql
security definer
set search_path to 'dev'
as $function$
declare
  v_eu uuid := auth.uid();
  v_s dev.troca_sessao;
begin
  if v_eu is null then
    raise exception 'sem sessao autenticada';
  end if;

  select * into v_s from dev.troca_sessao
   where estado in ('convidada', 'aberta')
     and (anfitriao_id = v_eu or convidado_id = v_eu)
   order by criada_em desc
   limit 1;
  if not found then
    return jsonb_build_object('sessao', null, 'agora', now());
  end if;

  if v_s.expira_em <= now() then
    -- Relida com trava: outra chamada pode ter acabado de encerrar ou renovar.
    select * into v_s from dev.troca_sessao where id = v_s.id for update;
    if v_s.estado in ('convidada', 'aberta') and v_s.expira_em <= now() then
      perform dev._devolver_oferta(v_s.id);
      update dev.troca_sessao
         set estado = 'expirada', encerrada_em = now(), atualizada_em = now()
       where id = v_s.id;
      return jsonb_build_object('sessao', null, 'agora', now());
    end if;
    if v_s.estado not in ('convidada', 'aberta') then
      return jsonb_build_object('sessao', null, 'agora', now());
    end if;
  end if;

  return jsonb_build_object('sessao', to_jsonb(v_s), 'agora', now());
end;
$function$;

revoke all on function dev.minha_troca() from public, anon;
grant execute on function dev.minha_troca() to authenticated;

create or replace function dev._executar_troca(p_sessao_id uuid)
returns dev.troca_sessao
language plpgsql
security definer
set search_path to 'dev'
as $function$
declare
  v_s dev.troca_sessao;
  v_a uuid;
  v_b uuid;
  v_oferta jsonb;
  v_linha record;
  v_destino uuid;
begin
  select * into v_s from dev.troca_sessao where id = p_sessao_id for update;
  if not found then
    raise exception 'Troca nao encontrada.';
  end if;
  if v_s.estado <> 'aberta' then
    raise exception 'Esta troca nao esta aberta.';
  end if;

  v_a := v_s.anfitriao_id;
  v_b := v_s.convidado_id;

  perform pg_advisory_xact_lock(hashtext(least(v_a, v_b)::text));
  perform pg_advisory_xact_lock(hashtext(greatest(v_a, v_b)::text));

  select coalesce(jsonb_agg(jsonb_build_object(
           'dono', o.dono_id,
           'tipo', o.tipo,
           'poke_uid', o.poke_uid,
           'item_id', o.item_id,
           'quantidade', o.quantidade,
           'species_id', o.species_id,
           'level', o.level,
           'rarity', o.rarity,
           'is_shiny', o.is_shiny,
           'iv_percent', o.iv_percent
         ) order by o.criada_em), '[]'::jsonb)
    into v_oferta
    from dev.troca_oferta o
   where o.sessao_id = p_sessao_id;

  if v_oferta = '[]'::jsonb then
    raise exception 'A mesa esta vazia.';
  end if;

  for v_linha in
    select * from dev.troca_oferta where sessao_id = p_sessao_id and tipo = 'poke'
  loop
    v_destino := case when v_linha.dono_id = v_a then v_b else v_a end;
    update dev.pokemon_instances
       set user_id = v_destino,
           location = 'bag',
           team_slot = null,
           locked = false,
           updated_at = now()
     where id = v_linha.poke_uid
       and user_id = v_linha.dono_id
       and location = 'troca';
    if not found then
      raise exception 'A oferta mudou durante a troca. Nada foi movido — refaca a mesa.';
    end if;
  end loop;

  insert into dev.market_deliveries (user_id, gold, diamonds, item_id, quantity, motivo)
  select case when o.dono_id = v_a then v_b else v_a end, 0, 0, o.item_id, o.quantidade, 'troca'
    from dev.troca_oferta o
   where o.sessao_id = p_sessao_id and o.tipo = 'item';

  delete from dev.troca_oferta where sessao_id = p_sessao_id;

  insert into dev.troca_log (sessao_id, anfitriao_id, convidado_id, versao, oferta)
  values (p_sessao_id, v_a, v_b, v_s.versao, v_oferta);

  update dev.troca_sessao
     set estado = 'concluida',
         encerrada_em = now(),
         atualizada_em = now()
   where id = p_sessao_id
  returning * into v_s;

  return v_s;
end;
$function$;

commit;
