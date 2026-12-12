-- 12/12/2026: "Cumpra um contrato" (primeira_missao) sai dos Primeiros Passos,
-- difícil demais para o começo. Só a ORDEM muda, nas duas RPCs: sem o id em
-- v_ordem o passo vira desconhecido e o seguinte passa a exigir o anterior.
-- primeirosPassos.test.ts lê a ordem nova DESTE arquivo.
do $$
declare s text; def text; novo text;
begin
  foreach s in array array['public','dev'] loop
    if to_regprocedure(s || '.reivindicar_passo(text)') is null then continue; end if;
    def := pg_get_functiondef((s || '.reivindicar_passo(text)')::regprocedure);
    novo := regexp_replace(def, 'v_ordem text\[\] := array\[[^\]]*\];',
      $o$v_ordem text[] := array['primeiros_abates', 'nivel_5', 'primeira_captura', 'equipe_de_dois', 'primeiro_lord', 'primeira_especialidade', 'estagio_2', 'primeira_evolucao', 'treinador_10', 'tres_biomas'];$o$);
    if novo = def then raise exception 'ordem de %.reivindicar_passo nao foi alterada', s; end if;
    execute novo;
  end loop;
end $$;
