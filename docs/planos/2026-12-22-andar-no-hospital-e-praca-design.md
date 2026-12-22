# Andar no hospital, e depois a praça

Pedido do dono (22/12/2026): controlar o treinador à mão no hospital, como primeiro
passo para uma praça onde os jogadores andem e exibam seus POKES. Restrição: **não
gastar com isso agora e não chegar perto do limite do Supabase**.

## Regra de custo

- Fase 1 e fase 2 não fazem nenhuma chamada de rede. A posição do treinador vive só
  na memória da aba: não vai para o save, para o `localStorage`, para o `WorldState`
  nem para a autoridade.
- A praça com jogadores (fase 3) **não usa o Supabase Realtime**. Ele cobra o envio
  mais uma mensagem por pessoa que recebe, e estourar o limite derruba conexões do
  mesmo projeto que serve chat, PvP e trocas.
- A fase 3 só começa com nova decisão do dono.

## Fase 1: andar no hospital (esta entrega)

**Controle.** Tocar ou clicar no chão leva o treinador até lá, contornando os móveis.
No teclado, WASD ou setas andam direto e cancelam o destino. Tocar num móvel leva ao
ponto alcançável mais próximo.

**O que não muda.** Tocar na enfermeira cura na hora, de qualquer lugar. A doca continua
levando a todas as telas. Andar é um extra, nunca um passo obrigatório.

**Quando o controle fica quieto.** Digitando num campo, com foco dentro de uma janela,
com um painel aberto (o toque fora só fecha o painel) ou com Ctrl, Alt ou Cmd apertado.
Perder o foco da aba solta as teclas.

**Câmera.** O enquadramento é o de sempre enquanto o treinador está na área central. Em
tela estreita ou baixa, onde a arte não cabe, a cena desliza só o necessário para ele
não sair da tela.

**Entrada.** Toda ida ao hospital começa no tapete, de frente.

### Peças

| Arquivo | Papel |
|---|---|
| `src/data/chaoDoHospital.ts` | Chão e móveis em retângulos, medidos sobre a arte de 2000 px, e a grade de 20 px |
| `src/render/passeio.ts` | `Passeio`: posição, destino, direção e caminho. Não conhece o hospital |
| `src/render/direcaoDoTeclado.ts` | WASD e setas viram um vetor |
| `TreinadorEmCampo.conduzir` | Anima o boneco pela distância andada, com a mesma caminhada da hunt |
| `Renderer.renderHospital` | Avança o passeio, aplica a câmera e desenha |

`Passeio` recebe a cena (`bloqueado`, tamanho, início) de fora. A praça será outra cena
para a mesma classe.

**Sem camadas de profundidade.** Cada móvel bloqueia toda a área que ocupa na tela, mais
meia largura do corpo. O treinador nunca fica atrás de nada, então a arte segue uma
imagem única. A praça, com árvores e postes, vai precisar de camadas.

### Aceite

- Anda por toque e por teclado, sem atravessar móvel nem parede, até a porta EXIT.
- Curar, abrir menus e entrar na hunt funcionam como antes.
- Nenhuma requisição de rede nova ao andar.

## Fase 1b: explorar a hunt

Pedido do dono no mesmo dia: o POKE continua caçando sozinho e o treinador passeia pelo
mapa, sem efeito nenhum no jogo. Peça: `src/render/exploracao.ts`.

- Mesmo controle do hospital: toque no chão ou WASD/setas.
- Parado por mais de 3 s, volta andando pelo caminho livre até o POKE e retoma o
  automático. Qualquer comando durante a volta devolve o controle.
- A câmera acompanha o treinador enquanto ele explora e volta, e desliza para o POKE
  quando ele chega.
- Trocar de sala encerra a exploração: ele reaparece atrás do POKE.
- Desligado em duelo (PvP e Campeão), onde o treinador tem lugar fixo.
- Longe do POKE, a captura toca sem o gesto de arremesso.
- Só desenho: combate, spawn, recompensa e autoridade não mudam.

## Próximos passos, ainda sem rede

1. POKE ativo seguindo o treinador no hospital.
2. Objetos como atalho: PC abre a Equipe, mapa abre a Hunt, quadro abre as Missões.
3. Fase 2: praça local, atrás da porta EXIT, com câmera, camadas e mapa maior.

## Fase 3: praça com jogadores (não aprovada)

Sala num Durable Object do Cloudflare. As mensagens de saída são grátis e as de entrada
contam 20 para 1. Conta para uma sala de 20 pessoas mudando de destino a cada 4 s, ligada
o dia todo:

| | Supabase Realtime | Durable Objects |
|---|---|---|
| Mensagens | cerca de 260 milhões/mês | cerca de 432 mil entradas/dia, 21,6 mil cobradas |
| Cota grátis | 2 milhões/mês | 100 mil requisições/dia |
| Custo | cerca de US$ 640/mês além do Pro | US$ 0, dentro da cota grátis |

A cota grátis de duração é de 13 mil GB-s por dia, e uma sala sempre acordada usa cerca
de 10,8 mil. Portanto cabe **uma** sala. Ao passar da cota as operações falham em vez de
gerar cobrança, e só a praça para.

- O cliente envia só o destino; os outros animam o trajeto. Nada é enviado parado.
- A sala valida o login, a velocidade e a colisão.
- Skin, título e POKE exibido vêm do banco, lidos uma vez ao entrar, nunca do cliente.
- Bloqueio e denúncia existem desde o primeiro dia.
- Em aberto: se a hunt continua rendendo durante o passeio (sugestão: não, e medir).

Fontes, lidas em 22/12/2026:
[mensagens do Realtime](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages),
[limites do Realtime](https://supabase.com/docs/guides/realtime/limits),
[preços dos Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/).
