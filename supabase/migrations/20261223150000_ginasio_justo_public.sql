-- Ginasio justo (23/12/2026, pedido do dono).
--
--  1. Para DESTRONAR, os 6 POKEs precisam estar no nivel do ginasio (100, 200...).
--     Pela insignia continua valendo qualquer equipe de 6.
--  2. Taxa nova: 5 milhoes pela insignia e 10 milhoes para destronar no nivel
--     100, dobrando a cada liga. Os numeros repetem src/data/ginasios.ts;
--     `ginasios.test.ts` tranca os dois.
--  3. Destronar vencido fora da regra 1 e desfeito: sai da disputa, a taxa volta
--     e a tentativa nao conta (estado 'anulado').
--  4. O tempo do duelo (`ticks`) passa a ser so tempo de LUTA: quem manda o
--     numero e o servidor do jogo (engine/arena.ts#ticksDeLuta).
--
-- `desafiar_ginasio` ganha `p_taxa`: o valor que o jogador viu. A versao antiga
-- do jogo nao manda, e recebe o pedido de recarregar em vez de pagar outro valor.

begin;

alter table public.ginasio add column if not exists taxa_destronar bigint;
update public.ginasio set
  taxa = 5000000 * power(2, faixa / 100 - 1)::bigint,
  taxa_destronar = 10000000 * power(2, faixa / 100 - 1)::bigint;
alter table public.ginasio alter column taxa_destronar set not null;
alter table public.ginasio drop constraint if exists ginasio_taxa_destronar_check;
alter table public.ginasio add constraint ginasio_taxa_destronar_check check (taxa_destronar > 0);

alter table public.ginasio_desafio drop constraint if exists ginasio_desafio_estado_check;
alter table public.ginasio_desafio add constraint ginasio_desafio_estado_check
  check (estado in ('aberto', 'vitoria', 'derrota', 'empate', 'anulado'));

-- Motivo de o NIVEL da equipe nao servir, ou null. Mesma regra de
-- `motivoDeNivelInsuficiente` (src/data/ginasios.ts).
create or replace function public._motivo_de_nivel_no_ginasio(p_equipe jsonb, p_nivel int)
returns text
language sql
immutable
set search_path = public
as $$
  select case when exists (
    select 1 from jsonb_array_elements(coalesce(p_equipe, '[]'::jsonb)) e where (e->>'level')::int < p_nivel
  ) then format('Os 6 POKEs precisam estar no nível %s ou acima.', p_nivel) end
$$;
revoke all on function public._motivo_de_nivel_no_ginasio(jsonb, int) from public, anon, authenticated;
grant execute on function public._motivo_de_nivel_no_ginasio(jsonb, int) to service_role;

create or replace function public.ginasios_estado()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_dia date := public._dia_do_diario();
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform public._rotacionar_mandatos();
  return jsonb_build_object(
    'ginasios', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'tipo', g.tipo, 'faixa', g.faixa, 'taxa', g.taxa, 'taxaDestronar', g.taxa_destronar,
        'liderId', l.lider_id, 'liderNome', l.lider_nome, 'equipe', l.equipe,
        'mandatoAte', l.mandato_ate,
        'ganhos', case when l.lider_id = v_user then l.ganhos_mandato else null end,
        'defesa', case when l.lider_id = v_user then coalesce(l.defesa, '[]'::jsonb) else null end,
        'candidatoNome', l.candidato_nome, 'candidatoTicks', l.candidato_ticks
      ) order by g.faixa, g.tipo)
      from public.ginasio g join public.ginasio_lider l on l.ginasio_id = g.id
    ), '[]'::jsonb),
    'insignias', coalesce((select jsonb_agg(ginasio_id) from public.player_insignias where user_id = v_user), '[]'::jsonb),
    'desafiosHoje', (select count(*) from public.ginasio_desafio where user_id = v_user and dia = v_dia and estado <> 'anulado'),
    'pendentes', coalesce((
      select jsonb_agg(id) from public.ginasio_desafio where user_id = v_user and estado = 'aberto'
    ), '[]'::jsonb)
  );
end;
$$;
grant execute on function public.ginasios_estado() to authenticated;

drop function if exists public.desafiar_ginasio(text, text, jsonb);
create or replace function public.desafiar_ginasio(p_ginasio text, p_tipo text, p_slots jsonb default null, p_taxa bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_dia date := public._dia_do_diario();
  v_g public.ginasio;
  v_l public.ginasio_lider;
  v_equipe jsonb;
  v_equipe_lider jsonb;
  v_motivo text;
  v_nome text;
  v_id uuid;
  v_ouro bigint;
  v_taxa bigint;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  if p_tipo not in ('insignia', 'destronar') then raise exception 'Duelo desconhecido.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  perform public._rotacionar_mandatos();

  select * into v_g from public.ginasio where id = p_ginasio;
  if v_g.id is null then raise exception 'Ginásio não encontrado.' using errcode = 'P0001'; end if;
  select * into v_l from public.ginasio_lider where ginasio_id = p_ginasio;
  v_taxa := case p_tipo when 'destronar' then v_g.taxa_destronar else v_g.taxa end;
  -- O jogador so paga o valor que VIU: tela aberta antes de uma mudanca de
  -- preco (ou versao antiga do jogo) recusa em vez de cobrar outro numero.
  if p_taxa is distinct from v_taxa then
    raise exception 'A taxa deste ginásio mudou. Recarregue o jogo para ver o valor novo.' using errcode = 'P0001';
  end if;
  if v_l.lider_id = v_user then raise exception 'Você não pode desafiar o próprio ginásio.' using errcode = 'P0001'; end if;

  if (select count(*) from public.ginasio_desafio where user_id = v_user and dia = v_dia and estado <> 'anulado') >= 2 then
    raise exception 'Você já fez os 2 desafios de hoje.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.ginasio_desafio where user_id = v_user and estado = 'aberto') then
    raise exception 'Termine o desafio em andamento primeiro.' using errcode = 'P0001';
  end if;

  -- Equipe escolhida no montador (lida viva, com golpes e rotacao da vaga);
  -- sem escolha, a equipe de caca atual.
  if p_slots is null then
    v_equipe := public._equipe_de_ginasio(v_user);
  else
    v_equipe := public._defesa_viva(v_user, public._vagas_validas(v_user, p_slots));
  end if;
  v_motivo := public._motivo_de_equipe_invalida(v_equipe, case when p_tipo = 'destronar' then v_g.tipo end);
  if p_tipo = 'destronar' then
    v_motivo := coalesce(v_motivo, public._motivo_de_nivel_no_ginasio(v_equipe, v_g.faixa));
  end if;
  if v_motivo is not null then raise exception '%', v_motivo using errcode = 'P0001'; end if;

  -- Lider humano defende com a defesa VIVA; incompleta (POKE sumiu num reset)
  -- cai na foto `equipe`. NPC usa a foto.
  v_equipe_lider := v_l.equipe;
  if v_l.lider_id is not null and v_l.defesa is not null then
    v_equipe_lider := public._defesa_viva(v_l.lider_id, v_l.defesa);
    if jsonb_array_length(v_equipe_lider) <> 6 then v_equipe_lider := v_l.equipe; end if;
  end if;

  update public.players set gold = gold - v_taxa where user_id = v_user and gold >= v_taxa
    returning gold into v_ouro;
  if not found then raise exception 'Ouro insuficiente para a taxa.' using errcode = 'P0001'; end if;

  select trainer_name into v_nome from public.players where user_id = v_user;
  insert into public.ginasio_desafio (user_id, ginasio_id, tipo, taxa, dia, desafiante_nome, equipe_desafiante, lider_id, lider_nome, equipe_lider)
  values (v_user, p_ginasio, p_tipo, v_taxa, v_dia, v_nome, v_equipe, v_l.lider_id, v_l.lider_nome, v_equipe_lider)
  returning id into v_id;

  return jsonb_build_object('desafioId', v_id, 'teto', v_g.faixa, 'liderNome', v_l.lider_nome, 'liderId', v_l.lider_id,
    'equipeDesafiante', v_equipe, 'equipeLider', v_equipe_lider, 'gold', v_ouro);
end;
$$;
revoke all on function public.desafiar_ginasio(text, text, jsonb, bigint) from public, anon;
grant execute on function public.desafiar_ginasio(text, text, jsonb, bigint) to authenticated;

create or replace function public._aplicar_resultado_ginasio(p_desafio uuid, p_resultado text, p_ticks int)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_d public.ginasio_desafio;
  v_g public.ginasio;
  v_repasse bigint;
  v_nova boolean := false;
  v_nome text;
  v_humano boolean;
  v_l public.ginasio_lider;
  v_na_frente boolean := false;
begin
  if p_resultado not in ('vitoria', 'derrota', 'empate') then raise exception 'resultado invalido' using errcode = 'P0001'; end if;
  -- Serializa com o flush do desafiante (PH-67). O repasse ao lider e incremento.
  perform pg_advisory_xact_lock(hashtext(user_id::text)) from public.ginasio_desafio where id = p_desafio;
  select * into v_d from public.ginasio_desafio where id = p_desafio for update;
  if v_d.id is null then raise exception 'desafio nao encontrado' using errcode = 'P0001'; end if;
  if v_d.estado <> 'aberto' then
    return jsonb_build_object('estado', v_d.estado, 'ticks', v_d.ticks, 'jaResolvido', true);
  end if;
  select * into v_g from public.ginasio where id = v_d.ginasio_id;
  v_nome := public._nome_do_ginasio(v_d.ginasio_id);
  v_humano := v_d.lider_id is not null and v_d.lider_id <> v_d.user_id;

  update public.ginasio_desafio set estado = p_resultado, ticks = p_ticks, resolvido_em = now() where id = p_desafio;

  if p_resultado = 'vitoria' and v_d.tipo = 'insignia' then
    insert into public.player_insignias (user_id, ginasio_id) values (v_d.user_id, v_d.ginasio_id)
      on conflict do nothing;
    v_nova := found;
    -- Nivel 10 da Especialidade do tipo pede a insignia (qualquer faixa); as
    -- conquistas contam o total e cada liga.
    if v_nova then
      perform public.somar_contadores(v_d.user_id, jsonb_build_object(
        'insignia:' || v_g.tipo, 1, 'insignia_total', 1, 'insignia_liga:' || v_g.faixa, 1));
    end if;
    if v_humano then
      perform public._aviso_de_ginasio(v_d.lider_id, 'Defesa derrotada: ' || v_nome,
        format('%s venceu a sua defesa e levou a insígnia. A taxa de %s de ouro não gera repasse quando o líder perde.',
          v_d.desafiante_nome, v_d.taxa));
    end if;
  elsif p_resultado = 'vitoria' and v_d.tipo = 'destronar' then
    -- Disputa do proximo mandato: vale o MENOR tempo; empate fica com quem veio primeiro.
    -- So equipe com os 6 no nivel do ginasio entra na disputa (23/12/2026).
    select * into v_l from public.ginasio_lider where ginasio_id = v_d.ginasio_id for update;
    v_na_frente := public._motivo_de_nivel_no_ginasio(v_d.equipe_desafiante, v_g.faixa) is null
      and (v_l.candidato_ticks is null or p_ticks < v_l.candidato_ticks);
    update public.ginasio_lider set
      candidato_id = v_d.user_id, candidato_nome = v_d.desafiante_nome, candidato_ticks = p_ticks,
      candidato_equipe = v_d.equipe_desafiante, candidato_em = now()
    where ginasio_id = v_d.ginasio_id and v_na_frente;
    if v_humano then
      perform public._aviso_de_ginasio(v_d.lider_id, 'Seu ginásio está em disputa',
        format('%s venceu a sua defesa no duelo para destronar (%s s) no %s. No fim do mandato, assume quem venceu no menor tempo. Ajuste a sua defesa para segurar o ginásio.',
          v_d.desafiante_nome, round(p_ticks / 60.0), v_nome));
    end if;
  elsif p_resultado = 'derrota' and v_humano then
    -- O lider humano recebe 30% quando vence; o resto da taxa sai do jogo.
    v_repasse := floor(v_d.taxa * 0.3);
    update public.players set gold = gold + v_repasse where user_id = v_d.lider_id;
    update public.ginasio_lider set ganhos_mandato = ganhos_mandato + v_repasse
      where ginasio_id = v_d.ginasio_id and lider_id = v_d.lider_id;
    perform public.somar_contadores(v_d.lider_id, jsonb_build_object('ginasio_defesas', 1));
    perform public._aviso_de_ginasio(v_d.lider_id, 'Defesa vencida: +' || v_repasse || ' de ouro',
      format('Sua equipe venceu %s no %s. Você recebeu %s de ouro (30%% da taxa).', v_d.desafiante_nome, v_nome, v_repasse));
  end if;

  return jsonb_build_object('estado', p_resultado, 'ticks', p_ticks, 'insigniaNova', v_nova,
    -- Pra tela de vitoria do destronar: a marca que valia ANTES desta luta.
    'naFrente', v_na_frente, 'melhorAntes', v_l.candidato_ticks, 'melhorAntesDe', v_l.candidato_nome,
    'mandatoAte', v_l.mandato_ate);
end;
$$;
revoke all on function public._aplicar_resultado_ginasio(uuid, text, int) from public, anon, authenticated;
grant execute on function public._aplicar_resultado_ginasio(uuid, text, int) to service_role;

create or replace function public.historico_do_ginasio(p_ginasio text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'desafiante', d.desafiante_nome,
    'lider', d.lider_nome,
    'liderHumano', d.lider_id is not null,
    'duelo', d.tipo,
    'resultado', d.estado,
    'ticks', d.ticks,
    'repasse', case when d.estado = 'derrota' and d.lider_id is not null and d.lider_id <> d.user_id
      then floor(d.taxa * 0.3)::bigint else 0 end,
    'quando', d.resolvido_em
  ) order by d.resolvido_em desc), '[]'::jsonb)
  from (
    select * from public.ginasio_desafio
    where ginasio_id = p_ginasio and estado not in ('aberto', 'anulado') and auth.uid() is not null
    order by resolvido_em desc
    limit 10
  ) d
$$;
revoke all on function public.historico_do_ginasio(text) from public, anon;
grant execute on function public.historico_do_ginasio(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Destronar vencido fora da regra: desfaz e devolve
-- ---------------------------------------------------------------------------
-- Idempotente: so olha desafio em 'vitoria' e o marca 'anulado' no mesmo passo.
do $$
declare
  v_d record;
begin
  for v_d in
    select d.* from public.ginasio_desafio d join public.ginasio g on g.id = d.ginasio_id
    where d.tipo = 'destronar' and d.estado = 'vitoria'
      and public._motivo_de_nivel_no_ginasio(d.equipe_desafiante, g.faixa) is not null
    for update of d
  loop
    perform pg_advisory_xact_lock(hashtext(v_d.user_id::text));
    update public.ginasio_desafio set estado = 'anulado' where id = v_d.id;
    update public.players set gold = gold + v_d.taxa where user_id = v_d.user_id;
    perform public._aviso_de_ginasio(v_d.user_id, 'Desafio desfeito e taxa devolvida',
      format('Agora os 6 POKEs precisam estar no nível do ginásio para destronar. A sua vitória no %s foi antes dessa regra e saiu da disputa. Devolvemos %s de ouro e a tentativa.',
        public._nome_do_ginasio(v_d.ginasio_id), v_d.taxa));
  end loop;
end $$;

-- Quem esta na disputa com equipe abaixo do nivel sai dela. Se houver outra
-- vitoria valida neste mandato, a melhor delas assume a disputa.
update public.ginasio_lider l set
  candidato_id = null, candidato_nome = null, candidato_ticks = null, candidato_equipe = null, candidato_em = null
from public.ginasio g
where g.id = l.ginasio_id and l.candidato_id is not null
  and public._motivo_de_nivel_no_ginasio(l.candidato_equipe, g.faixa) is not null;
update public.ginasio_lider l set
  candidato_id = v.user_id, candidato_nome = v.desafiante_nome, candidato_ticks = v.ticks,
  candidato_equipe = v.equipe_desafiante, candidato_em = v.resolvido_em
from (
  select distinct on (d.ginasio_id) d.*
  from public.ginasio_desafio d join public.ginasio_lider x on x.ginasio_id = d.ginasio_id
  where d.tipo = 'destronar' and d.estado = 'vitoria' and d.resolvido_em > x.mandato_ate - interval '7 days'
  order by d.ginasio_id, d.ticks, d.resolvido_em
) v
where v.ginasio_id = l.ginasio_id and l.candidato_id is null and l.mandato_ate > now()
  and v.user_id is distinct from l.lider_id;

-- As duas vitorias de destronar que ja existiam foram gravadas com o tempo TOTAL.
-- Rodadas de novo com a mesma semente e equipes, deram o mesmo total e este
-- tempo de luta. O valor antigo no filtro deixa o passo idempotente, e quem
-- desafiar neste mandato disputa contra a mesma medida.
update public.ginasio_desafio d set ticks = t.luta
from (values
  ('b87c5db2-f350-4894-9ebc-9f84a5017eeb'::uuid, 6925, 4045),
  ('f166dc7d-ca73-40f2-9398-d84fbeffd5ae'::uuid, 6980, 4100)
) t (id, total, luta)
where d.id = t.id and d.ticks = t.total;
update public.ginasio_lider set candidato_ticks = 4045
where ginasio_id = 'FLYING_100' and candidato_ticks = 6925;

commit;
