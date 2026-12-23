# Efeitos persistentes

Pedido do dono (22/12/2026): buff, debuff, escudo, marca e habilidade visíveis no
corpo do POKE enquanto durarem, com todos os golpes e habilidades mapeados.

## Direção

- **Movimento diz se é bom ou ruim.** Aumento sobe ou gira; redução cai ou aperta.
- **Forma diz qual é, cor confirma.** Ataque é fogo pontudo; Ataque Especial, fita
  curva com losangos; Defesa, placa; Defesa Especial, véu; Velocidade, vento nos pés.
- **Cada efeito tem um lugar.** Seis vagas com lotação (aura, chão, cúpula, corpo,
  órbita, presença): POKE cheio de buffs continua legível. O POKE do jogador e o alvo
  mostram até o limite; os outros inimigos, só o mais importante.
- **Intensidade em três níveis**, pelo estágio. Entra em 320 ms, sai em 380 ms e pisca
  nos dois últimos turnos, junto com a etiqueta do HUD.
- **Habilidade passiva não vira aura fixa.** Sinal de ~1 s a cada ~5 s; aura só
  quando a habilidade está ativa de fato (Blaze com HP baixo, Swift Swim na chuva).
- Contorno escuro em toda forma cheia: sem ele, some na grama.
- Movimento reduzido: quadro parado, sem piscar e sem presença.

## Mapa

O mapa completo é o teste `src/render/persistentes/persistentes.test.ts`: golpes de
status que ficam (destino) ou não ficam (motivo), as habilidades do catálogo, as chaves de
`darEfeito` e os campos de `limparEstadoVolatil`. Golpe de dano entra pelo que deixa:
estágio, prisão ou condição. Condição (veneno, sono...) já tinha tinta e símbolo; clima e
golpe de dois turnos já tinham desenho. Nenhum deles foi duplicado.

## Pesquisa

- [Effekseer](https://github.com/effekseer/Effekseer/): serve de **modelo** (camadas com
  entrada, laço e saída). O runtime web continua fora, como decidido em 07/12/2026:
  WASM e canvas próprio pesam no celular e não respeitam a grade de pixel do sprite.
- [UX em VFX, Mighty Bear](https://medium.com/mighty-bear-games/how-ux-design-can-help-with-vfx-a0925f80e0f0):
  convenções familiares e hierarquia antes de enfeite.
- [pixelfx](https://skillsllm.com/skill/pixelfx) e afins: efeitos por código em pixel art.
  O jogo já tem pixelizador e paletas; nenhuma dependência ou skill foi instalada.

## Custo

Dois bitmaps por POKE com efeito, repintados a ~11 quadros por segundo e carimbados no
resto. Bancada com 6 POKES cheios de efeitos: 0,2 ms por quadro na mediana, 1,2 ms no p95.
