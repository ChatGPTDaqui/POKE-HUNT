# Efeitos legíveis

Pedido do dono (24/12/2026): melhorar a qualidade dos buffs, debuffs e status e fazer o
jogador entender o que acontece no campo e de onde vem. Substitui a direção visual de
[2026-12-22](2026-12-22-efeitos-persistentes.md), de que o dono não gostou.

## O que a auditoria achou

- Ataque em alta parecia queimadura; atributo em baixa não se lia.
- Ícones em órbita passavam metade do tempo atrás do corpo.
- Com vários efeitos, o desenho enterrava o POKE.
- Nada dizia quem causou, com que golpe nem quanto faltava. O mesmo atributo era
  anunciado por três avisos ao mesmo tempo.
- Dano de veneno, recuo ou semente era um número sem causa.

## Decisão: três perguntas, três lugares

1. **O que acabou de acontecer?** Sinal voa de quem usou até quem recebeu (340 ms), setas
   correm dentro do corpo e um símbolo nos pés, sem texto nem fundo, mostra o que mudou (1,5 s).
2. **O que está valendo?** Contorno e setas no corpo, condição desenhada, letras sob a
   barra de HP e coluna fixa de ícones com barra de prazo, no lado de fora da luta.
3. **O que liga os dois?** Raiz de Leech Seed e linha de mira garantida, no chão.

Mantidos: letras para atributo e condição (PH-493), escudos e desenhos do campo.
Bom e ruim se separam também sem cor: forma da ficha e sentido da seta.

## Limites

- A simulação não sabe da camada; o motor só passou a informar `causas` no número de dano.
- Origem que não dá para afirmar fica em branco: não se culpa o POKE errado.
- Sem placa de texto no campo: o dono achou poluição. Nome, golpe, autor e prazo abrem
  ao passar a seta no símbolo; no POKE, HP total, tipo e total base. No celular, toque.
- Símbolo só para o POKE do jogador e o alvo dele, no máximo duas por POKE.
- Movimento reduzido: sem voo, anel, pulso ou setas correndo; o símbolo aparece parado.
- Custo medido no Brave: quadro de 1,0 ms sem efeito e 1,6 ms com todos (mediana).

## Bancadas

`scripts/harness/efeitos-no-campo.html?lado=1` (botões de golpe),
`scripts/harness/efeitos-persistentes.html` e `lab-duelo.html` ("Buffs e condições").
