# Batalha do zero: brainstorm de direção (22/12/2026)

Estado: **aprovado e implementado em 22/12/2026** (duelo como no lab; na hunt o dono dispensou a alternância: sem fila, e a reação espera o fim do próprio golpe). Continua o de 23/11 (`2026-11-23-coreografia-de-batalha-brainstorm.md`), que melhorou as peças (fila de poses, hurt, hitstop, investida). Este troca a estrutura: quem age quando, e o que acontece dentro dos 3 s.

## 1. Diagnóstico

O turno é de 3 s (`TURNO_SEGUNDOS`), mas a cena não usa esse tempo.

| Medida (380 espécies × 349 golpes, pose `Attack`) | Mediana | p90 |
|---|---|---|
| Preparo antes de avançar (`RushFrame`) | 0,03 s | 0,08 s |
| Primeiro impacto | 0,40 s | 0,55 s |
| Pose inteira | 0,37 s | 0,48 s |
| Corpo livre para andar | 0,55 s | 0,73 s |

1. **Não há antecipação.** Com 2 quadros de preparo, o olho só percebe o golpe quando ele já bateu.
2. **O corpo e o efeito se separam.** No lab, com Outrage: o Dragonite encosta em ~200 ms, volta ao lugar em ~400 ms e fica parado enquanto o efeito ainda bate no Tyranitar até ~1100 ms. Quem ataca não parece ser a causa do golpe.
3. **No campo, os lados se atropelam.** 45% dos golpes têm outro golpe de outro lado em curso, e 34% dos impactos caem a menos de 0,3 s de um impacto de outro lado.
4. **O resto do turno é vazio.** No duelo, são mais de 2 s sem história: os corpos só circulam.
5. **Placas cobrem os corpos.** Quando um está acima do outro, o nome e a barra do da frente tapam o rosto de quem apanha.
6. **Todo golpe tem o mesmo peso no tempo.** Tackle e Outrage mudam no efeito, não no ritmo.
7. **Combate mudo.** A busca em `src` só achou áudio na música da entrada.

### Experimento no motor real

Protótipo descartável: 5 cenários, 20 sementes, 4 min cada. O jogador era curado ao cair abaixo de 30% do HP.

| Variante | Golpes sobrepostos | Impactos juntos (< 0,3 s) | Abates |
|---|---|---|---|
| Hoje | 45% | 34% | 2908 |
| Golpe 0,5 s mais longo | **77%** | 37% | 2847 (−2%) |
| Alternar os lados | 23% | 17% | 3141 (+8%) |
| Os dois juntos | 46% | **15%** | 3056 (+5%) |

**Alongar as animações sem organizar a vez piora a leitura.** A alternância vem primeiro. O custo: os inimigos esperaram ~0,75 s por golpe, então batem menos e o jogo fica mais fácil. Isso pede rebalanceamento. A simulação é indicativa: varia por semente e não representa contas reais.

## 2. Ideia central: a batalha é uma conversa

Um fala, o outro sente e responde. Cada golpe é uma **frase** com cinco tempos:

**Intenção → Entrega → Contato → Consequência → Retomada**

- **Intenção:** o corpo recolhe e a cor do tipo se junta nele. O alvo percebe e se firma.
- **Entrega:** a parte mais rápida. O contraste com a intenção lenta é que dá força.
- **Contato:** um quadro só, com tudo junto: pausa, flash, número, barra e som.
- **Consequência:** a cena passa a ser **do alvo**. O atacante segura a pose final até o último impacto.
- **Retomada:** os dois voltam à guarda, e a guarda mostra o estado (ofegante com pouco HP, confiante depois de um crítico).

### Duas partituras

No duelo, cada ação tem 3 s só para ela. No campo, os dois lados dividem os mesmos 3 s, o que dá ~1,5 s por ação.

| Tempo | Campo (1,5 s) | Duelo (3 s) |
|---|---|---|
| Intenção | 0–350 ms | 0–700 ms |
| Entrega | 350–550 | 700–1000 |
| **Contato** | **550** | **1000** |
| Pausa no contato | 50–120 | 80–200 |
| Consequência | até 1050 | até 1900 |
| Retomada | até 1400 | até 2300 |
| Respiro | ~100 | ~700 |

No campo o contato atrasa só ~0,15 s sobre a mediana de hoje. São valores de partida, para ajustar no lab.

## 3. Três conceitos

### A. Compasso (recomendado)
Uma "vez de falar" no campo: o jogador nunca espera; os inimigos entram nos intervalos dele, com teto de espera. Um protagonista por vez, e os outros ficam em guarda.
- **Ganha:** leitura e causa e efeito, na hunt e no duelo.
- **Custa:** mexe no motor, no servidor e no balanceamento.

### B. Diretor de cena
A regra não muda. Uma camada de apresentação recebe os eventos, põe em fila e os encena.
- **Ganha:** risco zero no servidor.
- **Custa:** a tela atrasa em relação ao HP real. Com 3 ou mais inimigos a fila cresce e precisa cortar cenas; captura, cura e troca podem agir sobre algo que o jogador ainda não viu.

### C. Dança contínua
Os corpos nunca param: circulam, fintam, trocam de lado e golpeiam em movimento.
- **Ganha:** a maior energia em vídeo.
- **Custa:** é o mais caro. As poses do PMD foram feitas para golpe parado e o servidor re-simula a posição. Em celular, com vários inimigos, tende ao caos.

**Recomendação: A como estrutura, com a guarda viva de C só no duelo.** B fica como plano de recuo se o balanceamento impedir A.

## 4. Vocabulário de movimento

Oito arquétipos cobrem o catálogo. Cada golpe é `arquétipo + parâmetros + exceções`, e os efeitos já feitos continuam valendo.

| Arquétipo | Atacante | Alvo |
|---|---|---|
| Contato | recolhe, dispara, **fica colado** até o último impacto, salta de volta | arremessado no eixo do golpe |
| Projétil | firma os pés, coice na soltura | acompanha com o olhar, leva o tranco |
| Feixe | carrega, sustenta e escorrega para trás | empurrado enquanto o feixe dura |
| Chão | salta e pisa | sobe com a onda e cai |
| Céu | ergue a cabeça | a sombra cresce sobre ele antes da queda |
| Rajada | um avanço curto por acerto | um tranco por acerto, o último maior |
| Aura (em si) | cresce, brilha, assenta maior | recua meio passo |
| Praga (no outro) | gesto curto | o corpo mostra a condição, sem hurt |

Errar tem cena própria: a entrega passa direto, o alvo esquiva e o atacante tropeça antes de voltar.

## 5. Emoção sem cansar

Numa hunt de horas, se tudo é épico, nada é.

| Peso | Quando | O que ganha |
|---|---|---|
| **Comum** (a grande maioria) | golpe normal | pausa de 50–70 ms, sem câmera |
| **Forte** | crítico, super efetivo, ≥ 25% do HP | pausa de 100–130 ms, arremesso, poeira |
| **Clímax** | nocaute de chefe, golpe decisivo do duelo, shiny | pausa de 180–200 ms, campo escurece, tranco de 2–4 px |

- **Momento de virada:** HP baixo muda a guarda dos dois lados. A tensão vem do corpo, não de um aviso.
- **Nocaute em três tempos:** silêncio, queda, reação do vencedor. A câmera espera a queda.
- **Variação:** 2 ou 3 retomadas por arquétipo e força levemente variada, para golpes iguais não parecerem cópia.

## 6. Regras de leitura

1. Um protagonista por vez. Efeito de coadjuvante sai menor e mais transparente.
2. O branco mais claro da tela é reservado para o contato.
3. Durante a frase, as placas saem de cima dos corpos ou ficam translúcidas.
4. O nome do golpe aparece na intenção; o resultado ("Super efetivo"), só no contato.
5. O HP cai no contato; o rastro claro espera ~400 ms e escorre.
6. Acertos no mesmo alvo dentro de ~200 ms somam num número, exceto na rajada.
7. No máximo 3 flashes por segundo na tela (WCAG 2.3.1).
8. "Reduzir movimento" troca deslocamento e tranco por contorno e cor, com o mesmo tempo.

## 7. Como construir

- **Sem biblioteca nova.** O desenho já é função pura do tempo; a partitura também pode ser. Isso mantém o servidor igual ao cliente e o lab determinístico.
- `engine/tempoDoGolpe.ts` já é a fonte dos instantes para cliente e servidor. A partitura nasce ali.
- `RushFrame`, `HitFrame` e `ReturnFrame` viram âncoras: segura-se o quadro de preparo e o de contato, em vez de tocar a arte mais devagar.
- `coreografiaDoDuelo.ts` e `avancoDoGolpe.ts` viram um sistema só, com duas partituras.

### Ordem
1. **Prova no lab:** 4 golpes (contato, projétil, feixe, rajada), antes e depois lado a lado. O dono aprova aqui.
2. **Duelo:** já alterna, então não precisa do compasso. Menor risco.
3. **Compasso no campo:** com medição de abates e sobrevivência por faixa de nível.
4. **Oito arquétipos** no catálogo inteiro.
5. **Pesos, nocaute e placas.**
6. **Som:** contato por tipo e peso, com volume e mudo.

### Riscos
- O compasso muda quantas vezes os inimigos batem: exige rebalanceamento e publicação conjunta de cliente e servidor.
- PvP: atrasar o contato não pode mudar a ordem das ações.
- Farm offline usa o mesmo motor ou taxas dele: conferir que o ganho não muda por acidente.
- Golpes de dois turnos, Future Sight e recuo têm relógio próprio e precisam de teste dedicado.

## 8. Decisões do dono

1. Conceito: A, B ou C.
2. No campo, os inimigos podem bater um pouco menos (e ser rebalanceados) em troca de clareza?
3. Som entra neste projeto ou depois?

## 9. Fontes

Abertas e lidas:
- Dark Souls 3, anatomia de um ataque (sinal + golpe ≥ 340 ms, pose final ≥ 170 ms): https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3
- Hitstop em jogos de luta: https://sonichurricane.com/?p=1043 e https://www.ssbwiki.com/Hitlag
- Clareza no League of Legends: https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/
- Dicas de VFX baseadas no guia da Riot: https://www.vfxapprentice.com/blog/10-league-of-legends-vfx-design-tips
- Limite de flashes: https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html
- Formato PMD: https://wiki.pmdo.pmdcollab.org/PMD_Sprite_Format
- Pokémon Showdown, arquétipos reutilizáveis por golpe: https://github.com/smogon/pokemon-showdown-client
- PokeRogue, eventos por quadro: https://github.com/pagefaultgames/pokerogue
- RogueEssence, golpe e reação separados: https://github.com/RogueCollab/RogueEssence
- Skill de game feel (só como checklist): https://github.com/gamedev-skills/awesome-gamedev-agent-skills

Só trecho de busca:
- Limitar quantos atacam ao mesmo tempo ("attack tokens"): https://lghts.itch.io/iron-reclamation/devlog/1092177/making-combat-feel-good-fair-readable-and-responsive-ai

Os repositórios são referência de ideia; nada de código ou arte deles deve ser copiado sem conferir a licença (PokeRogue é AGPL, com arte CC BY-NC-SA). Não achamos fonte confiável sobre como TFT, AFK Journey ou Octopath montam a cena; para usá-los, é preciso analisar vídeo. Os tempos da seção 2 e os limites das seções 5 e 6 são proposta nossa.
