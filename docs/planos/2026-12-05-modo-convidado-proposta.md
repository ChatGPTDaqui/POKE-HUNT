# Jogar como convidado — proposta (P2 do FTUE)

05/12/2026. Item 9 de [primeira experiência](2026-12-05-primeira-experiencia-ftue.md).
Status: **proposta**. Não foi implementada, porque mexe em Auth, RLS e Edge e liga uma
opção de segurança no painel.

## Ideia

O botão "Jogar grátis" leva direto ao jogo, sem formulário. A conta nasce anônima
(`supabase.auth.signInAnonymously()`) e o e-mail só é pedido depois:

- ao fim do Passo 4, ou depois de cerca de 30 min de jogo;
- antes de recursos sociais e de dinheiro: Mercado, Troca, Correio, Chat, PvP e Ranking;
- ao sair ou trocar de aparelho, com o aviso "Salve sua conta para não perder o progresso".

"Salvar conta" chama `supabase.auth.updateUser({ email, password })`. O `user_id` não muda,
então o save, os POKEs e os passos continuam todos.

## O que precisa mudar

| Peça | Mudança |
|---|---|
| Painel do Supabase | Ligar "Allow anonymous sign-ins", ligar o CAPTCHA (Turnstile) e baixar o limite de login anônimo por IP |
| Trigger `handle_new_user` | Já funciona sem e-mail. O nome fica "Treinador#xxxx", e a tela do inicial já pede outro nome nesse caso |
| RLS e RPCs | Bloquear conta anônima no que é social e econômico entre jogadores, com `(auth.jwt()->>'is_anonymous')::boolean` |
| Edge (authority) | Recusar as ações de Mercado, Troca e PvP de conta anônima |
| Cliente | Botão "Jogar sem conta" na entrada, faixa "Salve sua conta" e tela de converter |
| Retenção | Purgar conta anônima sem atividade há 30 dias, para o banco não acumular lixo |

## Riscos

- **Abuso.** Contas descartáveis em massa crescem o banco e permitem fazendas para o Mercado.
  Mitigação: CAPTCHA, limite por IP e Mercado só para conta salva.
- **Progresso perdido.** Quem limpa o navegador perde a conta anônima. Mitigação: lembrar de
  salvar nos marcos e ao entrar pela segunda vez.
- **Conversão de e-mail.** Falta confirmar no ambiente se `updateUser({ email })` exige
  confirmação de troca de e-mail mesmo com "Confirm email" desligado.

## Recomendação

Primeiro medir o efeito do P1 e da confirmação desligada com `scripts/funil-dos-novatos.sql`
por uma ou duas semanas. Se o cadastro continuar perdendo mais de 30% antes do inicial,
implementar este modo numa PR própria, com migration em par public/dev e a revisão de RLS.
