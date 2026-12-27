-- Mercado sem teto de 100 milhoes. O limite passa a ser o do proprio campo
-- (integer, 2.147.483.647): POKE raro vale mais de 100M e nao dava pra anunciar,
-- ofertar nem dar lance.
alter table public.market_orders drop constraint if exists market_orders_unit_price_check;
alter table public.market_orders add constraint market_orders_unit_price_check check (unit_price > 0);
alter table public.market_listings drop constraint if exists market_listings_price_check;
alter table public.market_listings add constraint market_listings_price_check check (price > 0);

-- anunciar_poke (antes em 20260812180000_porta_rpc_everything_pra_public.sql)
create or replace function public.anunciar_poke(p_poke_id uuid, p_price int, p_currency text, p_apenas_oferta boolean)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_poke public.pokemon_instances;
  v_currency text := case when p_currency = 'diamond' then 'diamond' else 'gold' end;
  v_price int := case when p_apenas_oferta then null else p_price end;
  v_iv_percent int;
  v_nome text;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode='28000'; end if;
  if not p_apenas_oferta and (p_price is null or p_price <= 0 or p_price > 2147483647) then
    raise exception 'price invalido';
  end if;

  update public.pokemon_instances set location='market', team_slot=null, updated_at=now()
    where id = p_poke_id and user_id = v_user_id and location = 'bag' and coalesce(locked,false) = false
    returning * into v_poke;
  if v_poke is null then
    raise exception 'POKE indisponivel — precisa estar na mochila e destravado.';
  end if;

  v_iv_percent := round((v_poke.iv_hp + v_poke.iv_atk_fis + v_poke.iv_atk_esp + v_poke.iv_def + v_poke.iv_def_esp + v_poke.iv_speed) / (31.0*6) * 100);

  insert into public.market_listings (seller_id, poke_uid, price, apenas_oferta, currency, species_id, level, rarity, is_shiny, iv_percent)
  values (v_user_id, p_poke_id, v_price, p_apenas_oferta, v_currency, v_poke.species_id, v_poke.level, v_poke.rarity, v_poke.is_shiny, v_iv_percent);

  select name into v_nome from public.species where id = v_poke.species_id;
  return jsonb_build_object('ok', true, 'mensagem',
    case when p_apenas_oferta then format('%s anunciado para receber lances.', coalesce(v_nome, v_poke.species_id))
    else format('%s anunciado por %s %s.', coalesce(v_nome, v_poke.species_id), v_price, case when v_currency='gold' then 'de ouro' else 'diamante(s)' end) end);
end;
$$;

-- criar_leilao (antes em 20260823070000_leilao_de_poke_public.sql)
create or replace function public.criar_leilao(
  p_poke_id uuid,
  p_currency text,
  p_horas int,
  p_lance_minimo bigint,
  p_incremento_minimo bigint
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_poke public.pokemon_instances;
  v_currency text := case when p_currency = 'diamond' then 'diamond' else 'gold' end;
  v_iv_percent int;
  v_nome text;
  v_expira timestamptz;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode='28000'; end if;

  -- Duracao FECHADA em tres valores (decidido com o usuario). Nao e uma faixa
  -- livre de propósito: leilao de 5 minutos e leilao de um mes sao dois
  -- problemas diferentes de moderacao, e nenhum dos dois foi pedido.
  if p_horas not in (6, 12, 24) then
    raise exception 'Duracao invalida — escolha 6, 12 ou 24 horas.';
  end if;
  if p_lance_minimo is null or p_lance_minimo <= 0 or p_lance_minimo > 2147483647 then
    raise exception 'Lance minimo invalido.';
  end if;
  if p_incremento_minimo is null or p_incremento_minimo <= 0 or p_incremento_minimo > 2147483647 then
    raise exception 'Incremento minimo invalido.';
  end if;

  v_expira := now() + make_interval(hours => p_horas);

  -- Mesmo UPDATE-com-returning de `anunciar_poke`: ele e o que garante numa
  -- operacao so que o POKE e do jogador, esta na mochila e nao esta travado.
  -- Ler-depois-escrever aqui abriria janela pra o mesmo POKE ir pra dois
  -- anuncios.
  update public.pokemon_instances set location='market', team_slot=null, updated_at=now()
    where id = p_poke_id and user_id = v_user_id and location = 'bag' and coalesce(locked,false) = false
    returning * into v_poke;
  if v_poke is null then
    raise exception 'POKE indisponivel — precisa estar na mochila e destravado.';
  end if;

  v_iv_percent := round((v_poke.iv_hp + v_poke.iv_atk_fis + v_poke.iv_atk_esp + v_poke.iv_def + v_poke.iv_def_esp + v_poke.iv_speed) / (31.0*6) * 100);

  insert into public.market_listings (
    seller_id, poke_uid, price, apenas_oferta, currency,
    species_id, level, rarity, is_shiny, iv_percent,
    modo, expira_em, lance_minimo, incremento_minimo
  )
  values (
    v_user_id, p_poke_id, null, true, v_currency,
    v_poke.species_id, v_poke.level, v_poke.rarity, v_poke.is_shiny, v_iv_percent,
    'leilao', v_expira, p_lance_minimo, p_incremento_minimo
  );

  select name into v_nome from public.species where id = v_poke.species_id;
  return jsonb_build_object('ok', true, 'expiraEm', v_expira, 'mensagem',
    format('%s em leilao por %s horas, a partir de %s.', coalesce(v_nome, v_poke.species_id), p_horas, p_lance_minimo));
end;
$$;

-- criar_ordem_mercado (antes em 20260915100000_mercado_credito_passivo_por_entrega_public.sql)
create or replace function public.criar_ordem_mercado(p_item_id text, p_side text, p_unit_price int, p_quantity int)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_item public.items;
  v_ordem_id uuid;
  v_gold_retido int;
  v_candidata record;
  v_restante int;
  v_retido int;
  v_executado int := 0;
  v_gasto_total bigint := 0;
  v_recebido_total bigint := 0;
  v_taxa_total bigint := 0;
  v_taxa bigint;
  v_qtd int;
  v_valor bigint;
  v_novo_restante_outra int;
  v_troco bigint;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode='28000'; end if;

  -- PH-67: serializa contra outras escritas concorrentes em players do MESMO
  -- usuario (inclusive gravar_progresso/flush). Lock de transacao, libera
  -- sozinho no commit/rollback, sem tabela nova.
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));
  if p_side not in ('compra','venda') then raise exception 'side deve ser "compra" ou "venda"'; end if;
  if p_unit_price is null or p_unit_price <= 0 or p_unit_price > 2147483647 then raise exception 'unitPrice invalido'; end if;
  -- O total retido e o credito de entrega sao integer.
  if p_unit_price::bigint * p_quantity > 2147483647 then raise exception 'Valor total da ordem acima de 2.147.483.647.'; end if;
  if p_quantity is null or p_quantity <= 0 or p_quantity > 1000000 then raise exception 'quantity invalido'; end if;

  select * into v_item from public.items where id = p_item_id;
  if v_item is null then raise exception 'item desconhecido'; end if;

  if p_side = 'venda' then
    if exists(select 1 from public.player_items where user_id=v_user_id and item_id=p_item_id and locked) then
      raise exception 'Este item esta travado — destrave antes de anunciar.';
    end if;
    update public.player_items set quantity = quantity - p_quantity, updated_at = now()
      where user_id = v_user_id and item_id = p_item_id and quantity >= p_quantity;
    if not found then raise exception 'Voce nao tem essa quantidade.'; end if;
    v_gold_retido := 0;
  else
    v_gold_retido := p_unit_price * p_quantity;
    update public.players set gold = gold - v_gold_retido where user_id = v_user_id and gold >= v_gold_retido;
    if not found then raise exception 'Ouro insuficiente.'; end if;
  end if;

  insert into public.market_orders (user_id, item_id, side, unit_price, quantity, remaining, gold_retido)
  values (v_user_id, p_item_id, p_side, p_unit_price, p_quantity, p_quantity, v_gold_retido)
  returning id into v_ordem_id;

  v_restante := p_quantity;
  v_retido := v_gold_retido;

  for v_candidata in
    select * from public.market_orders
    where item_id = p_item_id
      and side = case when p_side='compra' then 'venda' else 'compra' end
      and status = 'ativa'
      and user_id != v_user_id
      and (case when p_side='compra' then unit_price <= p_unit_price else unit_price >= p_unit_price end)
    order by (case when p_side='compra' then unit_price else -unit_price end) asc, created_at asc
    limit 40
    for update skip locked
  loop
    exit when v_restante <= 0;
    v_qtd := least(v_restante, v_candidata.remaining);
    continue when v_qtd <= 0;
    v_valor := v_candidata.unit_price::bigint * v_qtd;
    v_novo_restante_outra := v_candidata.remaining - v_qtd;
    -- Livro de item e sempre em ouro (a linha de trade abaixo grava 'gold'),
    -- mas a moeda vai pela funcao em vez de assumida: se o livro ganhar outra
    -- moeda, a isencao passa a valer sozinha.
    v_taxa := public.taxa_de_venda(v_valor, 'gold');
    v_taxa_total := v_taxa_total + v_taxa;

    update public.market_orders set
      remaining = v_novo_restante_outra,
      status = case when v_novo_restante_outra = 0 then 'concluida' else 'ativa' end,
      closed_at = case when v_novo_restante_outra = 0 then now() else null end,
      gold_retido = case when side = 'compra' then greatest(0, gold_retido - v_valor) else gold_retido end
    where id = v_candidata.id;

    if p_side = 'compra' then
      insert into public.player_items (user_id, item_id, quantity) values (v_user_id, p_item_id, v_qtd)
        on conflict (user_id, item_id) do update set quantity = public.player_items.quantity + v_qtd, updated_at = now();
      v_troco := (p_unit_price - v_candidata.unit_price)::bigint * v_qtd;
      if v_troco > 0 then
        update public.players set gold = gold + v_troco where user_id = v_user_id;
      end if;
      v_retido := greatest(0, v_retido - p_unit_price * v_qtd);
      v_gasto_total := v_gasto_total + v_valor;
      -- Contraparte e a VENDEDORA aqui: recebe liquido.
      update public.players set gold = gold + (v_valor - v_taxa) where user_id = v_candidata.user_id;
    else
      -- Quem age e a vendedora: recebe liquido, e o total devolvido pra tela
      -- tambem e liquido (era ele que a mensagem de "recebido" usava).
      update public.players set gold = gold + (v_valor - v_taxa) where user_id = v_user_id;
      v_recebido_total := v_recebido_total + (v_valor - v_taxa);
      -- PH-513: a contraparte e a COMPRADORA, e ela nao esta neste request —
      -- pode estar cacando, ou nem online. Escrever direto em player_items
      -- aqui era a classe de bug de "credito fora do snapshot": o flush
      -- seguinte dela reescreve a tabela a partir do estado que leu ANTES
      -- deste casamento e apaga (ou sobrescreve) o item. E como esta linha
      -- nao tocava players, o CAS de gravar_progresso nem via a mudanca.
      -- O credito vai pela caixa de entregas (market_deliveries), reivindicada
      -- e aplicada dentro do proximo request da propria compradora — o mesmo
      -- caminho que a troca ja usa (20260830070000).
      insert into public.market_deliveries (user_id, gold, diamonds, item_id, quantity, motivo)
      values (v_candidata.user_id, 0, 0, p_item_id, v_qtd, 'mercado-compra');
    end if;

    insert into public.market_trades (kind, item_id, quantity, unit_price, currency, buyer_id, seller_id, taxa)
    values ('item', p_item_id, v_qtd, v_candidata.unit_price, 'gold',
      case when p_side='compra' then v_user_id else v_candidata.user_id end,
      case when p_side='compra' then v_candidata.user_id else v_user_id end,
      v_taxa);

    v_restante := v_restante - v_qtd;
    v_executado := v_executado + v_qtd;
  end loop;

  update public.market_orders set
    remaining = v_restante,
    gold_retido = case when p_side='compra' then v_retido else 0 end,
    status = case when v_restante = 0 then 'concluida' else 'ativa' end,
    closed_at = case when v_restante = 0 then now() else null end
  where id = v_ordem_id;

  return jsonb_build_object('ok', true, 'ordemId', v_ordem_id, 'executado', v_executado,
    'gastoTotal', v_gasto_total, 'recebidoTotal', v_recebido_total, 'taxaTotal', v_taxa_total);
end;
$$;

-- dar_lance (antes em 20260823100000_escrow_de_leilao_devolvido_public.sql)
create or replace function public.dar_lance(p_anuncio_id uuid, p_valor bigint)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  -- Janela de anti-sniping. Um lance dentro dela empurra o fim pelo MESMO
  -- tanto, entao o ultimo lance sempre tem resposta possivel.
  c_anti_snipe constant interval := interval '30 seconds';
  v_user_id uuid := auth.uid();
  v_anuncio public.market_listings;
  v_lider public.market_offers;
  v_minimo bigint;
  v_minha public.market_offers;
  v_novo_fim timestamptz;
  v_esticou boolean := false;
  v_nome text;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode='28000'; end if;
  if p_valor is null or p_valor <= 0 or p_valor > 2147483647 then raise exception 'Valor de lance invalido.'; end if;

  -- PH-67: esta RPC DEBITA o ouro de quem chama, entao serializa contra o flush
  -- do proprio jogador. A devolucao ao lider anterior e incremento e nao precisa
  -- de lock (ver o cabecalho).
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));

  -- `for update` no anuncio: dois lances simultaneos no mesmo leilao tem que
  -- ser serializados, senao os dois leem o mesmo lider e os dois "superam" o
  -- mesmo valor.
  select * into v_anuncio from public.market_listings where id = p_anuncio_id for update;
  if v_anuncio is null or v_anuncio.status != 'ativo' then
    raise exception 'Este leilao nao esta mais disponivel.';
  end if;
  if v_anuncio.modo != 'leilao' then
    raise exception 'Este anuncio nao e um leilao — use Ofertar.';
  end if;
  if v_anuncio.seller_id = v_user_id then
    raise exception 'Voce nao pode dar lance no proprio leilao.';
  end if;
  -- O relogio que vale e `expira_em`, e nao "o cron ainda nao rodou": senao o
  -- minuto entre a expiracao e a varredura seria janela pra lance fora de hora.
  if v_anuncio.expira_em <= now() then
    raise exception 'Este leilao ja encerrou.';
  end if;

  select * into v_lider from public.market_offers
    where listing_id = p_anuncio_id and status = 'pendente'
    order by valor desc, created_at asc
    limit 1
    for update;

  -- `v_lider.id is null` e nao `v_lider is null`: ver o cabecalho. Aqui as duas
  -- formas dariam o mesmo resultado, mas deixar a forma frouxa no arquivo e
  -- convidar a copia dela pra um lugar onde ela erra.
  v_minimo := case when v_lider.id is null then v_anuncio.lance_minimo
                   else v_lider.valor + v_anuncio.incremento_minimo end;
  if p_valor < v_minimo then
    -- Frase e nao 502: limite de negocio conferido so no cliente vira erro cru
    -- do PostgREST, que a Edge nao repassa (regra critica do CLAUDE.md).
    raise exception 'Lance abaixo do minimo — precisa ser pelo menos %.', v_minimo;
  end if;

  -- Meu lance anterior (o indice unico parcial garante no maximo um): devolvido
  -- antes de debitar o novo, senao o jogador precisaria ter o dobro em caixa pra
  -- cobrir o proprio lance.
  select * into v_minha from public.market_offers
    where listing_id = p_anuncio_id and buyer_id = v_user_id and status = 'pendente'
    for update;
  if v_minha.id is not null then
    update public.market_offers set status='cancelada', resolved_at=now() where id = v_minha.id;
    if v_minha.currency = 'gold' then
      update public.players set gold = gold + v_minha.valor where user_id = v_user_id;
    else
      update public.players set diamonds = diamonds + v_minha.valor where user_id = v_user_id;
    end if;
  end if;

  if v_anuncio.currency = 'gold' then
    update public.players set gold = gold - p_valor where user_id = v_user_id and gold >= p_valor;
  else
    update public.players set diamonds = diamonds - p_valor where user_id = v_user_id and diamonds >= p_valor;
  end if;
  if not found then
    raise exception '%', case when v_anuncio.currency='gold' then 'Ouro insuficiente.' else 'Diamantes insuficientes.' end;
  end if;

  -- Lider anterior de OUTRA pessoa: escrow devolvido agora. So um jogador segura
  -- dinheiro por leilao (ver o cabecalho).
  if v_lider.id is not null and v_lider.buyer_id != v_user_id then
    update public.market_offers set status='recusada', resolved_at=now() where id = v_lider.id;
    if v_lider.currency = 'gold' then
      update public.players set gold = gold + v_lider.valor where user_id = v_lider.buyer_id;
    else
      update public.players set diamonds = diamonds + v_lider.valor where user_id = v_lider.buyer_id;
    end if;
  end if;

  -- Com a devolucao acima funcionando, a oferta anterior deste jogador ja foi
  -- `cancelada` e o indice unico parcial nao alcanca mais este insert. O
  -- `exception` fica pro que sobra: duas transacoes do MESMO jogador entrando
  -- juntas. Mesma postura de `ofertar_no_anuncio`.
  begin
    insert into public.market_offers (listing_id, buyer_id, valor, currency)
    values (p_anuncio_id, v_user_id, p_valor, v_anuncio.currency);
  exception when unique_violation then
    raise exception 'Voce ja tem um lance pendente neste leilao — espere a resposta antes de enviar outro.';
  end;

  if v_anuncio.expira_em - now() <= c_anti_snipe then
    v_novo_fim := now() + c_anti_snipe;
    update public.market_listings set expira_em = v_novo_fim where id = p_anuncio_id;
    v_esticou := true;
  else
    v_novo_fim := v_anuncio.expira_em;
  end if;

  select name into v_nome from public.species where id = v_anuncio.species_id;
  return jsonb_build_object('ok', true, 'expiraEm', v_novo_fim, 'esticou', v_esticou, 'mensagem',
    case when v_esticou
      then format('Lance de %s em %s! O leilao foi estendido em 30s.', p_valor, coalesce(v_nome, v_anuncio.species_id))
      else format('Lance de %s em %s. O valor fica retido enquanto voce estiver na frente.', p_valor, coalesce(v_nome, v_anuncio.species_id))
    end);
end;
$$;

-- ofertar_no_anuncio (antes em 20260823070000_leilao_de_poke_public.sql)
create or replace function public.ofertar_no_anuncio(p_anuncio_id uuid, p_valor bigint)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_anuncio public.market_listings;
  v_nome text;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode='28000'; end if;
  if p_valor is null or p_valor <= 0 or p_valor > 2147483647 then raise exception 'valor invalido'; end if;

  -- PH-67: esta RPC DEBITA o ouro de quem chama, e a versao vigente dela (da
  -- varredura de 2026-08-22) ja tinha o lock. Recria-la a partir da definicao
  -- de 2026-08-11 o REMOVERIA — foi o que a primeira versao deste arquivo fez,
  -- e `supabase/testes/advisoryLock.test.ts` pegou. E pra isso que aquele teste
  -- existe: "uma RPC nova sempre vai entrar por fora da varredura de ontem", e
  -- uma RPC RECRIADA de uma copia velha e o mesmo problema pela porta oposta.
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));

  select * into v_anuncio from public.market_listings where id = p_anuncio_id;
  if v_anuncio is null or v_anuncio.status != 'ativo' then
    raise exception 'Este anuncio nao esta mais disponivel.';
  end if;
  if not v_anuncio.apenas_oferta then
    raise exception 'Este anuncio tem preco fixo — use Comprar.';
  end if;
  if v_anuncio.modo = 'leilao' then
    raise exception 'Este anuncio e um leilao — use Dar lance.';
  end if;
  if v_anuncio.seller_id = v_user_id then
    raise exception 'Voce nao pode ofertar no proprio anuncio.';
  end if;

  if v_anuncio.currency = 'gold' then
    update public.players set gold = gold - p_valor where user_id = v_user_id and gold >= p_valor;
  else
    update public.players set diamonds = diamonds - p_valor where user_id = v_user_id and diamonds >= p_valor;
  end if;
  if not found then
    raise exception '%', case when v_anuncio.currency='gold' then 'Ouro insuficiente.' else 'Diamantes insuficientes.' end;
  end if;

  begin
    insert into public.market_offers (listing_id, buyer_id, valor, currency)
    values (p_anuncio_id, v_user_id, p_valor, v_anuncio.currency);
  exception when unique_violation then
    raise exception 'Voce ja tem um lance pendente neste anuncio — cancele antes de enviar outro.';
  end;

  select name into v_nome from public.species where id = v_anuncio.species_id;
  return jsonb_build_object('ok', true, 'mensagem', format('Oferta de %s enviada por %s. O valor fica retido ate o vendedor responder.', p_valor, coalesce(v_nome, v_anuncio.species_id)));
end;
$$;

-- reservar_anuncio (antes em 20260902110000_reserva_de_anuncio_public.sql)
create or replace function public.reservar_anuncio(
  p_anuncio_id uuid,
  p_para_id uuid default null,
  p_price int default null
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_anuncio public.market_listings;
  v_destino record;
  v_ofertas int;
  v_nome text;
  v_mudou boolean;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode='28000'; end if;

  -- Mesmo lock por usuario das outras RPCs de mercado: sem ele, dois cliques
  -- simultaneos leem o mesmo anuncio e o segundo sobrescreve a decisao do
  -- primeiro.
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));

  select * into v_anuncio from public.market_listings where id = p_anuncio_id for update;
  if v_anuncio is null or v_anuncio.status <> 'ativo' then
    raise exception 'Este anuncio nao esta mais disponivel.';
  end if;
  if v_anuncio.seller_id <> v_user_id then
    raise exception 'Este anuncio nao e seu.';
  end if;
  if v_anuncio.modo = 'leilao' then
    raise exception 'Leilao nao aceita reserva — quem esta dando lance ja tem ouro retido nele.';
  end if;
  if v_anuncio.apenas_oferta then
    raise exception 'Anuncio de lance nao aceita reserva — aceite ou recuse os lances primeiro.';
  end if;

  -- Oferta pendente = ouro de terceiro retido neste anuncio. Prometer o POKE a
  -- outra pessoa antes de responder deixaria aquele ouro preso num negocio que
  -- nunca vai acontecer.
  select count(*) into v_ofertas from public.market_offers
    where listing_id = p_anuncio_id and status = 'pendente';
  if v_ofertas > 0 then
    raise exception 'Este anuncio tem % lance(s) pendente(s) — responda antes de reservar.', v_ofertas;
  end if;

  -- LIMPAR a reserva. Sem tocar no preco: o valor que esta valendo e o que
  -- volta pra vitrine.
  if p_para_id is null then
    update public.market_listings set reservado_para = null where id = p_anuncio_id;
    return jsonb_build_object('ok', true, 'mensagem', 'Reserva removida. O anuncio voltou para a vitrine.');
  end if;

  if p_para_id = v_user_id then
    raise exception 'Voce nao pode reservar um anuncio pra si mesmo.';
  end if;

  select user_id, trainer_name into v_destino from public.players where user_id = p_para_id;
  if v_destino is null then
    raise exception 'Jogador nao encontrado.';
  end if;

  -- Mesma checagem do envio de mensagem: reservar pra quem bloqueou (ou pra
  -- quem voce bloqueou) criaria um compromisso que nenhum dos dois lados
  -- consegue conversar sobre.
  if public.bloqueio_entre(v_user_id, v_destino.user_id) then
    raise exception 'Nao e possivel reservar para %.', v_destino.trainer_name;
  end if;

  if p_price is null or p_price <= 0 or p_price > 2147483647 then
    raise exception 'Preco invalido.';
  end if;

  -- Reserva IDENTICA a que ja vale nao vira mensagem nova. E o que impede o
  -- aviso de virar rota de flood: a mensagem sai por insert direto (o vendedor
  -- nao esta "mandando mensagem", esta reservando), entao ela nao passa pelo
  -- rate limit de `enviar_mensagem`.
  v_mudou := v_anuncio.reservado_para is distinct from p_para_id
    or v_anuncio.price is distinct from p_price;

  update public.market_listings
    set reservado_para = p_para_id, price = p_price
    where id = p_anuncio_id;

  select name into v_nome from public.species where id = v_anuncio.species_id;

  if v_mudou then
    insert into public.mail_messages (
      para_id, de_id, de_nome, tipo, assunto, corpo, estado, contexto_anuncio
    )
    select
      v_destino.user_id, v_user_id, p.trainer_name, 'texto', null,
      format('Reservei este POKE pra voce por %s. Ele saiu da vitrine — so voce consegue comprar.', p_price),
      'pendente',
      jsonb_build_object(
        'anuncioId', v_anuncio.id,
        'sellerId', v_anuncio.seller_id,
        'speciesId', v_anuncio.species_id,
        'level', v_anuncio.level,
        'isShiny', v_anuncio.is_shiny,
        'rarity', v_anuncio.rarity,
        'ivPercent', v_anuncio.iv_percent,
        'price', p_price,
        'currency', v_anuncio.currency,
        'modo', v_anuncio.modo,
        'apenasOferta', v_anuncio.apenas_oferta
      )
    from public.players p where p.user_id = v_user_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'mensagem', format('%s reservado para %s por %s.', coalesce(v_nome, v_anuncio.species_id), v_destino.trainer_name, p_price)
  );
end;
$$;
