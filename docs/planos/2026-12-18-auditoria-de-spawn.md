# Auditoria de spawn e decisões de 18/12/2026

## Onde a chance nasce

1. `scripts/gerar-elenco-por-estagio.mjs` grava a fatia de cada **linha evolutiva** por sub-bioma e estágio (`src/data/generated/elencoPorEstagio.generated.ts`).
2. `salaSystem.ts#pesosDaSala` reparte a fatia entre as formas que cabem na janela de níveis da sala.
3. `huntSpawnOverrides.ts#aparaOTeto` limita qualquer espécie a 35% da sala.

O peso de raridade por espécie (`SPAWN_WEIGHT_BY_SPECIES`: 30/20/10/5/1) não entrava em nenhum dos três passos.

## O problema

Quando só a forma final cabia na janela, ela herdava a fatia da linha inteira: Golem aparecia tanto quanto Geodude. Um terço dos pares de espécies da mesma sala tinha o mais raro aparecendo mais.

## A regra

A fatia da forma passa a ser multiplicada por `(peso / 30) ^ 0,5` (`fatorDeRaridade`), com no máximo 5,5:1 entre muito comum e muito raro. Salas especiais ficam de fora: lá o elenco raro é o prêmio. Cliente e Edge usam a mesma função.

## Medição (`node scripts/harness/folha-de-spawn.mjs`, 4.675 salas)

| | Antes | Expoente 0,5 (adotado) | Expoente 1 |
|---|---|---|---|
| Muito comum | 14,9% | 19,4% | 22,9% |
| Comum | 14,2% | 19,7% | 23,3% |
| Incomum | 21,2% | 23,3% | 24,0% |
| Raro | 30,2% | 27,9% | 25,0% |
| Muito raro | 19,5% | 9,6% | 4,8% |
| Salas lideradas por muito raro | 1.058 | 222 | 110 |
| Pares com a raridade invertida | 34,5% | 25,3% | 18,8% |
| Espécies com melhor caso abaixo de 1% | 7 | 16 | 20 |

O expoente 1 limpa mais a ordem, mas leva mais espécies a menos de 1% no melhor lugar e mais salas ao teto. O raro continua alto nos estágios finais porque lá quase só cabem formas finais.

## Outras decisões do mesmo dia

- **Chefe com o dobro dos atributos**: Guardião, Lord e lendários das hunts BOSS. O Campeão Lance ficou fora, porque é o portão de progressão. A luta do chefe dura cerca do dobro (bancada `scripts/harness/forca-do-chefe-e-passo.mjs`).
- **Velocidade apressa o passo**: `1 + 0,6 × v / (v + 200)`, só na caçada. Satura para não atravessar o mapa num quadro. O ganho de farm medido ficou entre 0 e 3%.
- **Recarga**: cada golpe mostra só a própria; o turno tem um relógio separado.
- **Pedras**: o id `stone_<tipo>` não muda. Só nome, ícone e, em nove caminhos, a pedra cobrada (`src/data/pedraDoCaminho.ts`).
