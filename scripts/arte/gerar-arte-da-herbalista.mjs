// Arte propria da herbalista do Hospital e da Menta da Natureza (23/12/2026):
//   assets/hospital/herbalista.png            2 quadros de 128x176, lado a lado
//   assets/item-icons/menta_da_natureza.png   icone do item, 128x128
// Rodar: node scripts/arte/gerar-arte-da-herbalista.mjs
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

const LINHA = '#3a2430'
const PALHA = ['#ffe39a', '#f0c165', '#c98f3f'], CABELO = ['#c8693f', '#a64b30', '#7a3126']
const PELE = ['#ffe3cb', '#fbcfae', '#e5a582'], BLUSA = ['#fffaf0', '#f3e6d2', '#d3bfae']
const AVENTAL = ['#79cf86', '#4fab68', '#317a50'], FOLHA = ['#b9f5b0', '#5fd07a', '#2c9459']

function folhinha(t, x, y, d = 1) {
  t.px(x, y, FOLHA[1]); t.px(x + d, y, FOLHA[0]); t.px(x + d, y - 1, FOLHA[0]); t.px(x + 2 * d, y - 1, FOLHA[1]); t.px(x + 2 * d, y - 2, FOLHA[2])
}

/** `r`: 1 px de respiracao na cabeca e nos bracos. */
function herbalista(r) {
  const t = new Tela(32, 44)
  // botas e meias
  for (const x of [11, 17]) { t.ret(x, 36, x + 3, 38, BLUSA[1]); t.ret(x, 39, x + 3, 41, '#8a5236'); t.ret(x, 39, x, 41, '#a96a45'); t.ret(x - (x === 11 ? 1 : 0), 41, x + (x === 17 ? 4 : 3), 41, '#6b3b29') }
  // saia
  t.faixas([[29, 10, 21], [30, 9, 22], [31, 9, 22], [32, 8, 23], [33, 8, 23], [34, 7, 24], [35, 7, 24], [36, 7, 24]], ['#a5764f', '#8b5d40', '#6a4231'])
  // avental por cima
  t.faixas([[26, 12, 19], [27, 12, 19], [28, 11, 20], [29, 11, 20], [30, 11, 20], [31, 11, 20], [32, 10, 21], [33, 10, 21], [34, 11, 20]], AVENTAL, 2, 3)
  t.ret(13, 31, 18, 31, AVENTAL[2])
  // tranco, mangas e maos juntas segurando o ramo
  t.faixas([[23, 10, 21], [24, 9, 22], [25, 9, 22]], BLUSA)
  t.ret(12, 24, 19, 25, AVENTAL[1]); t.ret(12, 23, 12, 25, AVENTAL[2]); t.ret(19, 23, 19, 25, AVENTAL[2])
  const b = 26 + r
  t.faixas([[24, 7, 9], [25, 7, 10], [b, 7, 10], [b + 1, 8, 11]], BLUSA, 1, 0)
  t.faixas([[24, 22, 24], [25, 21, 24], [b, 21, 24], [b + 1, 20, 23]], [BLUSA[1], BLUSA[1], BLUSA[2]], 1, 2)
  t.ret(12, b + 1, 19, b + 2, PELE[1]); t.ret(12, b + 2, 19, b + 2, PELE[2])
  for (const [x, d] of [[15, -1], [16, 1]]) { folhinha(t, x, b, d); folhinha(t, x, b - 2, d) }
  t.px(15, b - 4, FOLHA[0]); t.px(16, b - 4, FOLHA[1]); t.px(15, b - 5, FOLHA[1])

  const c = r // a cabeca desce junto
  // trancas atras do rosto
  for (let i = 0; i < 12; i++) {
    const g = i % 3 === 2 ? 1 : 0
    t.ret(5 + g, 15 + i + c, 8, 15 + i + c, CABELO[i % 3 === 2 ? 2 : i % 3])
    t.ret(23, 15 + i + c, 26 - g, 15 + i + c, CABELO[i % 3 === 2 ? 2 : 1])
  }
  t.ret(5, 26 + c, 8, 26 + c, AVENTAL[0]); t.ret(23, 26 + c, 26, 26 + c, AVENTAL[1])
  t.ret(6, 27 + c, 7, 28 + c, CABELO[1]); t.ret(24, 27 + c, 25, 28 + c, CABELO[2])
  // rosto
  t.faixas([[12, 8, 23], [13, 8, 23], [14, 8, 23], [15, 8, 23], [16, 8, 23], [17, 8, 23], [18, 8, 23], [19, 8, 23], [20, 9, 22], [21, 10, 21], [22, 12, 19]].map(([y, a, z]) => [y + c, a, z]), PELE, 2, 2)
  // franja
  t.ret(8, 12 + c, 23, 13 + c, CABELO[1]); t.ret(8, 14 + c, 10, 16 + c, CABELO[0]); t.ret(21, 14 + c, 23, 16 + c, CABELO[2])
  t.ret(11, 14 + c, 13, 14 + c, CABELO[0]); t.ret(17, 14 + c, 20, 14 + c, CABELO[1])
  // olhos, bochechas e sorriso
  for (const x of [11, 19]) { t.ret(x, 16 + c, x + 1, 19 + c, '#2f5a45'); t.px(x, 16 + c, '#ffffff'); t.px(x + 1, 19 + c, '#5fb98a') }
  t.ret(9, 20 + c, 10, 20 + c, '#f79a86'); t.ret(21, 20 + c, 22, 20 + c, '#ec8a78')
  t.ret(15, 21 + c, 16, 21 + c, '#b4513f')
  // chapeu de palha com faixa verde e uma folha
  t.faixas([[3, 12, 19], [4, 11, 20], [5, 10, 21], [6, 10, 21], [7, 9, 22]].map(([y, a, z]) => [y + c, a, z]), PALHA)
  t.faixas([[8, 9, 22], [9, 9, 22]].map(([y, a, z]) => [y + c, a, z]), AVENTAL)
  t.faixas([[10, 4, 27], [11, 2, 29], [12, 3, 28]].map(([y, a, z]) => [y + c, a, z]), PALHA, 6, 7)
  for (let x = 5; x < 28; x += 3) t.px(x, 11 + c, PALHA[2])
  folhinha(t, 20, 8 + c); folhinha(t, 21, 7 + c); t.px(23, 4 + c, FOLHA[0]); t.px(24, 4 + c, FOLHA[1])
  t.contorno(LINHA)
  return t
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

salvar('assets/hospital/herbalista.png', [herbalista(0), herbalista(1)], 4)
salvar('assets/item-icons/menta_da_natureza.png', [menta()], 4)
