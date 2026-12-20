// Arte do evento de Natal, desenhada por codigo (nenhum asset de terceiro):
//   assets/evento-natal/cena.png             cena do banner, 480x208 em pixel art
//   assets/item-icons/estrela_de_natal.png   icone do item, 128x128
// Rodar: node scripts/arte/gerar-arte-de-natal.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
let semente = 20261225
const rnd = () => { semente = (semente * 1664525 + 1013904223) >>> 0; return semente / 2 ** 32 }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)

// --- cena -------------------------------------------------------------------
const W = 480, H = 208
const cena = new PNG({ width: W, height: H })
function px(x, y, cor, a = 1) {
  x = Math.round(x); y = Math.round(y)
  if (x < 0 || y < 0 || x >= W || y >= H) return
  const i = (y * W + x) * 4
  const c = typeof cor === 'string' ? hex(cor) : cor
  for (let k = 0; k < 3; k++) cena.data[i + k] = Math.round(cena.data[i + k] * (1 - a) + c[k] * a)
  cena.data[i + 3] = 255
}
const limiar = (x, y) => BAYER[(y & 3) * 4 + (x & 3)]
const ret = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c) }
/** Halo em degraus pontilhados, como luz de pixel art. */
function halo(cx, cy, r, cor, forca) {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = Math.hypot(x, y) / r
    if (d < 1) px(cx + x, cy + y, cor, Math.floor((1 - d) * 5 + limiar(x + r, y + r)) / 5 * forca)
  }
}

const CEU = ['#0a0f2c', '#101a45', '#1a2a63', '#2b3c80', '#4a4f96', '#7a64a6', '#b27aa6', '#e09a9c']
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const t = Math.min(CEU.length - 1.001, (y / 150) * (CEU.length - 1))
  px(x, y, CEU[Math.floor(t) + (t % 1 > limiar(x, y) ? 1 : 0)])
}
// aurora
for (const [base, amp, fase, cor] of [[34, 10, 0, '#4ff0b8'], [50, 8, 2.1, '#58c8f0']]) {
  for (let x = 0; x < W; x++) {
    const topo = base + Math.sin(x / 52 + fase) * amp + Math.sin(x / 19 + fase) * 3
    const brilho = 0.5 + 0.5 * Math.sin(x / 33 + fase * 2)
    for (let j = 0; j < 30; j++) {
      const f = (1 - j / 30) * brilho
      if (f > limiar(x, Math.floor(topo) - j)) px(x, topo - j, cor, 0.26)
    }
  }
}
for (let i = 0; i < 130; i++) {
  const x = Math.floor(rnd() * W), y = Math.floor(rnd() * 92), forte = rnd() > 0.86
  px(x, y, '#ffffff', forte ? 1 : 0.35 + rnd() * 0.4)
  if (forte) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(x + a, y + b, '#bcd4ff', 0.55)
}
// lua
halo(404, 42, 46, '#fff2c8', 0.42)
for (let y = -17; y <= 17; y++) for (let x = -17; x <= 17; x++) {
  const d = Math.hypot(x, y)
  if (d <= 17) px(404 + x, 42 + y, Math.hypot(x + 5, y + 5) > 18 ? '#e6cf9c' : '#fff6da')
}
for (const [x, y, r] of [[398, 37, 3], [410, 46, 4], [402, 51, 2], [412, 34, 2]]) {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.hypot(i, j) <= r) px(x + i, y + j, '#ecdcae')
}
// montanhas: picos triangulares, face esquerda escura e direita ao luar
function serra(base, picos, sombra, luz, neveSombra, neveLuz) {
  for (let x = 0; x < W; x++) {
    let topo = H, dono = null
    for (const p of picos) {
      const y = base - p[1] + Math.abs(x - p[0]) * p[2] + Math.sin(x * 0.55) * 1.2 + Math.sin(x * 0.21) * 1.5
      if (y < topo) { topo = y; dono = p }
    }
    for (let y = Math.floor(topo); y < H; y++) {
      const crista = dono[0] + Math.sin(y * 0.35) * 2.5
      const direita = x > crista
      const nevada = y - (base - dono[1]) < dono[1] * 0.42 + Math.abs(((x * 5) % 22) - 11) * 0.9
      px(x, y, nevada ? (direita ? neveLuz : neveSombra) : direita ? luz : sombra)
    }
  }
}
serra(150, [[20, 66, 0.85], [105, 82, 0.8], [180, 56, 0.75], [268, 74, 0.8], [350, 62, 0.8], [436, 80, 0.85]], '#3f4988', '#5a66a8', '#8d9ad6', '#c9d2f5')
serra(156, [[62, 42, 0.7], [140, 36, 0.65], [222, 46, 0.7], [312, 44, 0.7], [392, 38, 0.65], [470, 46, 0.7]], '#2d3870', '#3d4a8a', '#6d7cc0', '#a3b0e6')

/** Pinheiro em camadas; `neve` 0..1 = quanto da borda de cima fica branca. */
function pinheiro(cx, chao, alt, cores, neve) {
  const camadas = Math.max(3, Math.round(alt / 11)), larg = alt * 0.34
  ret(cx - Math.max(1, Math.floor(alt / 26)), chao - 4, Math.max(2, Math.floor(alt / 13)), 5, '#3b2431')
  for (let c = camadas - 1; c >= 0; c--) {
    const topo = chao - alt + (c * (alt - 5)) / camadas
    const altura = ((alt - 5) / camadas) * 1.6
    const meia = larg * (0.32 + 0.68 * ((c + 1) / camadas))
    for (let j = 0; j < altura; j++) {
      const f = j / altura, w = meia * f
      for (let i = -Math.floor(w); i <= w; i++) {
        const borda = Math.abs(i) > w - 2.2 || f > 0.9
        const s = i / (w + 1)
        let cor = s < -0.25 ? cores[2] : s < 0.35 ? cores[1] : cores[0]
        if (f > 0.82) cor = cores[0]
        if (neve && borda && f < 0.93 && rnd() < neve) cor = i < 0 ? '#ffffff' : '#c3d3f5'
        if (topo + j < chao - 2) px(cx + i, topo + j, cor)
      }
    }
  }
}
for (let x = -4; x < W + 8; x += 9) pinheiro(x + Math.floor(rnd() * 5), 156 + Math.floor(rnd() * 4), 20 + Math.floor(rnd() * 15), ['#1b2a5c', '#233670', '#2c4383'], 0.22)

// colinas de neve
const colina = (x, b, a, p, f) => b + Math.sin(x / p + f) * a
function neve(b, a, p, f, cores) {
  for (let x = 0; x < W; x++) {
    const topo = Math.floor(colina(x, b, a, p, f))
    for (let y = topo; y < H; y++) {
      const t = Math.min(cores.length - 1.001, ((y - topo) / 34) * (cores.length - 1))
      px(x, y, y === topo ? '#ffffff' : cores[Math.floor(t) + (t % 1 > limiar(x, y) ? 1 : 0)])
    }
  }
}
neve(153, 5, 70, 0.4, ['#dfe8ff', '#b9c8f3', '#97a8e0'])
for (const [x, c, a] of [[18, 170, 58], [44, 164, 42], [150, 163, 46], [330, 163, 44], [364, 166, 56], [438, 168, 64], [468, 172, 50]]) pinheiro(x, c, a, ['#12394a', '#1c5a5c', '#2d7d6c'], 0.8)

// cabana
{
  const x = 70, y = 136, w = 58, h = 32
  halo(x + w / 2, y + 20, 52, '#ffb45a', 0.34)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, j % 5 === 4 ? '#4c2a2a' : i % 23 === 11 && j % 5 < 4 ? '#6e3f34' : '#8a5140')
  for (let j = 0; j < 25; j++) {
    const m = (j / 24) * (w / 2 + 8)
    for (let i = -Math.floor(m); i <= m; i++) px(x + w / 2 + i, y - 23 + j, j < 22 - Math.abs(Math.sin(i / 4)) * 4 ? (i < m * 0.2 ? '#ffffff' : '#cfdbfa') : '#5d3230')
  }
  ret(x + 43, y - 27, 8, 14, '#6b3a3a'); ret(x + 42, y - 29, 10, 3, '#ffffff')
  for (let i = 0; i < 26; i++) { const r = 1.5 + i / 8; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.hypot(a, b) < r && limiar(a + 40, b + 40) > i / 28) px(x + 47 + Math.sin(i / 4) * 4 + a, y - 32 - i * 1.5 + b, '#dfe4fb', 0.5) }
  for (const jx of [x + 7, x + 40]) {
    ret(jx - 1, y + 8, 13, 13, '#3d2024'); ret(jx, y + 9, 11, 11, '#ffd36b'); ret(jx, y + 9, 11, 4, '#fff0b0')
    ret(jx + 5, y + 9, 1, 11, '#8a4b2c'); ret(jx, y + 14, 11, 1, '#8a4b2c'); ret(jx - 1, y + 21, 13, 2, '#ffffff')
  }
  ret(x + 23, y + 11, 13, 21, '#3d2024'); ret(x + 24, y + 12, 11, 20, '#b8403a'); px(x + 32, y + 23, '#ffe08a')
  for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; px(x + 29.5 + Math.cos(t) * 3.4, y + 17 + Math.sin(t) * 3.4, a % 9 === 0 ? '#ff5a5a' : '#2f9a58') }
  for (let i = -3; i < w + 3; i += 5) { const c = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff'][((i + 3) / 5) % 4]; px(x + i, y + 3, c); px(x + i, y + 4, c); halo(x + i, y + 4, 4, c, 0.3) }
}
neve(172, 4, 58, 2.4, ['#ffffff', '#e3ebff', '#c2d0f6', '#a3b4e8'])

// arvore de Natal
const AX = 240, CHAO = 186
halo(AX, 112, 92, '#ffcf70', 0.3)
for (let i = -44; i <= 44; i++) for (let j = -5; j <= 5; j++) if (Math.hypot(i / 44, j / 5) < 1 && limiar(i + 60, j + 60) > 0.3) px(AX + i, CHAO + j, '#8296d8', 0.6)
pinheiro(AX, CHAO, 138, ['#0e4a3c', '#17704f', '#2c9a62'], 0.5)
const CORES = [['#ff4d4d', '#ffb3a8'], ['#ffd23f', '#fff6c0'], ['#4fc3ff', '#d3f2ff'], ['#ff7ad1', '#ffd9f2'], ['#b98cff', '#ecdcff']]
for (let fio = 0; fio < 6; fio++) {
  const y0 = 70 + fio * 18, meia = 5 + fio * 6.6
  for (let i = -meia; i <= meia; i++) px(AX + i, y0 + 4 + (i / meia) * 3 + (1 - (i / meia) ** 2) * 5, '#ffe9a8', 0.75)
  for (let k = 0; k <= fio + 1; k++) {
    const i = -meia + (2 * meia * (k + 0.5)) / (fio + 2)
    const y = Math.round(y0 + 8 + (i / meia) * 3 + (1 - (i / meia) ** 2) * 5), x = Math.round(AX + i)
    const [c, luz] = CORES[(k * 2 + fio) % CORES.length]
    halo(x, y, 8, c, 0.4)
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (Math.abs(a) + Math.abs(b) < 4) px(x + a, y + b, c)
    px(x - 1, y - 1, luz); px(x, y - 1, luz)
  }
}
/** Estrela facetada de cinco pontas. */
function dentroDaEstrela(x, y, r) {
  const ang = Math.atan2(x, -y), setor = (Math.PI * 2) / 5
  const a = Math.abs(((ang + setor * 10.5) % setor) - setor / 2)
  const R = r, ri = r * 0.47, d = Math.hypot(x, y)
  const [x1, y1, x2, y2] = [R, 0, ri * Math.cos(setor / 2), ri * Math.sin(setor / 2)]
  const [ppx, ppy] = [d * Math.cos(a), d * Math.sin(a)]
  return (x2 - x1) * (ppy - y1) - (y2 - y1) * (ppx - x1) >= 0
}
const facetaClara = (x, y) => ((Math.atan2(x, -y) + Math.PI * 2) % ((Math.PI * 2) / 5)) > Math.PI / 5
halo(AX, 44, 38, '#fff0a0', 0.75)
for (let y = -15; y <= 15; y++) for (let x = -15; x <= 15; x++) {
  if (dentroDaEstrela(x, y, 14)) px(AX + x, 44 + y, !dentroDaEstrela(x, y, 11.5) ? '#c9791a' : facetaClara(x, y) ? '#fff3a6' : '#ffc53d')
}
// presentes
for (const [x, w, h, c, s, f] of [[196, 18, 14, '#d23b45', '#8f2336', '#ffe08a'], [213, 13, 19, '#3f7fe0', '#2a539f', '#ffffff'], [254, 20, 15, '#8a4fd0', '#5d3196', '#ffd23f'], [273, 13, 11, '#2fa866', '#1d7046', '#ff8c8c']]) {
  const y = CHAO + 6 - h
  ret(x, y, w, h, c); ret(x + w - 4, y, 4, h, s); ret(x, y, w, 2, s)
  ret(x + Math.floor(w / 2) - 1, y, 3, h, f); ret(x, y + Math.floor(h / 2), w, 2, f)
  for (const d of [-1, 1]) for (let k = 0; k < 4; k++) { px(x + w / 2 + d * k, y - 1 - (k % 3), f); px(x + w / 2 + d * k, y - 2 - (k % 3), f) }
  ret(x - 1, y + h, w + 2, 1, '#8ea0de')
}
// primeiro plano
for (let x = 0; x < W; x++) {
  const topo = Math.floor(198 + Math.sin(x / 41) * 3 + Math.sin(x / 13) * 1)
  for (let y = topo; y < H; y++) px(x, y, y < topo + 2 ? '#ffffff' : '#eef3ff')
}
for (let i = 0; i < 60; i++) px(rnd() * W, 178 + rnd() * 28, '#ffffff')
// varal de luzes no alto
for (let x = 0; x < W; x++) px(x, 5 + Math.abs(Math.sin((x / 80) * Math.PI)) * 9, '#1c2238')
for (let x = 8, n = 0; x < W; x += 16, n++) {
  const y = Math.round(5 + Math.abs(Math.sin((x / 80) * Math.PI)) * 9), [c, luz] = CORES[n % CORES.length]
  halo(x, y + 5, 10, c, 0.5); ret(x - 1, y + 1, 3, 2, '#2d344f'); ret(x - 2, y + 3, 5, 4, c); ret(x - 1, y + 7, 3, 1, c); px(x - 1, y + 4, luz); px(x - 1, y + 5, luz)
}

// --- icone ------------------------------------------------------------------
const L = 128, S = 4
const icone = new PNG({ width: L, height: L })
const mist = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const faisca = (x, y, cx, cy, r) => Math.sqrt(Math.abs(x - cx)) + Math.sqrt(Math.abs(y - cy)) < Math.sqrt(r)
function amostra(x, y) {
  for (const [cx, cy, r] of [[106, 24, 17], [20, 94, 12], [112, 92, 8]]) if (faisca(x, y, cx, cy, r)) return [...hex('#ffffff'), 255]
  const dx = x - 63, dy = y - 68
  if (!dentroDaEstrela(dx, dy, 60)) {
    const b = Math.max(0, 1 - Math.hypot(dx, dy) / 64)
    return [255, 214, 90, b * 150]
  }
  if (!dentroDaEstrela(dx, dy, 53)) return [...hex('#a85a10'), 255]
  const t = Math.min(1, Math.max(0, (y - 14) / 100))
  const cor = facetaClara(dx, dy) ? mist(hex('#fff7b8'), hex('#ffd044'), t) : mist(hex('#ffcf45'), hex('#f0901e'), t)
  return [...(Math.hypot(dx, dy) < 9 ? mist(cor, [255, 255, 255], 0.7) : cor), 255]
}
for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
  const soma = [0, 0, 0, 0]
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const c = amostra(x + (i + 0.5) / S, y + (j + 0.5) / S)
    for (let k = 0; k < 3; k++) soma[k] += c[k] * c[3]
    soma[3] += c[3]
  }
  const i = (y * L + x) * 4
  for (let k = 0; k < 3; k++) icone.data[i + k] = soma[3] ? Math.round(soma[k] / soma[3]) : 0
  icone.data[i + 3] = Math.round(soma[3] / (S * S))
}

mkdirSync('assets/evento-natal', { recursive: true })
writeFileSync('assets/evento-natal/cena.png', PNG.sync.write(cena))
writeFileSync('assets/item-icons/estrela_de_natal.png', PNG.sync.write(icone))
