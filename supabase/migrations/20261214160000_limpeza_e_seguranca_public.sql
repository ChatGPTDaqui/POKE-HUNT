-- 14/12/2026: auditoria do Supabase, item 5 (limpeza) + advisors.

-- 1) SEGURANCA: funcoes internas SECURITY DEFINER que qualquer jogador logado
--    podia chamar direto via /rest/v1/rpc. Ex.: `_executar_troca` executava
--    uma troca sem passar por `confirmar_troca`. Todas so sao chamadas por
--    outras funcoes SECURITY DEFINER (que rodam como dono), entao revogar o
--    acesso direto nao muda nenhum fluxo do jogo.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in (
       '_devolver_oferta', '_executar_troca', '_mesa_aberta_minha', '_recompensa_do_hall_da_fama',
       'pvp_garantir_presets', 'pvp_garantir_rank', 'pvp_snapshot_pokemon')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- 2) DESEMPENHO: indice para toda chave estrangeira sem indice (advisor
--    unindexed_foreign_keys). Sem ele, apagar/atualizar a linha referenciada
--    varre a tabela que referencia inteira.
do $$
declare r record; v_nome text;
begin
  for r in
    select c.conrelid::regclass tabela, c.conname, string_agg(quote_ident(a.attname), ',' order by k.ord) colunas,
           array_agg(a.attnum order by k.ord) nums
      from pg_constraint c
      join pg_namespace n on n.oid = c.connamespace
      cross join lateral unnest(c.conkey) with ordinality k(attnum, ord)
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.attnum
     where c.contype = 'f' and n.nspname = 'public'
     group by c.conrelid, c.conname
  loop
    if not exists (
      select 1 from pg_index i where i.indrelid = r.tabela
         and (i.indkey::int2[])[0:array_length(r.nums, 1) - 1] = r.nums::int2[]
    ) then
      v_nome := left(r.conname, 55) || '_idx';
      execute format('create index if not exists %I on %s (%s)', v_nome, r.tabela, r.colunas);
    end if;
  end loop;
end $$;

-- 3) DESEMPENHO: uma politica SELECT por tabela em vez de duas (advisor
--    multiple_permissive_policies). Cada politica permissiva roda em toda
--    leitura; juntar com OR da o mesmo acesso com uma avaliacao so.
do $$
declare r record;
begin
  for r in
    select tablename, string_agg('(' || qual || ')', ' or ' order by policyname) qual_unida,
           array_agg(policyname) nomes
      from pg_policies
     where schemaname = 'public' and cmd = 'SELECT' and permissive = 'PERMISSIVE'
       and roles = '{authenticated}' and qual is not null
     group by tablename having count(*) > 1
  loop
    for i in 1 .. array_length(r.nomes, 1) loop
      execute format('drop policy %I on public.%I', r.nomes[i], r.tablename);
    end loop;
    execute format('create policy %I on public.%I for select to authenticated using (%s)',
                   'leitura (unificada)', r.tablename, r.qual_unida);
  end loop;
end $$;
