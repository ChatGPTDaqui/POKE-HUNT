-- Profissoes (29/12/2026): tres arvores de talentos compradas com ouro.
-- Os numeros moram em src/data/profissoes.ts; `profissoes.test.ts` compara os dois
-- lados. `players.profissoes` chega ao motor pelo flush, que so LE a coluna: quem
-- escreve sao as RPCs daqui.
begin;

alter table public.players add column if not exists profissoes jsonb not null default '{}'::jsonb;

create table if not exists public.talento_catalogo (
  id text primary key,
  arvore text not null check (arvore in ('mentor', 'criador', 'pesquisador')),
  camada smallint not null check (camada between 1 and 3),
  max_nivel smallint not null check (max_nivel > 0),
  marco boolean not null default false
);
alter table public.talento_catalogo enable row level security;
drop policy if exists "talento leitura" on public.talento_catalogo;
create policy "talento leitura" on public.talento_catalogo for select to authenticated using (true);
revoke all on public.talento_catalogo from anon, authenticated;
grant select on public.talento_catalogo to authenticated;

insert into public.talento_catalogo (id, arvore, camada, max_nivel, marco) values
  ('m_licao', 'mentor', 1, 8, false),
  ('m_caderno', 'mentor', 1, 6, false),
  ('m_exemplo', 'mentor', 1, 6, false),
  ('m_pratica', 'mentor', 1, 1, true),
  ('m_licao2', 'mentor', 2, 7, false),
  ('m_tutoria', 'mentor', 2, 7, false),
  ('m_olhar', 'mentor', 2, 1, true),
  ('m_licao3', 'mentor', 3, 6, false),
  ('m_exemplo2', 'mentor', 3, 9, false),
  ('m_estudo', 'mentor', 3, 8, false),
  ('m_turma', 'mentor', 3, 1, true),
  ('c_ninho', 'criador', 1, 8, false),
  ('c_linhagem', 'criador', 1, 6, false),
  ('c_oculta', 'criador', 1, 6, false),
  ('c_temperamento', 'criador', 1, 1, true),
  ('c_nobreza', 'criador', 2, 7, false),
  ('c_sorte', 'criador', 2, 7, false),
  ('c_heranca', 'criador', 2, 1, true),
  ('c_ninho2', 'criador', 3, 8, false),
  ('c_nobreza2', 'criador', 3, 8, false),
  ('c_sorte2', 'criador', 3, 7, false),
  ('c_pura', 'criador', 3, 1, true),
  ('p_arremesso', 'pesquisador', 1, 8, false),
  ('p_bola', 'pesquisador', 1, 6, false),
  ('p_coleta', 'pesquisador', 1, 6, false),
  ('p_segunda', 'pesquisador', 1, 1, true),
  ('p_faro', 'pesquisador', 2, 7, false),
  ('p_arremesso2', 'pesquisador', 2, 7, false),
  ('p_isca', 'pesquisador', 2, 1, true),
  ('p_faro2', 'pesquisador', 3, 8, false),
  ('p_coleta2', 'pesquisador', 3, 8, false),
  ('p_bola2', 'pesquisador', 3, 7, false),
  ('p_amuleto', 'pesquisador', 3, 1, true)
on conflict (id) do update set arvore = excluded.arvore, camada = excluded.camada,
  max_nivel = excluded.max_nivel, marco = excluded.marco;

-- Quanto o jogador ja fez da prova da camada.
create or replace function public._prova_de_profissao(p_user uuid, p_arvore text, p_camada int)
returns bigint language sql stable security definer set search_path = public as $$
  select case
    when p_camada = 3 then (
      select count(*) from public.player_contador
      where user_id = p_user and chave like 'prof\_dia:' || p_arvore || ':%'
        and valor >= case p_arvore when 'pesquisador' then 15 else 150 end)
    else coalesce((
      select valor from public.player_contador
      where user_id = p_user and chave = 'prof:' || p_arvore || ':'
        || case when p_arvore = 'mentor' then p_camada else 1 end), 0)
  end;
$$;
revoke all on function public._prova_de_profissao(uuid, text, int) from public, anon, authenticated;

create or replace function public._alvo_da_prova_de_profissao(p_arvore text, p_camada int)
returns bigint language sql immutable set search_path = public as $$
  select case p_arvore || p_camada
    when 'mentor1' then 300 when 'mentor2' then 40 when 'mentor3' then 7
    when 'criador1' then 1 when 'criador2' then 5 when 'criador3' then 7
    when 'pesquisador1' then 40 when 'pesquisador2' then 200 when 'pesquisador3' then 7
  end::bigint;
$$;
revoke all on function public._alvo_da_prova_de_profissao(text, int) from public, anon, authenticated;

create or replace function public.minhas_profissoes()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_hoje text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD');
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  return jsonb_build_object(
    'profissoes', (select profissoes from public.players where user_id = v_user),
    'provas', (
      select jsonb_object_agg(a, jsonb_build_array(
        public._prova_de_profissao(v_user, a, 1), public._prova_de_profissao(v_user, a, 2), public._prova_de_profissao(v_user, a, 3)))
      from unnest(array['mentor', 'criador', 'pesquisador']) a),
    'hoje', (
      select jsonb_object_agg(a, coalesce((select valor from public.player_contador
        where user_id = v_user and chave = 'prof_dia:' || a || ':' || v_hoje), 0))
      from unnest(array['mentor', 'criador', 'pesquisador']) a)
  );
end;
$$;
revoke all on function public.minhas_profissoes() from public, anon;
grant execute on function public.minhas_profissoes() to authenticated;

-- Compra UM nivel. O preco conta os pontos das tres arvores.
create or replace function public.aprender_talento(p_talento text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_c public.talento_catalogo;
  v_prof jsonb;
  v_t jsonb;
  v_nivel int;
  v_pontos int;
  v_preco bigint;
  v_da_arvore int;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  select * into v_c from public.talento_catalogo where id = p_talento;
  if v_c.id is null then raise exception 'Talento desconhecido.' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select profissoes into v_prof from public.players where user_id = v_user for update;
  if not found then raise exception 'jogador nao encontrado' using errcode = 'P0001'; end if;
  v_t := coalesce(v_prof->'talentos', '{}'::jsonb);
  v_nivel := coalesce((v_t->>p_talento)::int, 0);
  if v_nivel >= v_c.max_nivel then raise exception 'Talento ja esta no maximo.' using errcode = 'P0001'; end if;

  if v_c.camada > 1 and not exists (
    select 1 from public.talento_catalogo c
    where c.arvore = v_c.arvore and c.camada = v_c.camada - 1 and c.marco and v_t ? c.id
  ) then
    raise exception 'Libere o marco anterior primeiro.' using errcode = 'P0001';
  end if;
  if v_c.marco then
    if exists (
      select 1 from public.talento_catalogo c
      where c.arvore = v_c.arvore and c.camada = v_c.camada and not c.marco
        and coalesce((v_t->>c.id)::int, 0) < c.max_nivel
    ) then
      raise exception 'Complete os talentos desta etapa primeiro.' using errcode = 'P0001';
    end if;
    if public._prova_de_profissao(v_user, v_c.arvore, v_c.camada) < public._alvo_da_prova_de_profissao(v_c.arvore, v_c.camada) then
      raise exception 'Prova incompleta.' using errcode = 'P0001';
    end if;
  end if;

  select coalesce(sum(value::int), 0) into v_pontos from jsonb_each_text(v_t);
  v_preco := round(37 * power((v_pontos + 1)::numeric, 1.5))::bigint * 1000;

  v_t := v_t || jsonb_build_object(p_talento, v_nivel + 1);
  select coalesce(sum((v_t->>c.id)::int), 0) into v_da_arvore
    from public.talento_catalogo c where c.arvore = v_c.arvore and v_t ? c.id;
  v_prof := coalesce(v_prof, '{}'::jsonb) || jsonb_build_object(
    'talentos', v_t,
    'pago', coalesce(v_prof->'pago', '{}'::jsonb)
      || jsonb_build_object(v_c.arvore, coalesce((v_prof->'pago'->>v_c.arvore)::bigint, 0) + v_preco));
  if v_da_arvore >= (select sum(max_nivel) from public.talento_catalogo where arvore = v_c.arvore)
     and not coalesce(v_prof->'concluidas', '[]'::jsonb) ? v_c.arvore then
    v_prof := v_prof || jsonb_build_object('concluidas', coalesce(v_prof->'concluidas', '[]'::jsonb) || to_jsonb(v_c.arvore));
  end if;

  update public.players set gold = gold - v_preco, profissoes = v_prof
    where user_id = v_user and gold >= v_preco;
  if not found then raise exception 'Ouro insuficiente.' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'profissoes', v_prof);
end;
$$;
revoke all on function public.aprender_talento(text) from public, anon;
grant execute on function public.aprender_talento(text) to authenticated;

-- Devolve 70% do que foi pago de fato. Provas e "ja concluiu" ficam.
create or replace function public.resetar_profissao(p_arvore text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof jsonb;
  v_volta bigint;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  if p_arvore is null or p_arvore not in ('mentor', 'criador', 'pesquisador') then
    raise exception 'Profissao desconhecida.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select profissoes into v_prof from public.players where user_id = v_user for update;
  v_volta := floor(coalesce((v_prof->'pago'->>p_arvore)::numeric, 0) * 0.7)::bigint;
  if v_volta <= 0 then raise exception 'Nada para desfazer nesta profissao.' using errcode = 'P0001'; end if;

  v_prof := v_prof || jsonb_build_object(
    'talentos', coalesce((
      select jsonb_object_agg(t.key, t.value) from jsonb_each(v_prof->'talentos') t
      where not exists (select 1 from public.talento_catalogo c where c.id = t.key and c.arvore = p_arvore)), '{}'::jsonb),
    'pago', (v_prof->'pago') - p_arvore);
  v_prof := case p_arvore
    when 'mentor' then v_prof - 'aprendizes'
    when 'criador' then v_prof - 'natureza' - 'iv'
    else v_prof - 'isca' end;
  update public.players set
    gold = gold + v_volta, profissoes = v_prof,
    titulo = case when titulo like 'prof:' || p_arvore || ':%' then null else titulo end
    where user_id = v_user;
  return jsonb_build_object('ok', true, 'profissoes', v_prof, 'devolvido', v_volta);
end;
$$;
revoke all on function public.resetar_profissao(text) from public, anon;
grant execute on function public.resetar_profissao(text) to authenticated;

-- Escolhas dos talentos: aprendizes (lista de POKEs da equipe), natureza, iv, isca.
create or replace function public.configurar_profissao(p_chave text, p_valor jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof jsonb;
  v_t jsonb;
  v_texto text := case when jsonb_typeof(p_valor) = 'string' then p_valor #>> '{}' end;
  v_vagas int;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select profissoes into v_prof from public.players where user_id = v_user for update;
  v_t := coalesce(v_prof->'talentos', '{}'::jsonb);

  if p_chave = 'aprendizes' then
    if p_valor is null or jsonb_typeof(p_valor) <> 'array' then raise exception 'Escolha invalida.' using errcode = 'P0001'; end if;
    v_vagas := case when not v_t ? 'm_licao' then 0 when v_t ? 'm_turma' then 2 else 1 end;
    if jsonb_array_length(p_valor) > v_vagas then raise exception 'Sem vaga para outro aprendiz.' using errcode = 'P0001'; end if;
    if (select count(distinct x) from jsonb_array_elements_text(p_valor) x) <> jsonb_array_length(p_valor)
       or exists (select 1 from jsonb_array_elements_text(p_valor) x where not exists (
         select 1 from public.pokemon_instances i where i.user_id = v_user and i.id::text = x and i.location = 'team')) then
      raise exception 'O aprendiz precisa estar na equipe.' using errcode = 'P0001';
    end if;
  elsif p_chave = 'natureza' then
    if not v_t ? 'c_temperamento' or (v_texto is not null and v_texto not in (
      'hardy','lonely','brave','adamant','naughty','bold','docile','relaxed','impish','lax','timid','hasty','serious',
      'jolly','naive','modest','mild','quiet','bashful','rash','calm','gentle','sassy','careful','quirky')) then
      raise exception 'Escolha invalida.' using errcode = 'P0001';
    end if;
  elsif p_chave = 'iv' then
    if not v_t ? 'c_heranca' or (v_texto is not null and v_texto not in ('hp','atk_fis','atk_esp','def','def_esp','speed')) then
      raise exception 'Escolha invalida.' using errcode = 'P0001';
    end if;
  elsif p_chave = 'isca' then
    if not v_t ? 'p_isca' or (v_texto is not null and not exists (select 1 from public.species where id = v_texto)) then
      raise exception 'Escolha invalida.' using errcode = 'P0001';
    end if;
  else
    raise exception 'Escolha invalida.' using errcode = 'P0001';
  end if;

  v_prof := case
    when p_chave = 'aprendizes' then v_prof || jsonb_build_object('aprendizes', p_valor)
    when v_texto is null then v_prof - p_chave
    else v_prof || jsonb_build_object(p_chave, v_texto) end;
  update public.players set profissoes = v_prof where user_id = v_user;
  return jsonb_build_object('ok', true, 'profissoes', v_prof);
end;
$$;
revoke all on function public.configurar_profissao(text, jsonb) from public, anon;
grant execute on function public.configurar_profissao(text, jsonb) to authenticated;

-- Copia da vigente (20261205120000) com o ramo `prof:`.
create or replace function public.definir_titulo(p_conquista text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_id text := nullif(trim(coalesce(p_conquista, '')), '');
  v_tipo text;
  v_degrau int;
  v_categoria text;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  if v_id is not null and v_id like 'esp:%' then
    v_tipo := split_part(v_id, ':', 2);
    v_degrau := case when split_part(v_id, ':', 3) ~ '^[0-9]{1,2}$' then split_part(v_id, ':', 3)::int end;
    if v_degrau is null or v_degrau not in (3, 7, 10) or v_tipo not in (
      'NORMAL','FIRE','WATER','ELECTRIC','GRASS','ICE','FIGHTING','POISON',
      'GROUND','FLYING','PSYCHIC','BUG','ROCK','GHOST','DRAGON','DARK','STEEL','FAIRY'
    ) then
      raise exception 'Titulo desconhecido.' using errcode = 'P0001';
    end if;
    if not exists (
      select 1 from public.player_especialidades e
      where e.user_id = v_user_id and e.tipo = v_tipo and greatest(e.dano_nivel, e.defesa_nivel) >= v_degrau
    ) then
      raise exception 'Esse titulo ainda nao e seu.' using errcode = 'P0001';
    end if;
  elsif v_id is not null and v_id like 'prof:%' then
    -- Profissao (29/12/2026): vale enquanto o marco da camada estiver ativo.
    if not exists (
      select 1 from public.talento_catalogo c join public.players p on p.user_id = v_user_id
      where c.marco and v_id = 'prof:' || c.arvore || ':' || c.camada and (p.profissoes->'talentos') ? c.id
    ) then
      raise exception 'Esse titulo ainda nao e seu.' using errcode = 'P0001';
    end if;
  elsif v_id is not null and v_id like 'selo:%' then
    -- Selo de categoria (dez/2026): TODAS as Bronze/Prata/Ouro da categoria,
    -- secretas incluidas. Mesma conta da tela (src/data/titulos.ts).
    v_categoria := substr(v_id, 6);
    if not exists (select 1 from public.conquista_catalogo c
                   where c.categoria = v_categoria and c.nivel in ('bronze', 'prata', 'ouro')) then
      raise exception 'Titulo desconhecido.' using errcode = 'P0001';
    end if;
    if exists (
      select 1 from public.conquista_catalogo c
      where c.categoria = v_categoria and c.nivel in ('bronze', 'prata', 'ouro')
        and not exists (select 1 from public.player_conquistas pc
                        where pc.user_id = v_user_id and pc.conquista_id = c.id)
    ) then
      raise exception 'Esse titulo ainda nao e seu.' using errcode = 'P0001';
    end if;
  elsif v_id is not null and not exists (
    select 1 from public.player_conquistas pc
    join public.conquista_catalogo c on c.id = pc.conquista_id
    where pc.user_id = v_user_id and pc.conquista_id = v_id
      and c.nivel in ('ouro', 'impossivel', 'platina')
  ) then
    raise exception 'Esse titulo ainda nao e seu.' using errcode = 'P0001';
  end if;
  -- Mesmo lock das outras escritas em players (PH-67).
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));
  update public.players set titulo = v_id where user_id = v_user_id;
  if not found then raise exception 'jogador nao encontrado' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'titulo', v_id);
end;
$$;

-- Copia da vigente (20261226220000) com os talentos de Criador.
create or replace function public.chocar_ovo(p_ovo uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_ovo public.player_ovos;
  v_species public.species;
  v_sorteio numeric := random() * 100;
  v_rarity text;
  v_shiny boolean;
  v_nature text;
  v_trait text;
  v_traits text[];
  v_oculta text;
  v_iv int[];
  v_stats record;
  v_time int;
  v_local public.pokemon_location;
  v_id uuid;
  v_nome_treinador text;
  -- Talentos de Criador (29/12/2026).
  v_prof jsonb;
  v_t jsonb;
  v_iv_min int;
  v_hoje text := to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD');
  v_ordem text[] := array['hp','atk_fis','atk_esp','def','def_esp','speed'];
  v_i int;
  v_outro int;
begin
  if v_user is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  perform pg_advisory_xact_lock(hashtext(v_user::text));
  select * into v_ovo from public.player_ovos where id = p_ovo and user_id = v_user;
  if v_ovo.id is null then raise exception 'Ovo nao encontrado.' using errcode = 'P0001'; end if;
  if v_ovo.abates_restantes > 0 then
    raise exception 'O ovo ainda nao esta pronto (faltam % abates).', v_ovo.abates_restantes using errcode = 'P0001';
  end if;
  select * into v_species from public.species where id = v_ovo.species_id;
  if v_species.id is null then raise exception 'especie desconhecida' using errcode = 'P0001'; end if;
  select profissoes into v_prof from public.players where user_id = v_user for update;
  v_t := coalesce(v_prof->'talentos', '{}'::jsonb);
  -- Nobreza: encolher o que sobra ate 100 multiplica a chance de cada raridade para cima.
  v_sorteio := 100 - (100 - v_sorteio)
    / (1 + 0.05 * (coalesce((v_t->>'c_nobreza')::int, 0) + coalesce((v_t->>'c_nobreza2')::int, 0)));

  select q.chave into v_rarity from (
    select r.chave, sum(r.peso) over (order by r.ord rows between unbounded preceding and current row) as ate
    from (
      select * from (values
        ('comum', 1, 'comum', 60.0::numeric), ('comum', 2, 'incomum', 30.0), ('comum', 3, 'raro', 8.0),
        ('comum', 4, 'ultra', 1.6), ('comum', 5, 'legendary', 0.35), ('comum', 6, 'mythic', 0.05),
        ('incomum', 1, 'comum', 40.0), ('incomum', 2, 'incomum', 38.0), ('incomum', 3, 'raro', 17.0),
        ('incomum', 4, 'ultra', 4.0), ('incomum', 5, 'legendary', 0.85), ('incomum', 6, 'mythic', 0.15),
        ('raro', 1, 'comum', 20.0), ('raro', 2, 'incomum', 35.0), ('raro', 3, 'raro', 32.0),
        ('raro', 4, 'ultra', 10.0), ('raro', 5, 'legendary', 2.5), ('raro', 6, 'mythic', 0.5),
        ('ultra', 1, 'comum', 5.0), ('ultra', 2, 'incomum', 20.0), ('ultra', 3, 'raro', 40.0),
        ('ultra', 4, 'ultra', 27.0), ('ultra', 5, 'legendary', 6.5), ('ultra', 6, 'mythic', 1.5),
        ('legendary', 1, 'comum', 0.0), ('legendary', 2, 'incomum', 5.0), ('legendary', 3, 'raro', 30.0),
        ('legendary', 4, 'ultra', 40.0), ('legendary', 5, 'legendary', 20.0), ('legendary', 6, 'mythic', 5.0)
      ) as t(ovo, ord, chave, peso)
    ) r where r.ovo = v_ovo.raridade
  ) q where q.ate > v_sorteio order by q.ate limit 1;
  v_rarity := coalesce(v_rarity, 'comum');

  v_shiny := case when v_ovo.shiny then random() < 0.25 * (1 + 0.05 * (coalesce((v_t->>'c_sorte')::int, 0) + coalesce((v_t->>'c_sorte2')::int, 0)))
    else v_rarity in ('ultra', 'legendary', 'mythic') and random() < (coalesce(v_species.catch_rate, 45)::numeric / 255) * (1.0 / 8192) * 100
      * (1 + 0.05 * (coalesce((v_t->>'c_sorte')::int, 0) + coalesce((v_t->>'c_sorte2')::int, 0))) end;
  -- Ovo shiny mantem os 25% prometidos: quem sai shiny sobe para Ultra.
  if v_shiny and v_rarity not in ('ultra', 'legendary', 'mythic') then v_rarity := 'ultra'; end if;

  select t.n into v_nature from (values
    ('hardy'), ('lonely'), ('brave'), ('adamant'), ('naughty'),
    ('bold'), ('docile'), ('relaxed'), ('impish'), ('lax'),
    ('timid'), ('hasty'), ('serious'), ('jolly'), ('naive'),
    ('modest'), ('mild'), ('quiet'), ('bashful'), ('rash'),
    ('calm'), ('gentle'), ('sassy'), ('careful'), ('quirky')
  ) as t(n) order by random() limit 1;
  if coalesce((v_t->>'c_temperamento')::int, 0) > 0 then v_nature := coalesce(v_prof->>'natureza', v_nature); end if;

  select c.traits, c.trait_oculta into v_traits, v_oculta
    from public.ovo_catalogo c where c.base_id = v_ovo.species_id limit 1;
  v_trait := case
    when v_oculta is not null and (random() < 0.05 + 0.03 * coalesce((v_t->>'c_oculta')::int, 0) or coalesce(array_length(v_traits, 1), 0) = 0) then v_oculta
    when coalesce(array_length(v_traits, 1), 0) > 0 then v_traits[1 + floor(random() * array_length(v_traits, 1))::int]
    else null end;

  v_iv_min := 15 + coalesce((v_t->>'c_linhagem')::int, 0);
  select array_agg(v_iv_min + floor(random() * (32 - v_iv_min))::int) into v_iv from generate_series(1, 6);
  v_i := case when coalesce((v_t->>'c_heranca')::int, 0) > 0 then array_position(v_ordem, v_prof->>'iv') end;
  if v_i is not null then v_iv[v_i] := 31; end if;
  -- Linhagem pura: o primeiro ovo do dia nasce com mais tres IVs no maximo.
  if coalesce((v_t->>'c_pura')::int, 0) > 0 and v_prof->>'pura_dia' is distinct from v_hoje then
    for v_outro in select g from generate_series(1, 6) g
      where g is distinct from v_i order by random() limit 3 loop
      v_iv[v_outro] := 31;
    end loop;
    update public.players set profissoes = jsonb_set(profissoes, '{pura_dia}', to_jsonb(v_hoje)) where user_id = v_user;
  end if;
  -- Prova de Criador: so conta depois do primeiro ponto na arvore.
  if exists (select 1 from jsonb_object_keys(v_t) k where k like 'c\_%') then
    insert into public.player_contador (user_id, chave, valor) values (v_user, 'prof:criador:1', 1)
      on conflict (user_id, chave) do update set valor = public.player_contador.valor + 1;
  end if;
  select * into v_stats from public._calcular_stats(v_species, 1,
    v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6], v_rarity, v_shiny, v_nature);

  select count(*) into v_time from public.pokemon_instances where user_id = v_user and location = 'team';
  v_local := case when v_ovo.na_equipe and v_time < 6 then 'team'::public.pokemon_location else 'bag'::public.pokemon_location end;
  select trainer_name into v_nome_treinador from public.players where user_id = v_user;

  delete from public.player_ovos where id = p_ovo;
  insert into public.pokemon_instances (
    user_id, species_id, location, team_slot, level, exp, hp, is_shiny, rarity, locked,
    iv_hp, iv_atk_fis, iv_atk_esp, iv_def, iv_def_esp, iv_speed,
    stat_hp, stat_atk_fis, stat_atk_esp, stat_def, stat_def_esp, stat_speed,
    unlocked_abilities, original_trainer, origem, nature, trait, vinculado
  ) values (
    v_user, v_species.id, v_local, case when v_local = 'team' then v_time else null end,
    1, 0, v_stats.stat_hp, v_shiny, v_rarity::public.rarity_tier, false,
    v_iv[1], v_iv[2], v_iv[3], v_iv[4], v_iv[5], v_iv[6],
    v_stats.stat_hp, v_stats.stat_atk_fis, v_stats.stat_atk_esp, v_stats.stat_def, v_stats.stat_def_esp, v_stats.stat_speed,
    (select coalesce(array_agg(move_id), '{}') from public.species_moves where species_id = v_species.id and level_req <= 1),
    v_nome_treinador, 'ovo', v_nature, v_trait, v_ovo.vinculado
  ) returning id into v_id;

  return jsonb_build_object(
    'ok', true, 'pokeId', v_id, 'speciesId', v_species.id, 'rarity', v_rarity, 'isShiny', v_shiny,
    'local', v_local::text, 'nature', v_nature, 'trait', v_trait,
    'mensagem', format('%s nasceu!', v_species.name)
  );
end;
$$;

notify pgrst, 'reload schema';
commit;
