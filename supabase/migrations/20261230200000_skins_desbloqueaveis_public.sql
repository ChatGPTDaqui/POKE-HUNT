-- Skins das Profissoes (30/12/2026): marcos de 60% e 100% de cada arvore. Valem
-- como os titulos: enquanto o marco estiver ativo. O reset da arvore tira a skin.
begin;

create or replace function public.definir_skin_treinador(p_skin text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_skin text := nullif(trim(coalesce(p_skin, '')), '');
  v_conquista text;
  v_marco text;
begin
  if v_user_id is null then raise exception 'nao autenticado' using errcode = '28000'; end if;
  if v_skin is not null and v_skin !~ '^[a-z0-9-]{1,32}$' then
    raise exception 'Skin invalida.' using errcode = 'P0001';
  end if;
  v_conquista := case v_skin
    when 'brock' then 'primeira_insignia'
    when 'misty' then 'psyduck_nunca_evolui'
    when 'carvalho' then 'assistente_do_professor'
    when 'jessie' then 'decolando_de_novo'
    when 'lance' then 'campeao'
    when 'cynthia' then 'mestre_pokemon'
    when 'blue' then 'time_do_blue'
    when 'giovanni' then 'liga_elite_completa'
    when 'agatha' then 'elite_four_de_kanto'
    when 'blaine' then 'fosseis_vivos'
    when 'steven' then 'pedras_do_steven'
    when 'wallace' then 'feebas_bela'
    when 'maxie' then 'cacador_de_tempestades'
    when 'ash' then 'pikachu_na_cabeca'
    when 'james' then 'decolando_de_novo'
    when 'recruta-rocket' then 'cem_milhoes'
    when 'recruta-rocket-f' then 'dez_mil_capturas'
    when 'archer' then 'terror_dos_guardioes'
    when 'ariana' then 'divisao_ouro'
    when 'leaf' then 'pokedex_de_kanto'
    when 'ethan' then 'pokedex_de_johto'
    when 'lyra' then 'nove_iniciais'
    when 'silver' then 'cem_vitorias_pvp'
    when 'serena' then 'eeveelucao'
    when 'n' then 'versatil'
    when 'sabrina' then 'cinco_perfeitos'
    when 'erika' then 'colecionador'
    when 'koga' then 'scyther_ferido'
    when 'bruno' then 'bruno_e_o_onix'
    when 'lorelei' then 'insignia_sea_ruby'
    when 'whitney' then 'tudo_cor_de_rosa'
    when 'morty' then 'oculto_e_brilhante'
    when 'clair' then 'dragonite_invicto'
    else null
  end;
  if v_conquista is not null and not exists (
    select 1 from public.player_conquistas c
    where c.user_id = v_user_id and c.conquista_id = v_conquista
  ) then
    raise exception 'Skin ainda nao desbloqueada.' using errcode = 'P0001';
  end if;
  -- Profissao: vale enquanto o talento de marco estiver ativo.
  v_marco := case v_skin
    when 'mentor-60' then 'm_olhar'
    when 'mentor-100' then 'm_turma'
    when 'criador-60' then 'c_heranca'
    when 'criador-100' then 'c_pura'
    when 'pesquisador-60' then 'p_isca'
    when 'pesquisador-100' then 'p_amuleto'
    else null
  end;
  if v_marco is not null and not exists (
    select 1 from public.players p where p.user_id = v_user_id and (p.profissoes->'talentos') ? v_marco
  ) then
    raise exception 'Skin ainda nao desbloqueada.' using errcode = 'P0001';
  end if;
  -- PH-67: serializa contra o flush e as outras escritas em players do mesmo
  -- usuario; o trigger de updated_at faz o flush em voo recusar e reler.
  perform pg_advisory_xact_lock(hashtext(v_user_id::text));
  update public.players set skin_treinador = v_skin where user_id = v_user_id;
  if not found then raise exception 'jogador nao encontrado' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true, 'skin', v_skin);
end;
$$;

revoke all on function public.definir_skin_treinador(text) from public;
grant execute on function public.definir_skin_treinador(text) to authenticated;

-- O id ja passava pela RPC antes desta regra: quem gravou sem o marco volta ao padrao.
update public.players p
set skin_treinador = null
where p.skin_treinador in ('mentor-60', 'mentor-100', 'criador-60', 'criador-100', 'pesquisador-60', 'pesquisador-100')
  and not exists (select 1 from public.pvp_bots b where b.user_id = p.user_id)
  and not ((p.profissoes->'talentos') ? (case p.skin_treinador
    when 'mentor-60' then 'm_olhar'
    when 'mentor-100' then 'm_turma'
    when 'criador-60' then 'c_heranca'
    when 'criador-100' then 'c_pura'
    when 'pesquisador-60' then 'p_isca'
    when 'pesquisador-100' then 'p_amuleto'
  end));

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
    titulo = case when titulo like 'prof:' || p_arvore || ':%' then null else titulo end,
    skin_treinador = case when skin_treinador like p_arvore || '-%' then null else skin_treinador end
    where user_id = v_user;
  return jsonb_build_object('ok', true, 'profissoes', v_prof, 'devolvido', v_volta);
end;
$$;
revoke all on function public.resetar_profissao(text) from public, anon;
grant execute on function public.resetar_profissao(text) to authenticated;

commit;
