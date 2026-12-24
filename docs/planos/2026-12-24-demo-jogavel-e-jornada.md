# Demo jogável e Jornada do Novato (24/12/2026)

## Problema

A maior perda era antes do primeiro clique no jogo: o botão "Jogar" caía num cadastro,
e quem passava dele encontrava nove tarefas soltas sem noção de avanço.

## Decisões

- **Jogar primeiro, conta depois.** O site e a página inicial abrem `/demo`: laboratório do
  Prof. Carvalho (visual, foto, inicial), Hospital, Rota 46, Bot, Loja, rival, enfermeira, cadastro.
- **É o jogo de verdade.** `lib/modoDemo.ts` desliga o servidor e o motor roda local. O passo termina
  por estado do jogo, nunca por clique no tutorial (`features/demo/roteiro.ts`).
- **A fala só avança depois de terminar de digitar.** Segurar acelera, nunca pula.
- **O servidor não confia na demo.** `concluir_demo` recorta o que recebe: POKE Lv 5 a 10, treinador até
  o Lv 8, até 4 capturas da rota no Lv 1, uma vez por conta e só em conta sem POKE.
- **Impulso de Novato.** EXP em caçada ativa ×8 até o Lv 10 do treinador, ×6 até o 20, ×3 até o 25, ×2 até
  o 30. O baú offline não usa.
- **Jornada em 5 capítulos.** 18 objetivos, coleta fora de ordem (`reivindicar_objetivo`).

## Medir

`select * from public.demo_funil order by dia, total desc` mostra quantos visitantes chegaram a cada passo.
O contador é anônimo e conta cada passo uma vez por navegador.
