-- Continuação de 20261211200000: parte das funções SECURITY DEFINER tinha EXECUTE herdado de PUBLIC,
-- que o revoke de anon não alcança. Revoga de PUBLIC e garante authenticated explícito. Cobre public. e dev.
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as fn
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'dev')
      and p.prosecdef
      and p.proname not in ('nome_de_treinador_disponivel', 'is_admin',
                            'tem_outra_sessao_de_auth_ativa', 'registrar_evento_auditoria')
      and has_function_privilege('anon', p.oid, 'execute')
  loop
    execute format('grant execute on function %s to authenticated, service_role', r.fn);
    execute format('revoke execute on function %s from public, anon', r.fn);
  end loop;
end $$;
