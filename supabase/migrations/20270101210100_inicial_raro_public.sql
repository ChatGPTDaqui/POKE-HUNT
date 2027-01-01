-- 01/01/2027: o inicial do jogador novo vem Raro (era Comum). Pedido do dono.
-- Vale para os dois caminhos de conta nova: `escolher_starter` e `concluir_demo`
-- (so o inicial; as capturas da demo seguem Comuns). Quem ja tem inicial nao muda.
--
-- Troca a raridade na definicao VIVA das funcoes, e nao numa copia, para nao
-- desfazer nada do que elas ganharam depois. Cada uma tem de ter exatamente os
-- dois pontos do inicial (status e linha gravada); senao a migration para aqui.
do $troca$
declare
  c_status constant text := '((?:23,\s*){5}23,\s*)''comum''';
  c_linha constant text := '(false,\s*)''comum''(,\s*false,\s*23,)';
  v_funcao regprocedure;
  v_sql text;
begin
  foreach v_funcao in array array[
    'public.escolher_starter(text)'::regprocedure, 'public.concluir_demo(jsonb)'::regprocedure
  ] loop
    v_sql := pg_get_functiondef(v_funcao);
    if (select count(*) from regexp_matches(v_sql, c_status, 'g')) <> 1
       or (select count(*) from regexp_matches(v_sql, c_linha, 'g')) <> 1 then
      raise exception 'inicial Raro: % mudou de forma, revise a migration', v_funcao;
    end if;
    v_sql := regexp_replace(v_sql, c_status, '\1''raro''');
    v_sql := regexp_replace(v_sql, c_linha, '\1''raro''\2');
    execute v_sql;
  end loop;
end $troca$;
