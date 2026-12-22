// Icones das Berries (leva de 12/2026), desenhados por codigo — nenhum asset de
// terceiro. Uma fruta redonda com folha, em pixel art 32x32 ampliada para
// 160x160 sem suavizar, o mesmo quadro dos outros itens seguraveis.
// Rodar: node scripts/arte/gerar-icones-das-berries.mjs
import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const BERRIES = {
  oran_berry: { claro: '#7fb8ff', meio: '#3f7fe0', escuro: '#1f3f8f' },
  sitrus_berry: { claro: '#ffe680', meio: '#f0b830', escuro: '#9a6a10' },
  lum_berry: { claro: '#a8f080', meio: '#58c040', escuro: '#2a6a20' },
}
const FOLHA = { claro: '#8fe070', escuro: '#2f7a2a' }
const CONTORNO = '#1a1a24'
const N = 32, ESCALA = 5

for (const [id, cor] of Object.entries(BERRIES)) {
  const g = Array.from({ length: N }, () => Array(N).fill(null))
  const cx = 16, cy = 18, r = 10
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.05)
    if (d > r + 1) continue
    if (d > r) { g[y][x] = CONTORNO; continue }
    // Luz de cima-esquerda: tres faixas, com um brilho.
    const luz = ((cx - x) + (cy - y)) / (2 * r)
    g[y][x] = luz > 0.25 ? cor.claro : luz > -0.35 ? cor.meio : cor.escuro
    if (Math.hypot(x - (cx - 4), y - (cy - 4)) < 1.8) g[y][x] = '#ffffff'
  }
  // Cabinho e folha.
  for (let y = 4; y < 9; y++) g[y][16] = CONTORNO
  const folha = [[17, 5], [18, 4], [19, 4], [20, 4], [21, 5], [18, 5], [19, 5], [20, 5], [19, 6], [20, 6]]
  for (const [x, y] of folha) g[y][x] = y === 4 || x === 21 ? FOLHA.escuro : FOLHA.claro

  const png = new PNG({ width: N * ESCALA, height: N * ESCALA })
  for (let y = 0; y < N * ESCALA; y++) for (let x = 0; x < N * ESCALA; x++) {
    const c = g[Math.floor(y / ESCALA)][Math.floor(x / ESCALA)]
    const i = (y * N * ESCALA + x) * 4
    if (!c) { png.data[i + 3] = 0; continue }
    const [r_, g_, b_] = hex(c)
    png.data[i] = r_; png.data[i + 1] = g_; png.data[i + 2] = b_; png.data[i + 3] = 255
  }
  writeFileSync(`assets/item-icons/${id}.png`, PNG.sync.write(png))
  console.log(`assets/item-icons/${id}.png`)
}
