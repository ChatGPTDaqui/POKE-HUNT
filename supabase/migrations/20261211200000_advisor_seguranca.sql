-- Advisor do Supabase: fixa search_path das funções puras e tira o acesso anônimo das RPCs
-- que exigem login. Cobre os schemas public e dev (mesmo projeto). Idempotente.
-- Mantidas para anon: nome_de_treinador_disponivel (cadastro), is_admin, tem_outra_sessao_de_auth_ativa
-- e registrar_evento_auditoria (relatório de erro antes do login).

alter function public.faixa_de_iv(integer) set search_path = '';
alter function public._troca_teto_por_lado() set search_path = '';
alter function public.pvp_proximo_reset(timestamptz) set search_path = '';
alter function public._dia_do_diario() set search_path = '';
alter function dev.faixa_de_iv(integer) set search_path = '';
alter function dev._troca_teto_por_lado() set search_path = '';
alter function dev.pvp_proximo_reset(timestamptz) set search_path = '';
alter function dev._dia_do_diario() set search_path = '';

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
    execute format('revoke execute on function %s from anon', r.fn);
  end loop;
end $$;
