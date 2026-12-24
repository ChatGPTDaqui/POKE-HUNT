// As seis condicoes (queimadura, veneno, paralisia, gelo, sono, confusao) no
// corpo. Substituem as tiras de imagem antigas (24/12/2026): na mesma grade de
// pixel do resto, cada uma com um MOVIMENTO proprio, pra se separar sem cor.
//   queima  linguas curtas que nascem e morrem na borda do corpo
//   veneno  bolhas que sobem e estouram
//   choque  parado, parado... e um raio que atravessa
//   gelo    cristais cravados no chao, imoveis, com um brilho que passa
//   sono    letras Z que sobem em diagonal
//   confuso estrelas girando sobre a cabeca
import type { Traco } from './desenhos'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2
const fr = (v: number) => v - Math.floor(v)
const acaso = (i: number, sal = 0) => fr(Math.sin(i * 127.1 + sal * 311.7) * 43758.5453)

/** Mascara de texto (`#` contorno, `c` clara, `b` media) carimbada por pixel, centrada. */
function carimbo(ctx: Ctx, linhas: readonly string[], x: number, y: number, cores: Record<string, string>): void {
  const x0 = Math.round(x - linhas[0].length / 2), y0 = Math.round(y - linhas.length / 2)
  linhas.forEach((l, j) => { for (let i = 0; i < l.length; i++) { const cor = cores[l[i]]; if (cor) { ctx.fillStyle = cor; ctx.fillRect(x0 + i, y0 + j, 1, 1) } } })
}

const CHAMA = [
  ['..#..', '.#b#.', '#bcb#', '#bcb#', '.###.'],
  ['...#...', '..#b#..', '.#bb#..', '.#bcb#.', '#bccbb#', '#bcwcb#', '.#bcb#.', '..###..'],
  ['....#...', '..##b#..', '.#bbb#..', '.#bcbb#.', '#bbccbb#', '#bcwccb#', '#bcwwcb#', '.#bccb#.', '..####..'],
]
const ESTRELA = ['...#...', '..#w#..', '###w###', '#wwwcc#', '.#wcc#.', '#wc#cc#', '##...##']
const FAISCA = [['..##.', '.#w#.', '#ww##', '##ww#', '.#w#.', '.##..'], ['.##..', '.#w#.', '##ww#', '#ww##', '.#w#.', '..##.']]
const BOLHA = [['.###.', '#wbb#', '#bbb#', '#bba#', '.###.'], ['..###..', '.#bbb#.', '#bwwbb#', '#bwbbb#', '#bbbba#', '.#baa#.', '..###..']]
const Z = [
  ['######', '#wwww#', '###w##', '##w###', '#wwww#', '######'],
  ['#######', '#wwwww#', '####w##', '###w###', '##w####', '#wwwww#', '#######'],
]

export const DESENHOS_DA_CONDICAO: Record<string, (ctx: Ctx, tr: Traco) => void> = {
  queima(ctx, { c, t, k, pele, frente }) {
    const cores = { '#': pele.contorno, b: pele.base, c: pele.meio, w: pele.nucleo }
    // Cinco focos fixos na borda; cada um acende na sua vez.
    const focos = [[-0.95, 0.3], [0.9, 0.52], [-0.55, 0.86], [0.7, 0.14], [0.35, 0.92]]
    focos.forEach(([u, v], i) => {
      if ((i % 2 === 0) !== frente) return
      const vida = fr(t * 0.9 + i * 0.37)
      if (vida > 0.72 || k < 0.4) return
      const tam = Math.min(2, Math.floor(3 * Math.sin((vida / 0.72) * Math.PI)))
      carimbo(ctx, CHAMA[tam], u * c.meia, -c.alt * v - vida * 5, cores)
    })
    // Fumaca: um fio so, do topo.
    if (!frente) {
      for (let i = 0; i < 3; i++) {
        const v = fr(t * 0.55 + i / 3)
        ctx.globalAlpha = 0.7 * (1 - v)
        ctx.fillStyle = '#5e5766'
        ctx.fillRect(Math.round(c.meia * 0.3 + Math.sin(v * 6 + i) * 3), Math.round(-c.alt * 0.85 - v * 12), 2, 2)
      }
      ctx.globalAlpha = 1
    }
  },
  veneno(ctx, { c, t, k, pele, frente }) {
    for (let i = 0; i < 6; i++) {
      if ((i % 2 === 0) !== frente) continue
      const v = fr(t * 0.55 + acaso(i))
      const x = (i / 5 * 2 - 1) * (c.meia + 1) + Math.sin(t * 2 + i * 2) * 1.5
      const y = -c.alt * (0.12 + 0.85 * v)
      if (v > 0.88) {
        // Estouro: quatro respingos.
        const d = 2 + (v - 0.88) * 30
        ctx.fillStyle = pele.meio
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ctx.fillRect(Math.round(x + dx * d), Math.round(y + dy * d * 0.7), 1, 1)
        continue
      }
      if (k < 0.3 || v < 0.05) continue
      carimbo(ctx, BOLHA[i % 3 === 0 && v > 0.2 ? 1 : 0], x, y, { '#': pele.contorno, a: pele.base, b: pele.meio, w: pele.nucleo })
    }
  },
  choque(ctx, { c, t, k, pele, frente }) {
    const ciclo = Math.floor(t / 1.15), dentro = fr(t / 1.15)
    if (dentro < 0.36 && k > 0.4) {
      // O raio pula de lugar a cada passo: tres poses por descarga.
      const pose = ciclo * 3 + Math.floor(dentro / 0.12)
      if ((pose % 3 === 1) === frente) return
      for (let j = 0; j < 2; j++) {
        const lado = j ? 1 : -1
        const pontos: [number, number][] = []
        for (let s = 0; s <= 5; s++) {
          pontos.push([lado * c.meia * (0.55 + 0.6 * acaso(pose * 7 + s, j)), -c.alt * (0.05 + 0.9 * (s / 5))])
        }
        for (const [cor, w] of [[pele.contorno, 4], [pele.base, 2.4], [pele.nucleo, 1]] as const) {
          ctx.strokeStyle = cor; ctx.lineWidth = w; ctx.lineJoin = 'miter'
          ctx.beginPath(); pontos.forEach(([x, y], s) => (s ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke()
        }
      }
    } else if (frente) {
      // Entre as descargas, uma faisca em cada flanco: a condicao nunca some da tela.
      const s = Math.floor(t * 4)
      for (const lado of [-1, 1]) {
        if (acaso(s, lado) < 0.35) continue
        carimbo(ctx, FAISCA[s % 2], lado * (c.meia + 1), -c.alt * (0.2 + 0.65 * acaso(s, lado + 3)), { '#': pele.contorno, w: pele.nucleo })
      }
    }
  },
  gelo(ctx, { c, t, k, pele, frente }) {
    // Cristais cravados: altos atras, baixos na frente, pra o rosto ficar livre.
    const lista = frente
      ? [[-0.95, 0.42, 5], [-0.45, 0.24, 4], [0.1, 0.18, 4], [0.55, 0.28, 4], [1.0, 0.46, 5]]
      : [[-0.8, 0.95, 6], [-0.2, 1.08, 6], [0.45, 1.02, 6], [0.95, 0.8, 6]]
    lista.forEach(([u, alt, w], i) => {
      const x = u * (c.meia + 2), h = c.alt * alt * k, tomba = u * 4
      const forma = (d: number): [number, number][] => [[x - w / 2 - d, 2 + d], [x - w / 2 + tomba * 0.7 - d, -h * 0.72], [x + tomba, -h - d * 1.6], [x + w / 2 + tomba * 0.7 + d, -h * 0.66], [x + w / 2 + d, 2 + d]]
      for (const [cor, d] of [[pele.contorno, 1], [pele.base, 0]] as const) {
        ctx.fillStyle = cor; ctx.beginPath(); forma(d).forEach(([a, b], s) => (s ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fill()
      }
      // Face clara e o brilho que passa de um cristal pro outro.
      const f = forma(-0.6)
      const acesa = Math.floor(t * 3) % 10 === i + (frente ? 4 : 0)
      ctx.fillStyle = acesa ? '#ffffff' : pele.meio
      ctx.beginPath(); ctx.moveTo(f[0][0], f[0][1]); ctx.lineTo(f[1][0], f[1][1]); ctx.lineTo(f[2][0], f[2][1]); ctx.lineTo(x + tomba * 0.4, 0); ctx.closePath(); ctx.fill()
    })
  },
  sono(ctx, { c, t, k, frente }) {
    if (!frente || k < 0.3) return
    for (let i = 0; i < 3; i++) {
      const v = fr(t * 0.42 + i / 3)
      if (v < 0.04) continue
      ctx.globalAlpha = v > 0.8 ? (1 - v) * 5 : 1
      carimbo(ctx, Z[v > 0.42 ? 1 : 0], c.meia * 0.45 + v * 15, -c.alt * 0.72 - v * 17 + Math.sin(v * 9) * 1.5, { '#': '#26304a', w: '#eef4ff' })
    }
    ctx.globalAlpha = 1
  },
  confuso(ctx, { c, t, k, pele, frente }) {
    const rx = (c.meia * 0.8 + 3) * k, y = -c.alt * 0.96
    for (let i = 0; i < 3; i++) {
      const a = t * 3.6 + (i / 3) * TAU
      if (Math.sin(a) >= 0 !== frente) continue
      carimbo(ctx, ESTRELA, Math.cos(a) * rx, y + Math.sin(a) * 4, { '#': pele.contorno, c: pele.meio, w: pele.nucleo })
    }
  },
}
