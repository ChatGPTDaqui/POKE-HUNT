# Primeira experiência do jogador (FTUE) — diagnóstico e proposta

05/12/2026. Só leitura no banco de produção (schema `public`) e nos logs de Auth.
O fluxo foi percorrido no dev com duas contas descartáveis do domínio
`@teste.pokehunt.local`, apagadas no fim com `npm run conta:limpar`.
Capturas: [`2026-12-05-ftue/`](2026-12-05-ftue/).

## Andamento (05/12/2026)

- **P0 feito.** O dono desligou a confirmação de e-mail no painel do Supabase. A mudança foi
  verificada com um cadastro de teste no dev, que entrou direto no jogo. As 6 contas que estavam
  presas foram marcadas como confirmadas pela API de administração, com aprovação do dono.
- **P1 implementado na PR `feat/ftue-primeira-sessao`**, itens 3 a 8:
  - entrada direta na Rota 46 com o Auto-Catch ligado;
  - o aviso de teto não aparece na Rota 46 até o Passo 4;
  - faixa do passo acima da doca, com botão Coletar;
  - a bandeira abre em Objetivos;
  - tutoriais automáticos em uma frase, com o texto completo em "Ver tudo";
  - o nome do treinador é pedido uma vez só;
  - os iniciais mostram o tipo em português.

  O item 4 ficou pela metade: o Passo 2 continua em Lv 5, porque acima do teto a Rota 46
  quase não dá XP e o Lv 7 travaria o novato.
- **P2:**
  - **Funil:** pronto em [`scripts/funil-dos-novatos.sql`](../../scripts/funil-dos-novatos.sql),
    sem tabela nova; a volta no D1 sai de `player_diario`.
  - **Gancho do D1:** ao coletar o login do dia, aparece o aviso "Volte amanhã: o dia N paga…".
  - **Convidado:** ficou só como [proposta](2026-12-05-modo-convidado-proposta.md), aguardando decisão.

## 1. Resumo

- **Metade das contas novas nunca conseguiu entrar no jogo.** De 12 cadastros entre 3 e 5/12,
  6 nunca confirmaram o e-mail. A confirmação está ligada em produção, mas o cliente foi escrito
  supondo que ela estava desligada: o cadastro manda para `/jogo`, que devolve para o login sem
  explicar nada. Quem tenta entrar vê **"Email not confirmed"**, em inglês e sem botão de reenvio.
- **Dos que entraram, 5 de 6 caçaram em até 6 min.** O atrito depois do login é menor, mas
  ainda há uma mensagem que contradiz o "Comece aqui", passos concluídos que ninguém percebe e a
  captura desligada por padrão.
- **Dados de um só fim de semana.** Ainda não dá para medir retenção de D1 com segurança.
  O jogo não registra eventos de funil; hoje só dá para reconstruí-lo por rastros indiretos.

## 2. Números do funil

Contas em `auth.users`: 30. Ficam de fora 10 bots de PvP (`pvp_bots`) e 3 contas de teste.
Sobram **17 contas reais**.

| Coorte | Contas | Nunca caçaram |
|---|---|---|
| 20/08–02/09 (testadores iniciais) | 5 | 0 |
| 03/12–05/12 (depois do site no ar) | 12 | 7 |
| **Total** | **17** | **7 (41%)** |

Funil da coorte de dezembro, com 12 cadastros:

| Etapa | Contas | % do cadastro |
|---|---|---|
| Cadastrou | 12 | 100% |
| Confirmou o e-mail e entrou | 6 | 50% |
| Escolheu o inicial | 6 | 50% |
| Abriu a primeira hunt | 5 | 42% |
| Caçou mais de 5 min | 3 | 25% |
| Coletou o Passo 1 (10 abates) | 3 | 25% |
| Coletou o Passo 4 (2º POKE na equipe) | 2 | 17% |
| Voltou em outro dia | 0 de 4 elegíveis (cadastro em 03–04/12) | — |

Onde as 7 contas sem hunt pararam:

- **6 no e-mail.** Nunca confirmaram nem fizeram login, e não têm POKE nem sessão. Os logs de Auth
  de 05/12 mostram o padrão: cadastro, 3 a 6 tentativas de login em menos de 30 s, todas com
  `email_not_confirmed`, e um pedido de reenvio. Os logs de 03 e 04/12 já expiraram. O remetente é
  o serviço padrão do Supabase (`mail.app.supabase.io`). A documentação do Supabase o descreve
  como "best-effort", com limite de 2 e-mails por hora e sujeito a cair no spam.
- **1 depois de escolher o inicial.** Escolheu o inicial e ficou cerca de 9 min. Não abriu hunt.
  É a tela do Hospital sem instrução visível ([06](2026-12-05-ftue/06-hospital-primeira-tela.jpg)).

Outros sinais das 5 contas que caçaram:

- **Tempo até a primeira hunt:** de 1,5 a 6 min depois do cadastro. Isso está bom.
- **Inicial escolhido:** as 6 escolheram Charmander, o primeiro da lista.
- **Uma conta foi para fora da Rota 46:** entrou num bioma (Mata, estágio 1) e saiu depois de 31 s.
- **Uma conta não viu o prêmio do Passo 1:** fez 22 abates em 3,7 min na Rota 46 e saiu sem coletar.
- **Duração das sessões:** as 3 contas que ficaram jogaram 7, 58 e 81 min.
- **Mapas:** todas as contas têm os 19 mapas em `unlocked_maps`. O mapa não trava nada para o novato.

## 3. Fluxo atual no dev e pontos de atrito

| # | Momento | O que acontece | Risco | Captura |
|---|---|---|---|---|
| A1 | Site → "Jogar grátis" | Leva direto ao formulário de cadastro, com 4 campos | Médio | 01, 02 |
| A2 | Depois do cadastro | Vai para `/jogo`, que devolve ao login em silêncio. Nada diz "confira seu e-mail". O comentário em `RegisterPage.tsx` já previa essa tela | **Crítico** | — |
| A3 | Login sem confirmar | "Email not confirmed" em inglês, sem reenviar e sem dica de spam | **Crítico** | 03 |
| A4 | Primeira tela do jogo | Pede o nome de novo, mesmo já tendo sido digitado no cadastro | Baixo | 04 |
| A5 | Escolha do inicial | "Tudo certo, **Treinador**" ignora o nome recém-digitado. Os tipos aparecem em inglês (FIRE/WATER) | Baixo | 05 |
| A6 | Hospital, logo depois | 9 botões no menu inferior e nenhuma instrução na tela. O passo atual fica atrás da bandeira | **Alto** | 06 |
| A7 | Bandeira com badge | Abre o calendário do Diário. O Passo 1 está em outra aba (Objetivos) | Alto | 07, 08 |
| A8 | Mapa do Hunt | Numa tela de 800×600, o "Comece aqui" fica abaixo da dobra e os 12 biomas parecem todos abertos | Médio | 09, 10 |
| A9 | Primeiro segundo da Rota 46 | Aparece "Seu POKE (Lv 5) **já passou do teto desta hunt (Lv 3)**… troque de hunt". O inicial nasce Lv 5 e a rota recomendada vai até Lv 3 | **Alto** | 11 |
| A10 | Passo 1 cumprido | Nenhum aviso em campo, só o número do badge muda. Para coletar, é preciso abrir a bandeira e depois a aba Objetivos | Alto | 12, 13 |
| A11 | Passo 2 | "Leve um POKE ao Lv 5" já nasce cumprido. É prêmio de graça, mas não ensina nada | Baixo | 13 |
| A12 | Passo 3 (captura) | O Auto-Catch nasce desligado. Ao abrir o painel, o novato recebe um tutorial de 4 páginas de texto. Depois de ligar, aparece um ⚠ vermelho no robô sem explicação | Alto | 14, 15 |
| A13 | Primeira captura | Mais um tutorial de 3 páginas de texto | Médio | 16 |
| A14 | Celular | O HUD funciona, mas os selos −AtkF/−Def aparecem sem explicação | Baixo | 17 |

## 4. O que a pesquisa recomenda

- **Diversão em minutos, não depois do cadastro.**
  - A documentação do Roblox diz que o jogador novo decide em poucos minutos se o jogo vale a pena.
  - A GameAnalytics fala em 2 a 3 minutos para ele entender por que o jogo é bom.
  - A análise do Google Play descreve uma queda minuto a minuto nos primeiros ~5 min.
- **Cadastro e verificação são o maior funil.**
  - Vários jogos mobile deixam jogar como convidado e só pedem conta quando há progresso a salvar.
  - A análise de cadastro da CXL mostra que quem já gostou do produto confirma o e-mail com mais disposição.
  - O próprio Supabase recomenda SMTP próprio em produção.
- **Aprender fazendo, com um objetivo visível.**
  - O Cookie Clicker funciona sem tutorial porque a primeira ação é única e óbvia.
  - Para jogos com mais sistemas, as fontes recomendam um checklist curto dos "primeiros 10 minutos".
  - A Unity recomenda mostrar uma meta que dá para cumprir na primeira sessão.
- **Revelar os sistemas aos poucos.** O PocketGamer.biz recomenda mostrar o loop central antes de
  recompensas, ranking e social. Os cadeados dos Primeiros Passos já seguem essa linha.
- **Hand-holding na medida.**
  - As críticas aos jogos recentes de captura atacam tutoriais longos e explicações de coisas óbvias.
  - Ensinar no contexto, com uma frase no lugar e na hora certa, é melhor que páginas de texto.
- **Primeira vitória e primeira captura cedo.** Em jogo de captura, capturar é a recompensa
  central. No Melvor Idle, o tutorial termina deixando o jogador com dinheiro para a primeira
  compra útil.
- **Medir cada passo.**
  - A Unity e a GameAnalytics recomendam um evento por passo do tutorial, para ver onde está o maior degrau.
  - Como referência, D1 entre 20% e 40% é comum e 45% já é considerado forte.

## 5. Proposta priorizada

### P0 — destravar a entrada (resolve 6 dos 7 casos)

1. **Escolher entre desligar a confirmação de e-mail ou consertar a experiência dela.**
   - **(a) Recomendado agora:** desligar "Confirm email" no painel do Supabase Auth. O cliente já foi
     escrito para esse caso, e o cadastro vira sessão na hora. O custo é aceitar e-mails não verificados.
     A verificação pode voltar depois, exigida só para Mercado e Troca.
   - **(b) Se a verificação for obrigatória:**
     - criar a tela "Confira seu e-mail" depois do cadastro, com botão de reenvio e dica de spam;
     - traduzir `email_not_confirmed` e oferecer reenvio no login;
     - configurar SMTP próprio (Resend ou Brevo) com remetente do domínio do jogo.

   As duas opções são mudanças de configuração no painel e o dono precisa decidir. Cerca de 6 das
   12 contas novas ficaram presas nessa etapa.
2. **Traduzir e explicar o erro de e-mail não confirmado nos três idiomas,** em qualquer cenário.

### P1 — primeira sessão (primeiros 10 min)

3. **Primeira vitória em menos de 30 s.** Ao escolher o inicial, o jogo já entra na Rota 46,
   ou o Hospital mostra um único botão grande "Começar a caçar".
4. **Acabar com o conflito do teto.**
   - Subir o teto da Rota 46 para algo acima do Lv 5 do inicial, ou suprimir o aviso
     enquanto o jogador está nos Primeiros Passos.
   - Ajustar o Passo 2 para um nível que ainda não venha cumprido de início (Lv 7 ou 8).
5. **Mostrar o passo atual sempre na tela.**
   - Em campo, uma faixa compacta, por exemplo "Passo 1 · Vença 10 selvagens 4/10".
   - Ao concluir, a faixa comemora e coleta com um toque.
   - A bandeira abre em Objetivos sempre que houver passo pendente.
6. **Ligar o Auto-Catch por padrão para conta nova.** A outra opção é o próprio Passo 3 ligar o
   Auto-Catch com um toque. Também convém trocar o ⚠ do robô por um texto curto no lugar.
7. **Tutoriais de uma frase no contexto.** Trocar os modais de 3–4 páginas por uma frase ao lado do
   elemento, com o texto completo disponível em "Saiba mais".
8. **Pequenos acertos na criação do personagem.**
   - Pedir o nome uma vez só.
   - Corrigir o "Tudo certo, Treinador".
   - Mostrar o tipo em português e uma linha de estilo para cada inicial.

### P2 — médio prazo

9. **Jogar como convidado.** Usar os logins anônimos do Supabase e pedir o e-mail só para salvar o
   progresso ou usar o Mercado. É a maior alavanca segundo a pesquisa, mas mexe em Auth, RLS e
   Edge, então precisa de spec própria.
10. **Funil instrumentado.**
    - Registrar eventos de cadastro, entrada, inicial, primeira hunt, cada passo e volta no dia seguinte.
    - Usar uma tabela própria via migration ou reaproveitar `player_contador`.
    - Hoje o funil só é reconstruído por rastros indiretos.
11. **Gancho para voltar no D1.** Ao sair, avisar o que o jogador ganha amanhã (Diário e Passo 4).
    Na volta, destacar o "Bem-vindo de volta" do farm offline.

## 6. Limites

- A amostra é pequena (12 cadastros em 3 dias) e os logs de Auth cobrem só 05/12.
- Não há eventos de tela no jogo. "Onde parou" foi inferido de POKEs, sessões, contadores e recompensas.
- O passeio no dev usou uma tela de 800×600 e uma de celular (375×812). Não foi testado em
  aparelho real.

## Fontes

- Onboarding no Roblox: https://create.roblox.com/docs/production/game-design/onboarding
- Unity, 10 dicas de FTUE: https://unity.com/how-to/10-first-time-user-experience-tips-games
- GameAnalytics, FTUE em F2P: https://gameanalytics.com/blog/tips-for-a-great-first-time-user-experience-ftue-in-f2p-games
- Google Play, os primeiros dez minutos: https://medium.com/googleplaydev/why-the-first-ten-minutes-is-crucial-if-you-want-to-keep-players-coming-back-to-your-mobile-game-4a89031b6308
- PocketGamer.biz, primeira impressão: https://www.pocketgamer.biz/first-impressions-count-creating-the-ultimate-first-time-user-experience
- Unity, eventos de onboarding: https://blog.unity.com/technology/standard-events-explained-part-1-onboarding
- GameTyrant, atrito de cadastro: https://gametyrant.com/news/the-sign-up-problem-how-account-friction-is-killing-the-casual-gamers-patience
- Enclave Games, cadastro antes de entender o jogo: https://enclavegames.com/p/ask-players-register.html
- CXL, fluxos de cadastro: https://cxl.com/saas-signup-flows/
- Supabase, limites de taxa: https://supabase.com/docs/guides/auth/rate-limits
- Supabase, SMTP próprio: https://supabase.com/docs/guides/auth/auth-smtp
- Supabase, e-mails de Auth que não chegam: https://supabase.com/docs/guides/troubleshooting/not-receiving-auth-emails-from-the-supabase-project-OFSNzw
- Guia de iniciante do Melvor Idle: https://store.epicgames.com/news/melvor-idle-beginners-guide
- Game Developer, a receita do Cookie Clicker: https://gamedeveloper.com/design/the-recipe-behind-cookie-clicker
- Game Developer, sessões flexíveis no AFK Arena: https://gamedeveloper.com/design/flexible-time-session-design-in-afk-arena
- GamesRadar, tutoriais nos jogos recentes de Pokémon: https://www.gamesradar.com/games/pokemon/ive-been-playing-pokemon-for-nearly-25-years-and-after-pokemon-legends-z-a-i-need-game-freak-to-let-me-start-skipping-tutorials
- Game Developer, aprendizado no Pokémon GO: https://gamedeveloper.com/design/how-pok-mon-go-fails-to-capture-learnability
