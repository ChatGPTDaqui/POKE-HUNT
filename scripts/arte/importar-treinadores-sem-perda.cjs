// Importa as folhas de caminhada dos treinadores (19/12/2026).
//
// Fonte: 4 colunas x 8 linhas sobre verde liso (#00FF00), nas direcoes do jogo
// (frente, frente-direita, direita, costas-direita, costas, costas-esquerda,
// esquerda, frente-esquerda). Colunas: em pe, passo, em pe, passo com o outro pe.
//
// O passo agora e DESENHADO em cada direcao: nada de perna gerada ou vista
// espelhada. O importador so tira o verde, recorta e alinha, sem reamostrar.
// Uso: node scripts/arte/importar-treinadores-sem-perda.cjs
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { PNG } = require('pngjs')

const COLUNAS = 4, LINHAS = 8
/** Quanto o verde passa dos outros canais: 254 no fundo, perto de 0 no corpo. */
const FUNDO = 150
/** Franja (px) em volta do fundo onde o verde se mistura ao contorno. */
const FRANJA = 3
/** Ilha menor que isto (px) e sujeira da geracao, nao parte do corpo. */
const ILHA_MINIMA = 30
const MARGEM = 4

/**
 * Tira o verde. So o fundo e a franja encostada nele mudam: roupa esverdeada
 * (short da Misty, colete do Brock) fica dentro do contorno e sai intacta.
 */
function tirarVerde(fonte) {
  const { width: W, height: H } = fonte
  const out = new PNG({ width: W, height: H })
  fonte.data.copy(out.data)
  const D = out.data
  const excesso = new Int16Array(W * H), dist = new Uint8Array(W * H).fill(255)
  let borda = []
  for (let p = 0; p < W * H; p++) {
    excesso[p] = D[p * 4 + 1] - Math.max(D[p * 4], D[p * 4 + 2])
    if (excesso[p] > FUNDO) { dist[p] = 0; borda.push(p) }
  }
  for (let d = 1; d <= FRANJA; d++) {
    const proxima = []
    for (const p of borda) {
      const x = p % W, y = (p - x) / W
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, n = ny * W + nx
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || dist[n] !== 255) continue
        dist[n] = d; proxima.push(n)
      }
    }
    borda = proxima
  }
  for (let p = 0; p < W * H; p++) {
    const i = p * 4
    if (dist[p] === 0) { D.fill(0, i, i + 4); continue }
    D[i + 3] = 255
    if (dist[p] > FRANJA) continue
    // Os 2 px de fora sao sempre contorno escuro: o verde que sobrou neles vira
    // um halo oliva em volta do boneco.
    if (excesso[p] <= 0) {
      if (dist[p] <= 2) D[i + 1] = Math.min(D[i + 1], Math.max(D[i + 2], Math.round(D[i] * 0.6)))
      continue
    }
    // Mistura contorno + verde: alpha pelo excesso, e o verde do fundo sai.
    const a = 1 - excesso[p] / 255
    D[i] = Math.min(255, Math.round(D[i] / a))
    D[i + 2] = Math.min(255, Math.round(D[i + 2] / a))
    D[i + 1] = Math.min(Math.max(D[i], D[i + 2]), Math.round(Math.max(0, D[i + 1] - 255 * (1 - a)) / a))
    if (dist[p] <= 2) D[i + 1] = Math.min(D[i + 1], Math.max(D[i + 2], Math.round(D[i] * 0.6)))
    D[i + 3] = Math.round(a * 255)
  }
  return out
}

/** Ilhas de corpo da folha inteira, ja atribuidas a celula do seu centro. */
function corposPorCelula(png) {
  const { width: W, height: H, data: D } = png
  const rotulo = new Int32Array(W * H).fill(-1)
  const celulas = Array.from({ length: LINHAS * COLUNAS }, () => new Set())
  let id = 0
  for (let s = 0; s < W * H; s++) {
    if (D[s * 4 + 3] <= 128 || rotulo[s] >= 0) continue
    const pilha = [s]; rotulo[s] = id
    let n = 0, sx = 0, sy = 0
    while (pilha.length) {
      const p = pilha.pop(), x = p % W, y = (p - x) / W
      n++; sx += x; sy += y
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy, q = ny * W + nx
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || rotulo[q] >= 0 || D[q * 4 + 3] <= 128) continue
        rotulo[q] = id; pilha.push(q)
      }
    }
    if (n >= ILHA_MINIMA) celulas[Math.floor(sy / n / (H / LINHAS)) * COLUNAS + Math.floor(sx / n / (W / COLUNAS))].add(id)
    id++
  }
  return { rotulo, celulas }
}

/**
 * Vai no endereco da folha (`folhaDaSkin`). Sem ela o navegador usa a folha
 * antiga guardada com a geometria nova, e o boneco sai cortado (18/12/2026).
 */
function versaoDaArte(walk, idle) {
  return createHash('sha256').update(walk.data).update(idle.data).digest('hex').slice(0, 10)
}

function recortar(fonte) {
  const png = tirarVerde(fonte)
  const { width: W, height: H, data: D } = png
  const { rotulo, celulas } = corposPorCelula(png)
  const quadros = celulas.map((ids, c) => {
    let x0 = W, y0 = H, x1 = -1, y1 = -1
    for (let p = 0; p < W * H; p++) {
      if (!ids.has(rotulo[p])) continue
      const x = p % W, y = (p - x) / W
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    }
    if (x1 < 0) throw new Error(`Corpo ausente: linha ${Math.floor(c / COLUNAS)}, coluna ${c % COLUNAS}`)
    return { ids, x0, y0, x1, y1, altura: y1 - y0 + 1 }
  })
  const alturas = quadros.map(q => q.altura).sort((a, b) => a - b)
  if (alturas[0] < alturas[alturas.length - 1] * 0.7) throw new Error('Corpos de tamanho muito diferente: confira a grade da folha')

  // A CABECA manda no alinhamento: cada passo e deslocado ate a cabeca casar
  // com a do quadro em pe da mesma linha. Alinhar pelo pe faria o corpo pular,
  // porque no passo o pe sobe; o balanco do corpo e do desenho (treinadorEmCampo).
  const cor = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : (y * W + x) * 4)
  function diferenca(a, b, dx, dy, pulo) {
    let soma = 0
    for (let y = a.y0; y < a.y0 + a.altura * 0.45; y += pulo) for (let x = a.x0; x <= a.x1; x += pulo) {
      const i = cor(x, y), j = cor(x + dx, y + dy)
      const ai = D[i + 3], aj = j < 0 ? 0 : D[j + 3]
      for (let k = 0; k < 3; k++) soma += Math.abs(D[i + k] * ai - (j < 0 ? 0 : D[j + k] * aj)) / 255
      soma += Math.abs(ai - aj)
    }
    return soma
  }
  function casarCabeca(a, b) {
    const bx = Math.round(W / COLUNAS) * (quadros.indexOf(b) - quadros.indexOf(a)), by = b.y0 - a.y0
    let melhor = { d: Infinity, dx: bx, dy: by }
    for (const [raio, pulo] of [[20, 2], [2, 1]]) {
      const centro = melhor
      melhor = { ...centro, d: Infinity }
      for (let dy = centro.dy - raio; dy <= centro.dy + raio; dy += pulo) for (let dx = centro.dx - raio; dx <= centro.dx + raio; dx += pulo) {
        const d = diferenca(a, b, dx, dy, pulo)
        if (d < melhor.d) melhor = { d, dx, dy }
      }
    }
    return melhor
  }
  const linhas = Array.from({ length: LINHAS }, (_, r) => {
    const [emPe, passoA, , passoB] = quadros.slice(r * COLUNAS, (r + 1) * COLUNAS)
    // Centro horizontal: a cabeca (40% de cima) do quadro em pe.
    let soma = 0, n = 0
    for (let y = emPe.y0; y < emPe.y0 + emPe.altura * 0.4; y++) for (let x = emPe.x0; x <= emPe.x1; x++) {
      if (emPe.ids.has(rotulo[y * W + x])) { soma += x; n++ }
    }
    const ancora = { x: Math.round(soma / n), y: emPe.y1 }
    const situar = (q) => {
      if (q === emPe) return { ...q, ax: ancora.x, ay: ancora.y }
      const { dx, dy } = casarCabeca(emPe, q)
      return { ...q, ax: ancora.x + dx, ay: ancora.y + dy }
    }
    // As duas colunas "em pe" da fonte sao a mesma pose com ruido de geracao:
    // usar so a primeira evita a roupa piscar a cada passo.
    const pe = situar(emPe)
    return [pe, situar(passoA), pe, situar(passoB)]
  })

  const todos = linhas.flat()
  const footX = Math.max(...todos.map(q => Math.max(q.ax - q.x0, q.x1 - q.ax))) + MARGEM
  const footY = Math.max(...todos.map(q => q.ay - q.y0)) + MARGEM
  const frameWidth = footX * 2 + 1
  const frameHeight = footY + Math.max(...todos.map(q => q.y1 - q.ay)) + MARGEM + 1
  const emPe = linhas.map(l => l[0].altura).sort((a, b) => a - b)
  const bodyHeight = (emPe[3] + emPe[4]) / 2

  function folha(colunas) {
    const out = new PNG({ width: frameWidth * colunas, height: frameHeight * LINHAS })
    out.data.fill(0)
    for (let r = 0; r < LINHAS; r++) for (let c = 0; c < colunas; c++) {
      const q = linhas[r][colunas === 2 ? 0 : c]
      for (let y = q.y0 - 2; y <= q.y1 + 2; y++) for (let x = q.x0 - 2; x <= q.x1 + 2; x++) {
        const i = cor(x, y)
        if (i < 0 || D[i + 3] === 0) continue
        // Corpo da propria celula, e a franja semitransparente em volta dele.
        if (D[i + 3] > 128 && !q.ids.has(rotulo[y * W + x])) continue
        D.copy(out.data, ((r * frameHeight + footY + y - q.ay) * out.width + c * frameWidth + footX + x - q.ax) * 4, i, i + 4)
      }
    }
    return out
  }
  const walk = folha(4), idle = folha(2)
  return { walk, idle, geometry: { frameWidth, frameHeight, footX, footY, bodyHeight, walkFrames: 4, versao: versaoDaArte(walk, idle) } }
}

/** Foto de perfil a partir do quadro parado de frente: corpo inteiro e rosto. */
function retrato({ idle, geometry: g }) {
  const corpo = new PNG({ width: g.frameWidth, height: g.frameHeight })
  PNG.bitblt(idle, corpo, 0, 0, g.frameWidth, g.frameHeight, 0, 0)
  const lado = Math.round(g.bodyHeight * 0.74)
  const rosto = new PNG({ width: lado, height: lado })
  let topo = 0
  while (!corpo.data.subarray(topo * corpo.width * 4, (topo + 1) * corpo.width * 4).some((v, i) => i % 4 === 3 && v > 128)) topo++
  // Centro pela largura do cabelo, que pode pender pra um lado (rabo da Misty).
  let x0 = corpo.width, x1 = 0
  for (let y = topo; y < topo + g.bodyHeight * 0.5; y++) for (let x = 0; x < corpo.width; x++) {
    if (corpo.data[(y * corpo.width + x) * 4 + 3] > 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x) }
  }
  PNG.bitblt(corpo, rosto, Math.max(0, Math.min(corpo.width - lado, ((x0 + x1) >> 1) - (lado >> 1))), topo, lado, lado, 0, 0)
  return { corpo, rosto }
}

function main() {
  const root = path.resolve(__dirname, '../..')
  const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'treinadores-de-campo.json'), 'utf8'))
  const geometry = {}
  const gravar = (destino, png) => fs.writeFileSync(path.join(root, destino), PNG.sync.write(png))
  for (const [skin, entry] of Object.entries(config)) {
    const result = recortar(PNG.sync.read(fs.readFileSync(path.join(root, entry.source))))
    const pasta = `assets/treinadores/campo/${skin}`
    fs.mkdirSync(path.join(root, pasta), { recursive: true })
    gravar(`${pasta}/Walk-Anim.png`, result.walk)
    gravar(`${pasta}/Idle-Anim.png`, result.idle)
    if (entry.retrato) {
      const { corpo, rosto } = retrato(result)
      gravar(`assets/treinadores/${entry.retrato}.png`, corpo)
      gravar(`assets/treinadores/rosto/${entry.retrato}.png`, rosto)
    }
    geometry[skin] = result.geometry
    console.log(skin, JSON.stringify(result.geometry))
  }
  fs.writeFileSync(path.join(root, 'src/data/quadrosDoTreinador.json'), JSON.stringify(geometry, null, 2) + '\n')
}
module.exports = { recortar, versaoDaArte }
if (require.main === module) main()
