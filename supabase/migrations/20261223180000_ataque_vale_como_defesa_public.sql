-- Quem nao montou defesa passa a defender com o time de ATAQUE ativo (pedido do
-- dono, 23/12/2026). Quase ninguem montava defesa, entao o ranqueado so achava
-- rival automatico, que nao vale PDL. Defesa montada continua valendo primeiro.
-- So muda a escolha do alvo humano em `atacar_ranqueado`.

create or replace function public.atacar_ranqueado()
returns public.pvp_sessao
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_eu uuid := auth.uid();
  v_rank public.pvp_rank;
  v_janela integer;
  v_cand record;
  v_alvo uuid;
  v_ataque jsonb;
  v_defesa jsonb;
  v_modo text;
  v_s public.pvp_sessao;
begin
  if v_eu is null then raise exception 'sem sessao autenticada'; end if;

  update public.pvp_sessao
     set estado = 'expirada', encerrada_em = now()
   where estado in ('convidada', 'aberta') and expira_em <= now();

  -- Ser DEFENSOR numa sessao assincrona em voo nao me impede de atacar.
  if exists (
    select 1 from public.pvp_sessao
     where estado in ('convidada', 'aberta')
       and (anfitriao_id = v_eu or (convidado_id = v_eu and modo = 'amistoso'))
  ) then
    raise exception 'Voce ja esta em um duelo PvP.';
  end if;

  if not public.pvp_preset_pronto_ranqueado(v_eu, 'ataque') then
    raise exception 'Seu time de ataque esta vazio. Monte e ative um na aba Equipe PvP.';
  end if;

  -- `pvp_garantir_rank` faz `for update` na linha: duas abas clicando juntas
  -- serializam aqui e a segunda ve a sessao aberta da primeira.
  v_rank := public.pvp_garantir_rank(v_eu);
  if v_rank.partidas_hoje >= 5 then
    raise exception 'Limite de 5 partidas ranqueadas hoje atingido. Volta amanha.';
  end if;

  v_ataque := public.pvp_snapshot_preset(v_eu, 'ataque');

  -- Alvo humano: defesa ativa com slot, MMR na janela, fora dos ultimos 5
  -- defensores que enfrentei. Janela 150, depois 300. O snapshot e conferido
  -- por candidato porque o preset pode apontar pra POKE que o dono soltou.
  foreach v_janela in array array[150, 300] loop
    for v_cand in
      select r.user_id
        from public.pvp_rank r
       where r.user_id <> v_eu
         and not exists (select 1 from public.pvp_bots b where b.user_id = r.user_id)
         and abs(r.mmr - v_rank.mmr) <= v_janela
         and exists (
               select 1 from public.pvp_preset d
                where d.user_id = r.user_id and d.tipo in ('defesa', 'ataque') and d.ativo
                  and jsonb_array_length(d.slots) > 0
             )
         and r.user_id not in (
               select s.convidado_id from public.pvp_sessao s
                where s.anfitriao_id = v_eu and s.modo = 'ranqueado'
                  and s.estado in ('aberta', 'concluida')
                order by s.criada_em desc
                limit 5
             )
       order by abs(r.mmr - v_rank.mmr), random()
       limit 10
    loop
      v_defesa := public.pvp_snapshot_preset(v_cand.user_id, 'defesa');
      -- Sem defesa montada (ou com ela vazia), defende o time de ataque ativo.
      if jsonb_array_length(v_defesa) = 0 then
        v_defesa := public.pvp_snapshot_preset(v_cand.user_id, 'ataque');
      end if;
      if jsonb_array_length(v_defesa) > 0 then
        v_alvo := v_cand.user_id;
        exit;
      end if;
    end loop;
    exit when v_alvo is not null;
  end loop;

  if v_alvo is not null then
    v_modo := 'ranqueado';
  else
    -- O time e conferido por candidato, como no alvo humano: preset com 6 slots
    -- nao garante que os POKEs dele ainda existem.
    for v_cand in
      select b.user_id
        from public.pvp_bots b
       where exists (
               select 1 from public.pvp_preset d
                where d.user_id = b.user_id and d.tipo = 'defesa' and d.ativo
                  and jsonb_array_length(d.slots) > 0
             )
       order by random()
    loop
      v_defesa := public.pvp_snapshot_preset(v_cand.user_id, 'defesa');
      if jsonb_array_length(v_defesa) > 0 then
        v_alvo := v_cand.user_id;
        exit;
      end if;
    end loop;
    if v_alvo is null then
      raise exception 'Nenhum oponente disponivel agora. Tente de novo em instantes.';
    end if;
    v_modo := 'ranqueado_bot';
  end if;

  -- Sessao assincrona nasce 'aberta' e o atacante resolve na hora; 2 min de
  -- validade bastam e evitam que um ataque abandonado prenda o defensor no
  -- amistoso (abrir_pvp checa "sessao viva" dos dois lados).
  insert into public.pvp_sessao (
    anfitriao_id, convidado_id, estado, modo, expira_em,
    anfitriao_time, convidado_time,
    anfitriao_pokemon_id, convidado_pokemon_id
  )
  values (
    v_eu, v_alvo, 'aberta', v_modo, now() + interval '2 minutes',
    v_ataque, v_defesa,
    null, null
  )
  returning * into v_s;

  -- Consome o limite diario na criacao (nao na resolucao): quem abandona o
  -- ataque depois de ver o adversario nao ganha uma tentativa de graca.
  update public.pvp_rank set partidas_hoje = partidas_hoje + 1 where user_id = v_eu;

  return v_s;
end
$$;
