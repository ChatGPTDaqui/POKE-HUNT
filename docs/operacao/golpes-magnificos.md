# Como fazer um golpe magnífico

Método usado nos 35 da primeira leva (9.60, aprovados pelo dono em 25/12/2026). Vale para qualquer golpe novo nesse padrão.
Lista e conceitos da primeira leva: [plano de 24/12/2026](../planos/2026-12-24-golpes-magnificos.md).

## 1. A ideia vem antes do efeito

Leia o que o golpe **é** e responda em uma linha, com substantivo e verbo: "um pequeno sol se abre como flor e solta luz do dia". Se a linha serve para outro golpe, ainda não é a ideia.

O Solar Beam é a referência de gosto do dono. O que ele tem, e os outros devem ter:

1. **Um objeto que se reconhece parado** (a flor-sol), e não só partículas da cor do tipo.
2. **Transformação em etapas**: junta, abre, dispara, floresce no alvo.
3. **Camadas de cor**: contorno escuro, dois tons médios, núcleo quase branco, luz somada por cima.
4. **Um resto com história**: os brotos que ficam no chão contam o que passou ali.

Cada golpe tem **uma coisa que só ele tem**. Antes de desenhar, compare com as fichas prontas do mesmo tipo.

Arte sempre original: só a ideia é lida fora. Nada de quadro, sprite ou coreografia oficial, nem criatura ou personagem desenhado no efeito.

## 2. Os cinco momentos

| Momento | O que acontece | Campo no código |
|---|---|---|
| Antecipação | O campo escurece e a energia aparece em quem usa | `palco.antecipa`, `antecipaLuz`, `cena(ms < 0)` |
| Disparo | Um gesto só, legível em 100 ms | `desenhar` |
| Impacto | Clarão curto, onda, agulhas, tremor, no instante do dano | `luz`, `cena` |
| Rastro | A marca que diz o tamanho da força, embaixo dos corpos | `palco.chao`, `chaoLuz` |
| Dissipação | Abre a visão do alvo até sumir | `cauda` |

## 3. Limites

- **Só visual.** `impactos` igual a `impactosDosGolpes.generated.ts`; a duração dos feixes também não muda. Tempo extra vai em `cauda`.
- `duracao + cauda` até 2600 ms; chão até 2700 ms.
- No máximo cerca de 250 ms de branco sobre o alvo, e nada opaco parado sobre os POKEs depois de uns 900 ms do último impacto.
- `desenhar`, `antecipa` e `chao`: cor chapada, toda cor na `pele` (`acento` para as extras). Degradê e transparência só nas camadas de luz.
- Função pura do tempo. Todo `sortear(rng, n)` no topo, antes de qualquer `if`.
- Potência fracionária de número que pode ficar negativo vira `NaN`: use `Math.max(0, …)`.
- Com movimento reduzido somem antecipação, tremor e clarão; o golpe precisa ser entendido sem eles.
- Nenhuma placa de texto no campo.

## 4. Passo a passo

1. Ficha (conceito, paleta, o que só ele tem) no plano da leva e em `src/dev/fichasDosGolpes.ts`, com o POKE que usa o golpe na vitrine. Se o alvo da vitrine for imune, troque em `ALVO` (`src/dev/vitrineDosGolpes.ts`).
2. Escrever na família em `src/render/vfx/magnificos/`, com as peças de `kit.ts` (clarão, onda, pilar, fachos, faíscas, feixe, descarga, nuvem, estouro, detritos, cristal, fita, agulhas, rachaduras, mancha, cratera, poeira, vala). Peça que servir a mais de um golpe entra no kit. Família nova entra em `index.ts`.
3. Atualizar a contagem em `magnificos.test.ts`, que cobra ficha, impactos, vida, pureza, cores e cena limpa no fim.
4. Folha de quadros: `node scripts/harness/capturar-golpe.mjs <golpe>`, com `--cena campo --tela 390x620` e `--reduzido`. Olhar quadro a quadro e corrigir até passar na lista abaixo.
5. Custo: `--medir` no build antigo e no novo, na mesma máquina e sem outra carga, em 390 px. O build antigo precisa ter a ficha do golpe: sem ela a vitrine monta outra cena e a conta sai errada. Tire só a coreografia de `MAGNIFICOS` em `registro.ts`.
6. Nota de versão em português, inglês e espanhol; PR em `dev`; o dono assiste em `/vitrine-golpes`; produção só com pedido dele.

## 5. Lista de revisão da folha

- Tapando o nome, dá para saber qual golpe é?
- O momento do dano é o quadro mais forte?
- Algo virou outra coisa sem querer? (os anéis do Skull Bash pareciam mangueira e viraram placas)
- O movimento se lê nas quatro direções? (no Wood Hammer, atacando para cima, a árvore em pé e a caída eram iguais)
- Mancha de chão com beira orgânica, sem bico nas laterais?
- Dá para ler barra de vida, número de dano e os dois POKEs?
- Na caçada, quem usou já saiu andando? O que nasce preso a esse POKE (asas, gema, mola) precisa sumir até uns 750 ms, senão fica solto no ar.
- Peça grande de antecipação tapa o nome de quem usa? Leve para o lado de baixo.
- No celular, a parte importante cabe em 156 unidades de largura?

## 6. O que pesa

Carimbar área vazia custa tanto quanto pintar. Margem justa, chão pequeno em golpe de alvo único e poucas camadas de luz grandes. O recorte na janela, a caixa pintada e o revezamento de camadas no celular já são automáticos. Baixar para 20 passos por segundo foi testado e não compensa.
