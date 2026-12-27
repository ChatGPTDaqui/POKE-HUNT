# Retorno de jogadores parados (aprovado em 26/12/2026)

Contato por e-mail manual, pelo Gmail do jogo, com cada lote aprovado pelo dono. Sem automação.

## Faixas
| Faixa | Quem | Presente |
|---|---|---|
| 1d | 24 a 72 h parado e só jogou no dia do cadastro | não |
| 7d | 7 a 29 dias parado | sim |
| 30d | 30 a 120 dias parado | sim |

Cada conta recebe cada faixa uma vez. Depois da 30d, nada mais. Fora da lista: bots, contas
de teste, admins e quem respondeu SAIR.

## Presente: bônus de EXP
- EXP ×1,5 (POKE e treinador) por 25 h a partir do clique em "Ativar", na tela de retorno.
- O convite vale 30 dias. No máximo uma ativação a cada 60 dias.
- Como o Impulso de Novato, não vale no farm offline nem em janela longa de aba oculta.
- Vive em `players.bonus_exp_ate`; só a RPC `ativar_bonus_retorno` escreve. Cliente e servidor
  leem a mesma coluna (`multiplicadorDoRetorno`).

Difere do desenho inicial (presente no correio): o botão evita que as 25 h corram sem o jogador.

## Tela de retorno
No "Bem-vindo de volta": botão do bônus quando houver convite e até 3 títulos das notas de
versão desde a última visita. Sem baú, a tela abre só com isso.

## Envio
`scripts/retorno/retorno.mjs`: `lista` (mostra quem e o texto), `registrar` (depois do envio)
e `sair`. Os endereços não vão para arquivo do repositório.

## Privacidade
A política passa a citar e-mails sobre a conta e o jogo, com saída por resposta SAIR.

## Medição
`retorno_contatos` guarda faixa e data: retorno em 72 h e volta em outro dia. Volume pequeno,
resultado indicativo.
