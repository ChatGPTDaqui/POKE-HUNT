-- 12/12/2026: o passo "Evolua um POKE" recusava evolução LINEAR (Zubat→Golbat).
-- `species_evolution_options` só guarda as evoluções RAMIFICADAS (20 linhas);
-- as lineares moram em `species.evolves_to`. O cliente conta por estágio e
-- mostrava "Coletar"; o servidor respondia "Passo ainda nao cumprido".
do $$
declare s text; def text; novo text; velho text;
begin
  foreach s in array array['public','dev'] loop
    if to_regprocedure(s || '.reivindicar_passo(text)') is null then continue; end if;
    def := pg_get_functiondef((s || '.reivindicar_passo(text)')::regprocedure);
    velho := 'exists (select 1 from ' || s || '.species_evolution_options o where o.evolves_to = pi.species_id)';
    novo := replace(def, velho,
      '(' || velho || ' or exists (select 1 from ' || s || '.species sp where sp.evolves_to = pi.species_id))');
    if novo = def then raise exception 'passo de evolucao de %.reivindicar_passo nao foi alterado', s; end if;
    execute novo;
  end loop;
end $$;
