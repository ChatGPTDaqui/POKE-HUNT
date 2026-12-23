// Icone da Menta da Natureza (23/12/2026), 128x128:
// assets/item-icons/menta_da_natureza.png
// Rodar: node scripts/arte/gerar-icone-da-menta.mjs
import { writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
class Tela {
  constructor(w, h) { this.w = w; this.h = h; this.p = new Array(w * h).fill(null) }
  px(x, y, c) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.p[y * this.w + x] = c }
  em(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.p[y * this.w + x] : null }
  ret(x1, y1, x2, y2, c) { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) this.px(x, y, c) }
  /** Linhas `[y, x1, x2]` com luz a esquerda e sombra a direita. */
  faixas(linhas, [luz, meio, sombra], l = 3, s = 4) {
    for (const [y, a, b] of linhas) for (let x = a; x <= b; x++) this.px(x, y, x - a < l ? luz : b - x < s ? sombra : meio)
  }
  contorno(c) {
    const fora = []
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!this.em(x, y) && (this.em(x + 1, y) || this.em(x - 1, y) || this.em(x, y + 1) || this.em(x, y - 1))) fora.push([x, y])
    }
    for (const [x, y] of fora) this.px(x, y, c)
  }
}
function salvar(arquivo, telas, k) {
  const w = telas[0].w, h = telas[0].h
  const png = new PNG({ width: w * k * telas.length, height: h * k })
  telas.forEach((t, n) => {
    for (let y = 0; y < h * k; y++) for (let x = 0; x < w * k; x++) {
      const c = t.em(Math.floor(x / k), Math.floor(y / k))
      if (c) png.data.set([...rgb(c), 255], (y * png.width + n * w * k + x) * 4)
    }
  })
  writeFileSync(arquivo, PNG.sync.write(png))
}

/** Ramo de menta: pares de folhas redondas, uma de cada lado do caule. */
function menta() {
  const t = new Tela(32, 32)
  const folha = (x0, y0, x1, y1, larg) => {
    const dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy)
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const u = ((x - x0) * dx + (y - y0) * dy) / (n * n), v = (((x - x0) * dy - (y - y0) * dx) / n) * Math.sign(dx || 1)
      if (u < 0 || u > 1) continue
      const meia = larg * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2))
      if (Math.abs(v) > meia) continue
      t.px(x, y, Math.abs(v) < 0.5 ? '#d8ffd0' : v > 0 ? (v > meia * 0.55 ? '#a9f5b0' : '#63d680') : (v < -meia * 0.55 ? '#217a4c' : '#36a561'))
    }
  }
  t.ret(15, 6, 16, 30, '#3f9a5a'); t.ret(15, 6, 15, 30, '#6fd488')
  folha(15, 27, 2, 22, 4.6); folha(16, 27, 29, 22, 4.6)
  folha(15, 17, 4, 12, 4); folha(16, 17, 27, 12, 4)
  folha(15, 9, 9, 3, 2.8); folha(16, 9, 22, 3, 2.8)
  t.contorno('#17402f')
  for (const [x, y] of [[28, 5], [27, 5], [29, 5], [28, 4], [28, 6], [3, 6]]) t.px(x, y, '#ffffff')
  return t
}

salvar('assets/item-icons/menta_da_natureza.png', [menta()], 4)
