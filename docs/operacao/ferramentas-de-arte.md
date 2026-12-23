# Ferramentas de arte e efeitos

Repertório de programas externos. Constar aqui não quer dizer instalado: baixar ou instalar pede
o sim do dono. Nada daqui vira dependência do jogo; só o arquivo exportado entra, e revisado.

## EffectCraft

Animação e efeitos no estilo After Effects: camadas, quadros-chave, partículas, brilho e texto.
[Página](https://getartcraft.com/apps/effectcraft) ·
[código](https://github.com/storytold/effectcraft) (MIT ou Apache-2.0, grátis, Windows x64) ·
[uso por agentes](https://github.com/storytold/effectcraft/blob/main/docs/agents.md).

- **Serve para:** vídeo promocional, aberturas e títulos animados, artes de evento, e estudar o
  movimento de um efeito antes de escrevê-lo em Canvas. Exporta sequência PNG, GIF, WebM com
  transparência, MP4 e Lottie.
- **Não serve para:** rodar dentro do jogo. Os efeitos de combate continuam em código
  (`src/render`), que respeita paleta, pixelização e o custo no celular.
- **Automação:** `effectcraft-cli render --comp Main --out main.mp4` e servidor MCP
  (`effectcraft-cli mcp`). O projeto `.ecproj` é JSON e pode ser versionado.
- **Cuidado:** está em alpha (primeiro commit em 01/10/2026) e o autor ainda não recomenda para
  produção; o macOS é o mais testado. Baixe só dos links acima e confira o `SHA256SUMS.txt`.

Testado em 23/12/2026 (0.27.0 portátil, Windows x64, SHA256 e assinatura conferidos), só pela
linha de comando:

- Script no modelo do After Effects (`effectcraft-cli --empty script arquivo.jsx --save-as p.ecproj`)
  criou camadas, quadros-chave, degradê e brilho sem erro.
- Abertura de 3 s em 1280x720: MP4 H.264 em 0,9 s, sem placa de vídeo. GIF também saiu certo.
- Sequência PNG com transparência: usar `--format png --channels rgba --out "nome_[##].png"`.
- **Fonte:** só usa fonte instalada no sistema. Sem a Pixelify Sans, trocou por outra **sem avisar**.
  Confira com `exec text.fonts` ou leve o título pronto como imagem.
- A janela do programa e o servidor MCP não foram testados.

## Effekseer

[Effekseer](https://github.com/effekseer/Effekseer/): editor de partículas usado só como modelo de
camadas e tempo. Motivo em [efeitos persistentes](../planos/2026-12-22-efeitos-persistentes.md).
