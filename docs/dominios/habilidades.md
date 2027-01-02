# Habilidades

Fontes: src/data/natures.ts, traits.ts, characteristics.ts e motor de combate.
Ability no código significa golpe; a habilidade passiva é Trait. Preserve essa distinção.
Natureza e Trait são persistidos; Característica é derivada dos IVs.
Confira computeStatsAtLevel e os sistemas que aplicam Trait antes de ajustar comportamento.
Não confunda catálogo de habilidade com prova de que toda mecânica esteja implementada.

## Leva de 12/2026: nada sem efeito

Desde a 9.44 as 36 Traits de `MOTIVO_SEM_EFEITO` e 59 golpes inertes agem, relidos pro
jogo (1 POKE contra N, PP como recarga, loot por abate). Splash segue inerte de propósito;
Guillotine/Sheer Cold seguem implementados e desligados como Horn Drill/Fissure.
- Efeitos com prazo: `engine/systems/efeitosTemporarios.ts` (entidade e `world.campo`).
- Cópia (Transform/Imposter/Mimic) e troca de item (Trick) ficam na entidade, nunca em
  `poke`: o `poke` do jogador é o objeto da equipe e vai ao save.
- Loot/captura/spawn: `data/traitsDeHunt.ts`. Desde a 9.78 valem da equipe inteira (ativo e reserva
  viva), sem acumular repetidas; prova em `engine/habilidadesDaEquipe.test.ts`. Habilidade que dá
  bônus entra também em `data/bonusAtivos.ts`, que alimenta o botão Bônus. Banco da equipe: `world.banco`, preenchido pela simulação.
- Berries comem uma vez por luta e não saem do save (`EfeitoSeguravel.berry`).
- Prova: `levaDeHabilidadesEGolpes.test.ts` e `itensSeguraveis.test.ts`.

## Consulta detalhada

- [Por que "Trait" e não "Ability" no código](../arquivo/2026-09-08/docs/14-habilidades.md#por-que-trait-e-não-ability-no-código)
- [Natureza](../arquivo/2026-09-08/docs/14-habilidades.md#natureza)
- [Habilidade](../arquivo/2026-09-08/docs/14-habilidades.md#habilidade)
- [Característica](../arquivo/2026-09-08/docs/14-habilidades.md#característica)
- [O que ficou de fora, e por quê](../arquivo/2026-09-08/docs/14-habilidades.md#o-que-ficou-de-fora-e-por-quê)
- [Testes que guardam isto](../arquivo/2026-09-08/docs/14-habilidades.md#testes-que-guardam-isto)

As referências detalhadas preservam o texto anterior à reorganização. Leia somente a seção
necessária; datas, medições, comandos operacionais e pendências antigas exigem confirmação
no código/Jira. Regras de execução vêm exclusivamente do [processo](../PROCESSO.md).
