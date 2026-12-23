-- Espelho de 20261223210000_tatica_nos_duelos_public.sql no schema `dev`. GERADO por src/data/ginasios.test.ts.
-- Tatica no ginasio e no PvP (23/12/2026): cada vaga guarda `tatica` ao lado de
-- `rotacao`. As cinco funcoes sao copia da ultima versao; so entra a chave nova.
-- Vaga antiga, sem a chave, continua Inteligente ou Rotacao.
begin;

create or replace function dev._defesa_viva(p_user uuid, p_defesa jsonb)
returns jsonb
language sql
stable
security definer
set search_path = dev, public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'pokemon_id', p.id,
    'species_id', p.species_id,
    'level', p.level,
    'iv', jsonb_build_array(p.iv_hp, p.iv_atk_fis, p.iv_atk_esp, p.iv_def, p.iv_def_esp, p.iv_speed),
    'rarity', p.rarity::text,
    'is_shiny', p.is_shiny,
    'nature', p.nature,
    'active_abilities', case when jsonb_array_length(coalesce(s.slot->'golpes', '[]'::jsonb)) > 0
      then s.slot->'golpes' else to_jsonb(p.active_abilities) end,
    'golpes_de_maquina', to_jsonb(p.golpes_de_maquina),
    'rotacao', coalesce((s.slot->>'rotacao')::boolean, false), 'tatica', coalesce((s.slot->>'tatica')::boolean, false)
  ) order by s.ord), '[]'::jsonb)
  from jsonb_array_elements(coalesce(p_defesa, '[]'::jsonb)) with ordinality as s(slot, ord)
  join dev.pokemon_instances p on p.id = (s.slot->>'pokemon_id')::uuid and p.user_id = p_user
$$;
revoke all on function dev._defesa_viva(uuid, jsonb) from public, anon, authenticated;

create or replace function dev.pvp_snapshot_preset(p_user uuid, p_tipo text)
returns jsonb
language sql
stable
set search_path = dev, public
as $$
  select coalesce(jsonb_agg(
           (to_jsonb(pi) - 'user_id')
             || jsonb_build_object(
               'golpes_escolhidos', coalesce(s.slot->'golpes', '[]'::jsonb),
               'rotacao', coalesce((s.slot->>'rotacao')::boolean, false), 'tatica', coalesce((s.slot->>'tatica')::boolean, false))
           order by s.ord), '[]'::jsonb)
    from dev.pvp_preset pr
   cross join lateral jsonb_array_elements(pr.slots) with ordinality as s(slot, ord)
    join dev.pokemon_instances pi
      on pi.id = (s.slot->>'pokemon_id')::uuid and pi.user_id = p_user
   where pr.user_id = p_user and pr.tipo = p_tipo and pr.ativo;
$$;
revoke execute on function dev.pvp_snapshot_preset(uuid, text) from public;

create or replace function dev.salvar_preset_pvp(
  p_tipo text,
  p_posicao integer,
  p_nome text,
  p_slots jsonb
)
returns dev.pvp_preset
language plpgsql
security definer
set search_path = dev, public
as $$
declare
  v_eu uuid := auth.uid();
  v_slot record;
  v_pid uuid;
  v_conhecidos text[];
  v_golpes text[];
  v_vistos uuid[] := '{}';
  v_limpos jsonb := '[]'::jsonb;
  v_nome text := left(coalesce(trim(p_nome), ''), 24);
  v_pr dev.pvp_preset;
begin
  if v_eu is null then raise exception 'sem sessao autenticada'; end if;
  if p_tipo not in ('ataque', 'defesa') then raise exception 'Tipo de preset invalido.'; end if;
  if p_posicao is null or p_posicao < 1 or p_posicao > 3 then raise exception 'Posicao de preset invalida.'; end if;
  if p_slots is null or jsonb_typeof(p_slots) <> 'array' then raise exception 'Formacao invalida.'; end if;
  if jsonb_array_length(p_slots) > 6 then raise exception 'Time de PvP aceita no maximo 6 POKEs.'; end if;

  for v_slot in select value as slot, ordinality as ord from jsonb_array_elements(p_slots) with ordinality loop
    if jsonb_typeof(v_slot.slot) <> 'object' or v_slot.slot->>'pokemon_id' is null then
      raise exception 'Slot % invalido.', v_slot.ord;
    end if;
    begin
      v_pid := (v_slot.slot->>'pokemon_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'Slot % invalido.', v_slot.ord;
    end;
    if v_pid = any (v_vistos) then
      raise exception 'Um dos POKEs informados esta repetido.';
    end if;

    select unlocked_abilities into v_conhecidos
      from dev.pokemon_instances
     where id = v_pid and user_id = v_eu;
    if not found then
      raise exception 'Um dos POKEs informados nao pertence a voce.';
    end if;

    if v_slot.slot ? 'golpes' and jsonb_typeof(v_slot.slot->'golpes') <> 'array' then
      raise exception 'Golpes do slot % invalidos.', v_slot.ord;
    end if;
    v_golpes := array(select jsonb_array_elements_text(coalesce(v_slot.slot->'golpes', '[]'::jsonb)));
    if coalesce(array_length(v_golpes, 1), 0) > 4 then
      raise exception 'No maximo 4 golpes por POKE.';
    end if;
    if coalesce(array_length(v_golpes, 1), 0) <> (select count(distinct g) from unnest(v_golpes) g) then
      raise exception 'Golpe repetido no slot %.', v_slot.ord;
    end if;
    if exists (
      select 1 from unnest(v_golpes) g
       where g <> 'basic_attack' and not (g = any (coalesce(v_conhecidos, '{}')))
    ) then
      raise exception 'O POKE do slot % nao conhece um dos golpes escolhidos.', v_slot.ord;
    end if;

    v_vistos := array_append(v_vistos, v_pid);
    v_limpos := v_limpos || jsonb_build_array(jsonb_build_object(
      'pokemon_id', v_pid,
      'golpes', to_jsonb(v_golpes),
      'rotacao', coalesce((v_slot.slot->>'rotacao')::boolean, false), 'tatica', coalesce((v_slot.slot->>'tatica')::boolean, false)
    ));
  end loop;

  perform dev.pvp_garantir_presets(v_eu);

  update dev.pvp_preset
     set nome = v_nome, slots = v_limpos, atualizado_em = now()
   where user_id = v_eu and tipo = p_tipo and posicao = p_posicao
  returning * into v_pr;

  return v_pr;
end
$$;
grant execute on function dev.salvar_preset_pvp(text, integer, text, jsonb) to authenticated;

create or replace function dev._vagas_validas(p_user uuid, p_slots jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = dev, public
as $$
declare
  v_slot record;
  v_pid uuid;
  v_conhecidos text[];
  v_golpes text[];
  v_vistos uuid[] := '{}';
  v_limpos jsonb := '[]'::jsonb;
begin
  if p_slots is null or jsonb_typeof(p_slots) <> 'array' then raise exception 'Equipe inválida.' using errcode = 'P0001'; end if;
  for v_slot in select value as slot, ordinality as ord from jsonb_array_elements(p_slots) with ordinality loop
    begin
      v_pid := (v_slot.slot->>'pokemon_id')::uuid;
    exception when invalid_text_representation then
      raise exception 'Vaga % inválida.', v_slot.ord using errcode = 'P0001';
    end;
    if v_pid is null then raise exception 'Vaga % inválida.', v_slot.ord using errcode = 'P0001'; end if;
    if v_pid = any (v_vistos) then raise exception 'Um POKE está repetido na equipe.' using errcode = 'P0001'; end if;
    select unlocked_abilities into v_conhecidos from dev.pokemon_instances where id = v_pid and user_id = p_user;
    if not found then raise exception 'Um dos POKEs não pertence a você.' using errcode = 'P0001'; end if;
    if v_slot.slot ? 'golpes' and jsonb_typeof(v_slot.slot->'golpes') <> 'array' then
      raise exception 'Golpes da vaga % inválidos.', v_slot.ord using errcode = 'P0001';
    end if;
    v_golpes := array(select jsonb_array_elements_text(coalesce(v_slot.slot->'golpes', '[]'::jsonb)));
    if coalesce(array_length(v_golpes, 1), 0) > 4 then raise exception 'No máximo 4 golpes por POKE.' using errcode = 'P0001'; end if;
    if coalesce(array_length(v_golpes, 1), 0) <> (select count(distinct g) from unnest(v_golpes) g) then
      raise exception 'Golpe repetido na vaga %.', v_slot.ord using errcode = 'P0001';
    end if;
    if exists (select 1 from unnest(v_golpes) g where g <> 'basic_attack' and not (g = any (coalesce(v_conhecidos, '{}')))) then
      raise exception 'O POKE da vaga % não conhece um dos golpes.', v_slot.ord using errcode = 'P0001';
    end if;
    v_vistos := array_append(v_vistos, v_pid);
    v_limpos := v_limpos || jsonb_build_array(jsonb_build_object(
      'pokemon_id', v_pid::text, 'golpes', to_jsonb(v_golpes),
      'rotacao', coalesce((v_slot.slot->>'rotacao')::boolean, false), 'tatica', coalesce((v_slot.slot->>'tatica')::boolean, false)));
  end loop;
  return v_limpos;
end;
$$;
revoke all on function dev._vagas_validas(uuid, jsonb) from public, anon, authenticated;

create or replace function dev._rotacionar_mandatos()
returns void
language plpgsql
security definer
set search_path = dev, public
as $$
declare
  v_l record;
  v_nome text;
begin
  for v_l in select * from dev.ginasio_lider where mandato_ate < now() for update loop
    v_nome := dev._nome_do_ginasio(v_l.ginasio_id);
    if v_l.candidato_id is not null then
      perform dev._aviso_de_ginasio(v_l.candidato_id, 'Você é o novo líder!',
        format('Você assumiu o %s por 7 dias. A sua equipe da vitória já defende o ginásio; ajuste a defesa no painel.', v_nome));
      if v_l.candidato_id is distinct from v_l.lider_id then
        perform dev.somar_contadores(v_l.candidato_id, jsonb_build_object('ginasio_mandatos', 1));
        if v_l.lider_id is not null then
          perform dev._aviso_de_ginasio(v_l.lider_id, 'Você perdeu o ginásio',
            format('%s assumiu o %s. Os POKEs da sua defesa estão livres de novo.', v_l.candidato_nome, v_nome));
        end if;
      end if;
    elsif v_l.lider_id is not null then
      perform dev._aviso_de_ginasio(v_l.lider_id, 'Mandato renovado',
        format('Ninguém venceu o duelo para destronar no %s. Você continua líder por mais 7 dias.', v_nome));
    end if;
  end loop;

  -- Quem assume: POKEs da defesa nova ficam trancados (cadeado da mochila).
  update dev.pokemon_instances pi set locked = true
  from dev.ginasio_lider l, jsonb_array_elements(l.candidato_equipe) e
  where l.mandato_ate < now() and l.candidato_id is not null
    and pi.user_id = l.candidato_id and pi.id = (e->>'pokemon_id')::uuid;
  update dev.ginasio_lider set
    lider_id = coalesce(candidato_id, lider_id),
    lider_nome = coalesce(candidato_nome, lider_nome),
    equipe = coalesce(candidato_equipe, equipe),
    defesa = case when candidato_id is null then defesa else (
      select jsonb_agg(jsonb_build_object(
        'pokemon_id', e->>'pokemon_id',
        'golpes', case when jsonb_typeof(e->'active_abilities') = 'array' then e->'active_abilities' else '[]'::jsonb end,
        'rotacao', coalesce((e->>'rotacao')::boolean, false), 'tatica', coalesce((e->>'tatica')::boolean, false)) order by o)
      from jsonb_array_elements(candidato_equipe) with ordinality as x(e, o)
      where e ? 'pokemon_id'
    ) end,
    ganhos_mandato = 0,
    candidato_id = null, candidato_nome = null, candidato_ticks = null, candidato_equipe = null, candidato_em = null,
    mandato_ate = now() + interval '7 days'
  where mandato_ate < now();
end;
$$;
revoke all on function dev._rotacionar_mandatos() from public, anon, authenticated;

commit;
