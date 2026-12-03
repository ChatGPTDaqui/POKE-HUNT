# Textos para publicar fora do site (03/12/2026)

Objetivo: links de outros sites apontando para `https://pokeinspiration.pages.dev/`.
Publicar com a conta do próprio autor. Antes de postar, ler as regras de cada
comunidade sobre autopromoção. Postar o mesmo texto em vários lugares no mesmo dia
parece spam: espaçar em alguns dias e adaptar.

O que ajuda o Google: link em página pública e indexável (post de blog, fórum,
Reddit, TabNews, perfil do itch.io). Mensagens de Discord e WhatsApp trazem
jogadores, mas não contam como link para a busca.

---

## 1. TabNews (tabnews.com.br) — PT, tom de bastidor de desenvolvimento

**Título:** Fiz um jogo idle de captura que roda no navegador: o que aprendi

Comecei o Poke Inspiration, um jogo de fã idle de captura e
batalha que roda direto no navegador, no PC e no celular, sem download.

A ideia: o seu POKE anda pelo mapa e luta sozinho. O combate é de verdade, na
tela, e escolhe o golpe de maior dano contra cada alvo. O jogador decide onde
caçar, quem levar na equipe, quem evoluir e o que fazer com cada captura.

Alguns pontos que deram trabalho:

- **Combate automático legível.** O POKE prefere golpe em área quando acerta 2
  ou mais inimigos, e um shiny vira alvo prioritário. O desafio é fazer isso
  parecer "inteligente" para quem assiste.
- **Automação sem tirar a decisão do jogador.** Poção e cura de status começam
  ligadas; captura e revive começam desligadas, porque gastam item.
- **Site separado do jogo.** O jogo é uma SPA, que o buscador lê mal. O site de
  apresentação é Astro estático e lê os dados do próprio jogo no build, então a
  Wiki nunca fica desatualizada.

Se quiser ver: https://pokeinspiration.pages.dev/

Críticas são bem-vindas, principalmente sobre o começo do jogo.

---

## 2. Reddit r/incremental_games — EN (usar o "Feedback Friday" ou a regra de autopromoção do sub)

**Title:** Poke Inspiration — a free browser idle game about catching and auto-battling (fan game, in Portuguese)

I've been building a free fan-made idle game that runs in the browser (PC and
mobile, no download). Your creature roams the map and fights on its own: it
picks the highest-damage move against each target and prefers area moves when
they hit several enemies. Your job is choosing where to hunt, who to bring and
evolve, and what to do with each catch.

- 12 biomes, each with stages, room bosses and weather
- Rarity rolls per spawn (a common species can roll Mythical) and shinies that
  become priority targets
- Automations for potions, status, catching and revives
- Market and PvP with other players

Heads-up: the game itself is currently in Portuguese. The site has an English
guide: https://pokeinspiration.pages.dev/en/

Feedback on the early game is very welcome.

---

## 3. Blogger / Medium — PT, artigo curto (pode reaproveitar e linkar o blog)

**Título:** Poke Inspiration: um idle de captura que você joga no navegador

Resumo do post "o que é" do site, reescrito com as próprias palavras (não
copiar o texto do site: conteúdo duplicado não ajuda e pode atrapalhar). No fim:

> Guias completos no blog oficial: https://pokeinspiration.pages.dev/dicas/

---

## 4. Mensagem curta (Discord, WhatsApp, grupos)

Fiz um jogo idle de captura que roda no navegador, grátis e sem download. O
time luta sozinho e você escolhe onde caçar e quem evoluir. Funciona no
celular. Dá uma olhada: https://pokeinspiration.pages.dev/

---

## 5. Perfis que valem ter (link fixo e permanente)

- **itch.io**: página do jogo apontando para o site (itch aceita jogo web
  externo como link).
- **Perfil do GitHub / bio de redes sociais**: link para o site.
- **Descrição do vídeo promocional** (YouTube): link para o site, não para o jogo.
